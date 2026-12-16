// Practice and reflection update from witnessed events, including when the viewer returns later.
/** Only witnessed events enter the record. Plans and time spent away are not evidence. */
import { emptyYard, readYard, PARTS, landings, type Yard } from "./salvage";
import { emptyFinds, readFinds, type Finds } from "./exploration";
import { freshMind, readMind, type Mind } from "./temperament";
import { formatHour } from "./clock";
import type { ActivityId, TwinId } from "./types";
import type { WeatherKind } from "./weather";

export const brothers = ["nori", "miso"] as const;
export const talents = {
  swim: "Paddling",
  comb: "Beachcombing",
  bamboo: "Gathering",
  rain: "Catching rain",
  arches: "Tide reading",
  wreck: "Ship spotting",
  fire: "Fire tending",
  toss: "Catching",
  tag: "Tracking",
  explore: "Wayfinding",
  bottle: "Letter keeping",
  salvage: "Ship repair",
  treehouse: "Joinery",
  duel: "Bamboo rhythm",
  birds: "Bird tracking",
  patch: "Sail mending",
  plant: "Gardening",
  bell: "Calling home",
} as const;
export type Skill = keyof typeof talents;
export const facts = {
  swim: "Paddled together in the shallows",
  comb: "Searched the tide line and gathered fibre",
  bamboo: "Shared a meal and saved a cutting",
  rain: "Caught fresh water under the sail",
  arches: "Reached the two arches",
  wreck: "Found the shipwreck lookout",
  fire: "Warmed their paws by the fire",
  toss: "Played catch with the orange",
  tag: "Chased one another across the sand",
  explore: "Explored the island together",
  bottle: "Read a handwritten note from a sea bottle",
  salvage: "Brought a find ashore for the wreck",
  treehouse: "Made another improvement to the treehouse",
  horizon: "Sat together watching the sea from the Quiet Branch",
  duel: "Played two captains with bamboo sticks",
  birds: "Chased three bluebirds until they flew away",
  patch: "Fastened a bamboo brace to the tent",
  plant: "Planted a cutting and watered it",
  bell: "Found each other at the bell",
  sleep: "Curled up together",
  wake: "Woke up side by side",
  rest: "Rested by the palms",
} as const;
export type Experience = keyof typeof facts;
export type Works = "patch" | "plant";
export type Episode = {
  id: number;
  kind: Experience;
  part?: number;
  wave?: number;
  day: number;
  hour: number;
  who: TwinId;
  weather: WeatherKind;
  low: boolean;
  decision: boolean;
};
export type Night = { day: number; kind: Experience; focus: Skill; evidence: number; who: TwinId };
export interface Character {
  mind: Mind;
  curiosity: number;
  confidence: number;
  care: number;
  led: number;
  practice: Partial<Record<Skill, number>>;
}
export interface Camp {
  cuttings: number;
  fibre: number;
  water: number;
  brace: boolean;
  shoots: number;
}
/** A count and a day stamp survive the rolling event window. Nothing accrues
 * merely by refreshing the page, advancing the clock or proposing a task. */
