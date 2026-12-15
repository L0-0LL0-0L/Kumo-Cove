/** Private storage for rounds, slots and each brother's memory. Server only, service role. */
import { z } from "zod";

import { serviceClient } from "./database.server";
import { ACTIVITIES, recentSchema, type Brother } from "./contract";
import { NEED_KEYS, type Needs } from "./forecast";
import type { AgentState } from "./prompts.server";
import type { RoundStore, WorldState } from "./round.server";

const needsSchema = z.object(
  Object.fromEntries(NEED_KEYS.map((k) => [k, z.number().min(0).max(100)])) as Record<
    (typeof NEED_KEYS)[number],
    z.ZodNumber
  >,
);
const notes = z.array(z.string().max(400)).max(40);

function agentState(row: {
  needs: unknown;
  goal: string;
  memory: unknown;
  history: unknown;
}): AgentState {
  const needs: Needs = needsSchema.parse(row.needs);
  return {
    needs,
    goal: row.goal,
    memory: notes.parse(row.memory),
    history: notes.parse(row.history),
  };
}

export function createRoundStore(model: string): RoundStore {
  const db = async () => serviceClient();
  return {
    async claim() {
      const { data, error } = await (await db()).rpc("bellwake_claim_slot");
      if (error) throw new Error("claim failed");
      const row = data[0];
      return row ? { slotId: row.slot_id, intervalSeconds: row.interval_seconds } : null;
    },
    async useCall(slotId) {
      const { data, error } = await (await db()).rpc("bellwake_use_call", { p_slot: slotId });
      if (error) throw new Error("call budget check failed");
      return data === true;
    },
    async load(): Promise<WorldState> {
      const client = await db();
      const [pub, agents] = await Promise.all([
        client
          .from("bellwake_public")
          .select("started_at, round, beats, recent")
          .eq("id", 1)
          .single(),
        client.from("bellwake_agents").select("who, needs, goal, memory, history"),
      ]);
      if (pub.error || agents.error) throw new Error("load failed");
      const byWho = new Map(agents.data.map((a) => [a.who, a]));
      const nori = byWho.get("nori");
      const miso = byWho.get("miso");
      if (!nori || !miso) throw new Error("brothers missing");
      const beats = z.array(z.object({ activity: z.enum(ACTIVITIES) })).safeParse(pub.data.beats);
      const recent = z.array(recentSchema).safeParse(pub.data.recent);
      return {
        startedAtMs: Date.parse(pub.data.started_at),
        round: pub.data.round,
        recent: recent.success ? recent.data : [],
        lastActivity: beats.success ? (beats.data.at(-1)?.activity ?? null) : null,
        agents: { nori: agentState(nori), miso: agentState(miso) },
      };
    },
    async commit(input) {
      const state = (who: Brother) => ({ ...input.states[who] });
      const { data, error } = await (
        await db()
      ).rpc("bellwake_commit_round", {
        p_slot: input.slotId,
        p_initiator: input.initiator,
        p_model: model,
        p_nori_output: input.outputs.nori,
        p_miso_output: input.outputs.miso,
        p_beats: input.beats,
        p_lines: input.lines,
        p_nori_state: state("nori"),
        p_miso_state: state("miso"),
      });
      if (error) throw new Error("commit failed");
      return data;
    },
    async fail(slotId, reason) {
      await (await db()).rpc("bellwake_fail_slot", { p_slot: slotId, p_error: reason });
    },
  };
}
