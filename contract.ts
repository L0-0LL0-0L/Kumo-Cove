// Select a plan length from its stored interval so an earlier five-part plan can finish safely.
/** Shared, client-safe contract for the Bellwake brothers: enums, line rules and the public payload. */
import { parseLife, type Life } from "./life";
import { z } from "zod";

export const ACTIVITIES = [
  "interlude",
  "explore",
  "bottle",
  "salvage",
  "treehouse",
  "duel",
  "birds",
  "plant",
  "patch",
  "swim",
  "toss",
  "tag",
  "comb",
  "bamboo",
  "rest",
  "fire",
  "rain",
  "sleep",
  "arches",
] as const;
export type Activity = (typeof ACTIVITIES)[number];

export const BROTHERS = ["nori", "miso"] as const;
export type Brother = (typeof BROTHERS)[number];
export const otherBrother = (who: Brother): Brother => (who === "nori" ? "miso" : "nori");

// A minute gives each brother one fresh decision. Read legacy five-part
// rounds as originally written, including during a live switchover.
export const BEATS_PER_ROUND = 5;
export const beatsForInterval = (seconds: number) => (seconds === 60 ? 1 : BEATS_PER_ROUND);
export const MAX_LINE_WORDS = 12;
export const MAX_LINE_CHARS = 80;
export const MAX_RECENT = 12;

const LINE_CHARS = /^[A-Za-z0-9 .,!?'\-\u2014\u2026:;]+$/;
const LINK = /\b(https?|www)\b|\.(com|net|org|io|app|dev)\b/i;
const OUT_OF_WORLD =
  /\b(ai|a\.i|prompt|prompts|language model|model|assistant|chatbot|robot|openai|gemini|google|json|system message|instructions?)\b/i;
const UNGENTLE =
  /\b(kill|kills|killed|die|dies|died|dead|death|blood|bloody|drown|drowns|drowned|drowning|hate|stupid|idiot|damn|hell|gun|knife|suicide|corpse)\b/i;

/** Returns the spoken line when it is safe to show, otherwise null. Never repairs content. */
export function cleanLine(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const text = raw
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/ {2,}/g, " ")
    .trim();
  if (text.length === 0 || text.length > MAX_LINE_CHARS) return null;
  if (!LINE_CHARS.test(text) || !/[A-Za-z]/.test(text)) return null;
  if (text.split(" ").length > MAX_LINE_WORDS) return null;
  if (LINK.test(text) || OUT_OF_WORLD.test(text) || UNGENTLE.test(text)) return null;
  return text;
}

