/**
 * Bellwake Island geography: the single source of truth for where things are.
 * Pure math, shared by the simulation (where to walk) and the renderer (what to draw).
 * Axes: +x is seaward (screen right in the opening shot), -z is away from the opening camera, +y is up.
 */
import { clamp, type P2 } from "./mathx";
const { max, cos, sin } = Math;
export const ISLAND_CENTER: P2 = [-3.65, 4.4];
export function boundary(x: number, z: number) {
  return (
    Math.hypot((x + 3.65) / 9.65, (z - 4.4) / 10.1) +
    0.026 * sin(x * 1.4) * cos(0.91 * z) +
    0.018 * cos(z * 0.94 + x * 0.43)
  );
}
export function inland(x: number, z: number) {
  return (0.95 - boundary(x, z)) * 9.9;
}

// --- Camp ---------------------------------------------------------------
export const CAMP: P2 = [-2.1, -1.8];
export const TENT: P2 = [-2.78, -2.41];

/** Unit vector out of the tent's open front. */
export const TENT_FRONT: P2 = [Math.sin(0.42), Math.cos(0.42)];
export const TENT_RIGHT: P2 = [TENT_FRONT[1], -TENT_FRONT[0]];
export const TENT_HALF_WIDTH = 1.55;
export const TENT_HALF_DEPTH = 1.5;
export const tentPoint = (front: number, right: number): P2 => [
  TENT[0] + TENT_FRONT[0] * front + TENT_RIGHT[0] * right,
  TENT[1] + TENT_FRONT[1] * front + TENT_RIGHT[1] * right,
];
export const FIRE: P2 = [0.12, -1.82];
export const BELL: P2 = [-2.2, -1.14];
export const BELL_HEIGHT = 1.62;
export const COLLECTOR: P2 = [-0.97, -2.66];
export const BASKET: P2 = [-1.4, -1.11];
export const DRIFTWOOD: P2 = [-3.22, 0.21];
export const ORANGE_STONE: P2 = [1.83, -0.68];
export const BAMBOO: P2 = [-4.45, -1.73];
export const ARCHES: P2 = [5.17, -7.7];
export const CAUSEWAY: readonly P2[] = [
  [1.74, -1.09],
  [2.61, -2.18],
  [3.44, -3.69],
  [3.93, -5.4],
  [4.85, -6.54],
];

/** True when rain cannot reach (under the sailcloth). */
export function sheltered(x: number, z: number): boolean {
  const dx = x - TENT[0];
  const dz = z - TENT[1];
  const f = dx * TENT_FRONT[0] + dz * TENT_FRONT[1];
  const r = dx * TENT_RIGHT[0] + dz * TENT_RIGHT[1];
  return Math.abs(r) < TENT_HALF_WIDTH - Math.max(0, f + 0.2) * 0.05 && f > -1.6 && f < 1.45;
}

function segDist(px: number, pz: number, a: P2, b: P2): number {
  const abx = b[0] - a[0];
  const abz = b[1] - a[1];
  const t = clamp(((px - a[0]) * abx + (pz - a[1]) * abz) / (abx * abx + abz * abz));
  return Math.hypot(px - (a[0] + abx * t), pz - (a[1] + abz * t));
}

export function causewayDistance(x: number, z: number): number {
  let best = Infinity;
  for (let i = 0; i < CAUSEWAY.length - 1; i++) {
    best = Math.min(best, segDist(x, z, CAUSEWAY[i]!, CAUSEWAY[i + 1]!));
  }
  return best;
}

export const CAUSEWAY_TOP = -0.09;

