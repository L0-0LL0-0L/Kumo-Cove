// Use island time for daylight and routine checks, regardless of the viewer’s local time zone.
/** World clock: one island day lasts twelve real minutes. */
export const DAY_SECONDS = 720;
export const START_HOUR = 10.5;

const startOffset = (START_HOUR / 24) * DAY_SECONDS;

export const hourOf = (worldSeconds: number): number =>
  (((((worldSeconds + startOffset) / DAY_SECONDS) * 24) % 24) + 24) % 24;
export const dayOf = (worldSeconds: number): number =>
  Math.floor((worldSeconds + startOffset) / DAY_SECONDS);

export const isNight = (hour: number): boolean => hour >= 20.6 || hour < 5.4;
export const isDusk = (hour: number): boolean => hour >= 18.2 && hour < 20.6;

/** 0 in deep night, 1 in full day. */
export function daylight(hour: number): number {
  const v = Math.sin(((hour - 6) / 12) * Math.PI) * 2.2 + 0.25;
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function formatHour(hour: number): string {
  const total = Math.floor(hour * 60) % 1440;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
}

export const TIME_PRESETS = {
  sunrise: 6.45,
  noon: 12.1,
  sunset: 17.65,
  night: 23.3,
} as const;
export type TimePreset = keyof typeof TIME_PRESETS;
