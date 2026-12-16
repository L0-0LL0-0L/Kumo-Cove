// Replaying a plan early must not invent a discovery or a completed camp project.
import { describe, it, expect, vi, afterEach } from "vitest";
import { aspiration, freshLife, parseLife, reflect, witness, personal } from "./life";
import { concept, embedBatch, finishRound } from "./learning.server";
import { CHOOSE, readOpenAiText } from "./openai.server";
import { toPublicPayload, type Beat } from "./contract";
const needs = { food: 80, warmth: 90, play: 60, energy: 80, bond: 40 };
const initial = () => ({ life: freshLife(), last: null, needs: { nori: needs, miso: needs } });
const beats: Beat[] = Array.from({ length: 5 }, () => ({
  activity: "swim",
  leader: "miso",
  nori: "Careful.",
  miso: "Follow me!",
}));
const past = { startedAtMs: 1000, generatedAtMs: 331000, interval: 300, round: 12, beats };
const entry = {
  kind: "comb",
  who: "nori",
  day: 4,
  hour: 8,
  weather: "clear",
  decision: true,
  low: false,
} as const;
describe("Kumo Cove memory", () => {
  it("lets the twins take different roles without saturating all traits over long runs", () => {
    const l = freshLife();
    expect(aspiration(l, "nori")).toBe("bamboo");
    expect(aspiration(l, "miso")).toBe("comb");
    for (let day = 0; day < 35; day++) {
      for (const kind of [
        "comb",
        "bamboo",
        "swim",
        "arches",
        "fire",
        "rain",
        "tag",
        "toss",
      ] as const)
        witness(l, { ...entry, kind, day, who: kind === "comb" ? "miso" : "nori" });
      reflect(l, day, 23);
    }
    expect(l.nori.care).toBeGreaterThan(l.miso.care);
    expect(l.miso.curiosity).toBeGreaterThan(l.nori.curiosity);
    expect(Math.max(l.nori.confidence, l.miso.confidence)).toBeLessThan(100);
  });
  afterEach(() => vi.unstubAllGlobals());
  it("does not turn an unsafe swimming proposal or future plan into an event", () => {
    const a = finishRound(initial(), past, past.generatedAtMs + 45000);
    expect(a.events.every((e) => e.payload.kind !== "swim")).toBe(true);
    expect(a.state.life.miso.practice.swim).toBeUndefined();
    expect(finishRound(initial(), past, past.generatedAtMs).events).toHaveLength(0);
  });
  it("replays a shared round deterministically with two perspectives per experience", () => {
    const day = { ...past, generatedAtMs: 1000 };
    const a = finishRound(initial(), day, 301000);
    expect(a.events.length).toBeGreaterThan(1);
    expect(a.memories).toHaveLength(2 * a.events.length);
    expect(a.memories[0]?.note).not.toBe(a.memories[1]?.note);
    expect(a.memories[0]?.embedding).toHaveLength(128);
    expect(a).toEqual(finishRound(initial(), day, 500000));
    expect(parseLife(a.state.life)).toEqual(a.state.life);
  });
  it("derives private notes and one reflection per panda per night from real events", () => {
    const l = freshLife();
    const e = witness(l, entry)!;
    expect(personal(e, "miso")).not.toEqual(personal(e, "nori"));
    expect(witness(l, { ...entry, kind: "patch" })).toBeNull();
    witness(l, { ...entry, kind: "bamboo" });
    expect(witness(l, { ...entry, kind: "patch" })).not.toBeNull();
    expect(l.camp).toMatchObject({ cuttings: 0, fibre: 0, brace: true });
    expect(reflect(l, 4, 12)).toHaveLength(0);
    expect(reflect(l, 4, 22).map((n) => n.who)).toEqual(["nori", "miso"]);
    expect(reflect(l, 5, 1)).toEqual([]);
    expect(l.nori.care).toBeGreaterThan(76);
    expect(l.nights.every((n) => l.events.some((x) => x.id === n.evidence))).toBe(true);
  });
  it("keeps public data bounded and rejects invented fields", () => {
    const l = freshLife();
    for (let i = 0; i < 150; i++) {
      witness(l, { ...entry, day: i });
      reflect(l, i, 22);
    }
    expect(l.events).toHaveLength(72);
    expect(l.nights).toHaveLength(14);
    const p = toPublicPayload(
      {
        source: "ai",
        round: 2,
        generated_at: new Date(100).toISOString(),
        started_at: new Date(0).toISOString(),
        beats,
        recent: [],
        interval_seconds: 300,
      },
      200,
      { round: 1, life: { ...l, nori: { ...l.nori, note: "SECRET" }, raw: "SECRET" } },
    );
    expect(p.observatory?.life).toEqual(l);
    expect(JSON.stringify(p)).not.toContain("SECRET");
    expect(parseLife({ ...l, camp: { ...l.camp, cuttings: -1 } })).toBeNull();
  });
  it("matches related island concepts in the local fallback", () => {
    const sim = (s: string) => concept(s).reduce((p, v, i) => p + v * concept("downpour")[i]!, 0);
    expect(sim("rain")).toBeGreaterThan(sim("fire"));
  });
  it("batches two queries and pending notes in one ordered embedding request", async () => {
    const fetch = vi.fn(async () =>
      Response.json({
        data: [2, 1, 0].map((index) => ({ index, embedding: Array(512).fill(index + 1) })),
      }),
    );
    vi.stubGlobal("fetch", fetch);
    const vectors = await embedBatch(["nori", "miso", "the first storm"], "test");
    expect(vectors.map((v) => v[0])).toEqual([1, 2, 3]);
    expect(fetch).toHaveBeenCalledTimes(1);
    await expect(embedBatch(Array(35).fill("x"), "test")).rejects.toThrow();
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it("never retries when an embedding request fails", async () => {
    const fetch = vi.fn(async () => new Response(null, { status: 429 }));
    vi.stubGlobal("fetch", fetch);
    await expect(embedBatch(["a", "b"], "test")).rejects.toThrow();
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it("accepts only a single recognised tool invocation", () => {
    const call = { type: "function_call", name: CHOOSE, arguments: "{}" };
    expect(readOpenAiText({ output: [call] })).toBe("{}");
    expect(readOpenAiText({ output: [call, call] })).toBe("");
    expect(readOpenAiText({ output: [{ ...call, name: "other" }] })).toBe("");
  });
});

describe("new island experiences", () => {
  it("gives each brother a separate memory of completed games from a shared round", () => {
    const day = {
      ...past,
      generatedAtMs: 1000,
      beats: beats.map((b, i): Beat => ({ ...b, activity: i === 0 ? "duel" : "birds" })),
    };
    const early = finishRound(initial(), day, 8000);
    expect(early.state.life.nori.practice.duel).toBeUndefined();
    const round = finishRound(initial(), day, 114000);
    for (const id of ["duel", "birds"] as const) {
      const event = round.state.life.events.find((e) => e.kind === id && e.decision);
      expect(event).toBeTruthy();
      expect(personal(event!, "nori")).not.toEqual(personal(event!, "miso"));
      for (const who of ["nori", "miso"] as const)
        expect(round.state.life[who].practice[id]).toBeGreaterThan(0);
    }
    expect(parseLife(round.state.life)).toEqual(round.state.life);
  });
});

it("replays the last single minute with fresh moods, observations and a real cache", () => {
  const round = {
    ...past,
    generatedAtMs: 1000,
    interval: 60,
    beats: [{ ...beats[0]!, activity: "explore" as const }],
  };
  const out = finishRound(initial(), round, 61000);
  expect(out.snapshot.life.finds.boxes).toBe(1);
  expect(out.snapshot.life.nori.mind.decisions).toBeGreaterThan(45);
  expect(out.snapshot.life.miso.mind.decisions).toBeGreaterThan(
    out.snapshot.life.nori.mind.decisions,
  );
  expect(out.events.some((e) => e.payload.kind === "explore")).toBe(true);
  expect(finishRound(initial(), round, 5100).snapshot.life.finds.boxes).toBe(0);
});

describe("the shared treehouse", () => {
  it("accepts existing camp saves and keeps one stamp across repeated jobs", () => {
    const old = JSON.parse(JSON.stringify(freshLife()));
    delete old.treehouse;
    old.camp.shoots = 2;
    expect(parseLife(old)).toMatchObject({
      treehouse: { days: 0, lastDay: -1 },
      camp: { shoots: 2 },
    });
    expect(parseLife({ ...old, treehouse: { days: 6, lastDay: 0 } })).toBeNull();
    const visit = {
      ...past,
      generatedAtMs: 1000,
      interval: 60,
      beats: [{ ...beats[0]!, activity: "treehouse" as const }],
    };
    const early = finishRound(initial(), visit, 9100);
    expect(early.state.life.treehouse.days).toBe(0);
    const full = finishRound(initial(), visit, 61000);
    expect(full.snapshot.life.treehouse).toEqual({ days: 1, lastDay: 0 });
    expect(full.events.some((e) => e.payload.kind === "horizon")).toBe(true);
    expect(full.memories.filter((m) => m.note.includes("treehouse"))).toHaveLength(2);
    const repeat = finishRound(full.state, { ...visit, round: 13, generatedAtMs: 61000 }, 121000);
    expect(repeat.snapshot.life.treehouse.days).toBe(1);
    expect(parseLife(repeat.state.life)).toEqual(repeat.state.life);
  });
  it("sets aside time for one job a day even when both brothers keep proposing long journeys", () => {
    let state: Parameters<typeof finishRound>[0] = initial();
    for (let t = 0; t < 24; t++) {
      const now = 1000 + t * 60000;
      const visit = {
        ...past,
        generatedAtMs: now,
        interval: 60,
        round: t + 1,
        beats: [{ ...beats[0]!, activity: "explore" as const }],
      };
      state = finishRound(state, visit, now + 60000).state;
    }
    expect(state.life.treehouse.days).toBeGreaterThanOrEqual(2);
    const days = state.life.events.filter((e) => e.kind === "treehouse").map((e) => e.day);
    expect(new Set(days).size).toBe(days.length);
  });
});

it("writes the actual salvaged part to both memories only after the shared delivery", () => {
  const visit = {
    ...past,
    generatedAtMs: 1000,
    interval: 60,
    beats: [{ ...beats[0]!, activity: "salvage" as const }],
  };
  const early = finishRound(initial(), visit, 6100);
  expect(early.snapshot.life.yard.every((n) => n < 0)).toBe(true);
  const replay = finishRound(initial(), visit, 61000);
  const delivered = replay.events.filter((e) => e.payload.kind === "salvage");
  expect(delivered).toHaveLength(1);
  const f = delivered[0]!.payload;
  expect(f.who).toBe("miso");
  expect(f.decision).toBe(true);
  expect(replay.snapshot.life.yard[f.part!]).toBe(0);
  expect(replay.memories.filter((m) => m.note.includes("Our idea"))).toHaveLength(2);
});
