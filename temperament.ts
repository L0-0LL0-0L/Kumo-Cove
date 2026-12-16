// The wish for company changes more quickly than the brothers’ bond.
/** An individual perception and action policy. The model suggests plans, this
 * policy responds to events between hosted turns, including without a network. */
import { clamp, damp, dist } from "./mathx";
import { YARD, BAMBOO, FIRE, ISLAND_CENTER, heightAt, inland, sheltered } from "./world";
import type { TwinId, ActivityId, Twin } from "./types";
export const moods = [
  "Watchful",
  "Curious",
  "Playful",
  "Delighted",
  "Content",
  "Drowsy",
  "Lonely",
  "Hungry",
  "Uneasy",
  "Cosy",
] as const;
const zones = [
  "beach",
  "surf",
  "tent",
  "campfire",
  "bamboo grove",
  "reef",
  "ridge",
  "western shore",
  "Someday Yard",
  "treehouse",
  "palm forest",
  "northern coast",
  "southern coast",
] as const;
export const wants = [
  "fire",
  "sleep",
  "bamboo",
  "rest",
  "birds",
  "tag",
  "salvage",
  "treehouse",
  "duel",
  "toss",
  "bottle",
  "explore",
  "swim",
  "rain",
  "comb",
  "plant",
  "patch",
  "arches",
  "interlude",
] as const;
type Mood = (typeof moods)[number];
type Place = (typeof zones)[number];
export type Want = (typeof wants)[number];
export type Mind = {
  mood: Mood;
  company: number;
  confidence: number;
  delight: number;
  separation: number;
  zone: Place;
  wish: Want;
  decisions: number;
};
export const freshMind = (who: TwinId): Mind => ({
  mood: who === "nori" ? "Watchful" : "Curious",
  company: who === "nori" ? 0.77 : 0.63,
  confidence: who === "nori" ? 0.49 : 0.67,
  delight: 0.44,
  separation: 0,
  zone: "beach",
  wish: who === "nori" ? "comb" : "tag",
  decisions: 0,
});
export function readMind(input: unknown, id: TwinId): Mind | null {
  if (input === undefined) return freshMind(id);
  const m = input as Mind;
  if (
    !m ||
    !moods.includes(m.mood) ||
    !zones.includes(m.zone) ||
    !wants.includes(m.wish) ||
    !Number.isSafeInteger(m.decisions) ||
    m.decisions < 0 ||
    ![m.company, m.confidence, m.delight].every((x) => Number.isFinite(x) && x >= 0 && x <= 1) ||
    !Number.isFinite(m.separation) ||
    m.separation < 0 ||
    m.separation > 200
  )
    return null;
  const { mood, company, confidence, delight, separation, zone, wish, decisions } = m;
  return { mood, company, confidence, delight, separation, zone, wish, decisions };
}
export function surroundings(t: Twin): Place {
  const { x, z } = t;
  if (sheltered(x, z)) return "tent";
  if (dist(x, z, ...YARD) < 2.48) return "Someday Yard";
  if (x > 9) return "reef";
  if (dist(x, z, ...FIRE) < 2.48) return "campfire";
  if (dist(x, z, ...BAMBOO) < 3.1) return "bamboo grove";
  if (heightAt(x, z) > 4.3) return "ridge";
  if (inland(x, z) < 8) {
    if (x < ISLAND_CENTER[0] - 8) return "western shore";
    if (z < -12) return "northern coast";
    if (z > 8) return "southern coast";
    if (x > 3.2) return "surf";
  }
  if (x < -6.5 || z < -10.5 || z > 6) return "palm forest";
  return "beach";
}
export const radius = (m: Mind) =>
  clamp(
    1.65 + (1 - m.company) * 5.1 + m.confidence * 0.61 - (m.mood === "Uneasy" ? 0.7 : 0),
    1.2,
    6.8,
  );
