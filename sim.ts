/**
 * The living island: two brothers with separate needs who decide, together, what to do next.
 * Pure TypeScript: no rendering, no DOM. The renderer only draws this state.
 */
import {
  freshLife,
  isExperience,
  nextWork,
  parseLife,
  ready,
  reflect,
  witness,
  type Life,
  type Works,
} from "./life";
import { TIME_PRESETS, dayOf, daylight, hourOf, isDusk, isNight, type TimePreset } from "./clock";
import { angleDiff, clamp, damp, dist, makeRng, type P2 } from "./mathx";
import { BEACH_FINDS, MEMORY_LINES, TWIN_NAME, type MemoryKind } from "./story";
import type { ActivityId, Gesture, Memory, Needs, Orange, SimEvent, Twin, TwinId } from "./types";
import {
  WEATHER_LEVELS,
  weatherAt,
  type WeatherChoice,
  type WeatherKind,
  type WeatherLevels,
} from "./weather";
import {
  GARDEN,
  LAGOON,
  inLagoon,
  ARCHES,
  BAMBOO,
  BASKET,
  BELL,
  CAUSEWAY,
  COLLECTOR,
  COMB_LINE,
  DRIFTWOOD,
  FIRE,
  OBSTACLES,
  ORANGE_STONE,
  SPOT,
  TAG_FIELD,
  TENT_FRONT,
  TIDAL_ROUTE,
  WRECK,
  WRECK_LOOKOUT,
  causewayOpen,
  heightAt,
  inland,
  sheltered,
  tideAt,
} from "./world";

export const WALK_SPEED = 1.05;
export const RUN_SPEED = 2.5;
const BODY_GAP = 0.62;
const MAX_MEMORIES = 90;
export const SAVE_VERSION = 1;

type Script = Generator<void, void, number>;
type Effects = Partial<Needs>;

export interface SaveData {
  v: number;
  savedAt: number;
  worldSeconds: number;
  needs: Record<TwinId, Needs>;
  memories: Memory[];
  life?: Life;
  counters: Counters;
}

interface Counters {
  tosses: number;
  finds: number;
  bells: number;
  nights: number;
  memoryId: number;
  lastSleepDay: number;
  lastArchDay: number;
}

export interface ChoiceContext {
  hour: number;
  rain: number;
  tide: number;
  day: number;
  nori: Needs;
  miso: Needs;
  recent: readonly ActivityId[];
  lastArchDay: number;
  rand: () => number;
}

/** Decide the next shared activity from weather, time, both brothers' needs and what they just did. */
export function chooseActivity(c: ChoiceContext): ActivityId {
  if (c.rain > 0.35) return "rain";
  const low = (k: keyof Needs) => Math.min(c.nori[k], c.miso[k]);
  const avg = (k: keyof Needs) => (c.nori[k] + c.miso[k]) / 2;
  const last = c.recent[c.recent.length - 1];
  if (isNight(c.hour)) {
    if (low("warmth") < 0.3 && last !== "fire") return "fire";
    return "sleep";
  }
  const score: Partial<Record<ActivityId, number>> = {
    toss: 0.5 + (1 - avg("play")) * 1.2,
    tag: 0.2 + (1 - avg("play")) * 1.15 + avg("energy") * 0.75 - (low("energy") < 0.3 ? 1.2 : 0),
    comb: 0.6 + (c.tide < 0 ? 0.3 : 0),
    bamboo: (1 - low("hunger")) * 2.3,
    fire: (1 - low("warmth")) * 2.5 + (isDusk(c.hour) ? 0.7 : -0.4),
    rest: (1 - low("energy")) * 1.9,
  };
  if (causewayOpen(c.tide) && c.lastArchDay !== c.day && c.hour > 7 && c.hour < 18)
    score.arches = 1.7;
  let best: ActivityId = "toss";
  let bestScore = -Infinity;
  for (const key of Object.keys(score) as ActivityId[]) {
    let s = score[key] ?? 0;
    if (key === last) s -= 1.3;
    else if (key === c.recent[c.recent.length - 2]) s -= 0.45;
    s += c.rand() * 0.3;
    if (s > bestScore) {
      bestScore = s;
      best = key;
    }
  }
  return best;
}

const freshNeeds = (): Needs => ({
  hunger: 0.74,
  energy: 0.82,
  warmth: 0.8,
  play: 0.5,
  bond: 0.78,
});

function makeTwin(id: TwinId, p: P2): Twin {
  return {
    id,
    x: p[0],
    z: p[1],
    heading: 0,
    speed: 0,
    stride: 0,
    posture: "stand",
    gesture: "none",
    gestureT: 0,
    look: "ahead",
    lookX: 0,
    lookY: 0.6,
    lookZ: 0,
    lean: 0,
    carry: "none",
    reaction: "none",
    reactionT: 0,
    needs: freshNeeds(),
  };
}

export interface SimOptions {
  seed?: number;
  now?: () => number;
}

export class Simulation {
  readonly nori: Twin;
  readonly miso: Twin;
  readonly orange: Orange;
  life: Life = freshLife();
  private lastReflectionCheck = -1;
  private leader: TwinId | null = null;
  private lastProject = -120;
  worldSeconds = 0;
  weather: WeatherLevels = { ...WEATHER_LEVELS.clear };
  weatherKind: WeatherKind = "clear";
  weatherChoice: WeatherChoice = "auto";
  timeChoice: TimePreset | null = null;
  activity: ActivityId = "toss";
  sentence = "Nori and Miso are tossing their last orange, paw to paw.";
  memories: Memory[] = [];
  /** Seconds since the last paired activity began; used by tests and pacing. */
  pairedStarts: number[] = [];
  elapsed = 0;
  readonly events: SimEvent[] = [];

  private rand: () => number;
  /** A model chooses intent. Physics and the weather can always veto it. */
  private intent: {
    choice: ActivityId;
    who?: TwinId | undefined;
    expires: number;
    token: string;
  } | null = null;
  private lastDip = -Infinity;
  private swimRequested = false;
  private headingHome = false;
  private localDip = true;
  speaking: TwinId | null = null;
  activeDecision = "";
  decisionCount = 0;
  hostedUntil = 0;
  get inSea() {
    return (
      this.activity === "swim" &&
      this.twins.some((t) => inLagoon(t.x, t.z) && this.tide - heightAt(t.x, t.z) > 0.12)
    );
  }
  get safeToSwim() {
    return (
      this.hour >= 6 &&
      this.hour < 19.6 &&
      this.weather.rain < 0.18 &&
      this.weatherChoice !== "rain" &&
      this.weatherKind !== "rain"
    );
  }
  get goingHome() {
    return this.headingHome;
  }
  requestSwim() {
    if (this.activity === "swim") {
      this.headingHome = true;
      return "back";
    }
    if (!this.safeToSwim) return "unsafe";
    this.swimRequested = true;
    return "swim";
  }
  /** Synchronise only the shared environmental clock and future decisions.
   * Emotes, bell calls and sky controls are private to this viewer. */
  synchronise(seconds: number) {
    if (Number.isFinite(seconds) && seconds >= 0 && Math.abs(seconds - this.worldSeconds) > 0.95)
      this.worldSeconds = seconds;
  }
  cancelPlan() {
    this.hostedUntil = 0;
    this.intent = null;
    this.activeDecision = "";
  }
  plan(choice: ActivityId, validSeconds: number, token: string, who?: TwinId) {
    if (
      !token ||
      validSeconds <= 0 ||
      token === this.activeDecision ||
      token === this.intent?.token
    )
      return;
    this.hostedUntil = this.elapsed + validSeconds;
    this.intent = { choice, who, expires: this.hostedUntil, token };
  }
  private takeIntent(force = false) {
    const i = this.intent;
    if (!i) return false;
    if (this.elapsed >= i.expires) {
      this.intent = null;
      return false;
    }
    if (
      this.swimRequested ||
      (this.activity === "swim" && this.script) ||
      (this.activity === "bell" && this.script) ||
      this.orange.mode === "air"
    )
      return false;
    const id = i.choice;
    if (
      (this.weather.rain > 0.35 && id !== "rain" && id !== "sleep") ||
      (isNight(this.hour) && !["sleep", "fire", "rain"].includes(id))
    )
      return false;
    if (
      ((id === "plant" || id === "patch") && !ready(this.life.camp, id)) ||
      (id === "swim" && !this.safeToSwim) ||
      (id === "rain" && this.weather.rain < 0.2) ||
      (id === "sleep" && !isNight(this.hour)) ||
      (id === "arches" && !causewayOpen(this.tide + 0.035))
    )
      return false;
    if (
      !force &&
      this.script &&
      this.activity !== id &&
      this.elapsed - (this.pairedStarts.at(-1) ?? 0) < 3.8
    )
      return false;
    this.intent = null;
    if (this.activity !== id || !this.script) this.begin(id);
    this.activeDecision = i.token;
    this.leader = i.who ?? null;
    this.decisionCount++;
    return true;
  }
  private now: () => number;
  private script: Script | null = null;
  private effects: Effects = {};
  private recent: ActivityId[] = [];
  private replan = false;
  private bellTaps: number[] = [];
  private bellPending = false;
  private lastPokeMemory = -999;
  private counters: Counters = {
    tosses: 0,
    finds: 0,
    bells: 0,
    nights: 0,
    memoryId: 1,
    lastSleepDay: -1,
    lastArchDay: -1,
  };

