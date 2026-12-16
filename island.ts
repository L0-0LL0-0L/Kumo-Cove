// Manual invitations affect this device. They never schedule a paid turn.
/** Ties the simulation, renderer, sound and local save together, and exposes a small store for the HUD. */
import { YARD } from "./world";
import { mapPoint } from "./exploration";
import type { P2 } from "./mathx";
import type { Invitation } from "./types";
import { TIME_PRESETS, type TimePreset } from "./clock";
import { loadSave, writeSave } from "./persist";
import { Simulation } from "./sim";
import type { ActivityId, Memory, Needs, TwinId } from "./types";
import type { WeatherChoice, WeatherKind } from "./weather";

import { Ambience } from "./audio";
import { Engine, type Quality } from "./engine";

export interface HudState {
  hour: number;
  day: number;
  weather: WeatherKind;
  weatherChoice: WeatherChoice;
  timeChoice: TimePreset | null;
  sentence: string;
  activity: ActivityId;
  needs: Record<TwinId, Needs>;
  memories: readonly Memory[];
  sound: boolean;
  overview: boolean;
  webgl: boolean;
  reaction: Record<TwinId, boolean>;
}

declare global {
  interface Window {
    __island?: Island;
  }
}

import { Conversation } from "./minds";
export class Island {
  readonly talk: Conversation;
  private disconnect: (() => void) | undefined;
  private waitingSun = false;
  private playAfterSun: Invitation | null = null;
  private placeAfterSun: P2 | undefined;
  private leftAt = 0;
  readAloud = false;

  readonly sim: Simulation;
  readonly ambience = new Ambience();
  engine: Engine | null = null;
  private listeners = new Set<() => void>();
  private state: HudState;
  private raf = 0;
  private timer = 0;
  private last = 0;
  private sinceEmit = 0;
  private sinceSave = 0;
  private memoryStamp = "";
  private memoryCopy: readonly Memory[] = [];
  private running = false;
  private webgl = true;
  private reduced: MediaQueryList;
  private onVisibility = () => {
    if (document.hidden) {
      this.leftAt = Date.now();
      this.save();
      if (this.readAloud) window.speechSynthesis?.cancel();
    } else {
      if (this.leftAt) this.sim.catchUp(Math.max(0, Date.now() - this.leftAt) / 1000);
      this.leftAt = 0;
      this.last = 0;
    }
  };
  private onHide = () => this.save();
  private onReduced = () => this.engine?.setReducedMotion(this.reduced.matches);

  constructor() {
    this.sim = new Simulation({ seed: (Date.now() & 0xffff) + 17 });
    this.talk = new Conversation(this.sim);
    let save: ReturnType<typeof loadSave> = null;
    try {
      save = loadSave(window.localStorage);
    } catch {
      // With device storage disabled, the shared island can still supply its inventory.
    }
    if (save) this.sim.restore(save);
    const params = new URLSearchParams(window.location.search);
    const time = params.get("time");
    if (time && time in TIME_PRESETS) this.sim.setTime(time as TimePreset);
    const weather = params.get("weather");
    if (weather === "clear" || weather === "breezy" || weather === "rain")
      this.sim.setWeather(weather);
    this.reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    this.state = this.read();
    if (params.get("yard") === "1") this.play("salvage", YARD);
    else if (params.get("salvage") === "1") this.play("salvage");
    else if (params.get("treehouse") === "1") this.play("treehouse");
    else if (params.get("swim") === "1") this.swim(!this.sim.safeToSwim);
    else if (params.get("explore") === "1") this.play("explore");
    else if (params.get("bottle") === "1") this.play("bottle");
    else if (params.get("duel") === "1") this.play("duel");
    else if (params.get("birds") === "1") this.play("birds");
    if (import.meta.env.DEV) window.__island = this;
  }

  /** Create the renderer inside a container. Returns false when WebGL is unavailable. */
  mount(container: HTMLElement): boolean {
    const q = new URLSearchParams(window.location.search).get("quality");
    const quality: Quality = q === "high" || q === "low" ? q : "auto";
    try {
      if (!Engine.supported()) throw new Error("WebGL2 unavailable");
      this.engine = new Engine({
        container,
        sim: this.sim,
        ambience: this.ambience,
        quality,
        reducedMotion: this.reduced.matches,
      });
      this.webgl = true;
    } catch (err) {
      console.warn("Bellwake Island: falling back to the illustrated view.", err);
      this.engine = null;
      this.webgl = false;
    }
    this.reduced.addEventListener("change", this.onReduced);
    document.addEventListener("visibilitychange", this.onVisibility);
    window.addEventListener("pagehide", this.onHide);
    this.disconnect = this.talk.connect();
    this.running = true;
    if (this.engine) {
      this.raf = requestAnimationFrame(this.tick);
    } else {
      this.timer = window.setInterval(() => this.advance(0.1), 100);
    }
    this.emit();
    return this.webgl;
  }