/** Ground height in world units; sea level rests at 0 and the tide moves around it. */
export function heightAt(x: number, z: number): number {
  const r = boundary(x, z);
  const ease = (x: number, a: number, b: number) => {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  let y =
    0.36 -
    2.43 * max(0, r - 0.795) +
    0.012 * sin(1.53 * z + 2 * x) +
    0.013 * cos(x * 0.97 - z * 0.67) +
    ease(-x, -4.5, 8) *
      (1 - ease(r, 0.65, 0.99)) *
      ease(-x, 2.4, 10) *
      (0.85 + 0.24 * cos(0.83 * x) + 0.24 * sin(1.2 * z));
  if (x > -0.8 && z < -0.15) {
    const d = causewayDistance(x, z);
    if (d < 1.02) y = Math.max(y, CAUSEWAY_TOP - 0.94 * ease(d, 0.68, 1.02));
  }
  return y;
}
/** Tide height for an hour of the day: high near 08:00 and 20:00, low near 02:00 and 14:00. */
export function tideAt(hour: number): number {
  return -0.02 + 0.27 * Math.cos(((hour - 8) / 12) * Math.PI * 2);
}
export const causewayOpen = (tide: number): boolean => tide < CAUSEWAY_TOP - 0.07;

// --- Places the brothers use -------------------------------------------
export const SPOT = {
  stageNori: [-0.68, -0.065] as P2,
  stageMiso: [0.68, 0.065] as P2,
  tentMouth: tentPoint(2.05, 0),
  shelterNori: tentPoint(0.82, -0.38),
  shelterMiso: tentPoint(0.82, 0.38),
  bedNori: tentPoint(-0.11, -0.42),
  bedMiso: tentPoint(-0.11, 0.42),
  fireNori: [-0.44, -2.64] as P2,
  fireMiso: [0.38, -2.73] as P2,
  bellMeet: [-0.59, 0.034] as P2,
  bambooNori: [-4.2, 0.66] as P2,
  bambooMiso: [-3.87, -0.32] as P2,
  bambooSitNori: [-2.44, 1.42] as P2,
  bambooSitMiso: [-1.55, 1.62] as P2,
  restNori: [2.3, 0.28] as P2,
  restMiso: [2.99, 0.64] as P2,
  archNori: [4.61, -6.78] as P2,
  archMiso: [5.2, -6.2] as P2,
} as const;

/** Open sand used for chasing. */
export const TAG_FIELD: readonly P2[] = [
  [-1.93, 1.5],
  [0.46, 2.64],
  [2.95, 1.33],
  [2.36, 0.18],
  [0.5, -0.38],
  [-1.32, 0.21],
  [1.2, 0.84],
];

/** Tide-line spots for beachcombing, ordered along the shore. */
export const COMB_LINE: readonly P2[] = [
  [3.61, 1.74],
  [3.19, 1.04],
  [2.89, 0.08],
  [2.52, -0.87],
  [2.28, -1.56],
];

export interface Obstacle {
  x: number;
  z: number;
  r: number;
}
/** Things to walk around rather than through. */
export const OBSTACLES: readonly Obstacle[] = [
  { x: FIRE[0], z: FIRE[1], r: 0.62 },
  { x: COLLECTOR[0], z: COLLECTOR[1], r: 0.22 },
  { x: BASKET[0], z: BASKET[1], r: 0.18 },
  { x: DRIFTWOOD[0], z: DRIFTWOOD[1], r: 0.42 },
  { x: ORANGE_STONE[0], z: ORANGE_STONE[1], r: 0.22 },
  { x: BAMBOO[0], z: BAMBOO[1], r: 0.32 },
  // tent side walls and back
  { x: tentPoint(0.2, -1.5)[0], z: tentPoint(0.2, -1.5)[1], r: 0.5 },
  { x: tentPoint(-0.9, -1.4)[0], z: tentPoint(-0.9, -1.4)[1], r: 0.5 },
  { x: tentPoint(0.2, 1.5)[0], z: tentPoint(0.2, 1.5)[1], r: 0.5 },
  { x: tentPoint(-0.9, 1.4)[0], z: tentPoint(-0.9, 1.4)[1], r: 0.5 },
  { x: tentPoint(-1.7, 0)[0], z: tentPoint(-1.7, 0)[1], r: 0.9 },
];
