// Allow the full airborne sequence to finish before checking the next hosted decision.
import { describe, expect, it } from "vitest";

import { YARD } from "./world";
import { parseLife } from "./life";
import { available, emptyYard, highWater, kitReady, landings, PARTS, stored } from "./salvage";
import { loadSave, writeSave } from "./persist";
import { DAY_SECONDS, hourOf, isNight } from "./clock";
import { dist } from "./mathx";
import { RUN_SPEED, Simulation, chooseActivity, type ChoiceContext } from "./sim";
import type { ActivityId, Needs } from "./types";
import { daySchedule, weatherAt } from "./weather";
import {
  ARCHES,
  TREE_AZ,
  LOFT_Y,
  TIDAL_ROUTE,
  WRECK_LOOKOUT,
  WRECK,
  WRECK_WALK,
  causewayOpen,
  heightAt,
  inLagoon,
  sheltered,
  tideAt,
  wreckWalkDistance,
} from "./world";

const DT = 1 / 30;
const run = (sim: Simulation, seconds: number, each?: () => void) => {
  for (let t = 0; t < seconds; t += DT) {
    sim.step(DT);
    each?.();
  }
};
const needs = (over: Partial<Needs> = {}): Needs => ({
  hunger: 0.8,
  energy: 0.8,
  warmth: 0.8,
  play: 0.8,
  bond: 0.8,
  ...over,
});
const ctx = (over: Partial<ChoiceContext> = {}): ChoiceContext => ({
  hour: 11,
  rain: 0,
  tide: 0.2,
  day: 0,
  nori: needs(),
  miso: needs(),
  recent: [],
  lastArchDay: -1,
  rand: () => 0.5,
  ...over,
});

describe("clock and weather", () => {
  it("opens in late morning and a day lasts twelve minutes", () => {
    expect(hourOf(0)).toBeCloseTo(10.5);
    expect(hourOf(DAY_SECONDS)).toBeCloseTo(10.5);
    expect(DAY_SECONDS).toBe(720);
  });

  it("opens under a clear sky and showers return to clear several times a day", () => {
    expect(weatherAt(0, 10.5)).toBe("clear");
    for (const day of [0, 1, 5]) {
      const kinds = daySchedule(day).map((s) => s.kind);
      const showers = kinds.filter((k, i) => k === "rain" && kinds[i + 1] === "clear").length;
      expect(showers).toBeGreaterThanOrEqual(3);
      expect(kinds).toContain("breezy");
      expect(kinds).toContain("overcast");
    }
  });

  it("keeps the wreck walkway tidal and the wreck's shoal under water", () => {
    for (let i = 0; i < WRECK_WALK.length - 1; i++) {
      const a = WRECK_WALK[i]!;
      const b = WRECK_WALK[i + 1]!;
      for (const t of [0, 0.5, 1]) {
        const h = heightAt(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t);
        expect(h).toBeGreaterThan(tideAt(14) + 0.07);
        // The enlarged permanent island joins the tidal stones at their inner end.
        if (a[0] + (b[0] - a[0]) * t > 15) expect(h).toBeLessThan(tideAt(8));
      }
    }
    expect(heightAt(WRECK[0], WRECK[1])).toBeLessThan(tideAt(14) - 0.3);
    expect(wreckWalkDistance(WRECK[0], WRECK[1])).toBeGreaterThan(3);
  });

  it("provides a broad dry terrace and a continuous low-tide lane to the wreck", () => {
    for (const dx of [-2, 0, 2])
      for (const dz of [-1.5, 0, 1.5])
        expect(heightAt(ARCHES[0] + dx, ARCHES[1] + dz)).toBeGreaterThan(0.35);
    for (let i = 0; i < TIDAL_ROUTE.length - 1; i++) {
      const a = TIDAL_ROUTE[i]!;
      const b = TIDAL_ROUTE[i + 1]!;
      const length = dist(a[0], a[1], b[0], b[1]);
      for (let t = 0; t <= 1; t += 0.05)
        for (const offset of [-0.35, 0, 0.35]) {
          const x = a[0] + (b[0] - a[0]) * t - ((b[1] - a[1]) / length) * offset;
          const z = a[1] + (b[1] - a[1]) * t + ((b[0] - a[0]) / length) * offset;
          expect(heightAt(x, z), `lane at ${x}, ${z}`).toBeGreaterThan(tideAt(14) + 0.07);
        }
    }
  });

  it("moves the tide so the causeway opens only around low water", () => {
    expect(causewayOpen(tideAt(14))).toBe(true);
    expect(causewayOpen(tideAt(8))).toBe(false);
  });
});

