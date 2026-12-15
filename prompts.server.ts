/** Builds each brother's own instructions. Server only: never import from browser code. */
import {
  ACTIVITIES,
  otherBrother,
  type AgentOutput,
  type Brother,
  type RecentLine,
} from "./contract";
import { NEED_KEYS, type Moment, type Needs } from "./forecast";

export interface AgentState {
  needs: Needs;
  goal: string;
  memory: string[];
  history: string[];
}

const NAME: Record<Brother, string> = { nori: "Nori", miso: "Miso" };

const SELF: Record<Brother, string> = {
  nori: "You are Nori, a giant panda cub with a teal neckerchief, older than your twin Miso by seven minutes. You are careful and observant, with a gentle, wry humour. You check the tent knots, watch the tide and the sky, and protect Miso without ever lecturing him. You say less than you feel.",
  miso: "You are Miso, a giant panda cub with a tangerine neckerchief, younger than your twin Nori by seven minutes. You are playful, bold and imaginative. You name the crabs, invent games and love to surprise your brother, and now and then you notice when Nori needs help and quietly give it.",
};

const WORLD =
  "You and your twin were left by your parents on Bellwake, a small remote island. You have a sailcloth tent, a stand of coastal bamboo, a fire ring, one last orange you toss between you, and a cracked brass bell: two rings mean I'm here. At low tide a stone causeway leads to two leaning sea arches. You have made a home of each other.";

const RULES = [
  "Speak only as yourself, aloud, to your brother, in plain warm English a small cub would use.",
  "Every spoken line: at most 10 words and 70 characters. Use only letters, digits, spaces and . , ! ? ' -",
  "No emoji, quotation marks, symbols, lists or web addresses.",
  "Be specific to this beach, this weather and what your brother just said. Keep continuity with earlier rounds.",
  "Keep everything gentle and safe for young children. Nothing frightening, cruel or sad beyond a quiet wistfulness.",
  "Stay inside the island world at all times. Never speak about writing, rules or anything outside the island.",
  "Answer with the requested object only.",
].join("\n- ");

export function buildSystem(who: Brother): string {
  return `${SELF[who]}\n\n${WORLD}\n\nRules:\n- ${RULES}`;
}

const ACTIVITY_GUIDE =
  "swim (paddle in the shallows near shore, only in daylight with no rain), toss (throw the orange paw to paw), tag (chase on the beach), comb (look for shells on the tideline), bamboo (share a bamboo meal), rest (sit in the shade), fire (sit close by the fire), rain (shelter under the sailcloth and catch rainwater), sleep (curl up in the tent), arches (walk the causeway to the arches, only while it is open)";

const momentLine = (m: Moment, i: number): string =>
  `${i + 1}. ${m.clock}, ${m.light}, ${m.weather}, tide ${m.tide}, causeway ${m.causewayOpen ? "open" : "closed"}`;

const needsLine = (needs: Needs): string => NEED_KEYS.map((k) => `${k} ${needs[k]}`).join(", ");

const list = (items: readonly string[]): string =>
  items.length ? items.map((s) => `- ${s}`).join("\n") : "- nothing yet";

export interface TurnContext {
  who: Brother;
  state: AgentState;
  now: Moment;
  forecast: readonly Moment[];
  beatSeconds: number;
  place: string;
  recent: readonly RecentLine[];
  /** Present only for the brother who answers: what his twin actually proposed this round. */
  proposal?: AgentOutput;
}

export function buildUser(ctx: TurnContext): string {
  const me = NAME[ctx.who];
  const twin = NAME[otherBrother(ctx.who)];
  const shared = [
    `ISLAND NOW: day ${ctx.now.day + 1}, ${ctx.now.clock}, ${ctx.now.light}, ${ctx.now.weather}, tide ${ctx.now.tide}, causeway ${ctx.now.causewayOpen ? "open" : "closed"}.`,
    `NEXT FIVE BEATS (about ${Math.round(ctx.beatSeconds)} seconds each):\n${ctx.forecast.map(momentLine).join("\n")}`,
    `WHERE YOU ARE: ${ctx.place}, with ${twin}.`,
    `YOUR NEEDS (0 empty, 100 full): ${needsLine(ctx.state.needs)}.`,
    `YOUR CURRENT GOAL: ${ctx.state.goal || "none yet"}`,
    `YOUR PRIVATE MEMORIES (${twin} cannot see these):\n${list(ctx.state.memory)}`,
    `YOUR RECENT ROUNDS:\n${list(ctx.state.history)}`,
    `WHAT YOU TWO SAID LATELY:\n${list(ctx.recent.slice(-6).map((r) => `${NAME[r.who]}: ${r.text}`))}`,
    `ALLOWED ACTIVITIES (use exactly these words): ${ACTIVITIES.join(", ")}.\n${ACTIVITY_GUIDE}.`,
    "Choose what fits your needs, the light, the weather and the tide. A swim is a lovely choice for a sunny daytime beat.",
  ];
  const fields =
    'Fields: "say" is your spoken line, "proposal" is the one activity you most want, "beats" has exactly five entries each with "activity" and your spoken "line" for that beat, "goal" is your own aim in one short sentence, "memory" is one private sentence you want to remember from this round.';
  const turn = ctx.proposal
    ? [
        `${twin} SPOKE FIRST. He said: ${ctx.proposal.say}`,
        `He proposes: ${ctx.proposal.proposal}.`,
        `${twin}'s five beats:\n${ctx.proposal.beats.map((b, i) => `${i + 1}. ${b.activity}: ${b.line}`).join("\n")}`,
        `YOUR TURN, ${me}: in "say", answer his proposal in your own voice: agree, tease or offer something else.`,
        `Beats 1, 3 and 5 follow ${twin}'s activity above. You choose the activity for beats 2 and 4, and those are what you both do.`,
        `For beats 1, 3 and 5 give the activity you would have liked, but make your line fit what ${twin} chose.`,
        `Each of your lines answers ${twin}'s line in the same beat.`,
        fields,
      ]
    : [
        `YOUR TURN, ${me}: this round you speak first. In "say", propose to ${twin} what to do next.`,
        `You choose the activity for beats 1, 3 and 5. ${twin} chooses beats 2 and 4: for those give the activity you hope for, and make your line a question, a noticing or a feeling rather than naming an activity.`,
        `Each line is what you say to ${twin} during that beat. He will answer each one.`,
        fields,
      ];
  return [...shared, ...turn].join("\n\n");
}
