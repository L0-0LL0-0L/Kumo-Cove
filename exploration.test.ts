// The tests walk the route so a planned visit alone cannot award jewellery.
import { describe, it, expect } from "vitest";
import { Simulation } from "./sim";
import { dist } from "./mathx";
import { heightAt, inland } from "./world";
import {
  emptyFinds,
  cacheSite,
  collect,
  openNote,
  LETTERS,
  JEWELS,
  mapPoint,
  readFinds,
} from "./exploration";
import { sense, radius } from "./temperament";
import { parseLife } from "./life";
function sunny(seed = 21) {
  const s = new Simulation({ seed, now: () => 1000 });
  s.setTime("noon");
  s.setWeather("clear");
  return s;
}
function step(s: Simulation, duration: number, each = () => {}) {
  for (let i = 0; i < duration * 30; i++) {
    s.step(1 / 30);
    each();
  }
}
describe("Bellwake journeys", () => {
  it("reaches every far beach on foot with a new cache and a dry way back", () => {
    const seen = new Set();
    for (let n = 0; n < 5; n++) {
      const s = sunny();
      s.life.finds.boxes = n;
      const site = cacheSite(s.day, n);
      seen.add(site.index);
      expect(site.point[0]).toBeLessThan(-34);
      expect(inland(...site.point)).toBeGreaterThan(4);
      s.requestGame("explore");
      let min = 100,
        max = 0,
        finished = false;
      step(s, 65, () => {
        if (s.activity !== "explore") return;
        for (const t of s.twins) min = Math.min(min, heightAt(t.x, t.z) - s.tide);
        max = Math.max(max, dist(s.nori.x, s.nori.z, s.miso.x, s.miso.z));
        if (s.journey.phase === "home" && s.nori.x > -3) finished = true;
      });
      expect(s.life.finds.boxes, site.name).toBe(n + 1);
      expect(finished, site.name).toBe(true);
      expect(min).toBeGreaterThan(0);
      expect(max).toBeLessThan(5);
    }
    expect(seen.size).toBe(5);
  });
  it("retains inventory and both emotions after reloading and rejects invented prizes", () => {
    const s = sunny();
    s.requestGame("explore");
    step(s, 32);
    const f = s.life.finds;
    expect(f.boxes).toBe(1);
    expect(f.coins).toBeGreaterThanOrEqual(4);
    expect(f.coins).toBeLessThanOrEqual(10);
    expect(f.charms).toHaveLength(2);
    expect(f.worn.miso).not.toBe(f.worn.nori);
    const saved = JSON.parse(JSON.stringify(s.serialize()));
    const other = sunny();
    other.restore(saved);
    expect(other.life.finds).toEqual(f);
    expect(other.life.nori.mind).toEqual(s.life.nori.mind);
    expect(readFinds({ ...f, worn: { nori: 88, miso: -1 } })).toBeNull();
    delete saved.life.finds;
    delete saved.life.nori.mind;
    delete saved.life.miso.mind;
    expect(parseLife(saved.life)?.finds).toEqual(emptyFinds());
  });
  it("does not award unopened chests or unread letters", () => {
    for (const id of ["explore", "bottle"] as const) {
      const s = sunny();
      s.requestGame(id);
      step(s, id === "bottle" ? 2 : 23);
      expect(s.journey.busy).toBe(true);
      s.setWeather("rain");
      step(s, 4);
      expect(s.life.finds.boxes + s.life.finds.bottles).toBe(0);
      expect(s.journey.busy).toBe(false);
    }
  });
  it("visits chart coordinates without spawning a reward on demand", () => {
    const s = sunny();
    const target = mapPoint(-23, -22);
    s.requestGame("explore", target);
    step(s, 36);
    expect(s.life.finds.walks).toBe(1);
    expect(s.life.finds.boxes).toBe(0);
    expect(inland(...mapPoint(-500, 12))).toBeGreaterThan(3.8);
  });
  it("collects each of twelve letters and six jewels before recycling", () => {
    const s = sunny();
    s.requestGame("bottle");
    step(s, 9);
    const f = s.life.finds;
    expect(f.notes).toHaveLength(1);
    expect(LETTERS[s.journey.letter]?.[1].length).toBeGreaterThan(40);
    for (let k = 1; k < LETTERS.length; k++) openNote(f, 2);
    expect(f.notes).toHaveLength(LETTERS.length);
    for (let k = 0; k < 3; k++) collect(f, k, 1);
    expect(f.charms).toHaveLength(JEWELS.length);
  });
});
describe("Two independent temperaments", () => {
  it("comes looking for company after separation and gains confidence while exploring safely", () => {
    const s = sunny();
    const t = s.nori,
      o = s.miso,
      m = s.life.nori.mind;
    const base = m.company;
    const test = (gap: number, rain: number) => {
      for (let i = 0; i < 48; i++)
        sense(m, t, { ...o, x: t.x + gap, z: t.z }, rain, 12, "interlude", 1);
    };
    test(8, 0);
    expect(m.mood).toBe("Lonely");
    expect(m.company).toBeGreaterThan(base);
    const before = m.confidence,
      limit = radius(m);
    test(2.02, 0);
    expect(m.confidence).toBeGreaterThan(before);
    expect(m.company).toBeLessThan(base);
    expect(radius(m)).toBeGreaterThan(limit);
    test(1, 1);
    expect(m.company).toBeGreaterThan(base);
    expect(s.life.miso.mind.decisions).toBe(0);
  });
  it("can separate, choose different wishes and reunite without a model or a bell", () => {
    const s = sunny();
    s.plan("interlude", 50, "1/0", "nori");
    let max = 0,
      joined = false,
      distinct = false;
    step(s, 19, () => {
      const gap = dist(s.nori.x, s.nori.z, s.miso.x, s.miso.z);
      if (gap > max) max = gap;
      if (max > 2.2 && gap < 1.58) joined = true;
      if (s.life.nori.mind.mood !== s.life.miso.mind.mood) distinct = true;
    });
    expect(s.life.miso.mind.decisions).toBeGreaterThan(s.life.nori.mind.decisions);
    expect(distinct).toBe(true);
    expect(joined).toBe(true);
  });
});
describe("Dives", () => {
  it("both brothers can choose to dive or to stay up, including at low tide", () => {
    const dived = new Set(),
      skipped = new Set();
    for (let k = 1; k <= 17; k++) {
      const s = sunny(k);
      s.requestSwim();
      const who = new Set();
      let far = 0,
        valid = true;
      step(s, 30, () => {
        if (s.nori.dive > 0 && s.miso.dive > 0) valid = false;
        for (const t of s.twins) {
          far = Math.max(far, t.x);
          if (t.dive > 0.9) {
            who.add(t.id);
            if (s.tide - heightAt(t.x, t.z) < 1) valid = false;
          }
        }
      });
      expect(far).toBeGreaterThan(10);
      expect(far).toBeLessThan(11.65);
      expect(valid).toBe(true);
      expect(s.inSea).toBe(false);
      for (const t of s.twins) (who.has(t.id) ? dived : skipped).add(t.id);
    }
    expect(dived.size).toBe(2);
    expect(skipped.size).toBe(2);
  });
  it("surfaces smoothly if a shower starts under water", () => {
    const s = sunny(1);
    s.requestSwim();
    let triggered = false,
      jump = 0;
    step(s, 30, () => {
      if (s.miso.dive > 0.94 && !triggered) {
        s.setWeather("rain");
        triggered = true;
      }
      if (triggered) jump = Math.max(jump, s.miso.dive);
    });
    expect(triggered).toBe(true);
    expect(jump).toBeGreaterThan(0.9);
    expect(s.miso.dive).toBe(0);
    expect(s.inSea).toBe(false);
  });
});