describe("choosing what to do", () => {
  it("shelters when it rains, whatever else they want", () => {
    expect(chooseActivity(ctx({ rain: 0.8, nori: needs({ hunger: 0.05 }) }))).toBe("rain");
  });
  it("sleeps at night and warms up first if one brother is cold", () => {
    expect(chooseActivity(ctx({ hour: 23 }))).toBe("sleep");
    expect(chooseActivity(ctx({ hour: 23, miso: needs({ warmth: 0.1 }) }))).toBe("fire");
  });
  it("lets either brother's hunger send them both to the bamboo", () => {
    expect(chooseActivity(ctx({ miso: needs({ hunger: 0.1 }) }))).toBe("bamboo");
    expect(chooseActivity(ctx({ nori: needs({ hunger: 0.1 }) }))).toBe("bamboo");
  });
  it("goes to the fire when cold by day and plays when bored", () => {
    expect(chooseActivity(ctx({ nori: needs({ warmth: 0.1 }) }))).toBe("fire");
    expect(["toss", "tag"]).toContain(
      chooseActivity(ctx({ nori: needs({ play: 0 }), miso: needs({ play: 0 }) })),
    );
  });
  it("does not repeat what they just did", () => {
    const bored = { nori: needs({ play: 0.1 }), miso: needs({ play: 0.1 }) };
    const first = chooseActivity(ctx(bored));
    expect(chooseActivity(ctx({ ...bored, recent: [first] }))).not.toBe(first);
  });
  it("walks to the arches only at low tide", () => {
    expect(chooseActivity(ctx({ tide: -0.28, hour: 14 }))).toBe("arches");
    expect(chooseActivity(ctx({ tide: 0.2, hour: 14 }))).not.toBe("arches");
  });
});

