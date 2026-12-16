// Check both speaker order and expiry so an unfinished conversation cannot outlive its round.
import { describe, it, expect } from "vitest";
import { Conversation, parseWorld } from "./minds";
import { Simulation } from "./sim";
const t0 = 1736000000000;
const sample = (round = 1) => ({
  version: 1,
  startedAtMs: t0,
  serverTimeMs: t0 + 50,
  generatedAtMs: t0 + 20,
  intervalSeconds: 300,
  source: "ai",
  round,
  beats: Array.from({ length: 5 }, (_, i) => ({
    activity: i === 0 ? "swim" : "tag",
    leader: i % 2 ? "miso" : "nori",
    nori: "Ready to go?",
    miso: "Let’s race!",
  })),
  recent: [],
});
function advance(c: Conversation, t: number, from = t0) {
  for (let i = 0; i < t * 30; i++) {
    const now = from + (i * 1000) / 30;
    c.tick(now);
    c.sim.step(1 / 30);
    c.tick(now + 1000 / 30);
  }
}
describe("a shared round", () => {
  it("rejects broken plans and unrecognised actions or speakers", () => {
    for (const patch of [
      { leader: "crab" },
      { miso: 12 },
      { activity: "downstream" },
      { nori: "  " },
      { nori: "x".repeat(500) },
    ]) {
      const x = sample();
      Object.assign(x.beats[0]!, patch);
      expect(parseWorld(x)).toBeNull();
    }
    expect(parseWorld({ ...sample(), beats: [] })).toBeNull();
    expect(
      parseWorld({ ...sample(), source: "waiting", generatedAtMs: null, beats: [], round: 0 }),
    ).toBeTruthy();
  });
  it("applies one hosted choice, then the leader speaks and his brother replies", () => {
    const c = new Conversation(new Simulation());
    expect(c.accept(sample(), t0)).toBe(true);
    advance(c, 14);
    expect(c.sim.activity).toBe("swim");
    expect(c.sim.decisionCount).toBe(1);
    expect(c.history.map((x) => [x.round, x.who, x.text])).toEqual([
      [1, "miso", "Let’s race!"],
      [1, "nori", "Ready to go?"],
    ]);
    c.accept({ ...sample(), serverTimeMs: t0 + 21000 }, t0 + 21000);
    advance(c, 22, t0 + 21000);
    expect(c.sim.decisionCount).toBe(1);
    advance(c, 12, t0 + 61000);
    expect(c.sim.decisionCount).toBe(2);
    expect(c.history[1]!.who).toBe("miso");
    expect(c.history[0]!.who).toBe("nori");
    expect(c.accept(sample(), t0 + 89000)).toBe(false);
  });
  it("uses the server clock when a viewer's device clock is wrong", () => {
    const c = new Conversation(new Simulation());
    c.accept({ ...sample(), serverTimeMs: t0 + 122000 }, 1452);
    c.tick(1452);
    expect(c.sim.worldSeconds).toBeCloseTo(122);
    expect(c.round).toBe(1);
    c.tick(195000);
    expect(c.round).toBe(0);
    expect(c.sim.hostedUntil).toBe(0);
  });
  it("keeps both offline voices available and labels their lines", () => {
    const c = new Conversation(new Simulation());
    advance(c, 10);
    expect(c.history.map((v) => v.who)).toEqual(["nori", "miso"]);
    expect(c.history.every((v) => v.round === 0)).toBe(true);
    expect(c.status).toMatch(/Offline/);
  });
});

it("accepts one unexpired minute, then stops calling the old plan live", () => {
  const x = sample();
  x.intervalSeconds = 60;
  x.beats = x.beats.slice(0, 1);
  const c = new Conversation(new Simulation());
  expect(c.accept(x, t0)).toBe(true);
  advance(c, 6);
  expect(c.sim.decisionCount).toBe(1);
  expect(c.sim.activity).toBe("swim");
  c.tick(t0 + 61000);
  expect(c.status).not.toContain("Live");
  expect(parseWorld({ ...x, beats: sample().beats })).toBeNull();
});

it("lets the second brother reply if the activity changes mid-sentence", () => {
  const x = sample();
  x.intervalSeconds = 60;
  x.beats = x.beats.slice(0, 1);
  x.beats[0]!.activity = "rest";
  const c = new Conversation(new Simulation());
  c.accept(x, t0);
  advance(c, 5);
  expect(c.history).toHaveLength(1);
  c.sim.tapBell();
  c.sim.tapBell();
  advance(c, 8, t0 + 5000);
  expect(c.history.map((v) => v.who)).toEqual(["miso", "nori"]);
});
