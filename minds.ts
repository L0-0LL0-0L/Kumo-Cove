// A current response can cross an activity boundary. Expired decisions still leave the screen.
import { PARTS } from "./salvage";
import { parseLife, type Life } from "./life";
import type { ActivityId, TwinId } from "./types";
import type { Simulation } from "./sim";

export const choices = [
  "patch",
  "interlude",
  "explore",
  "bottle",
  "salvage",
  "treehouse",
  "duel",
  "birds",
  "plant",
  "swim",
  "toss",
  "tag",
  "comb",
  "bamboo",
  "rest",
  "fire",
  "rain",
  "sleep",
  "arches",
] as const;
type Plan = { activity: (typeof choices)[number]; leader: TwinId; nori: string; miso: string };
type Said = { who: TwinId; text: string };
type Exchange = Said & { round: number; atMs: number };
export type Snapshot = {
  observatory?: { round: number; life: Life };
  version: 1;
  serverTimeMs: number;
  startedAtMs: number;
  generatedAtMs: number;
  intervalSeconds: number;
  source: "ai" | "waiting";
  round: number;
  beats: Plan[];
  recent: Exchange[];
};
export type Line = Said & { serial: number; round: number };
const obj = (
  x: unknown,
): x is Partial<Record<keyof Snapshot | keyof Plan | keyof Exchange, unknown>> =>
  x !== null && typeof x === "object" && !Array.isArray(x);
const validId = (id: unknown): id is TwinId => id === "nori" || id === "miso";
const goodText = (s: unknown): s is string =>
  typeof s === "string" && s.length <= 80 && s.trim().length > 0;
const num = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x) && x >= 0;

// Nothing from a model gets evaluated or interpolated into markup. An invalid
// snapshot never displaces a good one. The public feed is strictly read-only.
export function parseWorld(x: unknown): Snapshot | null {
  if (
    !obj(x) ||
    x.version !== 1 ||
    !num(x.serverTimeMs) ||
    !num(x.startedAtMs) ||
    x.startedAtMs > x.serverTimeMs ||
    !num(x.intervalSeconds) ||
    x.intervalSeconds < 60 ||
    x.intervalSeconds > 3600 ||
    !num(x.round) ||
    !Number.isSafeInteger(x.round) ||
    (x.source !== "waiting" && x.source !== "ai")
  )
    return null;
  const recent: Exchange[] = Array.isArray(x.recent)
    ? x.recent
        .slice(-24)
        .flatMap((line) =>
          obj(line) && validId(line.who) && goodText(line.text) && num(line.round) && num(line.atMs)
            ? [{ who: line.who, text: line.text, round: line.round, atMs: line.atMs }]
            : [],
        )
    : [];
  const out: Snapshot = {
    version: 1,
    serverTimeMs: x.serverTimeMs,
    startedAtMs: x.startedAtMs,
    generatedAtMs: 0,
    intervalSeconds: x.intervalSeconds,
    source: x.source,
    round: x.round,
    beats: [],
    recent,
  };
  const shared = x.observatory;
  if (
    obj(shared) &&
    num(shared.round) &&
    shared.round > 0 &&
    Number.isSafeInteger(shared.round) &&
    shared.round <= out.round &&
    "life" in shared
  ) {
    const life = parseLife(shared.life);
    if (life) out.observatory = { life, round: shared.round };
  }
  if (x.source === "waiting") return out;
  if (
    !num(x.generatedAtMs) ||
    x.generatedAtMs > x.serverTimeMs + 1000 ||
    x.generatedAtMs < x.startedAtMs ||
    !x.round ||
    !Array.isArray(x.beats) ||
    x.beats.length !== (x.intervalSeconds === 60 ? 1 : 5)
  )
    return null;
  out.generatedAtMs = x.generatedAtMs;
  for (const b of x.beats) {
    if (
      !obj(b) ||
      !validId(b.leader) ||
      !choices.some((k) => k === b.activity) ||
      !goodText(b.nori) ||
      !goodText(b.miso)
    )
      return null;
    out.beats.push({
      leader: b.leader,
      activity: b.activity as Plan["activity"],
      nori: b.nori.trim(),
      miso: b.miso.trim(),
    });
  }
  return out;
}

