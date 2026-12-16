// The swimming bounds share the same coordinates as the floor of the blue pool.
/**
 * Bellwake Island geography: the single source of truth for where things are.
 * Pure math, shared by the simulation (where to walk) and the renderer (what to draw).
 * Axes: +x is seaward (screen right in the opening shot), -z is away from the opening camera, +y is up.
 */
import { clamp, fbm, lerp, smoothstep, type P2 } from "./mathx";

const SEA_ANGLE = (10 * Math.PI) / 180;
const R0 = 29;
const wobble = (rel: number) => 3 * (1 - Math.cos(2 * rel)) + 1.3 * Math.sin(5 * rel + 1.1);
const HOME_INLAND = 5.9;
const CENTER_DIST = R0 + wobble(0) - HOME_INLAND;
export const ISLAND_CENTER: P2 = [
  -Math.cos(SEA_ANGLE) * CENTER_DIST,
  -Math.sin(SEA_ANGLE) * CENTER_DIST,
];

/** Distance inside the mean shoreline: positive on land, negative out to sea. */
export function inland(x: number, z: number): number {
  const dx = x - ISLAND_CENTER[0];
  const dz = z - ISLAND_CENTER[1];
  const theta = Math.atan2(dz, dx);
  return R0 + wobble(theta - SEA_ANGLE) - Math.hypot(dx, dz);
}

// --- Camp ---------------------------------------------------------------
export const CAMP: P2 = [-3.6, -7.6];
export const TENT: P2 = [-4.3, -8.6];
const tf = Math.hypot(0.55, 0.83);
/** Unit vector out of the tent's open front. */
export const TENT_FRONT: P2 = [0.55 / tf, 0.83 / tf];
export const TENT_RIGHT: P2 = [TENT_FRONT[1], -TENT_FRONT[0]];
export const TENT_HALF_WIDTH = 1.55;
export const TENT_HALF_DEPTH = 1.5;
export const tentPoint = (front: number, right: number): P2 => [
  TENT[0] + TENT_FRONT[0] * front + TENT_RIGHT[0] * right,
  TENT[1] + TENT_FRONT[1] * front + TENT_RIGHT[1] * right,
];
export const FIRE: P2 = [-1.7, -5.9];
export const BELL: P2 = [0.55, -5.7];
export const BELL_HEIGHT = 1.62;
export const COLLECTOR: P2 = [-1.2, -9.6];
export const BASKET: P2 = [-2.25, -7.85];
export const DRIFTWOOD: P2 = [-5.9, -5.4];
export const ORANGE_STONE: P2 = [1.7, -1.1];
export const BAMBOO: P2 = [2.1, -9.5];
export const GARDEN: P2 = [0.74, -7.45];
export const ARCHES: P2 = [10.5, -20.6];
export const CAUSEWAY: readonly P2[] = [
  [4.4, -7.6],
  [5.5, -9.2],
  [6.7, -11.8],
  [7.7, -14.4],
  [8.6, -16.8],
  [9.3, -18.6],
];

/** An old ship aground on a shoal beyond the arches. */
export const WRECK: P2 = [24, -25.5];
export const WRECK_SHOAL_TOP = -0.8;
/** Stones leading east from the arches islet to the wreck; tidal like the first causeway. */
export const WRECK_WALK: readonly P2[] = [
  [10.5, -18.5],
  [12.8, -18.7],
  [14.3, -20],
  [16.4, -22.4],
  [18.5, -23.3],
  [19.8, -22.9],
];

/** A continuous, pillar-free walking lane, including the dry wreck lookout. */
export const TIDAL_ROUTE: readonly P2[] = [...CAUSEWAY, ...WRECK_WALK];
export const ARCH_PILLAR_Z = ARCHES[1] - 1.4;
export const WRECK_LOOKOUT: P2 = WRECK_WALK[WRECK_WALK.length - 1]!;

/** True when rain cannot reach (under the sailcloth). */
export function sheltered(x: number, z: number): boolean {
  const dx = x - TENT[0];
  const dz = z - TENT[1];
  const f = dx * TENT_FRONT[0] + dz * TENT_FRONT[1];
  const r = dx * TENT_RIGHT[0] + dz * TENT_RIGHT[1];
  return Math.abs(r) < TENT_HALF_WIDTH - Math.max(0, f + 0.2) * 0.05 && f > -1.6 && f < 1.45;
}

