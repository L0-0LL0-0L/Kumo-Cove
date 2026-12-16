// The structured tool result changes length with the interval. Never retry a failed paid call
// here.
/** The single place that calls the model: the owner's own OpenAI key, straight to OpenAI. Server only. */
import { AGENT_JSON_SCHEMA } from "./contract";

export const OPENAI_URL = "https://api.openai.com/v1/responses";
export const BELLWAKE_MODEL: string = "gpt-6-luna";
export const CHOOSE = "choose_island_actions";
/** Only the gpt-5 family accepts a reasoning setting; 4.x models reject it. */
const reasoningFor = (model: string) =>
  ["gpt-5-mini", "gpt-5-nano"].includes(model) ? { reasoning: { effort: "minimal" } } : {};

export class ProviderError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

/** Request body for one brother's turn: strict JSON schema, nothing stored. */
export function buildOpenAiRequest(
  system: string,
  user: string,
  model = BELLWAKE_MODEL,
  count: number = 5,
) {
  const single = count === 1;
  return {
    model,
    instructions: system,
    input: user,
    ...reasoningFor(model),
    max_output_tokens: 1600,
    store: false,
    parallel_tool_calls: false,
    tools: [
      {
        type: "function",
        name: CHOOSE,
        description: single
          ? "Choose one activity and one remark for this minute. Return exactly one item in beats."
          : "Choose five joint activities and your own remarks. The game enforces tide, weather and material rules.",
        parameters: single
          ? {
              ...AGENT_JSON_SCHEMA,
              properties: {
                ...AGENT_JSON_SCHEMA.properties,
                beats: { ...AGENT_JSON_SCHEMA.properties.beats, minItems: 1, maxItems: 1 },
              },
            }
          : AGENT_JSON_SCHEMA,
        strict: true,
      },
    ],
    tool_choice: { type: "function", name: CHOOSE },
  };
}

/** Pulls the written text out of a Responses API result; anything unexpected yields "". */
export function readOpenAiText(body: unknown): string {
  if (typeof body !== "object" || body === null || !("output" in body)) return "";
  if ("status" in body && body.status !== "completed") return "";
  const output = body.output;
  if (!Array.isArray(output)) return "";
  const calls = output.filter((p) => p && typeof p === "object" && p.type === "function_call");
  if (calls.length) {
    const call = calls[0];
    return calls.length === 1 &&
      call.name === CHOOSE &&
      typeof call.arguments === "string" &&
      (!call.status || call.status === "completed")
      ? call.arguments
      : "";
  }
  let text = "";
  for (const item of output) {
    if (typeof item !== "object" || item === null || !("content" in item)) continue;
    if (!Array.isArray(item.content)) continue;
    for (const part of item.content) {
      if (
        typeof part === "object" &&
        part !== null &&
        "type" in part &&
        part.type === "output_text" &&
        "text" in part &&
        typeof part.text === "string"
      ) {
        text += part.text;
      }
    }
  }
  return text;
}

/** OpenAI's own short error code (such as model_not_found), reduced to safe characters. */
export function readOpenAiErrorCode(body: unknown): string {
  if (typeof body !== "object" || body === null || !("error" in body)) return "";
  const error = body.error;
  if (typeof error !== "object" || error === null) return "";
  const raw =
    "code" in error && typeof error.code === "string"
      ? error.code
      : "type" in error && typeof error.type === "string"
        ? error.type
        : "";
  return raw
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "_")
    .slice(0, 40);
}

export const hasOpenAiKey = (): boolean => Boolean(process.env["OPENAI_API_KEY"]);

/** One generation for one brother. No retries and no other provider to fall back to. */
export async function generateBrotherTurn(
  system: string,
  user: string,
  count: number = 5,
): Promise<string> {
  const key = process.env["OPENAI_API_KEY"];
  if (!key) throw new ProviderError("openai_key_missing");
  let response: Response;
  try {
    response = await fetch(OPENAI_URL, {
      method: "POST",
      signal: AbortSignal.timeout(24000),
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify(buildOpenAiRequest(system, user, BELLWAKE_MODEL, count)),
    });
  } catch {
    throw new ProviderError("openai_network");
  }
  if (!response.ok) {
    const detail = readOpenAiErrorCode(await response.json().catch(() => null));
    throw new ProviderError(`openai_http_${response.status}${detail ? `_${detail}` : ""}`);
  }
  return readOpenAiText(await response.json().catch(() => null));
}