  constructor(opts: SimOptions = {}) {
    this.rand = makeRng(opts.seed ?? 20240611);
    this.now = opts.now ?? (() => Date.now());
    this.nori = makeTwin("nori", SPOT.stageNori);
    this.miso = makeTwin("miso", SPOT.stageMiso);
    this.orange = {
      mode: "held",
      holder: "nori",
      from: "nori",
      to: "miso",
      t: 0,
      dur: 1,
      peak: 1,
      fumble: false,
      x: ORANGE_STONE[0],
      z: ORANGE_STONE[1],
    };
    this.openOnStage();
  }

  // --- Public state ---------------------------------------------------
  get hour(): number {
    return this.timeChoice ? TIME_PRESETS[this.timeChoice] : hourOf(this.worldSeconds);
  }
  get naturalHour(): number {
    return hourOf(this.worldSeconds);
  }
  get day(): number {
    return dayOf(this.worldSeconds);
  }
  get tide(): number {
    return tideAt(this.hour);
  }
  get twins(): readonly [Twin, Twin] {
    return [this.nori, this.miso];
  }
  twin(id: TwinId): Twin {
    return id === "nori" ? this.nori : this.miso;
  }
  brother(t: Twin): Twin {
    return t.id === "nori" ? this.miso : this.nori;
  }
  /** Approximate paw position used for the orange's path. */
  paw(t: Twin): [number, number, number] {
    return [
      t.x + Math.sin(t.heading) * 0.3,
      heightAt(t.x, t.z) + (t.posture === "stand" ? 0.52 : 0.4),
      t.z + Math.cos(t.heading) * 0.3,
    ];
  }

  // --- Visitor input --------------------------------------------------
  setWeather(choice: WeatherChoice): void {
    this.weatherChoice = choice;
    this.replan = true;
  }
  setTime(choice: TimePreset | null): void {
    this.timeChoice = choice;
    this.replan = true;
  }
  resumeNatural(): void {
    this.weatherChoice = "auto";
    this.timeChoice = null;
    this.replan = true;
  }
  /** One tap on the bell. Two taps close together call the brothers to each other. */
  tapBell(): number {
    const t = this.elapsed;
    this.bellTaps = this.bellTaps.filter((v) => t - v < 2.4);
    this.bellTaps.push(t);
    const count = this.bellTaps.length >= 2 ? 2 : 1;
    this.events.push({ type: "bell", count });
    if (count === 2) {
      this.bellTaps = [];
      this.bellPending = true;
    }
    return count;
  }
  poke(id: TwinId): void {
    const t = this.twin(id);
    t.reaction = t.posture === "curl" ? "sleepy" : id === "nori" ? "shy" : "hop";
    t.reactionT = 0;
    this.events.push({ type: "poke", who: id });
    if (this.elapsed - this.lastPokeMemory > 150 && t.posture !== "curl") {
      this.lastPokeMemory = this.elapsed;
      this.remember(id, "poke");
    }
  }

  // --- Persistence ----------------------------------------------------
  serialize(): SaveData {
    return {
      v: SAVE_VERSION,
      savedAt: this.now(),
      worldSeconds: this.worldSeconds,
      needs: { nori: { ...this.nori.needs }, miso: { ...this.miso.needs } },
      memories: this.memories.slice(-MAX_MEMORIES),
      life: parseLife(this.life) ?? freshLife(),
      counters: { ...this.counters },
    };
  }

  /** Restore a saved world and live through the time the visitor was away. */
  restore(data: SaveData): void {
    if (data.v !== SAVE_VERSION) return;
    this.life = parseLife(data.life) ?? freshLife();
    this.worldSeconds = data.worldSeconds;
    this.nori.needs = { ...freshNeeds(), ...data.needs.nori };
    this.miso.needs = { ...freshNeeds(), ...data.needs.miso };
    this.memories = data.memories.slice(-MAX_MEMORIES);
    this.counters = { ...this.counters, ...data.counters };
    const away = Math.max(0, (this.now() - data.savedAt) / 1000);
    this.catchUp(away);
    this.openForNow();
  }

  /** Advance the world by time nobody watched: clock, needs and a few remembered moments. */
  catchUp(seconds: number): void {
    if (seconds <= 0) return;
    const start = this.worldSeconds;
    this.worldSeconds += seconds;
    const k = 1 - Math.exp(-seconds / 240);
    const rest: Needs = {
      hunger: 0.62,
      energy: isNight(this.hour) ? 0.55 : 0.75,
      warmth: 0.45 + 0.4 * daylight(this.hour),
      play: 0.55,
      bond: 0.82,
    };
    for (const t of this.twins) {
      for (const key of Object.keys(rest) as (keyof Needs)[]) {
        t.needs[key] = clamp(t.needs[key] + (rest[key] - t.needs[key]) * k);
      }
    }
    const count = Math.min(3, Math.floor(seconds / 150));
    const nowMs = this.now();
    for (let i = 0; i < count; i++) {
      const frac = (i + 0.5) / count;
      const ws = start + seconds * frac;
      const hour = hourOf(ws);
      const day = dayOf(ws);
      const kind: MemoryKind = isNight(hour)
        ? "sleep"
        : weatherAt(day, hour) === "rain"
          ? "rain"
          : (["away", "bamboo", "comb", "away"] as const)[(i + day) % 4]!;
      this.remember(
        i % 2 === 0 ? "nori" : "miso",
        kind,
        nowMs - seconds * 1000 * (1 - frac),
        day,
        hour,
      );
    }
    const kindNow = this.targetWeather();
    this.weatherKind = kindNow;
    this.weather = { ...WEATHER_LEVELS[kindNow] };
  }

  // --- Stepping -------------------------------------------------------
  step(dt: number): void {
    if (dt <= 0) return;
    this.elapsed += dt;
    this.worldSeconds += dt;
    this.updateWeather(dt);
    this.updateNeeds(dt);
    this.updateOrange(dt);
    for (const t of this.twins) {
      t.gestureT += dt;
      if (t.reaction !== "none") {
        t.reactionT += dt;
        if (t.reactionT > 1.9) t.reaction = "none";
      }
    }
    this.checkInterrupts();
    if (!this.script && !this.takeIntent(true)) this.begin(this.pickNext());
    const s = this.script;
    if (s && s.next(dt).done) {
      if (this.script === s) this.script = null;
    }
    this.separate();
    // Check once a simulated second during rest. A night spanning midnight is one night.
    if (
      this.lastReflectionCheck !== Math.floor(this.elapsed) &&
      !this.timeChoice &&
      this.twins.every((t) => t.posture === "curl")
    ) {
      this.lastReflectionCheck = Math.floor(this.elapsed);
      reflect(this.life, this.day, this.naturalHour);
    }
  }

  // --- Internals ------------------------------------------------------
  private targetWeather(): WeatherKind {
    if (this.weatherChoice !== "auto") return this.weatherChoice;
    return weatherAt(this.day, this.naturalHour);
  }

  private updateWeather(dt: number): void {
    const kind = this.targetWeather();
    this.weatherKind = kind;
    const target = WEATHER_LEVELS[kind];
    this.weather.wind = damp(this.weather.wind, target.wind, 0.5, dt);
    this.weather.cloud = damp(this.weather.cloud, target.cloud, 0.35, dt);
    this.weather.rain = damp(this.weather.rain, target.rain, target.rain > 0 ? 0.45 : 0.7, dt);
  }