describe("the living island", () => {
  it("walks both brothers past the arches to the wreck lookout and back without teleporting", () => {
    const sim = new Simulation({ seed: 1 });
    sim.worldSeconds = (14 - 10.5) * 30;
    sim.setWeather("clear");
    sim.plan("arches", 180, "test-wreck-walk");
    let prev = sim.twins.map((t) => [t.x, t.z] as const);
    const visited = new Set<string>();
    let returned = false;
    run(sim, 120, () => {
      for (const [i, twin] of sim.twins.entries()) {
        expect(dist(twin.x, twin.z, prev[i]![0], prev[i]![1])).toBeLessThan(RUN_SPEED * DT + 0.06);
        if (dist(twin.x, twin.z, WRECK_LOOKOUT[0], WRECK_LOOKOUT[1]) < 1) visited.add(twin.id);
        if (sim.activity === "arches" && twin.x > 7)
          expect(heightAt(twin.x, twin.z)).toBeGreaterThan(sim.tide + 0.02);
      }
      prev = sim.twins.map((t) => [t.x, t.z] as const);
      if (visited.size === 2 && sim.twins.every((t) => t.x < 6 && t.z > -10)) returned = true;
    });
    expect(visited).toEqual(new Set(["nori", "miso"]));
    expect(returned).toBe(true);
  });

  it("opens with both brothers together, tossing the orange from paw to paw", () => {
    const sim = new Simulation({ seed: 1 });
    expect(sim.activity).toBe("toss");
    expect(dist(sim.nori.x, sim.nori.z, sim.miso.x, sim.miso.z)).toBeLessThan(2);
    const holders = new Set<string>();
    let flights = 0;
    let wasAir = false;
    run(sim, 14, () => {
      if (sim.orange.mode === "held") holders.add(sim.orange.holder);
      const air = sim.orange.mode === "air";
      if (air && !wasAir) flights++;
      wasAir = air;
    });
    expect(holders).toEqual(new Set(["nori", "miso"]));
    expect(flights).toBeGreaterThanOrEqual(4);
  });

  it(
    "never teleports a brother or the orange, across a whole day of weather",
    { timeout: 30000 },
    () => {
      const sim = new Simulation({ seed: 7 });
      let prev = sim.twins.map((t) => [t.x, t.z] as const);
      let prevOrange = sim.orangePosition();
      let worst = 0;
      let worstOrange = 0;
      run(sim, DAY_SECONDS, () => {
        sim.twins.forEach((t, i) => {
          const p = prev[i]!;
          worst = Math.max(worst, Math.hypot(t.x - p[0], t.z - p[1]));
        });
        prev = sim.twins.map((t) => [t.x, t.z] as const);
        const o = sim.orangePosition();
        worstOrange = Math.max(worstOrange, Math.hypot(o[0] - prevOrange[0], o[2] - prevOrange[2]));
        prevOrange = o;
        for (const t of sim.twins) {
          for (const v of Object.values(t.needs)) {
            expect(v).toBeGreaterThanOrEqual(0);
            expect(v).toBeLessThanOrEqual(1);
          }
        }
      });
      expect(worst).toBeLessThan(RUN_SPEED * 1.1 * DT + 0.06);
      expect(worstOrange).toBeLessThan(0.5);
    },
  );

  it("starts a paired activity every 15 to 30 seconds or so by day", () => {
    const sim = new Simulation({ seed: 3 });
    run(sim, 200);
    const gaps = sim.pairedStarts.slice(1).map((t, i) => t - sim.pairedStarts[i]!);
    expect(gaps.length).toBeGreaterThanOrEqual(5);
    const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    expect(mean).toBeGreaterThan(14);
    expect(mean).toBeLessThan(42);
  });

  it("does many different things in a day and remembers them in both voices", () => {
    const sim = new Simulation({ seed: 11 });
    const seen = new Set<ActivityId>();
    run(sim, DAY_SECONDS, () => seen.add(sim.activity));
    for (const a of ["toss", "tag", "comb", "bamboo", "rain", "fire", "sleep"] as const) {
      expect(seen, `expected ${a}`).toContain(a);
    }
    expect(sim.memories.length).toBeGreaterThan(10);
    expect(new Set(sim.memories.map((m) => m.who))).toEqual(new Set(["nori", "miso"]));
  });

  it("gets both brothers under the sailcloth when rain is chosen", () => {
    const sim = new Simulation({ seed: 5 });
    run(sim, 5);
    sim.setWeather("rain");
    run(sim, 16);
    expect(sim.activity).toBe("rain");
    for (const t of sim.twins) expect(sheltered(t.x, t.z)).toBe(true);
    sim.resumeNatural();
    run(sim, 30);
    expect(sim.weather.rain).toBeLessThan(0.1);
    expect(sim.activity).not.toBe("rain");
  });

  it("curls both brothers up in the tent at night and wakes them in the morning", () => {
    const sim = new Simulation({ seed: 9 });
    sim.setTime("night");
    run(sim, 45);
    expect(isNight(sim.hour)).toBe(true);
    for (const t of sim.twins) {
      expect(t.posture).toBe("curl");
      expect(sheltered(t.x, t.z)).toBe(true);
    }
    sim.setTime("noon");
    run(sim, 6);
    for (const t of sim.twins) expect(t.posture).not.toBe("curl");
  });

  it("brings the brothers together when the bell is tapped twice, not once", () => {
    const sim = new Simulation({ seed: 21 });
    run(sim, 3);
    expect(sim.tapBell()).toBe(1);
    run(sim, 4);
    expect(sim.activity).not.toBe("bell");
    // wait for a spell apart
    let guard = 0;
    while (dist(sim.nori.x, sim.nori.z, sim.miso.x, sim.miso.z) < 3 && guard++ < 30 * 400)
      sim.step(DT);
    expect(dist(sim.nori.x, sim.nori.z, sim.miso.x, sim.miso.z)).toBeGreaterThanOrEqual(3);
    const bond = sim.miso.needs.bond;
    sim.tapBell();
    expect(sim.tapBell()).toBe(2);
    let closest = Infinity;
    let wasBell = false;
    run(sim, 9, () => {
      if (sim.activity === "bell") {
        wasBell = true;
        closest = Math.min(closest, dist(sim.nori.x, sim.nori.z, sim.miso.x, sim.miso.z));
      }
    });
    expect(wasBell).toBe(true);
    expect(closest).toBeLessThan(1);
    expect(sim.memories.some((m) => m.kind === "bell")).toBe(true);
    expect(sim.miso.needs.bond).toBeGreaterThanOrEqual(bond - 0.05);
  });

  it("gives each brother his own reaction to a tap", () => {
    const sim = new Simulation({ seed: 2 });
    sim.poke("nori");
    sim.poke("miso");
    expect(sim.nori.reaction).toBe("shy");
    expect(sim.miso.reaction).toBe("hop");
    run(sim, 2.2);
    expect(sim.nori.reaction).toBe("none");
  });

  it("keeps the brothers on dry ground outside the swimming cove", () => {
    const sim = new Simulation({ seed: 13 });
    run(sim, 400, () => {
      for (const t of sim.twins) {
        const wet = sim.activity === "swim" && inLagoon(t.x, t.z);
        expect(heightAt(t.x, t.z)).toBeGreaterThan(sim.tide - (wet ? 1.26 : 0.2));
      }
    });
  });

  it("saves, and on return catches up on the time away", () => {
    let now = 1_000_000;
    const sim = new Simulation({ seed: 4, now: () => now });
    run(sim, 60);
    const save = JSON.parse(JSON.stringify(sim.serialize())) as ReturnType<Simulation["serialize"]>;
    const before = save.memories.length;
    now += 400_000; // 400 real seconds later
    const back = new Simulation({ seed: 4, now: () => now });
    back.restore(save);
    expect(back.worldSeconds).toBeCloseTo(save.worldSeconds + 400, 3);
    expect(back.memories.length).toBeGreaterThan(before);
    expect(back.memories.slice(0, before).map((m) => m.text)).toEqual(
      save.memories.map((m) => m.text),
    );
    const times = back.memories.map((m) => m.at);
    expect([...times].sort((a, b) => a - b)).toEqual(times);
    expect(dist(back.nori.x, back.nori.z, back.miso.x, back.miso.z)).toBeLessThan(2.5);
  });
});