// --- Terrain ------------------------------------------------------------
const MOUNDS: readonly (readonly [number, number, number, number])[] = [
  [2.4, -13.5, 4.6, 1.25],
  [-9.5, -1.2, 4.2, 0.9],
  [-6.4, 4.6, 3.2, 0.75],
  [-1.5, -15.5, 4.5, 1.1],
  [-8.5, -12.5, 4, 0.9],
];

function segDist(px: number, pz: number, a: P2, b: P2): number {
  const abx = b[0] - a[0];
  const abz = b[1] - a[1];
  const t = clamp(((px - a[0]) * abx + (pz - a[1]) * abz) / (abx * abx + abz * abz));
  return Math.hypot(px - (a[0] + abx * t), pz - (a[1] + abz * t));
}

function pathDistance(path: readonly P2[], x: number, z: number): number {
  let best = Infinity;
  for (let i = 0; i < path.length - 1; i++) {
    best = Math.min(best, segDist(x, z, path[i]!, path[i + 1]!));
  }
  return best;
}

export const causewayDistance = (x: number, z: number): number => pathDistance(CAUSEWAY, x, z);
/** Distance to the second tidal walkway, from the arches islet out to the wreck. */
export const wreckWalkDistance = (x: number, z: number): number => pathDistance(WRECK_WALK, x, z);

export const CAUSEWAY_TOP = -0.09;

/** A dry workbench with its open face towards the beach. */
export const YARD: P2 = [4.5, -12.85];
export const STRAND: readonly P2[] = [
  [4.15, -3.52],
  [4.35, 1.62],
  [3.68, 4.65],
];
export const cubbyX = (part: number) => (Math.floor(part / 3) - 1.5) * 0.81;
export const yardSpot = (offset: number, out = 0.93): P2 => [YARD[0] + offset, YARD[1] + out];

/** Ground height in world units; sea level rests at 0 and the tide moves around it. */
export function heightAt(x: number, z: number): number {
  const s = inland(x, z);
  let h: number;
  if (s < 0) {
    h = 0.13 * s - 0.02 * Math.pow(Math.max(0, -s - 4), 1.6);
  } else {
    h = 1.3 * (1 - Math.exp(-s / 10));
  }
  h += (fbm(x * 0.45, z * 0.45, 2) - 0.5) * 0.09 * smoothstep(-2, 3, s);
  h += smoothstep(13, 21, s) * (1.1 + 1.5 * fbm(x * 0.13 + 5, z * 0.13, 3));
  h += smoothstep(18, 36, s) * (2.6 + 5.5 * fbm(x * 0.055, z * 0.055 + 9, 3));
  for (const [mx, mz, r, mh] of MOUNDS) {
    const d2 = ((x - mx) * (x - mx) + (z - mz) * (z - mz)) / (r * r);
    if (d2 < 6) h += mh * Math.exp(-d2 * 1.6) * (0.75 + 0.5 * fbm(x * 0.4, z * 0.4, 2));
  }
  // The camp sits on a levelled shelf of sand.
  const campW = smoothstep(6.2, 3.4, Math.hypot(x - CAMP[0], z - CAMP[1]));
  h = lerp(h, 1.1, campW);
  // A shelf of packed sand above the spring tides, blended into the headland.
  const shelf = Math.max(Math.abs(x - YARD[0]) * 0.83, Math.abs(z - YARD[1] - 0.35));
  h = lerp(h, 0.78, smoothstep(2.36, 1.37, shelf));
  // Tidal causeway and the islet under the two arches.
  if (s < 3) {
    const d = causewayDistance(x, z);
    const ridge =
      CAUSEWAY_TOP -
      Math.pow(Math.max(0, d - 0.8) / 1.3, 2) * 0.9 +
      (fbm(x * 0.9, z * 0.9, 2) - 0.5) * 0.04;
    h = Math.max(h, ridge);
    const da = Math.hypot((x - ARCHES[0]) / 5.2, (z - ARCHES[1]) / 4.1);
    // Broad level basalt shelf with a softly worn, irregular shoreline.
    const shelf = 0.55 - Math.pow(Math.max(0, da - 0.62), 2) * 3.2;
    h = Math.max(h, shelf + (fbm(x * 0.7, z * 0.7, 2) - 0.5) * 0.06);
    // The outer walkway and the sandy shoal the wreck lies on.
    if (x > 9) {
      const dw = wreckWalkDistance(x, z);
      h = Math.max(
        h,
        CAUSEWAY_TOP -
          Math.pow(Math.max(0, dw - 0.8) / 1.3, 2) * 0.9 +
          (fbm(x * 0.9, z * 0.9, 2) - 0.5) * 0.04,
      );
      const dl = Math.hypot(x - WRECK_LOOKOUT[0], z - WRECK_LOOKOUT[1]);
      h = Math.max(h, CAUSEWAY_TOP - Math.pow(Math.max(0, dl - 1.1) / 1.2, 2));
      const ds = Math.hypot(x - WRECK[0], z - WRECK[1]);
      h = Math.max(
        h,
        WRECK_SHOAL_TOP - (ds / 5.5) * (ds / 5.5) * 1.2 + (fbm(x * 0.5, z * 0.5, 2) - 0.5) * 0.14,
      );
    }
  }
  // A sand-bottomed pool just outside the foam. Leave the dry shore, rocks and causeway untouched.
  const pool =
    smoothstep(5.97, 7.95, x) *
    smoothstep(11.4, 9.15, x) *
    smoothstep(-2.09, -1.07, z) *
    smoothstep(1.93, 0.87, z);
  // A deeper pocket beyond the sand bar, tapering back into the reef.
  const channel =
    smoothstep(8.85, 9.94, x) *
    smoothstep(14, 11.3, x) *
    smoothstep(-2.25, -1.13, z) *
    smoothstep(1.99, 0.86, z);
  const floor = h - 0.46 * pool;
  return lerp(floor, -1.45, channel);
}