  /** How warm a spot feels right now, 0..1. */
  ambientWarmth(t: Twin): number {
    let w = 0.24 + 0.66 * daylight(this.hour) - 0.34 * this.weather.rain - 0.14 * this.weather.wind;
    const fire = dist(t.x, t.z, FIRE[0], FIRE[1]);
    if (fire < 2.2) w = Math.max(w, 1.05 - fire * 0.12);
    if (sheltered(t.x, t.z))
      w += (this.life.camp.brace ? 0.32 : 0.22) + (t.posture === "curl" ? 0.2 : 0);
    const bro = this.brother(t);
    if (dist(t.x, t.z, bro.x, bro.z) < 0.9) w += 0.1;
    return clamp(w);
  }

  private updateNeeds(dt: number): void {
    const apart = dist(this.nori.x, this.nori.z, this.miso.x, this.miso.z);
    for (const t of this.twins) {
      const n = t.needs;
      const asleep = t.posture === "curl";
      n.hunger -= (asleep ? 0.0009 : 0.0036) * dt;
      n.energy -= (asleep ? 0 : 0.0016 + t.speed * 0.0016) * dt;
      n.play -= (asleep ? 0.001 : 0.0058) * dt;
      n.bond += (apart < 2.2 ? 0.0025 : -0.006) * dt;
      n.warmth = damp(
        n.warmth,
        this.ambientWarmth(t),
        n.warmth < this.ambientWarmth(t) ? 0.07 : 0.022,
        dt,
      );
      for (const key of Object.keys(this.effects) as (keyof Needs)[]) {
        n[key] += (this.effects[key] ?? 0) * dt;
      }
      for (const key of Object.keys(n) as (keyof Needs)[]) n[key] = clamp(n[key]);
    }
  }

  private updateOrange(dt: number): void {
    const o = this.orange;
    if (o.mode !== "air") return;
    o.t += dt / o.dur;
    if (o.t < 1) return;
    o.t = 1;
    const catcher = this.twin(o.to);
    if (!o.fumble && catcher.gesture === "catch") {
      o.mode = "held";
      o.holder = o.to;
      this.counters.tosses++;
      this.events.push({ type: "catch" });
    } else {
      if (!o.fumble) {
        o.x = catcher.x + Math.sin(catcher.heading) * 0.42;
        o.z = catcher.z + Math.cos(catcher.heading) * 0.42;
      }
      o.mode = "rest";
    }
  }

  /** Where the orange is, for tests and the renderer's fallback. */
  orangePosition(): [number, number, number] {
    const o = this.orange;
    if (o.mode === "held") return this.paw(this.twin(o.holder));
    if (o.mode === "rest") return [o.x, heightAt(o.x, o.z) + 0.09, o.z];
    const a = this.paw(this.twin(o.from));
    const b: [number, number, number] = o.fumble
      ? [o.x, heightAt(o.x, o.z) + 0.09, o.z]
      : this.paw(this.twin(o.to));
    const t = o.t;
    return [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t + Math.sin(Math.PI * t) * o.peak,
      a[2] + (b[2] - a[2]) * t,
    ];
  }

  private checkInterrupts(): void {
    const act = this.activity;
    if (act === "swim" && this.script) {
      if (this.bellPending || !this.safeToSwim) this.headingHome = true;
      return;
    }
    if (this.bellPending) {
      this.bellPending = false;
      this.begin("bell");
      return;
    }
    if (this.swimRequested && this.orange.mode !== "air" && act !== "bell") {
      this.swimRequested = false;
      if (this.safeToSwim) {
        this.replan = false;
        this.begin("swim");
        return;
      }
    }
    if (this.replan) {
      this.replan = false;
      if (act !== "bell") this.script = null;
      return;
    }
    if (this.takeIntent()) return;
    if (this.weather.rain > 0.35 && act !== "rain" && act !== "bell") {
      const bothDry = sheltered(this.nori.x, this.nori.z) && sheltered(this.miso.x, this.miso.z);
      if (!(act === "sleep" && bothDry)) this.begin("rain");
    }
  }

  private pickNext(): ActivityId {
    const last = this.recent[this.recent.length - 1];
    const calm = !isNight(this.hour) && this.weather.rain < 0.2;
    if (
      this.safeToSwim &&
      this.hostedUntil <= this.elapsed &&
      this.elapsed - this.lastDip > 304 &&
      this.elapsed > 31 &&
      this.activity !== "swim" &&
      this.hour < 17.3 &&
      Math.min(this.miso.needs.energy, this.nori.needs.energy) > 0.3
    ) {
      return "swim";
    }
    const urgent =
      Math.min(this.nori.needs.hunger, this.miso.needs.hunger) < 0.25 ||
      Math.min(this.nori.needs.warmth, this.miso.needs.warmth) < 0.25;
    if (
      calm &&
      !urgent &&
      this.hostedUntil <= this.elapsed &&
      this.elapsed > 55 &&
      this.elapsed - this.lastProject > 50
    ) {
      const project = nextWork(this.life);
      if (project && last !== project) {
        this.lastProject = this.elapsed;
        return project;
      }
      const goal = this.life.nights.at(-1)?.focus;
      if (
        goal &&
        goal !== "wreck" &&
        this.life.nights.at(-1)?.day === this.day - 1 &&
        this.hour < 9 &&
        ["tag", "comb", "bamboo", "toss"].includes(goal) &&
        goal !== last
      ) {
        this.lastProject = this.elapsed;
        return goal;
      }
    }
    if (
      calm &&
      !urgent &&
      last !== undefined &&
      last !== "interlude" &&
      last !== "bell" &&
      this.rand() < 0.5
    ) {
      return "interlude";
    }
    return chooseActivity({
      hour: this.hour,
      rain: this.weather.rain,
      tide: this.tide,
      day: this.day,
      nori: this.nori.needs,
      miso: this.miso.needs,
      recent: this.recent.filter((a) => a !== "interlude"),
      lastArchDay: this.counters.lastArchDay,
      rand: this.rand,
    });
  }

  private begin(id: ActivityId, script?: Script): void {
    this.activity = id;
    this.leader = null;
    this.activeDecision = "";
    if (id === "swim") {
      this.headingHome = false;
      this.lastDip = this.elapsed;
    }
    if (this.pairedStarts.length > 150) this.pairedStarts.splice(0, 60);
    this.recent.push(id);
    if (this.recent.length > 6) this.recent.shift();
    if (id !== "interlude") this.pairedStarts.push(this.elapsed);
    this.effects = {};
    for (const t of this.twins) {
      t.gesture = "none";
      t.gestureT = 0;
      t.lean = 0;
      t.carry = "none";
      t.look = "ahead";
    }
    const o = this.orange;
    if (id !== "toss" && o.mode === "held") {
      const h = this.twin(o.holder);
      o.mode = "rest";
      o.x = h.x + Math.sin(h.heading) * 0.36;
      o.z = h.z + Math.cos(h.heading) * 0.36;
    }
    this.script = script ?? this.scriptFor(id);
  }

  private scriptFor(id: ActivityId): Script {
    switch (id) {
      case "patch":
      case "plant":
        return this.makeCamp(id);
      case "swim":
        return this.swim();
      case "toss":
        return this.toss(false);
      case "tag":
        return this.tag();
      case "comb":
        return this.comb();
      case "bamboo":
        return this.bamboo();
      case "rain":
        return this.rainShelter();
      case "fire":
        return this.fireside();
      case "sleep":
        return this.sleep(false);
      case "bell":
        return this.bellCall();
      case "arches":
        return this.arches();
      case "rest":
        return this.rest();
      case "interlude":
        return this.interlude();
    }
  }

  private openOnStage(): void {
    const { nori, miso } = this;
    nori.x = SPOT.stageNori[0];
    nori.z = SPOT.stageNori[1];
    miso.x = SPOT.stageMiso[0];
    miso.z = SPOT.stageMiso[1];
    nori.heading = this.tossHeading(nori);
    miso.heading = this.tossHeading(miso);
    for (const t of this.twins) {
      t.posture = "stand";
      t.speed = 0;
    }
    this.orange.mode = "held";
    this.orange.holder = "nori";
    this.sentence = "Nori and Miso are tossing their last orange, paw to paw.";
    this.begin("toss", this.toss(true));
  }

  /** Put the brothers somewhere sensible for the current hour and weather (used on return visits). */
  private openForNow(): void {
    this.recent = [];
    this.pairedStarts = [];
    if (isNight(this.hour) || this.weather.rain > 0.35) {
      const { nori, miso } = this;
      const night = isNight(this.hour);
      const pn = night ? SPOT.bedNori : SPOT.shelterNori;
      const pm = night ? SPOT.bedMiso : SPOT.shelterMiso;
      nori.x = pn[0];
      nori.z = pn[1];
      miso.x = pm[0];
      miso.z = pm[1];
      const out = Math.atan2(TENT_FRONT[0], TENT_FRONT[1]);
      nori.heading = out + 0.25;
      miso.heading = out - 0.25;
      for (const t of this.twins) t.posture = night ? "curl" : "sit";
      this.orange.mode = "rest";
      this.orange.x = ORANGE_STONE[0];
      this.orange.z = ORANGE_STONE[1];
      if (night) this.begin("sleep", this.sleep(true));
      else this.begin("rain");
    } else {
      this.openOnStage();
    }
  }

