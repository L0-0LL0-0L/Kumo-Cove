// Each forecast samples the centre of its activity window on the island clock.
/** Shared island time, tide, weather forecast and needs for the brothers. Pure. */
import { tideAt, causewayOpen as routeOpen } from "./world";
import { dayOf, formatHour, hourOf, isDusk, isNight } from "./clock";
import { weatherAt, type WeatherKind } from "./weather";
import { beatsForInterval, type Activity, type Beat } from "./contract";

/** Shared island seconds: (serverTimeMs - startedAtMs) / 1000, starting at 10:30 on a 720 s day. */
export const worldSeconds = (nowMs: number, startedAtMs: number): number =>
  (nowMs - startedAtMs) / 1000;

/** -1 at low tide (02:00 and 14:00), +1 at high tide (08:00 and 20:00). */
export const tideLevel = (hour: number): number => -Math.cos(((hour - 2) / 12) * 2 * Math.PI);
export const causewayOpen = (hour: number): boolean => routeOpen(tideAt(hour) + 0.035);

export interface Moment {
  day: number;
  hour: number;
  clock: string;
  light: "day" | "dusk" | "night";
  weather: WeatherKind;
  tide: "low" | "rising" | "high" | "falling";
  causewayOpen: boolean;
}

export function momentAt(seconds: number): Moment {
  const hour = hourOf(seconds);
  const day = dayOf(seconds);
  const level = tideLevel(hour);
  const rising = Math.sin(((hour - 2) / 12) * 2 * Math.PI) > 0;
  return {
    day,
    hour,
    clock: formatHour(hour),
    light: isNight(hour) ? "night" : isDusk(hour) ? "dusk" : "day",
    weather: weatherAt(day, hour),
    tide: level < -0.6 ? "low" : level > 0.6 ? "high" : rising ? "rising" : "falling",
    causewayOpen: causewayOpen(hour),
  };
}

/** The moment at the middle of each of the next beats. */
export function forecast(nowMs: number, startedAtMs: number, intervalSeconds: number): Moment[] {
  const start = worldSeconds(nowMs, startedAtMs);
  const count = beatsForInterval(intervalSeconds);
  const beat = intervalSeconds / count;
  return Array.from({ length: count }, (_, i) => momentAt(start + beat * (i + 0.5)));
}

export const NEED_KEYS = ["food", "energy", "warmth", "play", "bond"] as const;
export type NeedKey = (typeof NEED_KEYS)[number];
export type Needs = Record<NeedKey, number>;

const EFFECTS: Record<Activity, Partial<Needs>> = {
  interlude: { play: 3, energy: -1 },
  explore: { play: 7, bond: 7, energy: -8, food: -3 },
  bottle: { play: 4, bond: 5 },
  salvage: { energy: -5, bond: 6, play: 3 },
  treehouse: { energy: 10, bond: 8, warmth: 3 },
  duel: { play: 10, bond: 6, energy: -3 },
  birds: { play: 9, bond: 5, energy: -4 },
  patch: { bond: 5, warmth: 5 },
  plant: { bond: 5, play: 4 },
  swim: { play: 6, energy: -5, warmth: -4, food: -2 },
  toss: { play: 7, bond: 4, energy: -2 },
  tag: { play: 8, energy: -6, bond: 3, food: -2 },
  comb: { play: 3, energy: -2, bond: 2 },
  bamboo: { food: 14, bond: 3 },
  rest: { energy: 7 },
  fire: { warmth: 10, bond: 4, energy: 2 },
  rain: { warmth: 4, bond: 3 },
  sleep: { energy: 14, warmth: 3, food: -2 },
  arches: { play: 5, bond: 6, energy: -5 },
};

/** Each brother's own needs after living through a round's beats (0 empty, 100 full). */
export function applyNeeds(needs: Needs, beats: readonly Beat[]): Needs {
  const next: Needs = { ...needs };
  for (const beat of beats) {
    next.food -= 1.5;
    next.play -= 1;
    const effect = EFFECTS[beat.activity];
    for (const key of NEED_KEYS) next[key] += effect[key] ?? 0;
  }
  for (const key of NEED_KEYS) next[key] = Math.round(Math.min(100, Math.max(0, next[key])));
  return next;
}

export const PLACE: Record<Activity, string> = {
  interlude: "each following a personal interest near the other",
  explore: "on the trail to the far shore",
  bottle: "reading a letter on the tideline",
  salvage: "between the tide line and Someday Yard, saving parts for the wreck",
  treehouse: "up in the Quiet Branch treehouse, looking out at sea",
  duel: "between the bamboo grove and the beach, playing two captains",
  birds: "on the open sand where the bluebirds land",
  plant: "beside the bamboo garden",
  patch: "under the sail by the new brace",
  swim: "in the shallows near the shore",
  toss: "on the sand in front of the tent",
  tag: "on the open beach",
  comb: "along the tideline",
  bamboo: "at the bamboo stand",
  rest: "in the shade by the tent",
  fire: "beside the fire ring",
  rain: "under the sailcloth",
  sleep: "inside the tent",
  arches: "out by the two stone arches",
};
