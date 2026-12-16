// A shared day and chest count identify the same cache for an interrupted visit.
/** Locations are in island metres. All visitors use the same treasure sequence
 * for a given island day and inventory, even when a saved visit is resumed. */
import { clamp, dist, makeRng, TAU, type P2 } from "./mathx";
import { heightAt, inland, ISLAND_CENTER, OBSTACLES } from "./world";
import type { TwinId } from "./types";
export const JEWELS = [
  ["Moon pearl", "#f6f0ff"],
  ["Tide sapphire", "#239bea"],
  ["Hibiscus ruby", "#ed4667"],
  ["Bamboo jade", "#33c894"],
  ["Honey topaz", "#ffab2a"],
  ["Dusk amethyst", "#aa75fa"],
] as const;
export const LETTERS = [
  [
    "The lighthouse keeper",
    "On the darkest nights I trim the wick first. A little light is enough for the next step.",
  ],
  [
    "A girl with a red kite",
    "When the wind changed, I let out more string. I thought I’d lost the sky. I’d only needed a longer line.",
  ],
  [
    "The ferryman",
    "I rowed twice as fast and still went in circles. Then I let my brother take the other oar.",
  ],
  [
    "A bamboo weaver",
    "Leave a little room between the threads. That’s where the basket learns to bend.",
  ],
  [
    "A night baker",
    "I put a second bun on the windowsill every morning. One day a friend came with two cups of tea.",
  ],
  [
    "A small boat called June",
    "I have a hundred patches on my sail. Each one means somebody wanted me to keep going.",
  ],
  [
    "An old gardener",
    "It took me years to learn the shade I sat in was a gift from someone I’d never meet.",
  ],
  [
    "The keeper of shells",
    "A beautiful thing can stay where you found it. You can bring someone back to see it.",
  ],
  [
    "A sister on the north shore",
    "When you miss someone, make their favourite breakfast. Tell the story of the first time you shared it.",
  ],
  [
    "A cartographer",
    "My favourite mark on any chart is the little dot I draw when somebody says, ‘This is home.’",
  ],
  [
    "The bell maker",
    "A bell needs a little empty space inside it to sing. Give yourself some quiet too.",
  ],
  [
    "A boy in a yellow coat",
    "I was afraid of the thunder until we started counting the seconds together. The storm was just as loud.",
  ],
] as const;
export const BEACHES = [
  "Pearl Strand",
  "Lantern Bay",
  "Sunset Beach",
  "Glasswater",
  "Starfish Point",
] as const;
export interface Finds {
  boxes: number;
  coins: number;
  charms: number[];
  worn: Record<TwinId, number>;
  bottles: number;
  notes: number[];
  visited: number[];
  walks: number;
}
export const emptyFinds = (): Finds => ({
  boxes: 0,
  coins: 0,
  charms: [],
  worn: { nori: -1, miso: -1 },
  bottles: 0,
  notes: [],
  visited: [],
  walks: 0,
});
export function readFinds(data: unknown): Finds | null {
  if (data === undefined) return emptyFinds();
  if (!data || typeof data !== "object") return null;
  const f = data as Finds;
  const valid = (a: number[], n: number) =>
    Array.isArray(a) &&
    a.length <= n &&
    new Set(a).size === a.length &&
    a.every((v) => Number.isInteger(v) && v >= 0 && v < n);
  if (
    ![f.boxes, f.coins, f.bottles, f.walks].every(
      (n) => Number.isSafeInteger(n) && n >= 0 && n <= 1e9,
    ) ||
    !valid(f.charms, JEWELS.length) ||
    !valid(f.notes, LETTERS.length) ||
    !valid(f.visited, BEACHES.length) ||
    !f.worn ||
    ![f.worn.nori, f.worn.miso].every((v) => v === -1 || f.charms.includes(v))
  )
    return null;
  return {
    boxes: f.boxes,
    coins: f.coins,
    charms: [...f.charms],
    worn: { nori: f.worn.nori, miso: f.worn.miso },
    bottles: f.bottles,
    notes: [...f.notes],
    visited: [...f.visited],
    walks: f.walks,
  };
}
export const CROSSING: readonly P2[] = [
  [-3.6, -0.56],
  [-6.8, -0.35],
  [-10.22, -0.89],
  [-13.43, -1.21],
  [-18.8, -3.6],
  ISLAND_CENTER,
];
export const TIDELINE: P2 = [3.76, -0.09];
export const coastPoint = (angle: number, margin: number): P2 => {
  const x = Math.cos(angle),
    z = Math.sin(angle);
  // The island model uses its polar radius minus distance for inland().
  const reach = inland(ISLAND_CENTER[0] + x * 45, ISLAND_CENTER[1] + z * 45) + 45 - margin;
  return [ISLAND_CENTER[0] + x * reach, ISLAND_CENTER[1] + z * reach];
};
export function mapPoint(x: number, z: number): P2 {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return ISLAND_CENTER;
  const p: P2 =
    inland(x, z) >= 4
      ? [x, z]
      : coastPoint(Math.atan2(z - ISLAND_CENTER[1], x - ISLAND_CENTER[0]), 4);
  // Leave space for the two cubs around the campfire, palms and tent.
  for (const o of OBSTACLES) if (dist(...p, o.x, o.z) < o.r + 1.28) return [-3.7, -3.75];
  if (heightAt(...p) < 0.34) return ISLAND_CENTER;
  return p;
}
export const PLAN = Array.from({ length: 84 }, (_, i) => coastPoint((i / 84) * TAU, 0));
export function cacheSite(day: number, n: number) {
  const rand = makeRng(7539 + day * 1699 + n * 4357);
  const index = (Math.floor(makeRng(757 + day * 73)() * 5) + 2 * n) % 5;
  const angle = Math.PI + (2 - index) * 0.465 + (rand() - 0.5) * 0.29;
  return {
    point: coastPoint(angle, 4.3 + rand() * 2.5),
    index,
    name: BEACHES[index]!,
    az: Math.atan2(-Math.cos(angle), -Math.sin(angle)),
  };
}
export type Cache = ReturnType<typeof cacheSite>;
export function collect(f: Finds, day: number, site: number) {
  const r = makeRng(day * 987 + f.boxes * 6517 + 73);
  const pair: number[] = [];
  for (let i = 0; i < 2; i++) {
    const ids = JEWELS.map((_, k) => k).filter((k) => !pair.includes(k)),
      newOnes = ids.filter((k) => !f.charms.includes(k));
    const pool = newOnes.length ? newOnes : ids;
    const jewel = pool[Math.floor(r() * pool.length)]!;
    if (!f.charms.includes(jewel)) f.charms.push(jewel);
    pair.push(jewel);
  }
  f.worn = { nori: pair[0]!, miso: pair[1]! };
  const coins = 4 + Math.floor(r() * 7);
  f.coins += coins;
  f.boxes++;
  if (!f.visited.includes(site)) f.visited.push(site);
  return { pair, coins };
}
export function openNote(f: Finds, day: number) {
  const pool = LETTERS.map((_, k) => k).filter((k) => !f.notes.includes(k));
  const id = pool.length
    ? pool[Math.floor(makeRng(771 + day * 673 + f.bottles * 91)() * pool.length)]!
    : (f.bottles * 7) % LETTERS.length;
  if (!f.notes.includes(id)) f.notes.push(id);
  else f.notes = [...f.notes.filter((k) => k !== id), id];
  f.bottles++;
  return id;
}
export type Phase =
  "idle" | "trail" | "view" | "dig" | "opening" | "loot" | "surf" | "pickup" | "read" | "home";
