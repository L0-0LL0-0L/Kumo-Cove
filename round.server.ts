// The first speaker alternates. Either brother can lead after the two proposals are compared.
/** One round: Nori and Miso each get their own generation, and both decisions are used. */
import {
  beatsForInterval,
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

export type Generate = (system: string, user: string, count: number) => Promise<string>;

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
/** Weigh proposals using the two latest observations. The speaking order stays
 * intact. Environment and personal priorities can change who leads each outing. */
export function agree(
  first: Brother,
  left: AgentOutput,
  right: AgentOutput,
  agents: Record<Brother, AgentState>,
  sky: Moment[],
): Beat[] {
  const plan = mergeBeats(first, left, right),
    second = otherBrother(first);
  if (!agents.nori.observed?.mind || !agents.miso.observed?.mind) return plan;
  let last: Activity | undefined;
  let prior: Brother | undefined;
  for (const [i, b] of plan.entries()) {
    const scene = sky[i]!;
    const score = (who: Brother, k: Activity) => {
      const a = agents[who],
        m = a.observed!.mind!,
        n = a.needs;
      let v = (k === m.wish ? 1.4 : 0) + 0.28 * m.confidence;
      if (scene.weather === "rain") v += k === "rain" ? 9 : k === "sleep" || k === "fire" ? 1 : -4;
      if (scene.light === "night") v += k === "sleep" ? 8 : k === "fire" ? 3 : -5;
      if (k === "arches" && !scene.causewayOpen) v -= 10;
      if ((k === "rain" && scene.weather !== "rain") || (k === "sleep" && scene.light !== "night"))
        v -= 6;
      if (k === "bamboo") v += (100 - n.food) * 0.021;
      if (k === "rest") v += (100 - n.energy) * 0.024;
      if (k === "fire") v += (100 - n.warmth) * 0.021;
      if (k === "interlude") v += (0.65 - m.company) * 3;
      if (["tag", "birds", "duel", "swim", "toss"].includes(k))
        v += (100 - n.play) * 0.014 + (m.mood === "Playful" ? 0.85 : 0);
      if (["explore", "bottle", "comb", "arches"].includes(k))
        v += (m.mood === "Curious" ? 0.89 : 0) + (m.zone === "surf" ? 0.24 : 0);
      if (last === k) v -= 1.14;
      if (prior === who) v -= 0.61;
      return v;
    };
    const k = left.beats[i]!.activity,
      h = right.beats[i]!.activity;
    const pair = (who: Brother, choice: Activity) => {
      const share = agents[who].observed!.mind!.company * 0.55;
      return (1 - share) * score(who, choice) + share * score(otherBrother(who), choice);
    };
    const diff = pair(first, k) - pair(second, h);
    if (Math.abs(diff) > 0.075 && k !== h) {
      b.activity = diff > 0 ? k : h;
      b.leader = diff > 0 ? first : second;
    }
    last = b.activity;
    prior = b.leader;
  }
  return plan;
}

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
    const count = beatsForInterval(slot.intervalSeconds);
    const base = {
      now,
      forecast: forecast(nowMs, world.startedAtMs, slot.intervalSeconds),
      beatSeconds: slot.intervalSeconds / count,
      place: world.lastActivity ? PLACE[world.lastActivity] : PLACE.toss,
      recent: world.recent,
    };

    const ask = async (who: Brother, proposal?: AgentOutput): Promise<AgentOutput> => {
      if (!(await store.useCall(slot.slotId))) throw new RoundFailure("call_budget_spent");
      const state = world.agents[who];
      const user = buildUser({ ...base, who, state, ...(proposal ? { proposal } : {}) });
      const out = parseAgentOutput(await generate(buildSystem(who), user, count), count);
      if (!out) throw new RoundFailure(`malformed_${who}`);
      return out;
    };

    const first = await ask(initiator);
    const second = await ask(responder, first);
    const beats = agree(initiator, first, second, world.agents, base.forecast);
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