  private say(text: string): void {
    this.sentence = text;
  }

  private remember(
    who: TwinId,
    kind: MemoryKind,
    at?: number,
    day?: number,
    hour?: number,
    fill?: string,
  ): void {
    // Only a completed physical action counts. Offline catch-up uses an explicit timestamp.
    if (at === undefined && isExperience(kind)) {
      const event = witness(this.life, {
        kind,
        day: this.day,
        hour: this.hour,
        weather: this.weatherKind,
        who: this.leader ?? who,
        low: causewayOpen(this.tide),
        decision: !!this.activeDecision,
      });
      if (!event) return;
    }
    const lines = MEMORY_LINES[kind][who];
    const line = lines[Math.floor(this.rand() * lines.length)] ?? lines[0] ?? "";
    const text = line
      .replace("{n}", String(Math.max(3, this.counters.tosses)))
      .replace("{find}", fill ?? BEACH_FINDS[0]!);
    this.memories.push({
      id: this.counters.memoryId++,
      at: at ?? this.now(),
      day: day ?? this.day,
      hour: hour ?? this.hour,
      who,
      kind,
      text,
    });
    this.memories.sort((a, b) => a.at - b.at);
    if (this.memories.length > MAX_MEMORIES)
      this.memories.splice(0, this.memories.length - MAX_MEMORIES);
    this.events.push({ type: "memory" });
  }

  private either(): TwinId {
    return this.rand() < 0.5 ? "nori" : "miso";
  }

  private g(t: Twin, gesture: Gesture): void {
    if (t.gesture !== gesture) {
      t.gesture = gesture;
      t.gestureT = 0;
    }
  }

  private lookAt(t: Twin, x: number, z: number, y = 0.5): void {
    t.look = "point";
    t.lookX = x;
    t.lookZ = z;
    t.lookY = heightAt(x, z) + y;
  }

  private tossHeading(t: Twin): number {
    const b = this.brother(t);
    const d = Math.hypot(b.x - t.x, b.z - t.z) || 1;
    const vx = ((b.x - t.x) / d) * 0.72;
    const vz = ((b.z - t.z) / d) * 0.72 + 0.7;
    return Math.atan2(vx, vz);
  }

  /** Steer one step toward a point. Returns true on arrival. Never jumps. */
  private walk(t: Twin, tx: number, tz: number, max: number, dt: number, arrive = true): boolean {
    const dx = tx - t.x;
    const dz = tz - t.z;
    const d = Math.hypot(dx, dz);
    if (arrive && d < 0.05) {
      t.speed = damp(t.speed, 0, 14, dt);
      return true;
    }
    const want = Math.atan2(dx, dz);
    const diff = angleDiff(t.heading, want);
    const turn = (max > 1.6 ? 9 : 6.5) * dt;
    t.heading += clamp(diff, -turn, turn);
    let target = max * clamp(1 - Math.abs(diff) / 1.4, 0.12, 1);
    if (arrive) target = Math.min(target, 0.22 + d * 2.6);
    t.speed = damp(t.speed, target, 7, dt);
    const step = Math.min(t.speed * dt, d);
    let nx: number;
    let nz: number;
    if (d < 0.3) {
      nx = t.x + (dx / d) * step;
      nz = t.z + (dz / d) * step;
    } else {
      nx = t.x + Math.sin(t.heading) * step;
      nz = t.z + Math.cos(t.heading) * step;
    }
    for (const o of OBSTACLES) {
      const od = Math.hypot(nx - o.x, nz - o.z);
      const min = o.r + 0.3;
      if (od < min && od > 1e-4 && Math.hypot(tx - o.x, tz - o.z) > min - 0.05) {
        const push = Math.min(min - od, step + 0.02);
        nx += ((nx - o.x) / od) * push;
        nz += ((nz - o.z) / od) * push;
      }
    }
    t.stride += Math.hypot(nx - t.x, nz - t.z);
    t.x = nx;
    t.z = nz;
    return false;
  }

  /** Keep two soft bodies from overlapping. */
  private separate(): void {
    const { nori, miso } = this;
    const d = dist(nori.x, nori.z, miso.x, miso.z);
    const min = nori.posture === "stand" && miso.posture === "stand" ? BODY_GAP : 0.5;
    if (d < min && d > 1e-4) {
      const push = Math.min((min - d) / 2, 0.02);
      const ux = (nori.x - miso.x) / d;
      const uz = (nori.z - miso.z) / d;
      nori.x += ux * push;
      nori.z += uz * push;
      miso.x -= ux * push;
      miso.z -= uz * push;
    }
  }

  private route(t: Twin, target: P2): P2[] {
    const offshoreNow = inland(t.x, t.z) < 0.6;
    const offshoreTarget = inland(target[0], target[1]) < 0.6;
    if (!offshoreNow && !offshoreTarget) return [target];
    const nearest = (x: number, z: number) => {
      let best = Infinity;
      let index = 0;
      TIDAL_ROUTE.forEach((p, i) => {
        const d = dist(x, z, p[0], p[1]);
        if (d < best) {
          best = d;
          index = i;
        }
      });
      return index;
    };
    const from = offshoreNow ? nearest(t.x, t.z) : 0;
    const to = offshoreTarget ? nearest(target[0], target[1]) : 0;
    const direction = from <= to ? 1 : -1;
    const path: P2[] = [];
    for (let i = from; ; i += direction) {
      path.push(TIDAL_ROUTE[i]!);
      if (i === to) break;
    }
    path.push(target);
    return path;
  }

  // --- Script building blocks ----------------------------------------
  private *wait(seconds: number): Script {
    let t = 0;
    while (t < seconds) t += yield;
  }

  private *par(...scripts: Script[]): Script {
    const done = scripts.map(() => false);
    let dt = 0;
    for (;;) {
      let all = true;
      for (let i = 0; i < scripts.length; i++) {
        if (done[i]) continue;
        if (scripts[i]!.next(dt).done) done[i] = true;
        else all = false;
      }
      if (all) return;
      dt = yield;
    }
  }

  private *turn(t: Twin, heading: number | (() => number)): Script {
    for (;;) {
      const want = typeof heading === "number" ? heading : heading();
      const diff = angleDiff(t.heading, want);
      if (Math.abs(diff) < 0.04) return;
      const dt = yield;
      t.speed = damp(t.speed, 0, 14, dt);
      t.heading += clamp(diff, -5.5 * dt, 5.5 * dt);
    }
  }

  private *rise(t: Twin): Script {
    if (t.posture === "stand") return;
    const wasCurl = t.posture === "curl";
    if (wasCurl) {
      t.posture = "sit";
      yield* this.wait(0.7);
    }
    t.posture = "stand";
    t.lean = 0;
    yield* this.wait(0.45);
  }

  private *go(
    t: Twin,
    target: P2 | readonly P2[],
    speed: number,
    face?: number | (() => number),
  ): Script {
    yield* this.rise(t);
    const list: readonly P2[] =
      typeof target[0] === "number" ? [target as P2] : (target as readonly P2[]);
    const last = list[list.length - 1]!;
    const path: P2[] = [...list.slice(0, -1), ...this.route(t, last)];
    if (list.length > 1 && path.length > list.length) path.splice(0, list.length - 1);
    // Leave the tent by its open front, never through the sailcloth.
    if (sheltered(t.x, t.z) && !sheltered(last[0], last[1])) path.unshift(SPOT.tentMouth);
    t.look = "ahead";
    for (let i = 0; i < path.length; i++) {
      let guard = 0;
      const p = path[i]!;
      const final = i === path.length - 1;
      for (;;) {
        const dt = yield;
        guard += dt;
        if (final) {
          if (this.walk(t, p[0], p[1], speed, dt, true)) break;
        } else {
          this.walk(t, p[0], p[1], speed, dt, false);
          if (dist(t.x, t.z, p[0], p[1]) < 0.4) break;
        }
        if (guard > 28) break;
      }
    }
    if (face !== undefined) yield* this.turn(t, face);
    t.speed = 0;
  }