type Pair = [TwinId, string, string];
const island: Record<ActivityId, Pair[]> = {
  explore: [
    [
      "miso",
      "The other side of the island smells different.",
      "It’s the same sea. Just a different wind.",
    ],
    ["nori", "I’ll mark our way back with little stones.", "I’ll mark it with big ones!"],
  ],
  bottle: [
    ["nori", "Something green is bobbing in the waves.", "There’s paper inside! Look!"],
    ["miso", "Do you think the sea can read?", "I think it’s very good at delivering letters."],
  ],
  salvage: [
    ["miso", "Can we take the bell with us?", "Of course. How else will you call me home?"],
    ["nori", "I’ve drawn two bunks in the cabin.", "Leave a little room for the orange!"],
    ["miso", "Which way will we sail first?", "We’ll pick a star together."],
  ],
  treehouse: [
    ["miso", "Think we can see tomorrow from our tree?", "Just the sea. Shall we look anyway?"],
    ["nori", "I saved the side with the best view for you.", "That’s the side next to you."],
    ["miso", "We should give our tree a name.", "The Quiet Branch. Let’s try it out."],
  ],
  duel: [
    ["miso", "Two sticks, two captains. Ready?", "Only if we bow first, Captain."],
    ["nori", "Remember the sound of our bell?", "One tap for me. One for you!"],
    ["miso", "Can I be the captain this time?", "We both can. It’s a very big sea."],
  ],
  birds: [
    ["miso", "Nori, quick! Three little bits of sky!", "Slow paws. Let them land first."],
    ["nori", "That little blue one keeps looking back.", "She wants us to play chase!"],
    ["miso", "I bet I can outrun the tiny one.", "Until she remembers she has wings."],
  ],
  patch: [
    ["nori", "Can you hold that end for seven seconds?", "I can do eight if you ask nicely!"],
    ["miso", "My knot looks like a crab.", "Good. Crabs are hard to shake loose."],
  ],
  plant: [
    ["miso", "What shall we call our first little tree?", "Breakfast. In a year or two."],
    ["nori", "Just a sip. We need some too.", "A sip for each of its ears."],
  ],
  swim: [
    [
      "miso",
      "Nori! Can you hear me with your ears under?",
      "One ear’s listening. The other’s full of sea.",
    ],
    [
      "nori",
      "Stay this side of the white water, all right?",
      "Aye, Captain. Race you to that tiny wave!",
    ],
    ["miso", "I think my toes just made a friend.", "If it has pincers, give it a little room."],
  ],
  toss: [
    ["miso", "How high do you think the sun can bounce?", "Let’s try the orange first."],
    ["nori", "Remember the rule about our last orange?", "If it rolls away, we both run!"],
    ["miso", "Catch it with one paw this time!", "Only if you throw it with both."],
  ],
  rain: [
    ["nori", "Can you count the leaks on your side?", "Two. Three if we count my nose."],
    ["miso", "Our roof knows a song!", "I know. I tied that loose bit just for you."],
    ["nori", "Slide your mat over here.", "Can I have the dry bit under your arm?"],
  ],
  bell: [
    ["nori", "I heard two taps. Where are you?", "Right here. Listen. Two taps back."],
    [
      "miso",
      "Do you think they can hear us out there?",
      "I don’t know. I’ll always answer, though.",
    ],
  ],
  tag: [
    ["miso", "Last one to the palm is a boiled clam!", "Which palm? Miso, you have to say which!"],
    [
      "nori",
      "You said you’d give me seven seconds.",
      "You had seven whole minutes before I was born!",
    ],
  ],
  comb: [
    [
      "miso",
      "This shell’s got the whole ocean in it.",
      "Keep it. We’ll listen when the wind stops.",
    ],
    ["nori", "Look for a pink one. About this big.", "For the hole in our bell? Or for me?"],
  ],
  bamboo: [
    ["nori", "I saved you the bit with the sweet middle.", "So we’ll bite it from opposite ends."],
    ["miso", "Let’s eat up in the tallest tree!", "Or down here, where the bowls stay put."],
  ],
  rest: [
    ["miso", "Will you wake me if a boat comes?", "I’ll wake you for the first little white sail."],
    ["nori", "Move your elbow just a little?", "It’s not my elbow. You’re hugging a coconut."],
  ],
  fire: [
    ["nori", "We’ve enough dry wood for the night.", "Then use one stick to draw me a dragon."],
    ["miso", "Does home have to be where you were born?", "I think it can be where your bowl is."],
  ],
  sleep: [["nori", "I’ll take the draughty side.", "I’ll take the side next to you."]],
  arches: [
    ["miso", "The echo sounds exactly like me!", "Seven of you. I’d better make more supper."],
    [
      "nori",
      "See that wet line? We’ll leave before the tide gets there.",
      "Just one more echo. I want to say goodbye.",
    ],
  ],
  interlude: [["miso", "Which one of us named this island?", "You did. I wrote it down."]],
};

