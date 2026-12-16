// The brothers recount their own island memories in different voices.
/** Written lore, the brothers' two voices, and the lines their memories are made from. */
import type { Needs, TwinId } from "./types";

export interface Chapter {
  motif: "boat" | "twins" | "bell" | "sail" | "orange" | "arches" | "tent";
  title: string;
  body: readonly string[];
}

const STORY = [
  {
    title: "Seven minutes",
    voice: "Nori",
    body: "Mum used to say seven minutes was how long it took to make tea. It’s also how much older I am than Miso.\n\nOur parents left us on the beach with a bundle of sailcloth, a cracked brass bell and one orange. We watched them row through the gap in the two sea arches.\n\n“Count to seven,” I told him.\n\nI was very sure they’d turn round by then.",
  },
  {
    title: "The colour of rain",
    voice: "Miso",
    body: "The first rain was so thick I could see my own nose and absolutely nothing past it. I’d gone up the beach after a little red crab who was, I thought, walking the wrong way.\n\nTink. Tink.\n\nI knocked two stones together. Somewhere in all that white, the bell answered. We kept it up until Nori’s nose bumped mine.\n\nOne for where I am. One for where you are.",
  },
  {
    title: "A roof with pockets",
    voice: "Nori",
    body: "We hung the sail over a driftwood pole. It leaked in exactly three places.\n\nWe put bamboo cups under the first two. The third drip landed on Miso’s ear. He said he liked it there.\n\nBy morning the cups were full and the little hollow in the sail held enough fresh water for the next day. Miso asked if we could build another roof just for the cups.",
  },
  {
    title: "Breakfast rules",
    voice: "Miso",
    body: "Nori found the bamboo grove by following the sound of all those hollow stems knocking in the wind.\n\nHe cut the first tender shoot in two, held the pieces side by side and gave me the longer one. He does this every morning and thinks I haven’t noticed.\n\nTomorrow I’m getting up seven minutes early.",
  },
  {
    title: "The last orange",
    voice: "Nori",
    body: "We’d been saving the orange for a special day. This afternoon it rolled out of the basket and Miso caught it on the back of his paw.\n\nFor a while the only thing in the world was a bright orange going up and coming down between us. The crab came to watch.\n\nWe agreed that a day on which you can make a crab stop walking is quite special enough.",
  },
  {
    title: "Low water",
    voice: "Miso",
    body: "When the tide went out, a road of wet black stones appeared all the way to the arches. We went as far as the last stone and looked back.\n\nOur tent was the tiniest yellow triangle. Two towels on the line. A thread of smoke. You could tell, even from there, that somebody lived on our beach.\n\nI wanted to run the whole way home.",
  },
  {
    title: "Bellwake",
    voice: "Nori",
    body: "All this time we’d kept the bell facing the water. Tonight Miso took it down.\n\nHe tied it to the inside of the tent, low enough that either of us could reach it without getting out of bed.\n\nIn the dark, two little notes.\n\n“I’m right here,” I said.\n\n“I know,” he said. “Do it back.”",
  },
] as const;

const motifs: Chapter["motif"][] = ["twins", "boat", "sail", "orange", "bell", "arches", "tent"];
export const CHAPTERS = STORY.map((c, i) => ({
  ...c,
  motif: motifs[i]!,
  body: c.body.split("\n\n"),
}));
export const TWIN_NAME: Record<TwinId, string> = { nori: "Nori", miso: "Miso" };

export const TWIN_ABOUT: Record<TwinId, string> = {
  nori: "Older by seven minutes. Teal neckerchief. Counts the oranges, checks the knots, sleeps nearest the door.",
  miso: "Younger by seven minutes. Tangerine neckerchief. Follows crabs, tests puddles, turned the bell around.",
};

export type MemoryKind =
  | "explore"
  | "bottle"
  | "salvage"
  | "treehouse"
  | "horizon"
  | "duel"
  | "birds"
  | "plant"
  | "patch"
  | "wreck"
  | "swim"
  | "toss"
  | "tag"
  | "comb"
  | "bamboo"
  | "rain"
  | "fire"
  | "sleep"
  | "wake"
  | "bell"
  | "arches"
  | "rest"
  | "poke"
  | "away";

type Lines = Record<TwinId, readonly string[]>;

