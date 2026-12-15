/** One round: Nori and Miso each get their own generation, and both decisions are used. */
import {
  mergeBeats,
  otherBrother,
  parseAgentOutput,
  type Activity,
  type AgentOutput,
  type Beat,
  type Brother,
  type RecentLine,
} from "./contract";
import { forecast, momentAt, PLACE, worldSeconds, type Moment } from "./forecast";
import { buildSystem, buildUser, type AgentState } from "./prompts.server";

export const MAX_MEMORY_NOTES = 12;
export const MAX_HISTORY = 6;

export interface WorldState {
  startedAtMs: number;
  round: number;
  recent: RecentLine[];
  lastActivity: Activity | null;
  agents: Record<Brother, AgentState>;
}

export interface CommitInput {
  slotId: number;
  initiator: Brother;
  outputs: Record<Brother, AgentOutput>;
  beats: Beat[];
  lines: { who: Brother; text: string }[];
  states: Record<Brother, AgentState>;
}

export interface RoundStore {
  /** Atomically claims the current interval, or null when off or already claimed. */
  claim(): Promise<{ slotId: number; intervalSeconds: number } | null>;
  /** Spends one of the interval's two calls; false when none is left. */
  useCall(slotId: number): Promise<boolean>;
  load(slotId: number, nowMs: number): Promise<WorldState>;
  commit(input: CommitInput): Promise<number>;
  fail(slotId: number, reason: string): Promise<void>;
}

export type Generate = (system: string, user: string) => Promise<string>;

export type RoundResult =
  { status: "skipped" } | { status: "ok"; round: number } | { status: "failed"; reason: string };

class RoundFailure extends Error {}

function nextState(
  state: AgentState,
  out: AgentOutput,
  beats: Beat[],
  round: number,
  now: Moment,
): AgentState {
  const proposed = beats.map((b) => b.activity).join(", ");
  return {
    needs: state.needs,
    goal: out.goal,
    memory: [...new Set([...state.memory, ...(state.observed?.recall ?? [])])].slice(
      -MAX_MEMORY_NOTES,
    ),
    history: [
      ...state.history,
      `Round ${round} (${now.clock}, ${now.weather}): we proposed ${proposed}. I said: ${out.say}`,
    ].slice(-MAX_HISTORY),
  };
}

/**
 * Runs one round. Never retries: a failed or malformed generation still counts against the
 * interval's two calls, the slot is marked failed and the last good round stays published.
 */
export async function runRound(
  store: RoundStore,
  generate: Generate,
  nowMs: number = Date.now(),
): Promise<RoundResult> {
  const slot = await store.claim();
  if (!slot) return { status: "skipped" };
  try {
    const world = await store.load(slot.slotId, nowMs);
    const round = world.round + 1;
    const initiator: Brother = round % 2 === 1 ? "nori" : "miso";
    const responder = otherBrother(initiator);
    const now = momentAt(worldSeconds(nowMs, world.startedAtMs));
    const base = {
      now,
      forecast: forecast(nowMs, world.startedAtMs, slot.intervalSeconds),
      beatSeconds: slot.intervalSeconds / 5,
      place: world.lastActivity ? PLACE[world.lastActivity] : PLACE.toss,
      recent: world.recent,
    };

    const ask = async (who: Brother, proposal?: AgentOutput): Promise<AgentOutput> => {
      if (!(await store.useCall(slot.slotId))) throw new RoundFailure("call_budget_spent");
      const state = world.agents[who];
      const user = buildUser({ ...base, who, state, ...(proposal ? { proposal } : {}) });
      const out = parseAgentOutput(await generate(buildSystem(who), user));
      if (!out) throw new RoundFailure(`malformed_${who}`);
      return out;
    };

    const first = await ask(initiator);
    const second = await ask(responder, first);
    const beats = mergeBeats(initiator, first, second);
    const outputs =
      initiator === "nori" ? { nori: first, miso: second } : { nori: second, miso: first };
    const saved = await store.commit({
      slotId: slot.slotId,
      initiator,
      outputs,
      beats,
      lines: [
        { who: initiator, text: first.say },
        { who: responder, text: second.say },
      ],
      states: {
        nori: nextState(world.agents.nori, outputs.nori, beats, round, now),
        miso: nextState(world.agents.miso, outputs.miso, beats, round, now),
      },
    });
    return { status: "ok", round: saved };
  } catch (error) {
    const reason =
      error instanceof RoundFailure
        ? error.message
        : error instanceof Error && "code" in error && typeof error.code === "string"
          ? error.code
          : "internal_error";
    if (!(error instanceof RoundFailure)) console.error("bellwake round failed:", reason);
    await store.fail(slot.slotId, reason).catch(() => undefined);
    return { status: "failed", reason };
  }
}