  private tick = (now: number): void => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.tick);
    const gap = this.last ? (now - this.last) / 1000 : 0.016;
    this.last = now;
    if (gap > 3) this.sim.catchUp(gap);
    this.advance(gap > 3 ? 0.02 : Math.max(0.001, Math.min(gap, 0.65)));
  };

  private advance(dt: number): void {
    if (document.hidden) return;
    if (this.playAfterSun) {
      if (
        this.sim.weatherChoice !== "clear" ||
        (this.playAfterSun !== "treehouse" && this.sim.timeChoice !== "noon")
      )
        this.playAfterSun = null;
      else if (this.playAfterSun === "treehouse" ? this.sim.dryTree : this.sim.playWeather) {
        this.sim.requestGame(this.playAfterSun, this.placeAfterSun);
        this.playAfterSun = null;
      }
    }
    if (this.waitingSun) {
      if (this.sim.weatherChoice !== "clear" || this.sim.timeChoice !== "noon")
        this.waitingSun = false;
      else if (this.sim.safeToSwim) {
        this.waitingSun = false;
        this.sim.requestSwim();
      }
    }
    this.talk.tick();
    for (let left = dt; left > 0.000001; left -= 1 / 40) this.sim.step(Math.min(left, 1 / 40));
    this.talk.tick();
    if (
      this.sim.events.some(
        (e) =>
          e.type === "discovery" ||
          (e.type === "memory" && (this.sim.perch !== "off" || this.sim.haul.phase !== "off")),
      )
    )
      this.save();
    this.engine?.frame(dt);
    if (!this.engine) this.sim.events.length = 0;
    this.sinceEmit += dt;
    this.sinceSave += dt;
    if (this.sinceEmit > 0.25) {
      this.sinceEmit = 0;
      this.emit();
    }
    if (this.sinceSave > 4) {
      this.sinceSave = 0;
      this.save();
    }
  }

  /** Dev and test helper: run the simulation forward without waiting. */
  fast(seconds: number): void {
    for (let t = 0; t < seconds; t += 1 / 30) this.sim.step(1 / 30);
    this.emit();
  }

  private save(): void {
    try {
      writeSave(window.localStorage, this.sim.serialize());
    } catch {
      // A blocked storage getter leaves this visit's journal in memory.
    }
  }

  private read(): HudState {
    const s = this.sim;
    const last = s.memories[s.memories.length - 1];
    const stamp = `${s.memories.length}:${last?.id ?? 0}`;
    if (stamp !== this.memoryStamp) {
      this.memoryStamp = stamp;
      this.memoryCopy = s.memories.slice();
    }
    return {
      hour: s.hour,
      day: s.day,
      weather: s.weatherKind,
      weatherChoice: s.weatherChoice,
      timeChoice: s.timeChoice,
      sentence: s.sentence,
      activity: s.activity,
      needs: { nori: { ...s.nori.needs }, miso: { ...s.miso.needs } },
      memories: this.memoryCopy,
      sound: this.ambience.enabled,
      overview: this.engine?.rig.overview ?? false,
      webgl: this.webgl,
      reaction: { nori: s.nori.reaction !== "none", miso: s.miso.reaction !== "none" },
    };
  }

  private emit(): void {
    this.state = this.read();
    for (const l of this.listeners) l();
  }

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getState = (): HudState => this.state;

  // --- actions the HUD calls ---------------------------------------------
  wear(who: TwinId, id: number) {
    const f = this.sim.life.finds;
    if (id !== -1 && !f.charms.includes(id)) return;
    f.worn[who] = id;
    this.save();
    this.emit();
  }
  play(id: Invitation, point?: P2) {
    this.placeAfterSun = point ? mapPoint(...point) : undefined;
    this.waitingSun = false;
    this.playAfterSun = null;
    if (id === "treehouse" ? this.sim.dryTree || this.sim.perch !== "off" : this.sim.playWeather)
      this.sim.requestGame(id, this.placeAfterSun);
    else {
      this.sim.setWeather("clear");
      if (id !== "treehouse") this.sim.setTime("noon");
      this.playAfterSun = id;
    }
    this.recenter();
  }
  swim(sun = false) {
    this.playAfterSun = null;
    if (sun) {
      this.sim.setWeather("clear");
      this.sim.setTime("noon");
      this.waitingSun = true;
      this.recenter();
      return "swim";
    }
    const result = this.sim.requestSwim();
    if (result === "swim") this.recenter();
    return result;
  }
  setWeather(choice: WeatherChoice): void {
    this.sim.setWeather(choice);
    this.emit();
  }
  setTime(choice: TimePreset | null): void {
    this.sim.setTime(choice);
    this.emit();
  }
  resumeNatural(): void {
    this.sim.resumeNatural();
    this.emit();
  }
  toggleSound(): void {
    void this.ambience.setEnabled(!this.ambience.enabled);
    this.emit();
  }
  recenter(): void {
    this.engine?.rig.reset();
    this.emit();
  }
  toggleOverview(): void {
    if (this.engine) this.engine.rig.overview = !this.engine.rig.overview;
    this.emit();
  }
  /** Tell the camera how much of the screen open panels cover. */
  setInsets(right: number, bottom: number): void {
    if (!this.engine) return;
    this.engine.rig.insetRight = right;
    this.engine.rig.insetBottom = bottom;
  }
  poke(id: TwinId): void {
    this.sim.poke(id);
    this.emit();
  }
  ringBell(): void {
    this.sim.tapBell();
    this.emit();
  }

  dispose(): void {
    this.running = false;
    this.disconnect?.();
    if (this.readAloud) window.speechSynthesis?.cancel();
    cancelAnimationFrame(this.raf);
    window.clearInterval(this.timer);
    this.save();
    this.reduced.removeEventListener("change", this.onReduced);
    document.removeEventListener("visibilitychange", this.onVisibility);
    window.removeEventListener("pagehide", this.onHide);
    this.engine?.dispose();
    this.engine = null;
    this.ambience.dispose();
    this.listeners.clear();
    if (window.__island === this) delete window.__island;
  }
}