/** {n} is replaced with a count, {find} with a beach find. */
export const MEMORY_LINES: Record<MemoryKind, Lines> = {
  explore: {
    nori: ["{find} I drew the trail home on my palm."],
    miso: ["{find} I could see both sides of our island from the ridge."],
  },
  bottle: {
    nori: ["I flattened the paper under a shell. It said, “{find}”"],
    miso: ["The sea sent us a letter! “{find}”"],
  },
  salvage: {
    nori: ["We saved {find} at Someday Yard. I drew two bunks on the plan."],
    miso: ["We brought {find} to the yard. One day our bell will ring out at sea."],
  },
  treehouse: {
    nori: ["We added {find} to the Quiet Branch. I checked the knots twice."],
    miso: ["We made {find} for the treehouse. I gave Nori the best view."],
  },
  horizon: {
    nori: ["Up here I can hear Miso breathe between the waves."],
    miso: ["We sat so still the tree forgot we were there."],
  },
  duel: {
    nori: [
      "Two taps for home. Miso found our old bell song in a pair of bamboo sticks.",
      "Miso bowed so low his ears touched the sand.",
    ],
    miso: [
      "I was Captain Miso. Nori was also Captain Miso. Two captains, one cove!",
      "My brother let me lead the last two taps. I let him think he let me.",
    ],
  },
  birds: {
    nori: [
      "Three pairs of tiny footprints. Miso tried to follow every one.",
      "Miso thought he could fly if he ran fast enough. I nearly believed him.",
    ],
    miso: [
      "We were winning until they remembered their wings.",
      "The tiniest one waited for Nori. I think she likes him.",
    ],
  },
  patch: {
    nori: ["A spar, some fibre and a knot Miso can undo. The roof holds."],
    miso: ["We made a new arm for the tent. It reaches out over both beds."],
  },
  plant: {
    nori: ["We put a saved cutting in the sandy soil and watered it together."],
    miso: ["I tucked the cutting in and Nori gave it a drink. I hope it likes us."],
  },
  wreck: {
    nori: ["We made it all the way to the lookout. We stayed on the dry stones."],
    miso: ["I can see the old ship from here. I wonder who sleeps in the cabin."],
  },
  toss: {
    nori: [
      "{n} catches before the orange touched sand. I am keeping count so Miso does not have to.",
      "Threw the orange with Miso. He watches it now instead of his paws. I taught him that.",
      "The soft side of the orange is getting softer. We throw it gently on that side.",
    ],
    miso: [
      "I dropped it twice and Nori laughed both times, the real laugh, the one with his ears.",
      "We threw the orange so high a bird looked at it. {n} throws. Still not eating it.",
      "Nori catches like he is afraid it will break. It will not break. I checked.",
    ],
  },
  tag: {
    nori: [
      "Tag on the open sand. Miso is faster on the turns. I am faster in a straight line and I did not say so.",
      "He tagged me three times and I tagged him three times. I made sure it was three.",
    ],
    miso: [
      "I am the fastest cub on Bellwake. There are two cubs on Bellwake. Still counts.",
      "Nori runs like he is carrying something. I told him to put it down. He ran better after.",
    ],
  },
  comb: {
    nori: [
      "Tide line gave us {find}. I put it with the others, in order of size.",
      "Miso dug four holes to find {find}. I filled the holes in after. Someone could trip.",
    ],
    miso: [
      "Found {find}. It is the best one. Nori says I say that about all of them. They are all the best one.",
      "The sea left us {find} right where I was going to dig anyway.",
    ],
  },
  bamboo: {
    nori: [
      "Picked shoots from the low stand. Gave Miso the bigger one. He thinks he chose it.",
      "Bamboo for supper. Peeled mine. Miso ate his with the skin on again and made the face again.",
    ],
    miso: [
      "Nori always hands me the big shoot and pretends they are the same. They are not the same. I let him.",
      "Bamboo is better when you sit close enough to hear the other one chewing.",
    ],
  },
  swim: {
    nori: [
      "We stayed in the little blue cove. Miso splashed me to see if I was waterproof. I splashed him back.",
      "Eight strokes out together. Seven back. We let the last little wave carry us.",
    ],
    miso: [
      "Nori swims like a very serious boat. All boats need a name so I called him Captain Seven.",
      "We taught a wave to clap. I did one paw, Nori did the other.",
    ],
  },
  rain: {
    nori: [
      "Rain. We were both under the cloth before the second drop. The collector filled to the notch I cut.",
      "Held the cup out past the tent edge until it was full. Miso drank most of it. That is what it is for.",
    ],
    miso: [
      "It rained and I knew exactly where Nori was the whole time. He was next to me.",
      "The sailcloth makes rain sound like someone drumming with tiny paws. We listened to all of it.",
    ],
  },
  fire: {
    nori: [
      "Cold came in off the water. Sat by the fire until Miso stopped shivering. Then a little longer.",
      "Fed the fire two sticks. Miso leaned on me and fell half asleep. I did not move my arm.",
    ],
    miso: [
      "Nori's side is the warm side. The fire is also warm but that is not what I mean.",
      "We put our paws out at the fire and Nori's were shaking too. He said they were not.",
    ],
  },
  sleep: {
    nori: [
      "Checked the knots, checked the bell, checked Miso. All where they should be. Lights out.",
      "Night. I sleep nearest the door. Miso has rolled over to my side again.",
    ],
    miso: [
      "Goodnight bell. Goodnight orange. Goodnight Nori, who is pretending to be asleep.",
      "The lantern makes the tent the colour of the inside of a peach. I like being inside a peach.",
    ],
  },
  wake: {
    nori: ["Morning. Counted: one brother, one bell, one orange. All present."],
    miso: ["I woke up first. I looked at the sea until Nori woke up, so it was not lonely."],
  },
  bell: {
    nori: [
      "The bell went twice. I was already running. One for where I am, one for where you are.",
      "Two taps. Found him before the second one finished ringing.",
    ],
    miso: [
      "Two rings! I dropped everything. I was not holding anything, but I would have.",
      "The bell rang twice and there was Nori, coming the other way, exactly as fast as me.",
    ],
  },
  arches: {
    nori: [
      "Low tide. Walked the causeway to the two arches. Tested every stone. Sat until the water said to go.",
    ],
    miso: [
      "We went out to the leaning arches. They do not touch, but they have been not touching together for a very long time.",
    ],
  },
  rest: {
    nori: [
      "Sat in the shade and watched the birds go round. Miso asked where they sleep. I did not know. We decided: together.",
    ],
    miso: ["We did nothing for a while, on purpose. Nori is getting better at it."],
  },
  poke: {
    nori: ["Something friendly touched my ear from the sky. I nodded, to be polite."],
    miso: ["The sky poked me! I poked it back. I think we are friends now."],
  },
  away: {
    nori: [
      "A quiet stretch. Kept the fire fed and the collector clear. Nothing went wrong, which is my favourite thing to write.",
      "While the island was unwatched we ate, slept and did not lose the orange.",
    ],
    miso: [
      "Lots happened while nobody was looking. I found a crab with one big claw and named him Nori Two.",
      "We played until the shadows got long and then we played a bit more.",
    ],
  },
};