/** Tide height for an hour of the day: high near 08:00 and 20:00, low near 02:00 and 14:00. */
export function tideAt(hour: number): number {
  return -0.02 + 0.27 * Math.cos(((hour - 8) / 12) * Math.PI * 2);
}
export const causewayOpen = (tide: number): boolean => tide < CAUSEWAY_TOP - 0.07;

/** The Quiet Branch sits beyond the south end of the beach. Local -Z points
 * down the path of the setting sun. The ladder, rig and paws share this frame. */
export const TREE: P2 = [-1.65, 9.15];
export const TREE_AZ = Math.atan2(-0.74, 0.67);
export const treePoint = (across: number, back: number): P2 => [
  TREE[0] + across * Math.cos(TREE_AZ) + back * Math.sin(TREE_AZ),
  TREE[1] - across * Math.sin(TREE_AZ) + back * Math.cos(TREE_AZ),
];
export const treeDepth = (x: number, z: number) =>
  (x - TREE[0]) * Math.sin(TREE_AZ) + (z - TREE[1]) * Math.cos(TREE_AZ);
export const LOFT_Y = heightAt(...TREE) + 3.22;
export const LADDER = { foot: 2.91, top: 1.71, spacing: 0.48, steps: 12 } as const;
export function ladderFraction(x: number, z: number) {
  return clamp((LADDER.foot - treeDepth(x, z) - 0.055) / (LADDER.foot - LADDER.top - 0.11));
}
export const treeSeat = (side: number) => treePoint(side * 0.352, -1.02);

// --- Places the brothers use -------------------------------------------
export const SPOT = {
  stageNori: [-0.62, -0.36] as P2,
  stageMiso: [0.62, 0.36] as P2,
  tentMouth: tentPoint(2.05, 0),
  shelterNori: tentPoint(0.75, -0.5),
  shelterMiso: tentPoint(0.75, 0.42),
  bedNori: tentPoint(-0.25, -0.62),
  bedMiso: tentPoint(-0.25, 0.6),
  fireNori: [FIRE[0] + 0.62, FIRE[1] - 0.95] as P2,
  fireMiso: [FIRE[0] + 1.12, FIRE[1] - 0.38] as P2,
  bellMeet: [BELL[0] + 0.75, BELL[1] + 0.85] as P2,
  bambooNori: [BAMBOO[0] - 0.55, BAMBOO[1] + 1.35] as P2,
  bambooMiso: [BAMBOO[0] + 0.6, BAMBOO[1] + 1.3] as P2,
  duelNori: [-0.75, -2.45] as P2,
  duelMiso: [0.75, -2.45] as P2,
  bambooSitNori: [1.75, -7.55] as P2,
  bambooSitMiso: [2.7, -7.2] as P2,
  restNori: [1.9, -6.5] as P2,
  restMiso: [2.6, -6.05] as P2,
  archNori: [10, -18.5] as P2,
  archMiso: [10.8, -18.15] as P2,
} as const;