/** Private notes are never shown, but they are fed back to the same brother, so keep them plain. */
export function cleanNote(raw: unknown, max: number): string | null {
  if (typeof raw !== "string") return null;
  const text = raw.replace(/\s+/g, " ").trim();
  if (text.length === 0 || text.length > max) return null;
  if (/[<>{}[\]`\\]/.test(text) || LINK.test(text)) return null;
  return text;
}

const line = z.unknown().transform((value, ctx) => {
  const text = cleanLine(value);
  if (text === null) {
    ctx.addIssue({ code: "custom", message: "line breaks the speech rules" });
    return z.NEVER;
  }
  return text;
});
const note = (max: number) =>
  z.unknown().transform((value, ctx) => {
    const text = cleanNote(value, max);
    if (text === null) {
      ctx.addIssue({ code: "custom", message: "note breaks the note rules" });
      return z.NEVER;
    }
    return text;
  });
const activity = z.enum(ACTIVITIES);
const brother = z.enum(BROTHERS);

/** What one brother returns for a round. Unknown fields are rejected. */
export const agentOutputSchema = z.strictObject({
  say: line,
  proposal: activity,
  beats: z.array(z.strictObject({ activity, line })).length(BEATS_PER_ROUND),
  goal: note(120),
  memory: note(200),
});
export type AgentOutput = z.infer<typeof agentOutputSchema>;

/** JSON Schema sent to the model for structured output; mirrors agentOutputSchema. */
export const AGENT_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["say", "proposal", "beats", "goal", "memory"],
  properties: {
    say: { type: "string" },
    proposal: { type: "string", enum: [...ACTIVITIES] },
    beats: {
      type: "array",
      minItems: 5,
      maxItems: 5,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["activity", "line"],
        properties: {
          activity: { type: "string", enum: [...ACTIVITIES] },
          line: { type: "string" },
        },
      },
    },
    goal: { type: "string" },
    memory: { type: "string" },
  },
} as const;

/** Parses raw model text. Anything that is not exactly the expected object is rejected. */
const singleTurn = agentOutputSchema.extend({
  beats: agentOutputSchema.shape.beats.element.array().length(1),
});
export function parseAgentOutput(
  text: string,
  count: number = BEATS_PER_ROUND,
): AgentOutput | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  const result = (count === 1 ? singleTurn : agentOutputSchema).safeParse(value);
  return result.success ? result.data : null;
}

export const beatSchema = z.strictObject({ activity, leader: brother, nori: line, miso: line });
export type Beat = z.infer<typeof beatSchema>;

export const recentSchema = z.strictObject({
  round: z.number().int().min(1),
  who: brother,
  text: line,
  atMs: z.number().int().min(0),
});
export type RecentLine = z.infer<typeof recentSchema>;

/**
 * Both brothers decide: the one who spoke first picks beats 1, 3 and 5, his brother picks 2 and 4.
 * Each beat carries both brothers' own lines.
 */
export function mergeBeats(initiator: Brother, first: AgentOutput, second: AgentOutput): Beat[] {
  const responder = otherBrother(initiator);
  return first.beats.map((mine, i) => {
    const theirs = second.beats[i];
    if (!theirs) throw new Error("beat count mismatch");
    const initiatorLeads = i % 2 === 0;
    const lines =
      initiator === "nori"
        ? { nori: mine.line, miso: theirs.line }
        : { nori: theirs.line, miso: mine.line };
    return {
      activity: initiatorLeads ? mine.activity : theirs.activity,
      leader: initiatorLeads ? initiator : responder,
      ...lines,
    };
  });
}

export interface PublicPayload {
  observatory?: { round: number; life: Life };
  version: 1;
  serverTimeMs: number;
  startedAtMs: number;
  intervalSeconds: number;
  generatedAtMs: number;
  source: "ai" | "waiting";
  round: number;
  beats: Beat[];
  recent: RecentLine[];
}

export interface PublicRow {
  started_at: string;
  interval_seconds: number;
  generated_at: string | null;
  source: string;
  round: number;
  beats: unknown;
  recent: unknown;
}

/**
 * Builds the response for GET /api/bellwake from the stored snapshot. Only checked,
 * model-written beats are ever labelled "ai"; anything else is "waiting" with no beats.
 */
export function toPublicPayload(row: PublicRow, nowMs: number, shared?: unknown): PublicPayload {
  const beats = z
    .array(beatSchema)
    .length(beatsForInterval(row.interval_seconds))
    .safeParse(row.beats);
  const generatedAtMs = row.generated_at ? Date.parse(row.generated_at) : 0;
  const isAi = row.source === "ai" && beats.success && generatedAtMs > 0 && row.round > 0;
  const recent = Array.isArray(row.recent)
    ? row.recent.flatMap((entry) => {
        const parsed = recentSchema.safeParse(entry);
        return parsed.success ? [parsed.data] : [];
      })
    : [];
  const frame = shared as { round?: number; life?: unknown } | undefined;
  const life = parseLife(frame?.life);
  const revision = frame?.round ?? 0;
  return {
    ...(isAi && life && Number.isSafeInteger(revision) && revision > 0 && revision <= row.round
      ? { observatory: { life, round: revision } }
      : {}),
    version: 1,
    serverTimeMs: nowMs,
    startedAtMs: Date.parse(row.started_at),
    intervalSeconds: row.interval_seconds,
    generatedAtMs: isAi ? generatedAtMs : 0,
    source: isAi ? "ai" : "waiting",
    round: isAi ? row.round : 0,
    beats: isAi ? beats.data : [],
    recent: isAi ? recent.slice(-MAX_RECENT) : [],
  };
}