export function sense(
  m: Mind,
  t: Twin,
  other: Twin,
  rain: number,
  hour: number,
  activity: ActivityId,
  dt: number,
) {
  const n = t.needs,
    big = t.id === "nori",
    d = dist(t.x, t.z, other.x, other.z);
  const close = d < 1.95,
    far = d > radius(m);
  const risk = rain > 0.23 || hour > 19.6 || hour < 5.65 || n.warmth < 0.32;
  const play = ["tag", "duel", "birds", "toss", "swim"].includes(activity);
  const wasAlone = m.separation;
  const settled = t.gesture === "horizon";
  m.zone = settled || t.gesture === "join" || t.gesture === "climb" ? "treehouse" : surroundings(t);
  m.separation = d;
  const lonely = far && !play && t.posture !== "curl" && activity !== "arches";
  const safeWork = !risk && n.energy > 0.35 && n.hunger > 0.31;
  const joyTarget = clamp(
    0.21 +
      0.17 * n.energy +
      0.23 * n.play +
      (close ? 0.18 : 0) +
      (play ? 0.19 : 0) +
      (t.reaction !== "none" ? 0.19 : 0) -
      (lonely ? 0.33 : 0) -
      (risk ? 0.22 : 0),
  );
  m.delight = damp(m.delight, joyTarget, 0.125, dt);
  m.mood =
    t.posture === "curl" || n.energy < 0.23
      ? "Drowsy"
      : settled && close
        ? big
          ? "Content"
          : "Cosy"
        : n.hunger < 0.225
          ? "Hungry"
          : lonely
            ? "Lonely"
            : risk && m.zone !== "tent"
              ? "Uneasy"
              : m.zone === "tent" || (m.zone === "campfire" && close)
                ? "Cosy"
                : m.delight > 0.805 || t.reaction !== "none"
                  ? "Delighted"
                  : play
                    ? big && n.play > 0.65
                      ? "Content"
                      : "Playful"
                    : big
                      ? activity === "explore" || activity === "bottle" || m.zone === "surf"
                        ? "Curious"
                        : "Watchful"
                      : activity === "rest" || n.energy < 0.42
                        ? "Content"
                        : m.zone === "beach" && n.play < 0.48
                          ? "Playful"
                          : "Curious";
  const adventurous = m.mood === "Curious" || m.mood === "Playful";
  const reunited = wasAlone > radius(m) && close;
  // Gradually grow more comfortable ranging out on successful solo trips.
  // Anxiety and separation increase the desire for company independently of affection.
  const solo = safeWork && !close && activity === "interlude" && !lonely;
  const target = clamp(
    (big ? 0.745 : 0.635) +
      0.23 * (0.55 - m.confidence) +
      (risk ? 0.24 : 0) +
      (lonely ? 0.32 : 0) +
      (n.energy < 0.24 ? 0.12 : 0) +
      (m.mood === "Cosy" ? 0.11 : 0) -
      (adventurous ? 0.1 : 0) -
      (solo ? 0.17 : 0) -
      (m.delight > 0.77 ? 0.06 : 0),
    0.34,
    0.97,
  );
  m.company = clamp(
    damp(m.company, target, lonely ? 0.102 : risk ? 0.051 : 0.021, dt) + (reunited ? 0.017 : 0),
    0.32,
    0.98,
  );
  const aim = clamp(
    (big ? 0.51 : 0.67) +
      (solo ? 0.24 : 0) +
      (m.delight - 0.5) * 0.35 -
      (risk ? 0.24 : 0) -
      (lonely ? 0.11 : 0),
    0.16,
    0.96,
  );
  m.confidence = damp(m.confidence, aim, solo ? 0.054 : 0.01, dt);
  m.decisions++;
}
export interface Situation {
  day: number;
  hour: number;
  rain: number;
  beach: boolean;
  swim: boolean;
  arches: boolean;
  birds: boolean;
  salvage?: boolean;
  loft?: "build" | "rest" | undefined;
  duel: boolean;
  bottle: boolean;
  explore: boolean;
  tag: boolean;
  independent: boolean;
  needsFibre: boolean;
  project: "patch" | "plant" | null;
  last: readonly ActivityId[];
  dream: string | undefined;
}
export type Scores = Partial<Record<Want, number>>;
export function consider(m: Mind, t: Twin, s: Situation, curiosity: number, care: number): Scores {
  const v: Scores = {},
    n = t.needs,
    big = t.id === "nori",
    bold = m.confidence + curiosity / 150;
  const playful = m.mood === "Playful" || m.mood === "Delighted",
    fun = (1 - n.play) * 0.65 + (playful ? 0.24 : 0);
  const shore = m.zone === "surf" || m.zone === "beach";
  const atCamp = m.zone === "tent" || m.zone === "campfire" || m.zone === "bamboo grove";
  const open = s.beach && n.energy > 0.25 && n.hunger > 0.25 && n.warmth > 0.25;
  if (s.rain > 0.32) v.rain = 12;
  else if (s.hour < 5.4 || s.hour >= 20.6)
    v[n.warmth < 0.3 && s.last.at(-1) !== "fire" ? "fire" : "sleep"] = 12;
  else {
    v.bamboo =
      2.65 * (1 - n.hunger) + (n.hunger < 0.3 ? 3 : 0) + (m.zone === "bamboo grove" ? 0.38 : 0);
    v.rest = 2.33 * (1 - n.energy) + (n.energy < 0.23 ? 3.7 : 0);
    v.fire =
      2.2 * (1 - n.warmth) +
      (n.warmth < 0.3 ? 4 : 0) +
      (s.hour >= 17.7 && s.hour < 19.6 && !s.last.includes("fire") ? 4 : 0);
    v.toss = 0.96 + fun + m.company * 0.34;
    v.tag = 1.04 + fun + (big ? 0 : 0.29) + (open && s.tag ? 3.68 : 0);
    v.comb =
      1.09 + care / 146 + (shore ? 0.38 : 0) + (big ? 0.21 : 0) + (s.needsFibre && open ? 1.6 : 0);
    if (s.arches && open) v.arches = 1.84 + bold * 0.51;
    if (s.project && open) v[s.project] = 2.55 + care / 105 + (atCamp ? 0.25 : 0);
    if (s.swim && open) v.swim = 2.68 + bold * 0.52 + (shore ? 0.45 : 0);
    if (s.birds && open) v.birds = 2.54 + bold * 0.42 + fun + (shore ? 0.52 : 0);
    if (s.salvage && open)
      v.salvage =
        2.86 +
        (big ? care : curiosity) / 102 +
        (shore ? 0.4 : 0) +
        (m.mood === "Curious" ? 0.46 : 0);
    if (s.loft && n.hunger > 0.21 && n.energy > 0.16 && n.warmth > 0.21) {
      const comfort = m.company + (m.mood === "Uneasy" || m.mood === "Lonely" ? 0.85 : 0);
      v.treehouse =
        s.loft === "build"
          ? 5.8 + (big ? care : curiosity) / 100 + comfort / 2
          : 1.62 + comfort + (1 - n.energy) * 1.6 + (s.hour >= 17.3 ? 1.8 : 0);
    }
    if (s.duel && open) v.duel = 2.6 + fun + care / 130 + (atCamp ? 0.56 : 0);
    if (s.bottle && open) v.bottle = 2.76 + (shore ? 0.42 : 0) + (big ? 0.37 : 0);
    if (s.explore && open) v.explore = 2.97 + bold * 0.64 + (m.mood === "Curious" ? 0.33 : 0);
    if (s.independent && open)
      v.interlude =
        1.94 +
        bold * 0.5 +
        (1 - m.company) * 1.84 +
        (m.separation < 2 && m.delight > 0.6 ? 0.36 : 0) +
        (atCamp ? 0.18 : 0);
  }
  let max = -Infinity;
  for (const k of Object.keys(v) as Want[]) {
    const prior = s.last.lastIndexOf(k);
    const repeat =
      prior < 0
        ? 0
        : s.last.length - 1 === prior
          ? 1.53
          : s.last.length - 2 === prior
            ? 0.77
            : 0.27;
    // A slight individual preference changes slowly, independently of the other brother.
    const value =
      v[k]! -
      (v[k]! >= 10 ? 0 : repeat) +
      (k === s.dream ? 0.48 : 0) +
      0.16 * Math.sin(m.decisions * 0.065 + k.charCodeAt(0) + (big ? 2 : 0));
    v[k] = value;
    if (value > max) {
      m.wish = k;
      max = value;
    }
  }
  return v;
}
export function decide(a: Mind, b: Mind, left: Scores, right: Scores) {
  let best = -Infinity,
    action: Want = a.wish,
    leader: TwinId = "nori";
  const candidates = new Set([...Object.keys(left), ...Object.keys(right)] as Want[]);
  for (const k of candidates) {
    const l = left[k] ?? -1,
      r = right[k] ?? -1;
    const weight = 0.23 * (a.company + b.company);
    const value =
      (1 - weight) * Math.max(l, r) +
      weight * Math.min(l, r) +
      (a.wish === k && b.wish === k ? 0.23 : 0);
    if (value > best) {
      best = value;
      action = k;
      leader = l > r ? "nori" : "miso";
    }
  }
  return { action, leader };
}
