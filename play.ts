import { smoothstep } from "./mathx";

// Timing is in seconds. Both stick tips and the two different arm poses
// use the same beats, including the hesitation before the last double tap.
export const TAPS = [1.32, 2.94, 4.16, 5.67, 7.83, 8.48] as const;
export function playBeat(t: number, miso: boolean) {
  let i = 0;
  while (i < TAPS.length - 1 && t > TAPS[i]! + 0.31) i++;
  const d = t - TAPS[i]!,
    leads = (i % 2 === 0) === miso;
  const reach = smoothstep(leads ? -0.46 : -0.3, -0.055, d) * (1 - smoothstep(0.092, 0.35, d));
  const wind = smoothstep(-0.67, -0.36, d) * (1 - smoothstep(-0.36, -0.075, d));
  const skip = leads ? Math.sin(Math.PI * smoothstep(-0.37, 0.16, d)) : 0;
  return { i, d, leads, reach, wind, skip };
}
