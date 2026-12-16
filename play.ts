// One timeline controls the joint poses, moving tips and the quiet gaps between clacks.
import { clamp, smoothstep, TAU } from "./mathx";

// Six wooden notes. The last two repeat the call on the camp bell.
export const TAPS = [1.39, 3.58, 6.32, 8.98, 11.89, 12.49] as const;
export const FLOURISHES = [
  { start: 0.14, duration: 0.87, player: "miso", move: "spin" },
  { start: 1.89, duration: 1.11, player: "nori", move: "leap" },
  { start: 4.16, duration: 1.35, player: "miso", move: "tumble" },
  { start: 6.93, duration: 1.39, player: "nori", move: "twist" },
  { start: 9.63, duration: 1.51, player: "both", move: "mirror" },
] as const;
export const inFlight = (time: number) =>
  FLOURISHES.some((m) => time >= m.start && time < m.start + m.duration);
export function playBeat(t: number, miso: boolean) {
  let i = 0;
  while (i < TAPS.length - 1 && t > TAPS[i]! + 0.3) i++;
  const d = t - TAPS[i]!,
    leads = (i % 2 === 0) === miso;
  const reach = smoothstep(leads ? -0.46 : -0.3, -0.055, d) * (1 - smoothstep(0.092, 0.3, d));
  const wind = smoothstep(-0.67, -0.36, d) * (1 - smoothstep(-0.36, -0.075, d));
  const skip = leads ? Math.sin(Math.PI * smoothstep(-0.37, 0.16, d)) : 0;
  const sign = miso ? -1 : 1;
  const part = FLOURISHES.find((m) => t >= m.start && t <= m.start + m.duration);
  const move =
    part && (part.player === "both" || part.player === (miso ? "miso" : "nori")) ? part.move : null;
  const v = part ? clamp((t - part.start) / part.duration) : 0;
  const breath = move ? Math.sin(Math.PI * v) ** 2 : 0;
  const air = clamp((v - 0.155) / 0.69),
    travel = air * air * (3 - 2 * air);
  const arc = move ? 4 * air * (1 - air) : 0;
  const fold = move === "tumble" || move === "twist" || move === "mirror";
  const tuck = fold ? Math.sin(Math.PI * travel) : 0;
  const yaw = move === "spin" || move === "leap" ? sign * TAU * travel : 0;
  const pitch =
    move === "tumble"
      ? -TAU * travel
      : move === "twist"
        ? TAU * travel
        : move === "mirror"
          ? sign * TAU * travel
          : 0;
  const bank =
    move === "twist"
      ? TAU * travel
      : move === "leap"
        ? sign * 0.46 * arc
        : move === "mirror"
          ? -sign * tuck * 0.34
          : 0;
  const lift = arc * (fold ? 1.03 : move === "spin" ? 0.19 : 0.54);
  const compress = move ? Math.sin(Math.PI * clamp((v < 0.5 ? v : 1 - v) / 0.245)) : 0;
  const watch = !move && part ? Math.sin(Math.PI * v) ** 2 : 0;
  return {
    i,
    d,
    leads,
    reach,
    wind,
    skip,
    move,
    arc,
    lift,
    compress,
    breath,
    yaw,
    pitch,
    bank,
    watch,
    tuck,
    travel,
  };
}
