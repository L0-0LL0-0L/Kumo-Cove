/** Someday Yard. One timestamp per cubby. Repeat landings replace worn
 * supplies without growing the save or counting one tide twice. */
import { makeRng, type P2 } from "./mathx";
import { STRAND } from "./world";
import type { TwinId } from "./types";

export const KITS = ["Hull", "Sail", "Rigging", "Steering"] as const;
// Order is shared with the cubbies and the journal. Never reorder a saved index.
export const PARTS = [
  ["Cedar plank", "Bridge the gap in the bow."],
  ["Pitch pot", "Seal the seams between the boards."],
  ["Wooden mallet", "Tap the planks snugly into place."],
  ["Sailcloth", "Patch the tear high in the sail."],
  ["Waxed thread", "Sew a patch that can take the wind."],
  ["Sailmaker’s palm", "Push a needle through thick canvas."],
  ["Hemp rope", "Run a line up the mast."],
  ["Pulley block", "Hoist the sail with two small pairs of paws."],
  ["Deck cleat", "Tie off the line once the sail is up."],
  ["Tiller", "Turn the rudder from the deck."],
  ["Brass hinge", "Hang the rudder on the stern."],
  ["Copper bolts", "Keep the hinge fixed to the wood."],
] as const;

export type Yard = number[];
export type Flotsam = { part: number; wave: number; at: P2 };
export const emptyYard = (): Yard => PARTS.map(() => -1);
export const stored = (yard: Yard) => yard.filter((stamp) => stamp >= 0).length;
export const kitReady = (yard: Yard, kit: number) =>
  yard.slice(kit * 3, kit * 3 + 3).every((stamp) => stamp >= 0);
// Seconds are measured from the island's first 10:30. High water is at 08:00 and 20:00.
export const highWater = (seconds: number) => Math.max(0, Math.floor((seconds + 75) / 360));

/** A shuffled bag across four high tides gives every part a turn. The
 * shoreline and order vary even when the same item returns. */
export function landings(wave: number): Flotsam[] {
  const bag = PARTS.map((_, i) => i);
  const shuffle = makeRng(0xdeface ^ Math.imul(Math.floor(wave / 4), 73471));
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(shuffle() * (i + 1));
    [bag[i], bag[j]] = [bag[j]!, bag[i]!];
  }
  const roll = makeRng(0x51de ^ Math.imul(wave, 31337));
  const first = (wave % 4) * 3;
  return STRAND.map(([x, z], i) => ({
    part: bag[first + i]!,
    wave,
    at: [x + roll() * 0.34 - 0.17, z + roll() * 0.86 - 0.43],
  }));
}
export function readYard(raw: unknown): Yard | null {
  if (raw === undefined) return emptyYard();
  if (!Array.isArray(raw) || raw.length !== PARTS.length) return null;
  for (let i = 0; i < raw.length; i++) {
    const t = raw[i];
    if (
      !Number.isSafeInteger(t) ||
      t < -1 ||
      t > 1e9 ||
      (t >= 0 && !landings(t).some((item) => item.part === i))
    )
      return null;
  }
  return raw.slice();
}
export const available = (yard: Yard, find: Flotsam) => yard[find.part]! < find.wave;

export function chooseFind(yard: Yard, items: Flotsam[], who: TwinId) {
  // Nori likes to finish a kit. Miso favours the sail and the running rigging.
  const score = (i: number) => {
    const k = Math.floor(i / 3);
    const progress = yard.slice(k * 3, k * 3 + 3).filter((s) => s >= 0).length;
    return (
      (yard[i]! < 0 ? 10 : 0) +
      (who === "nori" ? progress * 2 + (k === 0 ? 1 : 0) : k === 1 || k === 2 ? 2 : 0)
    );
  };
  return items.filter((f) => available(yard, f)).sort((a, b) => score(b.part) - score(a.part))[0];
}
export function yardSenses(yard: Yard, seconds: number, who: TwinId) {
  const find = chooseFind(yard, landings(highWater(seconds)), who);
  return (
    "Someday Yard " +
    stored(yard) +
    "/12. " +
    (find
      ? "Ashore for salvage: " + PARTS[find.part]![0] + ". " + PARTS[find.part]![1]
      : "Shore clear until next high water.")
  );
}

export type HaulPhase =
  "off" | "search" | "inspect" | "lift" | "carry" | "place" | "visit" | "admire";
export class Haul {
  phase: HaulPhase = "off";
  age = 0;
  find: Flotsam | undefined;
  carrier: TwinId = "nori";
  set(phase: HaulPhase) {
    this.phase = phase;
    this.age = 0;
    if (phase === "off") this.find = undefined;
  }
}