export class Journey {
  phase: Phase = "idle";
  age = 0;
  destination: P2 = ISLAND_CENTER;
  az = 0;
  name = "";
  site: Cache | null = null;
  waypoint: P2 | null = null;
  letter = -1;
  coins = 0;
  pair: number[] = [];
  progress = 0;
  get walking() {
    return this.phase === "trail" || this.phase === "home";
  }
  get busy() {
    return this.phase !== "idle";
  }
  set(p: Phase) {
    this.phase = p;
    this.age = 0;
  }
  aim(p: P2, name: string, az: number, site: Cache | null) {
    this.destination = p;
    this.name = name;
    this.az = az;
    this.site = site;
    this.letter = -1;
    this.pair = [];
    this.coins = 0;
    this.progress = 0;
  }
  at(right: number, forward: number): P2 {
    const c = Math.cos(this.az),
      s = Math.sin(this.az);
    return [
      this.destination[0] + c * right + s * forward,
      this.destination[1] - s * right + c * forward,
    ];
  }
  update(dt: number, x: number, z: number) {
    if (!this.busy) return;
    this.age += dt;
    if (this.phase === "trail")
      this.progress = clamp(
        1 - dist(x, z, ...this.destination) / Math.max(1, Math.hypot(...this.destination)),
      );
  }
}