export type Treehouse = { days: number; lastDay: number };
export const additions = [
  "two woven cushions",
  "a knotted handrail",
  "a striped sailcloth roof",
  "a pair of lanterns",
  "a flower box",
  "a string of shell chimes",
  "the brothers’ pennants",
  "a little brass telescope",
  "a patchwork rug",
  "a shelf of sea glass",
  "a trailing moonvine",
  "a strand of starlight",
] as const;
const upkeep = [
  "a painted driftwood tile",
  "a new patch for the quilt",
  "a strand of coloured shells",
  "a flowering cutting",
] as const;
export function nextAddition(days: number): string {
  return additions[days] ?? upkeep[(days - additions.length) % upkeep.length]!;
}
export interface Life {
  yard: Yard;
  treehouse: Treehouse;
  v: 1;
  count: number;
  camp: Camp;
  finds: Finds;
  nori: Character;
  miso: Character;
  events: Episode[];
  nights: Night[];
  lastNight: number;
  nightsLived: number;
}
export function freshLife(): Life {
  const cub = (who: TwinId, curiosity: number, confidence: number, care: number): Character => ({
    mind: freshMind(who),
    curiosity,
    confidence,
    care,
    led: 0,
    practice: {},
  });
  return {
    v: 1,
    count: 0,
    yard: emptyYard(),
    treehouse: { days: 0, lastDay: -1 },
    finds: emptyFinds(),
    camp: { cuttings: 0, fibre: 0, water: 0, brace: false, shoots: 0 },
    nori: cub("nori", 43, 48, 76),
    miso: cub("miso", 76, 62, 50),
    events: [],
    nights: [],
    lastNight: -1,
    nightsLived: 0,
  };
}
export const isExperience = (x: unknown): x is Experience =>
  typeof x === "string" && Object.hasOwn(facts, x);
export const isSkill = (x: unknown): x is Skill =>
  typeof x === "string" && Object.hasOwn(talents, x);