describe("returning to the beach", () => {
  it("treats unavailable or broken storage as a new visit", () => {
    const blocked = {
      getItem() {
        throw new Error("blocked");
      },
      setItem() {
        throw new Error("blocked");
      },
    };
    expect(loadSave(blocked)).toBeNull();
    expect(() => writeSave(blocked, new Simulation().serialize())).not.toThrow();
    const data = new Simulation().serialize();
    for (const raw of [
      "broken",
      JSON.stringify({ ...data, needs: {} }),
      JSON.stringify({ ...data, memories: [{ who: "oops" }] }),
    ]) {
      expect(loadSave({ getItem: () => raw })).toBeNull();
    }
  });
  it("lets the tide and sun resume after a manual weather change", () => {
    const sim = new Simulation();
    sim.setTime("sunrise");
    sim.setWeather("rain");
    run(sim, 14);
    expect(sim.hour).toBeCloseTo(6.45);
    expect(sim.weather.rain).toBeGreaterThan(0.94);
    sim.resumeNatural();
    run(sim, 9);
    expect(sim.hour).toBeCloseTo(hourOf(sim.elapsed));
    expect(sim.tide).toBeCloseTo(tideAt(sim.naturalHour));
    expect(sim.weather.rain).toBeLessThan(0.01);
  });
  it("seats the brothers side by side, beyond the fire ring", () => {
    const sim = new Simulation();
    let together = false;
    run(sim, 280, () => {
      if (sim.nori.gesture === "warm" && sim.miso.gesture === "warm" && sim.activity === "fire") {
        together = true;
        expect(sim.miso.x - sim.nori.x).toBeGreaterThan(0.4);
        expect(dist(sim.miso.x, sim.miso.z, sim.nori.x, sim.nori.z)).toBeGreaterThan(0.64);
        expect(dist(sim.miso.x, sim.miso.z, sim.nori.x, sim.nori.z)).toBeLessThan(1.3);
      }
    });
    expect(together).toBe(true);
  });
  it("keeps recent memories bounded and in order even after long absences", () => {
    let now = 0;
    const sim = new Simulation({ now: () => now });
    for (let i = 0; i < 36; i++) {
      now += 900000;
      sim.catchUp(900);
    }
    expect(sim.memories).toHaveLength(90);
    const times = sim.memories.map((x) => x.at);
    expect([...times].sort((a, b) => a - b)).toEqual(times);
  });
});

describe("the cove", () => {
  it.each([8, 14])("keeps both swimmers in the inlet at %s:00 and lets both splash", (hour) => {
    const sim = new Simulation();
    sim.worldSeconds = 720 + (hour - 10.5) * 30;
    sim.setWeather("clear");
    expect(sim.requestSwim()).toBe("swim");
    const wet = new Set(),
      beats = new Set();
    const before = sim.twins.map((t) => [t.x, t.z]);
    run(sim, 28, () => {
      for (const [i, t] of sim.twins.entries()) {
        expect(dist(before[i]![0]!, before[i]![1]!, t.x, t.z)).toBeLessThan(0.14);
        before[i] = [t.x, t.z];
        if (sim.tide - heightAt(t.x, t.z) > 0.2) {
          expect(inLagoon(t.x, t.z)).toBe(true);
          expect(sim.tide - heightAt(t.x, t.z)).toBeLessThan(t.x < 8.85 ? 1.26 : 1.72);
          expect(t.x).toBeLessThan(11.65);
          wet.add(t.id);
        }
        if (t.gesture === "splash") beats.add(t.id);
      }
    });
    expect(wet.size).toBe(2);
    expect(beats.size).toBe(2);
    expect(sim.inSea).toBe(false);
    expect(sim.events.filter((e) => e.type === "splash")).toHaveLength(2);
  });
  it.each(["bell", "rain", "night", "recall"])(
    "walks back through the foam on %s without teleporting",
    (cause) => {
      const sim = new Simulation();
      sim.requestSwim();
      run(sim, 10);
      expect(sim.inSea).toBe(true);
      if (cause === "rain") sim.setWeather("rain");
      if (cause === "bell") {
        sim.tapBell();
        sim.tapBell();
      }
      if (cause === "night") sim.setTime("night");
      if (cause === "recall") expect(sim.requestSwim()).toBe("back");
      let x = sim.miso.x,
        seen = false;
      run(sim, 12, () => {
        expect(Math.abs(x - sim.miso.x)).toBeLessThan(0.15);
        x = sim.miso.x;
        if (sim.activity === "bell") seen = true;
      });
      expect(sim.inSea).toBe(false);
      if (cause === "bell") expect(seen).toBe(true);
      if (cause === "rain") expect(sim.twins.every((t) => sheltered(t.x, t.z))).toBe(true);
    },
  );
  it("guards manual and agent swim requests during rain and at night", () => {
    const sim = new Simulation();
    sim.setWeather("rain");
    expect(sim.requestSwim()).toBe("unsafe");
    sim.plan("swim", 5, "a");
    run(sim, 10);
    sim.setTime("night");
    sim.setWeather("clear");
    run(sim, 6);
    expect(sim.requestSwim()).toBe("unsafe");
    sim.plan("swim", 3, "b");
    run(sim, 5);
    sim.resumeNatural();
    run(sim, 3);
    expect(sim.decisionCount).toBe(0);
  });
});

