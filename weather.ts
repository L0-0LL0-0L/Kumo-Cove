// The same day and hour produce the same forecast in the browser and on the worker.
/** Deterministic island weather: several fronts a day, each clearing again. */
import { makeRng } from "./mathx";

export type WeatherKind = "clear" | "breezy" | "overcast" | "rain";
export type WeatherChoice = "auto" | "clear" | "breezy" | "rain";

export interface WeatherLevels {
  wind: number;
  cloud: number;
  rain: number;
}

export const WEATHER_LEVELS: Record<WeatherKind, WeatherLevels> = {
  clear: { wind: 0.2, cloud: 0.16, rain: 0 },
  breezy: { wind: 0.8, cloud: 0.36, rain: 0 },
  overcast: { wind: 0.45, cloud: 0.9, rain: 0 },
  rain: { wind: 0.62, cloud: 1, rain: 1 },
};

export const WEATHER_LABEL: Record<WeatherKind, string> = {
  clear: "Clear",
  breezy: "Breezy",
  overcast: "Overcast",
  rain: "Showers",
};

export interface Segment {
  start: number;
  kind: WeatherKind;
}

const FRONT_HOURS = [2.5, 8.0, 14.9, 20.8] as const;

/** Ordered weather segments for one day; hours not covered by a front are clear. */
export function daySchedule(day: number): Segment[] {
  const rng = makeRng(9173 + day * 7919);
  const out: Segment[] = [{ start: 0, kind: "clear" }];
  for (const base of FRONT_HOURS) {
    const start = base + (day === 0 ? 0 : (rng() - 0.5) * 0.6);
    const shower = 0.75 + rng() * 0.3;
    out.push({ start, kind: "breezy" });
    out.push({ start: start + 0.55, kind: "overcast" });
    out.push({ start: start + 1.05, kind: "rain" });
    out.push({ start: start + 1.05 + shower, kind: "clear" });
  }
  return out;
}

export function weatherAt(day: number, hour: number): WeatherKind {
  let kind: WeatherKind = "clear";
  for (const seg of daySchedule(day)) {
    if (seg.start <= hour) kind = seg.kind;
    else break;
  }
  return kind;
}