  private headingTo(t: Twin, x: number, z: number): number {
    return Math.atan2(x - t.x, z - t.z);
  }
  private facing(t: Twin, p: P2): () => number {
    return () => this.headingTo(t, p[0], p[1]);
  }
  private facingBrother(t: Twin, turnToViewer = 0): () => number {
    return () => {
      const b = this.brother(t);
      const h = this.headingTo(t, b.x, b.z);
      return h + angleDiff(h, 0) * turnToViewer;
    };
  }

  // --- Paired activities ---------------------------------------------
  private *pickUpOrange(t: Twin): Script {
    const o = this.orange;
    const d = dist(t.x, t.z, o.x, o.z) || 1;
    const stand: P2 =
      d < 0.5 ? [t.x, t.z] : [o.x + ((t.x - o.x) / d) * 0.42, o.z + ((t.z - o.z) / d) * 0.42];
    yield* this.go(t, stand, WALK_SPEED, () => this.headingTo(t, o.x, o.z));
    this.g(t, "bend");
    this.lookAt(t, o.x, o.z, 0.05);
    yield* this.wait(0.6);
    if (o.mode === "rest") {
      o.mode = "held";
      o.holder = t.id;
    }
    yield* this.wait(0.35);
    this.g(t, "hold");
  }

  private *toss(alreadyThere: boolean): Script {
    const { nori, miso, orange } = this;
    this.effects = { play: 0.021, bond: 0.004, energy: -0.0015 };
    const stage = (t: Twin): P2 => (t.id === "nori" ? SPOT.stageNori : SPOT.stageMiso);
    if (alreadyThere) {
      this.g(nori, "hold");
      this.g(miso, "wave");
      nori.look = "viewer";
      miso.look = "viewer";
      yield* this.wait(1.6);
      nori.look = "brother";
      miso.look = "brother";
      this.g(miso, "ready");
      yield* this.wait(0.6);
    } else {
      const carrier =
        orange.mode === "held" ? this.twin(orange.holder) : this.rand() < 0.6 ? miso : nori;
      const other = this.brother(carrier);
      this.say(`${TWIN_NAME[carrier.id]} is fetching the orange from its stone.`);
      yield* this.par(
        orange.mode === "held" ? this.wait(0) : this.pickUpOrange(carrier),
        this.go(other, stage(other), WALK_SPEED, () => this.tossHeading(other)),
      );
      yield* this.go(carrier, stage(carrier), WALK_SPEED, () => this.tossHeading(carrier));
      this.g(carrier, "hold");
      this.g(other, "wave");
      carrier.look = "brother";
      other.look = "brother";
      yield* this.wait(1.0);
    }
    this.say("Nori and Miso are tossing their last orange, paw to paw.");
    let thrower = this.twin(orange.holder);
    let time = 0;
    let throws = 0;
    const length = 19 + this.rand() * 7;
    const startCount = this.counters.tosses;
    while (time < length && throws < 14) {
      const catcher = this.brother(thrower);
      const begin = this.elapsed;
      thrower.look = "brother";
      catcher.look = "brother";
      this.g(thrower, "windup");
      this.g(catcher, "ready");
      yield* this.wait(0.55);
      this.g(thrower, "throw");
      yield* this.wait(0.14);
      orange.mode = "air";
      orange.from = thrower.id;
      orange.to = catcher.id;
      orange.t = 0;
      orange.dur = 0.95 + this.rand() * 0.3;
      orange.peak = 0.55 + this.rand() * 0.55;
      orange.fumble = throws > 1 && this.rand() < (catcher.id === "miso" ? 0.15 : 0.06);
      if (orange.fumble) {
        const side = this.rand() < 0.5 ? -1 : 1;
        orange.x =
          catcher.x + Math.cos(catcher.heading) * 0.55 * side + Math.sin(catcher.heading) * 0.2;
        orange.z =
          catcher.z - Math.sin(catcher.heading) * 0.55 * side + Math.cos(catcher.heading) * 0.2;
      }
      this.g(catcher, "catch");
      catcher.look = "orange";
      thrower.look = "orange";
      while (orange.mode === "air") yield;
      throws++;
      if (orange.mode === "rest") {
        this.say(`${TWIN_NAME[catcher.id]} dropped it. That is the funny part.`);
        this.g(catcher, "startle");
        this.g(thrower, "giggle");
        yield* this.wait(0.8);
        this.g(thrower, "none");
        yield* this.pickUpOrange(catcher);
        yield* this.go(catcher, stage(catcher), WALK_SPEED, () => this.tossHeading(catcher));
        this.g(catcher, "hold");
        this.say("Nori and Miso are tossing their last orange, paw to paw.");
      } else {
        this.g(catcher, "hold");
        this.g(thrower, this.rand() < 0.3 ? "cheer" : "none");
        thrower.look = "brother";
        catcher.look = this.rand() < 0.25 ? "viewer" : "brother";
        yield* this.wait(0.45 + this.rand() * 0.55);
      }
      thrower = this.twin(orange.holder);
      time += this.elapsed - begin;
    }
    this.counters.tosses = Math.max(this.counters.tosses, startCount);
    this.remember(this.either(), "toss");
    // The orange goes back on its flat stone.
    const holder = this.twin(orange.holder);
    const other = this.brother(holder);
    this.g(other, "none");
    this.say(`${TWIN_NAME[holder.id]} puts the orange back on its stone, soft side up.`);
    yield* this.go(
      holder,
      [ORANGE_STONE[0] - 0.3, ORANGE_STONE[1] + 0.34],
      WALK_SPEED,
      this.facing(holder, ORANGE_STONE),
    );
    this.g(holder, "bend");
    yield* this.wait(0.55);
    orange.mode = "rest";
    orange.x = ORANGE_STONE[0];
    orange.z = ORANGE_STONE[1];
    yield* this.wait(0.4);
    this.g(holder, "none");
  }

  private *tag(): Script {
    this.effects = { play: 0.03, energy: -0.005, warmth: 0.004, bond: 0.004 };
    let runner = this.rand() < 0.55 ? this.miso : this.nori;
    let chaser = this.brother(runner);
    const pickPoint = (): P2 => {
      let best = TAG_FIELD[0]!;
      let bestScore = -Infinity;
      for (const p of TAG_FIELD) {
        const away = dist(p[0], p[1], chaser.x, chaser.z);
        const near = dist(p[0], p[1], runner.x, runner.z);
        if (near < 1.4) continue;
        const s = away - near * 0.35 + this.rand() * 2.2;
        if (s > bestScore) {
          bestScore = s;
          best = p;
        }
      }
      return best;
    };
    this.say(`Tag. ${TWIN_NAME[chaser.id]} counts to three while ${TWIN_NAME[runner.id]} runs.`);
    yield* this.par(this.rise(runner), this.rise(chaser));
    let tags = 0;
    let time = 0;
    let head = 1.3;
    let target = pickPoint();
    this.g(chaser, "giggle");
    chaser.look = "brother";
    while (tags < 3 && time < 27) {
      const dt = yield;
      time += dt;
      runner.look = "ahead";
      this.walk(runner, target[0], target[1], RUN_SPEED * 0.93, dt, false);
      if (dist(runner.x, runner.z, target[0], target[1]) < 0.7) target = pickPoint();
      if (head > 0) {
        head -= dt;
        chaser.speed = damp(chaser.speed, 0, 10, dt);
        if (head <= 0) this.g(chaser, "none");
        continue;
      }
      chaser.look = "brother";
      this.walk(chaser, runner.x, runner.z, RUN_SPEED * 1.08, dt, false);
      if (dist(runner.x, runner.z, chaser.x, chaser.z) < 0.74) {
        tags++;
        this.events.push({ type: "tag" });
        this.g(chaser, "tag");
        this.g(runner, "startle");
        runner.look = "brother";
        this.say(`Tagged. Now ${TWIN_NAME[runner.id]} chases ${TWIN_NAME[chaser.id]}.`);
        let pause = 0;
        while (pause < 0.85) {
          const d2 = yield;
          pause += d2;
          time += d2;
          runner.speed = damp(runner.speed, 0, 9, d2);
          chaser.speed = damp(chaser.speed, 0, 9, d2);
        }
        const swap = runner;
        runner = chaser;
        chaser = swap;
        this.g(runner, "none");
        this.g(chaser, "giggle");
        head = 1.2;
        target = pickPoint();
      }
    }
    this.say("Out of breath, both of them, and still laughing.");
    this.g(runner, "cheer");
    this.g(chaser, "giggle");
    runner.look = "brother";
    chaser.look = "brother";
    let cool = 0;
    while (cool < 1.5) {
      const dt = yield;
      cool += dt;
      runner.speed = damp(runner.speed, 0, 8, dt);
      chaser.speed = damp(chaser.speed, 0, 8, dt);
    }
    this.remember(this.either(), "tag");
  }