export const BEACH_FINDS: readonly string[] = [
  "a piece of green sea glass, soft at the edges",
  "a blue bottle stopper worn round",
  "a spiral shell with the sea still in it",
  "a white feather longer than my arm",
  "a flat stone with a hole clean through",
  "a cork with a letter burned into it",
  "a knot of driftwood shaped like a small boat",
];

/** A line in the twin's own voice for how they feel right now. */
export function feelingLine(id: TwinId, needs: Needs, activity: string): string {
  const entries: [keyof Needs, number][] = [
    ["hunger", needs.hunger],
    ["energy", needs.energy],
    ["warmth", needs.warmth],
    ["play", needs.play],
    ["bond", needs.bond],
  ];
  entries.sort((a, b) => a[1] - b[1]);
  const lowest = entries[0]!;
  const nori = id === "nori";
  if (activity === "swim")
    return id === "nori"
      ? "Counting strokes and keeping an eye on Miso."
      : "Trying to make a wave bigger than his ears.";
  if (activity === "sleep")
    return nori
      ? "Asleep, one ear still listening."
      : "Asleep and dreaming of a very large orange.";
  if (lowest[1] > 0.62) {
    return nori
      ? "Everything is where it should be. I checked twice."
      : "Today is a good one. I can tell by my feet.";
  }
  switch (lowest[0]) {
    case "hunger":
      return nori
        ? "We should pick shoots soon. Miso gets quiet when he is hungry."
        : "My tummy is making the bell noise.";
    case "energy":
      return nori
        ? "A little tired. I will sit down when Miso does."
        : "I am not sleepy. My eyes are just resting from the inside.";
    case "warmth":
      return nori
        ? "The air has turned. I am thinking about the fire."
        : "Cold nose. Cold toes. Warm brother, hopefully soon.";
    case "play":
      return nori
        ? "It has been a while since we threw the orange."
        : "Nobody has chased me in ages. Ages.";
    default:
      return nori
        ? "I would like to know where Miso is. I usually do."
        : "Where is Nori? Oh. There. Good.";
  }
}