export function ready(c: Camp, task: Works) {
  return (
    c.cuttings > 0 && (task === "patch" ? !c.brace && c.fibre > 0 : c.water > 0 && c.shoots < 3)
  );
}
export const advice: Record<Skill, string> = {
  explore: "Follow the ridge to the far shore.",
  bottle: "Watch for a green bottle in the surf.",
  salvage: "Look along the tide line for something that might mend our ship.",
  treehouse: "Add something to our treehouse, then watch the sea together.",
  duel: "Try the bell song with two bamboo sticks.",
  birds: "Watch for blue wings above the sand.",
  patch: "Bind the loose sail with a cutting and some fibre.",
  plant: "Take water and a cutting to the little garden.",
  rain: "Save the next shower in the bamboo cups.",
  bamboo: "Bring a cutting back from breakfast.",
  comb: "Look for fibres along the strand.",
  fire: "Sit close when the evening cools.",
  bell: "Answer the second ring.",
  swim: "Try a paddle in clear daylight.",
  toss: "Practise catching with both paws.",
  tag: "Let your brother choose the finish line.",
  arches: "Wait for low water to cross the stones.",
  wreck: "Look beyond the arches when the tide is far out.",
};
export function aspiration(l: Life, who: TwinId): Skill {
  const c = l.camp;
  // One brother can look for supplies while the other tends the sail.
  if (who === "nori") {
    if (ready(c, "patch")) return "patch";
    if (!c.cuttings && (!c.brace || c.shoots < 3)) return "bamboo";
    if (!c.water && c.shoots < 3) return "rain";
  } else {
    if (!c.brace && !c.fibre) return "comb";
    if (ready(c, "plant")) return "plant";
  }
  const likes: Skill[] =
    who === "nori"
      ? ["arches", "fire", "toss", "swim", "tag"]
      : ["swim", "tag", "comb", "arches", "toss"];
  return likes.sort((a, b) => (l[who].practice[a] ?? 0) - (l[who].practice[b] ?? 0))[0]!;
}
function shift(n: number, d: number) {
  return Math.min(100, Math.max(0, n + d));
}
/** Material changes and progression are committed together, at the physical milestone. */
export function witness(l: Life, e: Omit<Episode, "id">): Episode | null {
  const k = e.kind,
    c = l.camp;
  if ((k === "plant" || k === "patch") && !ready(c, k)) return null;
  if (k === "salvage") {
    const { part, wave } = e;
    if (
      part === undefined ||
      wave === undefined ||
      !Number.isSafeInteger(wave) ||
      wave < 0 ||
      wave > 1e9 ||
      !landings(wave).some((f) => f.part === part) ||
      l.yard[part]! >= wave ||
      e.weather === "rain" ||
      e.hour < 5.65 ||
      e.hour >= 19.7
    )
      return null;
    l.yard[part] = wave;
  }
  if (k === "treehouse") {
    if (e.day <= l.treehouse.lastDay || e.weather === "rain" || e.hour < 5.65 || e.hour >= 19.7)
      return null;
    l.treehouse = { days: l.treehouse.days + 1, lastDay: e.day };
  }
  if (k === "bamboo") c.cuttings = Math.min(5, c.cuttings + 1);
  if (k === "comb") c.fibre = Math.min(5, c.fibre + 1);
  if (k === "rain") c.water = Math.min(5, c.water + 1);
  if (k === "patch") {
    c.cuttings--;
    c.fibre--;
    c.brace = true;
  }
  if (k === "plant") {
    c.cuttings--;
    c.water--;
    c.shoots++;
  }
  const event = { ...e, id: ++l.count };
  l.events.push(event);
  if (l.events.length > 72) l.events.shift();
  l[e.who].led++;
  if (isSkill(k))
    for (const who of brothers) {
      const p = l[who],
        led = who === e.who,
        times = p.practice[k] ?? 0;
      p.practice[k] = times + 1;
      const first = times === 0;
      if (["duel", "birds", "explore", "bottle", "tag", "swim", "bell"].includes(k)) {
        p.mind.delight = Math.min(1, p.mind.delight + (led ? 0.21 : 0.15));
        if (k === "explore" || k === "swim") {
          p.mind.confidence = Math.min(0.97, p.mind.confidence + (led ? 0.055 : 0.028));
          p.mind.company = Math.max(0.32, p.mind.company - (led ? 0.035 : 0.018));
        }
        if (k === "bell") p.mind.company = Math.min(0.98, p.mind.company + 0.08);
      }
      const exploring = [
        "swim",
        "explore",
        "bottle",
        "comb",
        "arches",
        "wreck",
        "plant",
        "birds",
      ].includes(k);
      const helping = ["salvage", "treehouse", "rain", "bell", "bamboo", "patch", "fire"].includes(
        k,
      );
      if (first || times % 4 === 1) p.confidence = shift(p.confidence, led ? 2 : 1);
      if (exploring && (first || led)) p.curiosity = shift(p.curiosity, first ? 2 : 1);
      if (helping && (first || led)) p.care = shift(p.care, first ? 2 : 1);
      if (led && l.count % 7 === 0) {
        if (!exploring) p.curiosity = shift(p.curiosity, -1);
        if (!helping) p.care = shift(p.care, -1);
      }
    }
  return event;
}
/** Collapse the evening and the hours after midnight into one island night. */
export function reflect(l: Life, day: number, hour: number): Night[] {
  if (hour < 20.6 && hour >= 5.4) return [];
  const night = day - (hour < 5.4 ? 1 : 0);
  if (night < 0 || l.lastNight >= night) return [];
  const today = l.events.filter(
    (e) => (e.day === night || (e.day === night + 1 && e.hour < 5.4)) && isSkill(e.kind),
  );
  if (!today.length) return [];
  l.lastNight = night;
  l.nightsLived++;
  const entries = brothers.map((who) => {
    const affinity =
      who === "nori"
        ? ["bottle", "patch", "rain", "bell", "bamboo", "plant", "fire"]
        : ["explore", "swim", "duel", "birds", "wreck", "tag", "comb", "arches", "toss"];
    const score = (e: Episode) =>
      Number(e.who === who) * 3 +
      Number(affinity.includes(e.kind)) * 4 +
      Number(e.kind === "plant" || e.kind === "patch") * 2 +
      e.id / (l.count + 1);
    const pick = today.slice().sort((a, b) => score(b) - score(a))[0]!;
    const p = l[who];
    // Settle towards temperament overnight. Repeated practice can change the
    // baseline for the next day without eventually pinning every score at 100.
    const base = freshLife()[who];
    for (const k of ["curiosity", "confidence", "care"] as const) {
      p[k] = Math.round(0.68 * p[k] + 0.32 * base[k]);
    }
    if (affinity.includes(pick.kind)) p.confidence = shift(p.confidence, 1);
    else p.care = shift(p.care, 1);
    return { day: night, kind: pick.kind, focus: aspiration(l, who), evidence: pick.id, who };
  });
  l.nights.push(...entries);
  if (l.nights.length > 14) l.nights.splice(0, 2);
  return entries;
}
const nursery: Record<Experience, [string, string]> = {
  swim: [
    "I counted two heads above the waves. Then I forgot to count and just floated.",
    "The sky broke into little pieces when my paws hit the water.",
  ],
  comb: [
    "We brought a strand home. It might hold the sail together.",
    "I watched the sea draw a line and left my paw print on it.",
  ],
  bamboo: [
    "I saved one piece of our breakfast for the soil.",
    "We kept a piece of breakfast. Imagine if it grew a whole lunch.",
  ],
  rain: [
    "I could hear the drops filling our cups, one note at a time.",
    "I caught a little cloud in a bamboo cup.",
  ],
  arches: [
    "The stones made a path for us. I want to know when it comes back.",
    "The arches almost touched. I think they were trying to hold paws.",
  ],
  wreck: [
    "I want to show Miso the old ship again when the path is dry.",
    "I dreamt the old ship was a house for a hundred little fish.",
  ],
  fire: ["The fire warmed us right down to our toes.", "An ember went up and tried to be a star."],
  toss: [
    "One orange, two pairs of paws. That’s enough.",
    "I dreamt the orange bounced all the way up to the moon.",
  ],
  tag: [
    "I like hearing his paws just behind mine.",
    "Tomorrow I’ll run backwards so I can see Nori laugh.",
  ],
  explore: [
    "We followed the ridge. From up there even our tent looked like a tiny shell.",
    "There is a whole other side to our island. Next time I want to see it at sunset.",
  ],
  bottle: [
    "The ink survived the crossing. I read the note twice to my brother.",
    "Someone beyond the arches sent words all the way to us.",
  ],
  salvage: [
    "I traced the shape of the ship in the sand. Miso added a bunk beside mine.",
    "I drew two little paw prints on our sail. That’s how they’ll know it’s us.",
  ],
  treehouse: [
    "I held the piece still while Miso tied our knot.",
    "Nori leaves room for my paws beside his.",
  ],
  horizon: [
    "I used to watch the sea for a boat. Today I watched it change colour.",
    "For once, I didn’t need to say anything. My brother was there.",
  ],
  duel: [
    "Miso tapped out the two notes of the bell. I knew them straight away.",
    "I was captain of the whole cove until Nori made me laugh.",
  ],
  birds: [
    "Three blue visitors took off together. Miso kept running for a few more steps.",
    "We chased the bluebirds until the sky swallowed them. My paws are still flying.",
  ],
  patch: [
    "One new brace. The sail won’t pull so hard tonight.",
    "The tent has a new rib. I think it can breathe now.",
  ],
  plant: [
    "A small green promise in the sand. We’ll look in on it tomorrow.",
    "In my dream the little cutting grew taller than the moon.",
  ],
  bell: ["Two notes. My brother came.", "I could find him with my eyes shut."],
  rest: ["We had a moment to sit and listen.", "The palms whispered to us."],
  sleep: ["I heard my brother breathing.", "We slept together."],
  wake: ["Another morning together.", "Nori woke up too."],
};
export const dream = (e: Night) => nursery[e.kind][e.who === "nori" ? 0 : 1];
export function personal(e: Episode, who: TwinId) {
  return (
    "Day " +
    (e.day + 1) +
    ", " +
    formatHour(e.hour) +
    ", " +
    e.weather +
    ", " +
    (e.low ? "low tide" : "higher water") +
    ". " +
    facts[e.kind] +
    (e.kind === "salvage" && e.part !== undefined
      ? ". " +
        PARTS[e.part]![0] +
        ". Our idea is to " +
        PARTS[e.part]![1].slice(0, -1).toLowerCase()
      : "") +
    ". " +
    (who === e.who ? "I led." : "My brother led.") +
    " " +
    nursery[e.kind][who === "nori" ? 0 : 1]
  );
}
/** All shared and saved data passes through a bounded field allow-list. */
export function parseLife(raw: unknown): Life | null {
  const integer = (v: number, max = 1e9) => Number.isSafeInteger(v) && v >= 0 && v <= max;
  const twin = (x: unknown) => x === "miso" || x === "nori";
  try {
    const x = raw as Life;
    const l = freshLife();
    if (
      x.v !== 1 ||
      !integer(x.count) ||
      !integer(x.lastNight + 1) ||
      !integer(x.nightsLived) ||
      !Array.isArray(x.events) ||
      !Array.isArray(x.nights) ||
      x.events.length > 72 ||
      x.nights.length > 14
    )
      return null;
    const { cuttings, fibre, water, brace, shoots } = x.camp;
    if (
      ![cuttings, fibre, water].every((n) => integer(n, 5)) ||
      typeof brace !== "boolean" ||
      !integer(shoots, 3)
    )
      return null;
    const finds = readFinds(x.finds);
    if (!finds) return null;
    l.finds = finds;
    const yard = readYard(x.yard);
    if (!yard) return null;
    l.yard = yard;
    // Existing v1 journals predate the house.
    if (x.treehouse !== undefined) {
      const { days, lastDay } = x.treehouse;
      if (
        !integer(days) ||
        !Number.isSafeInteger(lastDay) ||
        !integer(lastDay + 1) ||
        days > lastDay + 1 ||
        (days === 0) !== (lastDay === -1)
      )
        return null;
      l.treehouse = { days, lastDay };
    }
    l.count = x.count;
    l.lastNight = x.lastNight;
    l.nightsLived = x.nightsLived;
    l.camp = { cuttings, fibre, water, brace, shoots };
    for (const who of brothers) {
      const { curiosity, confidence, care, led, practice } = x[who];
      if (![curiosity, confidence, care].every((n) => integer(n, 100)) || !integer(led))
        return null;
      const mind = readMind(x[who].mind, who);
      if (!mind) return null;
      l[who] = { mind, curiosity, confidence, care, led, practice: {} };
      for (const [k, n] of Object.entries(practice)) {
        if (!isSkill(k) || !integer(n)) return null;
        l[who].practice[k] = n;
      }
    }
    for (const { id, kind, day, hour, who, weather, low, decision, part, wave } of x.events) {
      if (
        !integer(id, l.count) ||
        !isExperience(kind) ||
        !integer(day) ||
        !Number.isFinite(hour) ||
        hour < 0 ||
        hour >= 24 ||
        !twin(who) ||
        !["rain", "overcast", "breezy", "clear"].includes(weather) ||
        typeof low !== "boolean" ||
        typeof decision !== "boolean"
      )
        return null;
      if (
        kind === "salvage" &&
        (part === undefined ||
          wave === undefined ||
          !integer(wave) ||
          !landings(wave).some((f) => f.part === part) ||
          l.yard[part]! < wave)
      )
        return null;
      l.events.push({
        id,
        kind,
        day,
        hour,
        who,
        weather,
        low,
        decision,
        ...(kind === "salvage" ? { part, wave } : {}),
      });
    }
    for (const { day, kind, focus, evidence, who } of x.nights) {
      if (
        !integer(day) ||
        !isExperience(kind) ||
        !isSkill(focus) ||
        !integer(evidence, l.count) ||
        !twin(who)
      )
        return null;
      l.nights.push({ day, kind, focus, evidence, who });
    }
    return l;
  } catch {
    return null;
  }
}
export function nextWork(l: Life): ActivityId | null {
  if (ready(l.camp, "patch")) return "patch";
  if (ready(l.camp, "plant")) return "plant";
  if (l.camp.brace && l.camp.shoots === 3) return null;
  if (!l.camp.cuttings) return "bamboo";
  if (!l.camp.fibre && !l.camp.brace) return "comb";
  return null;
}