  private *comb(): Script {
    const { nori, miso } = this;
    this.effects = { play: 0.006, bond: 0.004 };
    this.say("Beachcombing along the tide line, to see what the sea left.");
    const tide = this.tide;
    const order = this.rand() < 0.5 ? [0, 1, 2] : [4, 3, 2];
    let find = BEACH_FINDS[0]!;
    for (let i = 0; i < order.length; i++) {
      const base = COMB_LINE[order[i]!]!;
      let x = base[0];
      while (heightAt(x, base[1]) < tide + 0.14 && x > 0.5) x -= 0.3;
      const digger = i % 2 === 0 ? miso : nori;
      const watcher = this.brother(digger);
      const spot: P2 = [x, base[1]];
      const beside: P2 = [x - 0.85, base[1] + 0.5];
      yield* this.par(
        this.go(digger, spot, WALK_SPEED * 1.2, Math.PI / 2 - 0.9),
        this.go(watcher, beside, WALK_SPEED * 1.1, this.facing(watcher, [x + 0.3, base[1]])),
      );
      this.say(
        `${TWIN_NAME[digger.id]} is digging at the tide line. ${TWIN_NAME[watcher.id]} keeps watch.`,
      );
      this.g(digger, "dig");
      this.lookAt(
        digger,
        digger.x + Math.sin(digger.heading) * 0.4,
        digger.z + Math.cos(digger.heading) * 0.4,
        0,
      );
      this.lookAt(
        watcher,
        digger.x + Math.sin(digger.heading) * 0.4,
        digger.z + Math.cos(digger.heading) * 0.4,
        0.1,
      );
      yield* this.wait(2.4);
      find = BEACH_FINDS[Math.floor(this.rand() * BEACH_FINDS.length)] ?? find;
      this.counters.finds++;
      this.g(digger, "show");
      digger.look = "brother";
      watcher.look = "brother";
      this.g(watcher, i === order.length - 1 ? "cheer" : "point");
      yield* this.wait(1.3);
      this.g(digger, "none");
      this.g(watcher, "none");
    }
    const who = this.either();
    this.remember(who, "comb", undefined, undefined, undefined, find);
  }

