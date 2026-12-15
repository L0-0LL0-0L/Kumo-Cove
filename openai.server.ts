/** The single place that calls the model: the owner's own OpenAI key, straight to OpenAI. Server only. */
import { AGENT_JSON_SCHEMA } from "./contract";

export const OPENAI_URL = "https://api.openai.com/v1/responses";
// Chosen from the models the owner's key can use (gpt-5-mini is not offered to it).
export const BELLWAKE_MODEL: string = "gpt-4.1-mini";
/** Only the gpt-5 family accepts a reasoning setting; 4.x models reject it. */
const reasoningFor = (model: string) =>
  model.startsWith("gpt-5") ? { reasoning: { effort: "minimal" } } : {};

export class ProviderError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

/** Request body for one brother's turn: strict JSON schema, nothing stored. */
export function buildOpenAiRequest(system: string, user: string, model = BELLWAKE_MODEL) {
  return {
    model,
    instructions: system,
    input: user,
    ...reasoningFor(model),
    max_output_tokens: 1600,
    store: false,
    text: {
      format: {
        type: "json_schema",
        name: "brother_turn",
        strict: true,
        schema: AGENT_JSON_SCHEMA,
      },
    },
  };
}

/** Pulls the written text out of a Responses API result; anything unexpected yields "". */
export function readOpenAiText(body: unknown): string {
  if (typeof body !== "object" || body === null || !("output" in body)) return "";
  if ("status" in body && body.status !== "completed") return "";
  const output = body.output;
  if (!Array.isArray(output)) return "";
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
export async function generateBrotherTurn(system: string, user: string): Promise<string> {
  const key = process.env["OPENAI_API_KEY"];
  if (!key) throw new ProviderError("openai_key_missing");
  let response: Response;
  try {
    response = await fetch(OPENAI_URL, {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify(buildOpenAiRequest(system, user)),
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