/** Open sand used for chasing. */
export const TAG_FIELD: readonly P2[] = [
  [-2.2, 1.6],
  [1.4, 2.6],
  [2.9, 0.4],
  [2.8, -3.2],
  [0.6, -3.4],
  [-2.4, -1.2],
  [1.2, -0.6],
];

/** Tide-line spots for beachcombing, ordered along the shore. */
export const COMB_LINE: readonly P2[] = [
  [3.3, 2.4],
  [3.7, 0.2],
  [3.9, -2.2],
  [3.7, -4.6],
  [3.2, -6.6],
];

export interface Obstacle {
  x: number;
  z: number;
  r: number;
}
/** Things to walk around rather than through. */
export const OBSTACLES: readonly Obstacle[] = [
  ...[-1.2, 0, 1.2].map((dx) => ({ x: YARD[0] + dx, z: YARD[1] - 0.1, r: 0.53 })),
  { x: treePoint(-1.72, 0.1)[0], z: treePoint(-1.72, 0.1)[1], r: 0.43 },
  { x: FIRE[0], z: FIRE[1], r: 0.62 },
  { x: BELL[0], z: BELL[1], r: 0.3 },
  { x: COLLECTOR[0], z: COLLECTOR[1], r: 0.75 },
  { x: BASKET[0], z: BASKET[1], r: 0.42 },
  { x: DRIFTWOOD[0], z: DRIFTWOOD[1], r: 0.7 },
  { x: ORANGE_STONE[0], z: ORANGE_STONE[1], r: 0.22 },
  { x: BAMBOO[0], z: BAMBOO[1], r: 1.0 },
  // tent side walls and back
  { x: tentPoint(0.2, -1.5)[0], z: tentPoint(0.2, -1.5)[1], r: 0.5 },
  { x: tentPoint(-0.9, -1.4)[0], z: tentPoint(-0.9, -1.4)[1], r: 0.5 },
  { x: tentPoint(0.2, 1.5)[0], z: tentPoint(0.2, 1.5)[1], r: 0.5 },
  { x: tentPoint(-0.9, 1.4)[0], z: tentPoint(-0.9, 1.4)[1], r: 0.5 },
  { x: tentPoint(-1.7, 0)[0], z: tentPoint(-1.7, 0)[1], r: 0.9 },
];

export const LAGOON = {
  entry: [
    [2.8, -0.95],
    [2.88, 0.72],
  ],
  outer: [
    [8.21, -0.95],
    [8.21, 0.72],
  ],
} as const;
export function inLagoon(x: number, z: number) {
  return x > 2.91 && x < 11.65 && z > -1.85 && z < 1.43;
}
// The near shore branch of SEA_VERT, in world coordinates.
export function seaSurface(x: number, z: number, t: number, tide: number, wind = 0.2) {
  return (
    tide +
    (Math.sin(x * 1.25 + t * 1.2) + Math.sin(z * 1.6 - t * 0.95 + x * 0.55)) *
      (0.022 + wind * 0.035) +
    0.03 * Math.sin(x * 0.21 - z * 0.17 + t * 0.5)
  );
}

/** Bare, dry sand in front of camp. The flock can round the clearing either way. */
export const BLUEBIRD_BEACH = {
  watch: [
    [-0.72, -0.52],
    [0.72, -0.46],
  ] as const,
  turns: [
    [0, 1.1],
    [2.13, -0.22],
    [0.54, -2.68],
    [-1.96, -0.87],
    [-0.15, 1.28],
  ] as const,
  spreads: [
    [
      [-0.77, 0],
      [0.04, 0.33],
      [0.79, -0.18],
    ],
    [
      [-0.45, -0.63],
      [0.06, 0.11],
      [0.42, 0.72],
    ],
    [
      [-0.8, -0.03],
      [-0.04, 0.44],
      [0.67, -0.19],
    ],
    [
      [0.22, 0.77],
      [-0.28, 0.04],
      [0.32, -0.73],
    ],
    [
      [0.77, -0.03],
      [0.04, -0.39],
      [-0.75, 0.09],
    ],
  ] as const,
};