  /** The two lanes end a few body lengths beyond the breaking waves.
   * Every trip includes a return to dry sand, even after a storm or a bell. */
  private *swim(): Script {
    const [n, m] = this.twins;
    this.effects = { play: 0.022, energy: -0.003, warmth: -0.004, bond: 0.004 };
    this.say("Miso has spotted a patch of blue water. Nori checks the tide.");
    yield* this.par(this.go(n, LAGOON.entry[0], 1.72), this.go(m, LAGOON.entry[1], 1.8));
    if (!this.headingHome) {
      this.say("In they go. Miso gets his ears wet first.");
      n.look = m.look = "ahead";
      yield* this.par(this.crossFoam(n, 0, false), this.crossFoam(m, 1, false));
    }
    if (!this.headingHome) {
      this.say("The brothers are paddling together in the shallows.");
      this.g(n, "paddle");
      this.g(m, "paddle");
      let s = 0,
        previous = -1;
      while (s < 14.6 && !this.headingHome) {
        const dt = yield;
        s += dt;
        const beat = Math.floor(s / 3);
        if (beat !== previous) {
          previous = beat;
          if (beat === 1 || beat === 3) {
            const who = beat === 1 ? m : n;
            this.g(who, "splash");
            this.events.push({ type: "splash", who: who.id });
            this.say(
              beat === 1 ? "Miso starts a splash fight." : "Nori splashes back with both paws.",
            );
          } else if (beat === 2 || beat === 4)
            this.say(
              beat === 2
                ? "The little waves lift them up, side by side."
                : "A race along the shore, just above the sandy bottom.",
            );
        }
        for (let i = 0; i < 2; i++) {
          const t = i === 0 ? n : m;
          if (t.gesture === "splash" && t.gestureT > 0.98) this.g(t, "paddle");
          const sign = i === 0 ? 1 : -1;
          const alpha = s * 0.93 + i * 0.6;
          const tx = 8.28 + 0.4 * Math.sin(alpha) + 0.105 * Math.cos(s * 2.14 + i);
          const tz = LAGOON.outer[i]![1] + sign * (0.025 + 0.083 * Math.sin(0.91 * s + i));
          const len = dist(t.x, t.z, tx, tz);
          const k = Math.min(1, (0.84 * dt) / Math.max(0.0001, len));
          t.x += (tx - t.x) * k;
          t.z += (tz - t.z) * k;
          t.speed = (len * k) / Math.max(0.001, dt);
          t.stride += len * k;
          const face =
            1.42 - sign * (0.35 + 0.34 * Math.sin(alpha * 0.86)) + 0.22 * Math.sin(alpha);
          t.heading += clamp(angleDiff(t.heading, face), -dt * 2.58, dt * 2.58);
          t.look = t.gesture === "splash" ? "brother" : "viewer";
        }
      }
      if (s > 2) this.remember(this.either(), "swim");
    }
    this.headingHome = true;
    this.g(n, "none");
    this.g(m, "none");
    this.say(
      this.weather.rain > 0.15
        ? "A shower is coming. Both brothers paddle to shore."
        : "Back to the warm sand, two sets of wet paws.",
    );
    yield* this.par(this.crossFoam(n, 0, true), this.crossFoam(m, 1, true));
    this.headingHome = false;
    if (this.bellPending) {
      this.bellPending = false;
      this.begin("bell");
      return;
    }
    if (!this.safeToSwim) return;
    this.g(n, "stretch");
    this.g(m, "giggle");
    yield* this.wait(1.25);
  }
  private *crossFoam(t: Twin, i: 0 | 1, inbound: boolean): Script {
    const point = (inbound ? LAGOON.entry : LAGOON.outer)[i];
    t.look = "ahead";
    const fromZ = t.z;
    let age = 0;
    while (age < 12) {
      const dt = yield;
      age += dt;
      if (!inbound && this.headingHome) break;
      const dx = point[0] - t.x,
        dz = point[1] - t.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.03) break;
      const desired = Math.atan2(dx, dz),
        diff = angleDiff(t.heading, desired);
      t.heading += clamp(diff, -4.3 * dt, 4.3 * dt);
      const depth = this.tide - heightAt(t.x, t.z);
      const speed = (depth > 0.25 ? 0.95 : 1.7) * (i === 0 ? 0.93 : 1);
      t.speed = damp(t.speed, Math.abs(diff) > 1.1 ? 0.08 : speed, 8, dt);
      const step = Math.min(d, t.speed * dt);
      t.x += (dx / d) * step;
      t.z += (dz / d) * step;
      t.stride += step;
      this.g(t, depth > 0.2 ? "paddle" : "none");
    }
    t.speed = 0;
    this.g(t, "none");
  }

  private *bamboo(): Script {
    const { nori, miso } = this;
    this.say("Off to the bamboo stand for fresh shoots.");
    yield* this.par(
      this.go(nori, SPOT.bambooNori, WALK_SPEED * 1.15, this.facing(nori, BAMBOO)),
      this.go(miso, SPOT.bambooMiso, WALK_SPEED * 1.15, this.facing(miso, BAMBOO)),
    );
    this.say("Picking the pale shoots, low down, before they toughen.");
    this.g(nori, "pluck");
    this.g(miso, "pluck");
    this.lookAt(nori, BAMBOO[0], BAMBOO[1], 1.1);
    this.lookAt(miso, BAMBOO[0], BAMBOO[1], 1.1);
    yield* this.wait(1.9);
    nori.carry = "bamboo";
    miso.carry = "bamboo";
    this.g(nori, "hold");
    this.g(miso, "hold");
    yield* this.par(
      this.go(nori, SPOT.bambooSitNori, WALK_SPEED, this.facingBrother(nori, 0.45)),
      this.go(miso, SPOT.bambooSitMiso, WALK_SPEED, this.facingBrother(miso, 0.45)),
    );
    // The first arrival may have turned towards his brother while he was still walking.
    yield* this.par(
      this.turn(nori, this.facingBrother(nori, 0.55)),
      this.turn(miso, this.facingBrother(miso, 0.55)),
    );
    nori.posture = "sit";
    miso.posture = "sit";
    nori.look = "brother";
    miso.look = "brother";
    this.say("Sharing bamboo shoots. The bigger one goes to Miso.");
    this.g(nori, "give");
    this.g(miso, "hug");
    yield* this.wait(1.2);
    this.effects = { hunger: 0.085 + 0.007 * this.life.camp.shoots, bond: 0.004, energy: 0.002 };
    this.g(nori, "eat");
    this.g(miso, "eat");
    yield* this.wait(7.5 + this.rand() * 2);
    this.remember(this.either(), "bamboo");
    this.g(nori, "none");
    this.g(miso, "giggle");
    nori.carry = "none";
    miso.carry = "none";
    yield* this.wait(1.2);
  }

  private *makeCamp(task: Works): Script {
    const n = this.nori,
      m = this.miso,
      garden = task === "plant";
    if (!ready(this.life.camp, task)) return;
    const target = garden ? GARDEN : SPOT.tentMouth;
    const a: P2 = garden ? [GARDEN[0] - 0.57, GARDEN[1] + 0.64] : SPOT.shelterNori;
    const b: P2 = garden ? [GARDEN[0] + 0.57, GARDEN[1] + 0.64] : SPOT.shelterMiso;
    this.say(
      garden
        ? "Nori carries a cutting. Miso guards the last cup of rain."
        : "One bamboo spar and a strand of beach fibre for the roof.",
    );
    n.carry = "bamboo";
    m.carry = garden ? "cup" : "none";
    yield* this.par(
      this.go(n, a, WALK_SPEED, this.facing(n, target)),
      this.go(m, b, WALK_SPEED, this.facing(m, target)),
    );
    if (!ready(this.life.camp, task)) return;
    this.effects = { bond: 0.007, play: 0.008 };
    this.g(n, garden ? "dig" : "hold");
    this.g(m, garden ? "cup" : "give");
    this.lookAt(n, target[0], target[1], garden ? 0.05 : 1.5);
    this.lookAt(m, target[0], target[1], garden ? 0.05 : 1.5);
    this.say(
      garden
        ? "A hollow for the roots and a little water."
        : "Nori holds the spar. Miso threads the knot.",
    );
    yield* this.wait(3.1);
    this.g(m, garden ? "bend" : "pluck");
    this.g(n, garden ? "pluck" : "give");
    yield* this.wait(2.3);
    if (!ready(this.life.camp, task)) return;
    this.remember(garden ? "miso" : "nori", task);
    this.say(
      garden
        ? "A new bamboo plant beside the tent."
        : "The new brace keeps the wind out of their beds.",
    );
    m.carry = n.carry = "none";
    this.g(n, "wave");
    this.g(m, "cheer");
    yield* this.wait(2.5);
  }
  private *rainShelter(): Script {
    const { nori, miso } = this;
    this.effects = { bond: 0.005 };
    const out = Math.atan2(TENT_FRONT[0], TENT_FRONT[1]);
    const dry = sheltered(nori.x, nori.z) && sheltered(miso.x, miso.z);
    if (!dry) {
      this.say("Rain. They run for the sailcloth.");
      yield* this.par(
        this.go(nori, [SPOT.tentMouth, SPOT.shelterNori], RUN_SPEED, out + 0.22),
        this.go(miso, [SPOT.tentMouth, SPOT.shelterMiso], RUN_SPEED * 0.97, out - 0.22),
      );
    } else {
      yield* this.par(
        this.go(nori, SPOT.shelterNori, WALK_SPEED, out + 0.22),
        this.go(miso, SPOT.shelterMiso, WALK_SPEED, out - 0.22),
      );
    }
    nori.posture = "sit";
    miso.posture = "sit";
    let time = 0;
    let phase = 0;
    while (this.weather.rain > 0.14 || time < 7) {
      this.say(
        phase % 3 === 2
          ? "Under the tent, listening to the rain drum on the sailcloth."
          : "Under the tent, catching rainwater as it runs off the sailcloth.",
      );
      const holder = phase % 3 === 0 ? nori : miso;
      const other = this.brother(holder);
      if (phase % 3 === 2) {
        this.g(nori, "none");
        this.g(miso, "none");
        nori.carry = "none";
        miso.carry = "none";
        nori.lean = 0.7;
        miso.lean = -0.9;
        nori.look = "ahead";
        miso.look = "brother";
      } else {
        nori.lean = 0;
        miso.lean = 0;
        holder.carry = "cup";
        other.carry = "none";
        this.g(holder, "cup");
        this.g(other, "point");
        holder.look = "ahead";
        this.lookAt(other, COLLECTOR[0], COLLECTOR[1], 0.8);
      }
      yield* this.wait(4.5);
      time += 4.5;
      phase++;
      if (time > 120) break;
    }
    nori.lean = 0;
    miso.lean = 0;
    nori.carry = "none";
    miso.carry = "none";
    this.say("The rain has passed. The water collector is full to the notch.");
    this.g(nori, "none");
    this.g(miso, "cheer");
    this.remember(this.either(), "rain");
    yield* this.wait(1.6);
  }

  private *fireside(): Script {
    const { nori, miso } = this;
    this.effects = { bond: 0.007, energy: 0.002 };
    this.say("The air has turned cold. They head for the fire.");
    yield* this.par(
      this.go(nori, SPOT.fireNori, WALK_SPEED * 1.2, this.facing(nori, FIRE)),
      this.go(miso, SPOT.fireMiso, WALK_SPEED * 1.2, this.facing(miso, FIRE)),
    );
    nori.posture = "sit";
    miso.posture = "sit";
    this.lookAt(nori, FIRE[0], FIRE[1], 0.3);
    this.lookAt(miso, FIRE[0], FIRE[1], 0.3);
    this.say("Warming their paws at the fire.");
    this.g(nori, "warm");
    this.g(miso, "warm");
    yield* this.wait(5);
    this.say("Snuggled up by the fire, the warm side against the warm side.");
    this.g(nori, "none");
    this.g(miso, "none");
    nori.lean = 0.55;
    miso.lean = -1;
    miso.look = "brother";
    yield* this.wait(6);
    miso.look = "point";
    yield* this.wait(6 + this.rand() * 5);
    this.remember(this.either(), "fire");
    nori.lean = 0;
    miso.lean = 0;
    yield* this.wait(0.6);
  }

  private *sleep(alreadyAsleep: boolean): Script {
    const { nori, miso } = this;
    this.effects = { energy: 0.011, warmth: 0.004 };
    const out = Math.atan2(TENT_FRONT[0], TENT_FRONT[1]);
    if (!alreadyAsleep) {
      this.say("Bedtime. Back to the tent, Nori nearest the door.");
      yield* this.par(
        this.go(nori, [SPOT.tentMouth, SPOT.bedNori], WALK_SPEED, out + 0.3),
        this.go(miso, [SPOT.tentMouth, SPOT.bedMiso], WALK_SPEED, out - 0.3),
      );
      nori.posture = "sit";
      miso.posture = "sit";
      nori.look = "brother";
      miso.look = "brother";
      yield* this.wait(0.8);
      this.g(nori, "hug");
      this.g(miso, "hug");
      yield* this.wait(1.4);
      this.g(nori, "none");
      this.g(miso, "none");
      if (this.counters.lastSleepDay !== this.day) {
        this.counters.lastSleepDay = this.day;
        this.counters.nights++;
        this.remember(this.either(), "sleep");
      }
    }
    nori.posture = "curl";
    miso.posture = "curl";
    nori.look = "ahead";
    miso.look = "ahead";
    this.say("Curled up asleep in the tent, on the side nearest each other.");
    let untilStir = 9 + this.rand() * 8;
    while (isNight(this.hour)) {
      const dt = yield;
      untilStir -= dt;
      if (untilStir < 0) {
        const t = this.rand() < 0.5 ? nori : miso;
        this.g(t, "stir");
        yield* this.wait(1.8);
        this.g(t, "none");
        untilStir = 11 + this.rand() * 9;
      }
    }
    nori.posture = "sit";
    miso.posture = "sit";
    this.say("Good morning, Bellwake.");
    this.g(nori, "stretch");
    yield* this.wait(0.7);
    this.g(miso, "stretch");
    yield* this.wait(1.6);
    this.remember(this.either(), "wake");
  }

  private *bellCall(): Script {
    const { nori, miso } = this;
    this.effects = { bond: 0.035 };
    this.counters.bells++;
    this.say("The bell rang twice. They come running to each other.");
    this.g(nori, "startle");
    this.g(miso, "startle");
    nori.look = "brother";
    miso.look = "brother";
    yield* this.wait(0.4);
    const apart = dist(nori.x, nori.z, miso.x, miso.z);
    if (apart > 1.25 || nori.posture === "stand") {
      let mx = (nori.x + miso.x) / 2;
      let mz = (nori.z + miso.z) / 2;
      const offshore = inland(nori.x, nori.z) < 0.6 || inland(miso.x, miso.z) < 0.6;
      if (
        !offshore &&
        (inland(mx, mz) < 2.5 ||
          apart < 2.5 ||
          OBSTACLES.some((o) => dist(mx, mz, o.x, o.z) < o.r + 0.9))
      ) {
        mx = SPOT.bellMeet[0];
        mz = SPOT.bellMeet[1];
      }
      if (sheltered(nori.x, nori.z) && sheltered(miso.x, miso.z)) {
        mx = (nori.x + miso.x) / 2;
        mz = (nori.z + miso.z) / 2;
      }
      const ux = apart > 0.1 ? (nori.x - miso.x) / apart : -1;
      const uz = apart > 0.1 ? (nori.z - miso.z) / apart : 0;
      const a: P2 = [mx + ux * 0.36, mz + uz * 0.36];
      const b: P2 = [mx - ux * 0.36, mz - uz * 0.36];
      yield* this.par(
        this.go(nori, a, RUN_SPEED, this.facingBrother(nori, 0.25)),
        this.go(miso, b, RUN_SPEED, this.facingBrother(miso, 0.25)),
      );
    } else {
      nori.posture = "sit";
      miso.posture = "sit";
      yield* this.par(
        this.turn(nori, this.facingBrother(nori, 0.2)),
        this.turn(miso, this.facingBrother(miso, 0.2)),
      );
    }
    this.say("One for where I am. One for where you are.");
    this.g(nori, "hug");
    this.g(miso, "hug");
    nori.look = "brother";
    miso.look = "brother";
    yield* this.wait(2.8);
    this.remember(this.either(), "bell");
    this.g(nori, "none");
    this.g(miso, "giggle");
    yield* this.wait(0.9);
  }

  private *arches(): Script {
    const { nori, miso } = this;
    this.effects = { play: 0.005, bond: 0.006, energy: -0.001 };
    this.counters.lastArchDay = this.day;
    this.say("Low tide. The causeway to the two leaning arches is open.");
    yield* this.par(
      this.go(nori, CAUSEWAY[0]!, WALK_SPEED * 1.2),
      this.go(miso, [CAUSEWAY[0]![0] - 0.8, CAUSEWAY[0]![1] + 0.5], WALK_SPEED * 1.2),
    );
    this.say("Nori tests each stone. Miso jumps on each stone Nori has tested.");
    yield* this.par(
      this.go(
        nori,
        SPOT.archNori,
        WALK_SPEED * 1.45,
        () => this.headingTo(nori, ARCHES[0], ARCHES[1]) + 0.9,
      ),
      (function* (self: Simulation): Script {
        yield* self.wait(1.1);
        yield* self.go(
          miso,
          SPOT.archMiso,
          WALK_SPEED * 1.5,
          () => self.headingTo(miso, ARCHES[0], ARCHES[1]) + 1.2,
        );
      })(this),
    );
    nori.posture = "sit";
    miso.posture = "sit";
    this.lookAt(nori, ARCHES[0], ARCHES[1], 1.6);
    this.lookAt(miso, ARCHES[0], ARCHES[1], 1.6);
    this.g(miso, "point");
    this.say("Sitting under the two arches. From here you can see they do not quite touch.");
    yield* this.wait(3);
    this.g(miso, "none");
    miso.lean = -0.6;
    let sat = 0;
    while (sat < 6 && causewayOpen(this.tide + 0.03)) sat += yield;
    miso.lean = 0;
    this.remember(this.either(), "arches");
    // Only extend the visit while there is ample low-water time to return.
    if (this.tide < -0.24) {
      this.say("The outer stones lead to the old ship. Fish flicker beside its bow.");
      yield* this.par(
        this.go(nori, [WRECK_LOOKOUT[0] - 0.3, WRECK_LOOKOUT[1] + 0.25], WALK_SPEED * 1.5),
        this.go(miso, [WRECK_LOOKOUT[0] + 0.3, WRECK_LOOKOUT[1] + 0.4], WALK_SPEED * 1.5),
      );
      this.remember(this.either(), "wreck");
      this.lookAt(nori, WRECK[0], WRECK[1], 2);
      this.lookAt(miso, WRECK[0], WRECK[1], 2);
      this.g(miso, "point");
      yield* this.wait(4);
      this.g(miso, "none");
    }
    this.say("The water is coming back. Home along the stones.");
    yield* this.par(
      this.go(nori, [CAUSEWAY[0]![0] - 0.9, CAUSEWAY[0]![1] + 0.9], WALK_SPEED * 1.5),
      this.go(miso, [CAUSEWAY[0]![0] - 0.2, CAUSEWAY[0]![1] + 1.5], WALK_SPEED * 1.5),
    );
  }

  private *rest(): Script {
    const { nori, miso } = this;
    this.effects = { energy: 0.011, bond: 0.004 };
    this.say("A sit-down above the tide line to watch the water.");
    const h = Math.PI / 2 - 0.75;
    yield* this.par(
      this.go(nori, SPOT.restNori, WALK_SPEED, h + 0.15),
      this.go(miso, SPOT.restMiso, WALK_SPEED, h - 0.2),
    );
    nori.posture = "sit";
    miso.posture = "sit";
    this.say("Doing nothing for a while, on purpose, side by side.");
    this.lookAt(nori, 30, -30, 6);
    this.lookAt(miso, 30, -30, 6);
    yield* this.wait(5);
    this.g(nori, "point");
    yield* this.wait(1.8);
    this.g(nori, "none");
    miso.lean = -0.9;
    nori.lean = 0.4;
    miso.look = "brother";
    yield* this.wait(8 + this.rand() * 4);
    this.remember(this.either(), "rest");
    nori.lean = 0;
    miso.lean = 0;
  }

  /** A short spell apart: each brother potters at his own small job. */
  private *interlude(): Script {
    const { nori, miso } = this;
    this.effects = { play: 0.002 };
    type Job = { at: P2; look: P2; gesture: Gesture; text: string };
    const noriJobs: Job[] = [
      {
        at: [DRIFTWOOD[0] + 0.9, DRIFTWOOD[1] + 0.75],
        look: DRIFTWOOD,
        gesture: "dig",
        text: "Nori is squaring up the driftwood stack",
      },
      {
        at: [COLLECTOR[0] + 0.35, COLLECTOR[1] + 1.15],
        look: COLLECTOR,
        gesture: "point",
        text: "Nori is checking the water collector",
      },
      {
        at: [BELL[0] + 0.4, BELL[1] + 0.62],
        look: BELL,
        gesture: "pluck",
        text: "Nori is retying the bell rope",
      },
      {
        at: [FIRE[0] + 0.3, FIRE[1] + 1.05],
        look: FIRE,
        gesture: "warm",
        text: "Nori is feeding the fire a stick",
      },
    ];
    const misoJobs: Job[] = [
      { at: [2.3, 2.1], look: [2.9, 2.5], gesture: "dig", text: "Miso is following the red crab" },
      {
        at: [4.2, -1.2],
        look: [9, -1.5],
        gesture: "cheer",
        text: "Miso is daring the foam to catch him",
      },
      {
        at: [-2.6, -0.5],
        look: [-3.2, -0.3],
        gesture: "bend",
        text: "Miso is drawing in the sand with one claw",
      },
      {
        at: [BASKET[0] + 0.75, BASKET[1] + 0.6],
        look: BASKET,
        gesture: "bend",
        text: "Miso is counting the fruit again",
      },
    ];
    const nj = noriJobs[Math.floor(this.rand() * noriJobs.length)]!;
    let mj = misoJobs[Math.floor(this.rand() * misoJobs.length)]!;
    if (heightAt(mj.at[0], mj.at[1]) < this.tide + 0.15) mj = misoJobs[2]!;
    this.say(`${nj.text}. ${mj.text}.`);
    const job = (t: Twin, j: Job) =>
      (function* (self: Simulation): Script {
        yield* self.go(t, j.at, WALK_SPEED * 1.15, self.facing(t, j.look));
        self.g(t, j.gesture);
        self.lookAt(t, j.look[0], j.look[1], j.gesture === "pluck" ? 1.4 : 0.2);
        yield* self.wait(2.8 + self.rand() * 1.4);
        self.g(t, "none");
        t.look = "brother";
        yield* self.wait(0.5);
      })(this);
    yield* this.par(job(nori, nj), job(miso, mj));
  }
}