describe("Kumo Cove projects", () => {
  it.each(["plant", "patch"] as const)(
    "walks to %s, finishes work before consuming supplies and persists it",
    (task) => {
      const sim = new Simulation({ seed: 541 });
      sim.setTime("noon");
      sim.setWeather("clear");
      const camp = sim.life.camp;
      camp.cuttings = camp.water = camp.fibre = 1;
      sim.plan(task, 55, "brothers", "miso");
      run(sim, 2);
      expect(camp.cuttings).toBe(1);
      for (let n = 0; n < 1600 && !sim.life.events.some((e) => e.kind === task); n++) sim.step(DT);
      expect(sim.life.events.find((e) => e.kind === task)).toMatchObject({
        decision: true,
        who: "miso",
      });
      expect(camp.cuttings).toBe(0);
      expect(camp.shoots).toBe(Number(task === "plant"));
      expect(camp.brace).toBe(task === "patch");
      expect(camp.water + camp.fibre).toBe(1);
      expect(sim.serialize().life?.camp).toEqual(camp);
    },
  );
});

describe("games on the sand", () => {
  function sunny() {
    const s = new Simulation({ seed: 46 });
    s.setTime("noon");
    s.setWeather("clear");
    return s;
  }
  it("visits the beach and plays Two Captains autonomously in sunshine", () => {
    const sim = sunny();
    const visits = new Set<ActivityId>();
    run(sim, 180, () => visits.add(sim.activity));
    expect(visits.has("duel") && visits.has("birds")).toBe(true);
    expect(sim.life.events.some((e) => e.kind === "birds")).toBe(true);
    expect(sim.life.events.some((e) => e.kind === "duel")).toBe(true);
  });
  it("lands three birds, lets them peck and hop, then chases them to takeoff", () => {
    const sim = sunny(),
      flock = sim.flock;
    sim.requestBirds();
    const phases = flock.birds.map(() => new Set<string>()),
      running = new Set<string>();
    let first = -1,
      last = -1,
      airborne = 0,
      under = 0,
      alertDistance = 99,
      pecks = 0;
    run(sim, 25, () => {
      if (flock.chasing) for (const t of sim.twins) if (t.speed > 1.2) running.add(t.id);
      for (const b of flock.birds) {
        const seen = phases[b.index]!;
        if (!seen.has("flutter") && b.motion === "flutter" && alertDistance === 99)
          alertDistance = Math.min(...sim.twins.map((t) => dist(t.x, t.z, b.x, b.z)));
        seen.add(b.motion);
        if (b.motion === "away") continue;
        if (b.peck > 0.5) pecks++;
        if (b.motion === "leaving") {
          if (first < 0) first = sim.elapsed;
          last = sim.elapsed;
          airborne = Math.max(airborne, b.lift);
        }
        under = Math.min(under, b.y - heightAt(b.x, b.z));
      }
    });
    for (const seen of phases)
      expect([...seen]).toEqual(
        expect.arrayContaining(["arriving", "perched", "hop", "flutter", "leaving", "away"]),
      );
    expect(under).toBeGreaterThanOrEqual(-1e-6);
    expect(airborne).toBeGreaterThan(3);
    expect(pecks).toBeGreaterThan(5);
    expect(last - first).toBeLessThan(4.4);
    expect(alertDistance).toBeLessThan(1.26);
    expect([...running].sort()).toEqual(["miso", "nori"]);
    expect(flock.visible).toBe(false);
    expect(sim.memories.filter((e) => e.kind === "birds")).toHaveLength(1);
    expect(sim.life.nori.practice.birds).toBe(1);
    expect(sim.life.miso.practice.birds).toBe(1);
  });
  it("snaps two stems, carries one apiece and puts them down after six taps", () => {
    const sim = sunny();
    sim.requestGame("duel");
    const phases = new Set<string>();
    const wood: string[] = [];
    let carried = 0;
    run(sim, 30, () => {
      phases.add(sim.gamePhase);
      if (sim.gamePhase === "carry" && sim.twins.every((t) => t.carry === "stick" && t.speed > 0.8))
        carried++;
      for (const e of sim.events.splice(0)) if (e.type === "wood") wood.push(e.sound);
    });
    expect([...phases]).toEqual(["grove", "carry", "bow", "taps", "lower", "laugh", "off"]);
    expect(wood).toEqual(["snap", "snap", ...Array(6).fill("tap")]);
    expect(carried).toBeGreaterThan(35);
    expect(sim.twins.every((t) => t.carry !== "stick")).toBe(true);
    expect(sim.life.events.filter((e) => e.kind === "duel")).toHaveLength(1);
    expect(sim.life.camp.cuttings).toBe(0);
  });
  for (const activity of ["duel", "birds"] as const) {
    it("releases props and clears a " + activity + " game when interrupted", () => {
      const sim = sunny();
      sim.requestGame(activity);
      run(sim, 8);
      expect(sim.activity).toBe(activity);
      if (activity === "birds") sim.setWeather("rain");
      else {
        sim.tapBell();
        sim.tapBell();
      }
      run(sim, 4);
      expect(sim.twins.every((t) => t.carry !== "stick")).toBe(true);
      expect(sim.flock.visible).toBe(false);
      expect(sim.life.events.some((e) => e.kind === activity)).toBe(false);
    });
    it("prevents a night " + activity + " proposal from recording a memory", () => {
      const sim = sunny();
      sim.setTime("night");
      sim.plan(activity, 60, "night");
      run(sim, 35);
      expect(sim.life.events.some((e) => e.kind === activity)).toBe(false);
      expect(sim.decisionCount).toBe(0);
    });
    it("keeps the hosted " + activity + " choice and plays the following beat", () => {
      const sim = sunny();
      sim.plan(activity, 60, "one", "miso");
      run(sim, 8);
      expect(sim.activeDecision).toBe("one");
      sim.plan("tag", 55, "two", "nori");
      run(sim, activity === "duel" ? 24 : 19);
      expect(sim.life.events.find((e) => e.kind === activity)).toMatchObject({
        decision: true,
        who: "miso",
      });
      expect(sim.decisionCount).toBe(2);
    });
  }
});
describe("The Quiet Branch", () => {
  function climb(light: "noon" | "night" | "sunset" = "sunset") {
    const sim = new Simulation({ seed: 581, now: () => 560000 });
    sim.setWeather("clear");
    sim.setTime(light);
    sim.requestGame("treehouse");
    return sim;
  }
  function waitFor(sim: Simulation, phase: Simulation["perch"], limit = 38) {
    for (let i = 0; i < limit / DT && sim.perch !== phase; i++) sim.step(DT);
    expect(sim.perch).toBe(phase);
  }
  it("climbs each rung, builds once, then sits facing the water and restores both brothers", () => {
    const sim = climb();
    waitFor(sim, "up");
    let prev = sim.treeFloor(sim.nori),
      highest = prev;
    run(sim, 3.5, () => {
      const y = sim.treeFloor(sim.nori);
      expect(y).toBeGreaterThanOrEqual(prev - 0.01);
      expect(Math.abs(y - prev)).toBeLessThan(0.055);
      highest = Math.max(highest, y);
      prev = y;
    });
    expect(highest).toBeGreaterThan(LOFT_Y - 0.27);
    waitFor(sim, "work");
    expect(sim.life.treehouse.days).toBe(0);
    expect(sim.twins.every((t) => t.gesture === "join")).toBe(true);
    waitFor(sim, "quiet");
    expect(sim.life.treehouse).toEqual({ days: 1, lastDay: sim.day });
    expect(sim.memories.some((m) => m.text.includes("woven cushions"))).toBe(true);
    for (const t of sim.twins) {
      expect(t.posture).toBe("sit");
      expect(t.gesture).toBe("horizon");
      expect(Math.cos(t.heading - TREE_AZ)).toBeLessThan(-0.98);
      expect(sim.treeFloor(t)).toBeGreaterThan(LOFT_Y);
      t.needs.energy = 0.56;
      t.needs.bond = 0.6;
    }
    run(sim, 7);
    expect(sim.life.nori.mind.mood).toBe("Content");
    expect(sim.life.miso.mind.mood).toBe("Cosy");
    expect(sim.twins.every((t) => t.needs.energy > 0.61 && t.needs.bond > 0.66)).toBe(true);
    expect(sim.life.events.some((e) => e.kind === "horizon")).toBe(true);
    sim.leaveTree();
    waitFor(sim, "off");
    for (const t of sim.twins) expect(sim.treeFloor(t)).toBeCloseTo(heightAt(t.x, t.z));
    sim.requestGame("treehouse");
    waitFor(sim, "quiet");
    expect(sim.life.events.filter((e) => e.kind === "treehouse")).toHaveLength(1);
    expect(sim.life.treehouse.days).toBe(1);
  });
  it("carries the same structure through a reload, the next dawn and shared snapshots", () => {
    const sim = climb("noon");
    waitFor(sim, "work");
    sim.receiveTreehouse({ days: 1, lastDay: sim.day });
    waitFor(sim, "quiet");
    expect(sim.life.treehouse.days).toBe(1);
    const younger = new Simulation({ now: () => 560000 });
    younger.restore(JSON.parse(JSON.stringify(sim.serialize())));
    expect(younger.life.treehouse).toEqual(sim.life.treehouse);
    younger.receiveTreehouse({ days: 0, lastDay: -1 });
    younger.catchUp(DAY_SECONDS);
    expect(younger.life.treehouse.days).toBe(1);
    younger.setWeather("clear");
    younger.setTime("sunset");
    younger.requestGame("treehouse");
    waitFor(younger, "quiet");
    expect(younger.life.treehouse).toEqual({ days: 2, lastDay: younger.day });
    expect(younger.memories.some((m) => m.text.includes("knotted handrail"))).toBe(true);
  });
  it.each(["up", "work", "quiet"] as const)(
    "gets down safely when showers arrive during %s",
    (phase) => {
      const sim = climb();
      waitFor(sim, phase);
      run(sim, 1.21);
      sim.setWeather("rain");
      let height = sim.treeFloor(sim.nori),
        jump = 0;
      run(sim, 14, () => {
        const y = sim.treeFloor(sim.nori);
        jump = Math.max(jump, Math.abs(height - y));
        height = y;
      });
      expect(jump).toBeLessThan(0.095);
      expect(sim.perch).toBe("off");
      expect(sim.life.treehouse.days).toBe(phase === "quiet" ? 1 : 0);
      expect(sim.twins.every((t) => t.gesture !== "climb")).toBe(true);
    },
  );
  it("waits until the ladder is clear to answer the bell or follow another invitation", () => {
    const sim = climb();
    waitFor(sim, "work");
    sim.tapBell();
    sim.tapBell();
    waitFor(sim, "down");
    expect(sim.activity).toBe("treehouse");
    waitFor(sim, "off");
    run(sim, 0.33);
    expect(sim.activity).toBe("bell");
    expect(sim.life.treehouse.days).toBe(0);
    const s = climb();
    waitFor(s, "quiet");
    s.requestGame("duel");
    waitFor(s, "down");
    waitFor(s, "off");
    run(s, 0.33);
    expect(s.activity).toBe("duel");
  });
  it("can sit under the stars without earning daylight work", () => {
    const sim = climb("night");
    waitFor(sim, "quiet");
    run(sim, 6);
    expect(sim.life.treehouse.days).toBe(0);
    expect(sim.memories.some((m) => m.kind === "horizon")).toBe(true);
  });
  it("starts daily work without an invitation on consecutive island days", () => {
    const sim = new Simulation({ seed: 52 });
    for (let i = 0; i < DAY_SECONDS * 15 * 2; i++) sim.step(1 / 15);
    expect(sim.life.treehouse.days).toBeGreaterThanOrEqual(2);
  });
});

