// The older five-part format remains a regression case for the change to minute decisions.
import { expect, it, vi } from "vitest";
import { runRound, type CommitInput, type RoundStore } from "./round.server";
import { generateBrotherTurn, OPENAI_URL, BELLWAKE_MODEL } from "./openai.server";
import { toPublicPayload, type AgentOutput, type Activity } from "./contract";
import { Conversation } from "./minds";
import { Simulation } from "./sim";

// No network. Exercise the real request builder, response parser, validation,
// plan merger, public feed and two independent viewers across five minutes.
it("plays the two agents' decisions and expires them without generating per visitor", async () => {
  const epoch = Date.UTC(2026, 11, 15);
  const activities: Activity[] = ["swim", "toss", "bamboo", "comb", "rest"];
  const makeTurn = (name: string): AgentOutput => ({
    say: name + " spotted a wave.",
    goal: "Count the clouds",
    memory: "A private thought.",
    proposal: "swim",
    beats: activities.map((activity, i) => ({
      activity,
      line: name + " counted " + (i + 1) + ".",
    })),
  });
  const requests: Array<{ instructions: string; input: string; model: string; store: boolean }> =
    [];
  const captures: CommitInput[] = [];
  const state = () => ({
    needs: { food: 85, warmth: 87, play: 81, energy: 91, bond: 95 },
    memory: [],
    history: [],
    goal: "",
  });
  let calls = 0,
    claimed = false;
  const store: RoundStore = {
    claim: async () => {
      if (claimed) return null;
      claimed = true;
      return { slotId: 1, intervalSeconds: 300 };
    },
    useCall: async () => ++calls <= 2,
    load: async () => ({
      startedAtMs: epoch,
      round: 0,
      lastActivity: null,
      recent: [],
      agents: { nori: state(), miso: state() },
    }),
    commit: async (input) => captures.push(input),
    fail: async (_id, error) => {
      throw Error(error);
    },
  };
  vi.stubEnv("OPENAI_API_KEY", "mock-not-a-key");
  vi.stubGlobal("fetch", async (url: string, opts: RequestInit) => {
    expect(url).toBe(OPENAI_URL);
    requests.push(JSON.parse(String(opts.body)));
    const json = makeTurn(requests.length === 1 ? "Nori" : "Miso");
    return Response.json({
      status: "completed",
      output: [{ type: "function_call", name:"choose_island_actions", arguments: JSON.stringify(json) }],
    });
  });
  try {
    const result = await Promise.all([
      runRound(store, generateBrotherTurn, epoch),
      runRound(store, generateBrotherTurn, epoch),
    ]);
    expect(result.map((r) => r.status).sort()).toEqual(["ok", "skipped"]);
    expect(requests).toHaveLength(2);
    expect(requests.every((r) => r.model === BELLWAKE_MODEL && r.store === false)).toBe(true);
    expect(requests[0]?.instructions).toContain("You are Nori");
    expect(requests[1]?.instructions).toContain("You are Miso");
    expect(requests[1]?.input).toContain("Nori spotted a wave.");
    const plan = captures[0]!;
    const payload = toPublicPayload(
      {
        round: 1,
        source: "ai",
        interval_seconds: 300,
        started_at: new Date(epoch).toISOString(),
        generated_at: new Date(epoch).toISOString(),
        beats: plan.beats,
        recent: [],
      },
      epoch,
    );
    expect(JSON.stringify(payload)).not.toContain("private thought");
    for (const offset of [0, 541234]) {
      const sim = new Simulation();
      const talk = new Conversation(sim);
      expect(talk.accept(payload, offset)).toBe(true);
      const seen = new Set<string>();
      for (let frame = 0; frame < 9000; frame++) {
        talk.tick(offset + (frame * 1000) / 30);
        sim.step(1 / 30);
        if (sim.activeDecision) seen.add(sim.activeDecision);
      }
      expect([...seen]).toEqual(["1/0", "1/1", "1/2", "1/3", "1/4"]);
      const lines = talk.history
        .slice()
        .reverse()
        .map((v) => v.text);
      expect(lines).toEqual(
        plan.beats.flatMap((b) => (b.leader === "nori" ? [b.nori, b.miso] : [b.miso, b.nori])),
      );
      talk.tick(offset + 300015);
      expect(talk.round).toBe(0);
      expect(sim.hostedUntil).toBe(0);
    }
    expect(calls).toBe(2);
    expect(requests).toHaveLength(2);
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});