export class Conversation {
  private snapshot: Snapshot | null = null;
  private received = 0;
  private sent = "";
  private said = "";
  private activity: ActivityId | null = null;
  private changed = 0;
  private due = 0;
  private until = 0;
  private follow: Said | null = null;
  private followRound = 0;
  private sequence = 0;
  private counters = new Map<ActivityId, number>();
  private lastGood = 0;
  private subscribed = false;
  private lastSnapshotRound = 0;
  history: Line[] = [];
  current: Line | null = null;
  round = 0;
  status = "Island stories · Offline";
  constructor(public sim: Simulation) {}
  accept(data: unknown, now = Date.now()) {
    const snap = parseWorld(data);
    if (!snap || snap.serverTimeMs < this.lastGood || snap.round < this.lastSnapshotRound)
      return false;
    if (
      snap.source === "ai" &&
      snap.observatory &&
      snap.observatory.round > (this.snapshot?.observatory?.round ?? 0) &&
      snap.serverTimeMs - snap.generatedAtMs < snap.intervalSeconds * 1000
    ) {
      this.sim.life.camp = { ...snap.observatory.life.camp };
      this.sim.receiveYard(snap.observatory.life.yard);
      this.sim.receiveTreehouse(snap.observatory.life.treehouse);
      this.sim.receiveDiscoveries(snap.observatory.life.finds);
      for (const who of ["nori", "miso"] as const) {
        const fresh = snap.observatory.life[who].mind,
          local = this.sim.life[who].mind;
        if (local.decisions < 10 && fresh.decisions > local.decisions && !this.sim.manualGame) {
          this.sim.life[who].mind = { ...fresh };
        }
      }
    }
    this.lastGood = snap.serverTimeMs;
    this.lastSnapshotRound = snap.round;
    this.snapshot = snap;
    this.received = now;
    if (snap.source === "ai") this.sim.synchronise((snap.serverTimeMs - snap.startedAtMs) / 1000);
    return true;
  }
  get observatory() {
    return this.snapshot?.observatory;
  }
  get archive() {
    return (this.snapshot?.recent ?? []).filter((x) => x.round <= this.lastSnapshotRound);
  }
  private active(now: number) {
    const w = this.snapshot;
    if (!w || w.source !== "ai") return null;
    const age = Math.max(
      0,
      (w.serverTimeMs + Math.max(0, now - this.received) - w.generatedAtMs) / 1000,
    );
    const seconds = w.intervalSeconds / w.beats.length,
      index = Math.floor(age / seconds);
    if (index >= w.beats.length) return null;
    return {
      plan: w.beats[index]!,
      key: w.round + "/" + index,
      round: w.round,
      ttl: (index + 1) * seconds - age,
    };
  }
  private clear() {
    this.current = null;
    this.follow = null;
    this.sim.speaking = null;
    this.until = 0;
  }
  private speak(s: Said, round: number) {
    this.current = { ...s, round, serial: ++this.sequence };
    this.sim.speaking = s.who;
    this.until = this.sim.elapsed + Math.min(8, Math.max(3.15, 1.23 + s.text.length * 0.06));
    this.history.unshift(this.current);
    if (this.history.length > 30) this.history.pop();
  }
  private start([who, opening, reply]: Pair, round: number) {
    this.speak({ who, text: opening }, round);
    this.follow = { who: who === "nori" ? "miso" : "nori", text: reply };
    this.followRound = round;
  }
  tick(now = Date.now()) {
    const sim = this.sim,
      t = sim.elapsed,
      act = sim.activity,
      a = this.active(now);
    if (a && a.key !== this.sent) {
      this.sent = a.key;
      sim.plan(a.plan.activity, a.ttl, a.key, a.plan.leader);
      if (!this.round) this.clear();
    }
    if (!a && this.round) {
      this.clear();
      sim.cancelPlan();
      this.due = t + 1;
    }
    this.round = a?.round ?? 0;
    this.status = a
      ? "OpenAI · Round " + a.round
      : this.subscribed
        ? "Island stories · Local"
        : "Island stories · Offline";
    if (act !== this.activity) {
      // Let the answer finish if the outing changes during this exchange.
      if (!a || this.said !== a.key || this.followRound !== a.round || sim.manualGame) this.clear();
      this.changed = t;
      this.activity = act;
      this.due = t + (act === "swim" ? 7.15 : act === "bell" ? 0.85 : 1.35);
    }
    if (sim.perch === "quiet" || sim.perch === "down") {
      this.clear();
      this.due = t + 2;
      return;
    }
    if (sim.twins.some((v) => v.posture === "curl") || (act === "swim" && sim.goingHome)) {
      this.clear();
      return;
    }
    if (this.current && t >= this.until) {
      this.current = null;
      sim.speaking = null;
    }
    if (this.current) return;
    if (this.follow) {
      if (t >= this.until + 0.33) {
        this.speak(this.follow, this.followRound);
        this.follow = null;
        this.due = t + 22;
      }
      return;
    }
    // A local visit can take place between two hosted choices.
    if (a && !sim.manualGame) {
      if (
        sim.activeDecision === a.key &&
        this.said !== a.key &&
        t - this.changed > 0.42 &&
        a.ttl > 1
      ) {
        this.said = a.key;
        const b = a.plan;
        this.start([b.leader, b[b.leader], b[b.leader === "miso" ? "nori" : "miso"]], a.round);
      }
      return;
    }
    if (t < this.due || act === "interlude" || act === "sleep") return;
    if (act === "birds" && (!sim.flock.visible || sim.flock.age < 0.7 || sim.flock.departing))
      return;
    // An invitation or an offline trip uses the real find in their paws.
    // Hosted replies above always keep the words the brothers chose.
    if (act === "salvage" && sim.haul.find) {
      const h = sim.haul;
      if (h.phase === "search" || h.phase === "inspect") return;
      if (h.phase === "lift" || h.phase === "carry") {
        const [part, idea] = PARTS[sim.haul.find.part]!;
        const action = idea.charAt(0).toLowerCase() + idea.slice(1);
        this.start(
          h.carrier === "nori"
            ? [
                "miso",
                "What’s the " + part.toLowerCase() + " for, Nori?",
                "I think we could " + action,
              ]
            : [
                "nori",
                "Do we have a use for the " + part.toLowerCase() + "?",
                "We could " + action.slice(0, -1) + "!",
              ],
          0,
        );
        return;
      }
    }
    const pairs = island[act],
      n = this.counters.get(act) ?? 0;
    this.counters.set(act, n + 1);
    this.start(pairs[n % pairs.length]!, 0);
  }
  connect() {
    if (!/^https?:$/.test(location.protocol) || this.subscribed) return;
    this.subscribed = true;
    let busy = false;
    const poll = async () => {
      if (document.hidden || busy) return;
      busy = true;
      const stop = new AbortController();
      const timer = window.setTimeout(() => stop.abort(), 7500);
      try {
        const r = await fetch("/api/bellwake", {
          cache: "no-store",
          credentials: "omit",
          redirect: "error",
          signal: stop.signal,
          headers: { Accept: "application/json" },
        });
        if (!r.ok || !r.headers.get("content-type")?.includes("application/json")) return;
        const data = await r.text();
        if (data.length <= 65536) this.accept(JSON.parse(data));
      } catch {
        /* The local island remains playable during a lost connection. */
      } finally {
        window.clearTimeout(timer);
        busy = false;
      }
    };
    document.addEventListener("visibilitychange", poll);
    const cadence = window.setInterval(poll, 10000);
    void poll();
    return () => {
      document.removeEventListener("visibilitychange", poll);
      window.clearInterval(cadence);
      this.subscribed = false;
    };
  }
}