describe("Saving supplies at Someday Yard", () => {
  function cove() {
    const s = new Simulation({ seed: 19, now: () => 37000 });
    s.setTime("noon");
    s.setWeather("clear");
    return s;
  }
  function reach(s: Simulation, phase: Simulation["haul"]["phase"]) {
    for (let i = 0; i < 38 * 30; i++) {
      s.step(DT);
      if (s.haul.phase === phase) return;
    }
    throw Error("Missed " + phase + " during " + s.activity + " " + s.haul.phase);
  }
  it("lets the island clock bring three different finds on each high tide", () => {
    expect(highWater(284.99)).toBe(0);
    expect(highWater(285)).toBe(1);
    expect(highWater(645)).toBe(2);
    const first = [0, 1, 2, 3].flatMap(landings);
    expect(new Set(first.map((f) => f.part)).size).toBe(PARTS.length);
    expect(landings(0)).not.toEqual(landings(4));
    const s = cove(),
      firstBeach = s.ashore;
    s.setTime("night");
    s.setTime("sunrise");
    expect(s.ashore).toEqual(firstBeach);
    s.catchUp(720);
    expect(stored(s.life.yard)).toBe(0);
    expect(s.ashore).toEqual(landings(2));
  });
  it("requires a real visit all the way from the strand to the workbench", () => {
    const s = cove();
    s.requestGame("salvage");
    reach(s, "lift");
    const f = s.haul.find!;
    const t = s.twin(s.haul.carrier);
    expect(dist(t.x, t.z, ...f.at)).toBeLessThan(0.75);
    expect(t.gesture).toBe("hold");
    reach(s, "place");
    expect(stored(s.life.yard)).toBe(0);
    expect(s.twins.every((b) => dist(b.x, b.z, ...YARD) < 2.2)).toBe(true);
    reach(s, "admire");
    expect(s.life.yard[f.part]).toBe(f.wave);
    expect(s.memories.at(-1)?.text).toContain(PARTS[f.part]![0].toLowerCase());
    const resumed = cove();
    resumed.restore(JSON.parse(JSON.stringify(s.serialize())));
    expect(resumed.life.yard).toEqual(s.life.yard);
    expect(resumed.life.events.at(-1)?.part).toBe(f.part);
    expect(resumed.ashore.filter((item) => available(resumed.life.yard, item))).toHaveLength(2);
  });
  it.each(["rain", "bell", "birds"])(
    "leaves the find available when interrupted by %s",
    (interruption) => {
      const s = cove();
      s.requestGame("salvage");
      reach(s, "carry");
      const item = s.haul.find!;
      if (interruption === "bell") {
        s.tapBell();
        s.tapBell();
      } else if (interruption === "birds") s.requestGame("birds");
      else s.setWeather("rain");
      run(s, 0.24);
      expect(s.haul.phase).toBe("off");
      expect(available(s.life.yard, item)).toBe(true);
      expect(stored(s.life.yard)).toBe(0);
      expect(s.life.events.some((e) => e.kind === "salvage")).toBe(false);
    },
  );
  it("merges two copies of the same delivery once, even during a trip", () => {
    const s = cove();
    s.requestGame("salvage");
    reach(s, "carry");
    const item = s.haul.find!,
      copy = emptyYard();
    copy[item.part] = item.wave;
    s.receiveYard(copy);
    s.receiveYard(emptyYard());
    reach(s, "admire");
    expect(stored(s.life.yard)).toBe(1);
    expect(s.life.events.filter((e) => e.kind === "salvage")).toHaveLength(0);
  });
  it("lets both brothers carry supplies, fills four kits and keeps the ship on its shoal", () => {
    const s = cove(),
      carriers = new Set();
    for (let tide = 0; tide < 4; tide++) {
      s.worldSeconds = tide * 360;
      for (let n = 0; n < 3; n++) {
        s.requestGame("salvage");
        reach(s, "lift");
        carriers.add(s.haul.carrier);
        reach(s, "admire");
        expect(stored(s.life.yard)).toBe(tide * 3 + n + 1);
        run(s, 3.4);
      }
      s.requestGame("salvage");
      reach(s, "visit");
      reach(s, "admire");
      expect(s.life.events.filter((e) => e.kind === "salvage")).toHaveLength(tide * 3 + 3);
    }
    expect(carriers.size).toBe(2);
    expect([0, 1, 2, 3].every((k) => kitReady(s.life.yard, k))).toBe(true);
    expect(parseLife(s.life)?.yard).toEqual(s.life.yard);
    s.worldSeconds = 1440;
    s.requestGame("salvage");
    reach(s, "carry");
    reach(s, "admire");
    expect(stored(s.life.yard)).toBe(12);
    expect(s.sentence).toContain("spare");
  });
  it("preserves older journals, validates the tide against the part and honours a visit without collection", () => {
    const s = cove();
    const { yard, ...legacy } = s.life;
    expect(parseLife(legacy)?.yard).toEqual(emptyYard());
    expect(parseLife({ ...legacy, yard: [3] })).toBeNull();
    expect(parseLife({ ...legacy, yard: yard.map(() => 1) })).toBeNull();
    s.requestGame("salvage", YARD);
    reach(s, "visit");
    reach(s, "admire");
    expect(stored(s.life.yard)).toBe(0);
  });
});

it("lets the brothers initiate a search without a visitor or a hosted proposal", () => {
  const s = new Simulation({ seed: 21 });
  run(s, 158);
  expect(s.life.events.some((e) => e.kind === "salvage" && !e.decision)).toBe(true);
});
it("carries the original find across a tide change and leaves the new wave alone", () => {
  const s = new Simulation({ seed: 22 });
  s.worldSeconds = 272;
  s.setTime("noon");
  s.setWeather("clear");
  s.requestGame("salvage");
  run(s, 9);
  expect(s.haul.phase).toBe("carry");
  const picked = s.haul.find!;
  run(s, 10);
  expect(s.ashore[0]!.wave).toBe(1);
  expect(s.life.yard[picked.part]).toBe(0);
  expect(s.ashore.every((f) => s.life.yard[f.part] === -1)).toBe(true);
});
