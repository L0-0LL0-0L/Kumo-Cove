// The real rigs and corresponding stick meshes must stay together even through an inverted pose.
import { it, expect } from "vitest";
import { Vector3 } from "three";
import { Simulation } from "./sim";
import { heightAt } from "./world";
import { PandaRig } from "./cub";
import { createCaptains } from "./captains";
import { createMaterials } from "./materials";

it("keeps both 3D grips on the paw bones and meets on each of the six taps", () => {
  const sim = new Simulation({ seed: 31 });
  const mats = createMaterials(),
    play = createCaptains(mats);
  const nori = new PandaRig("nori", mats),
    miso = new PandaRig("miso", mats);
  const camera = new Vector3(0, 3, 6),
    orange = new Vector3(),
    axis = new Vector3(),
    delta = new Vector3();
  const sticks = [
    play.group.getObjectByName("Nori's bamboo")!,
    play.group.getObjectByName("Miso's bamboo")!,
  ];
  const contact = play.group.getObjectByName("Bamboo chime")!;
  const dt = 1 / 30;
  let grips = 0,
    error = 0,
    hits = 0;
  sim.setTime("noon");
  sim.setWeather("clear");
  sim.requestGame("duel");
  try {
    for (let j = 0; j < 30 * 30; j++) {
      sim.step(dt);
      for (const t of sim.twins) {
        const first = t.id === "nori";
        (first ? nori : miso).update(dt, sim.elapsed, t, {
          ground: heightAt(t.x, t.z),
          brotherHead: (first ? miso : nori).headWorld,
          phase: 0,
          swim: 0,
          surface: 0,
          camera,
          orange,
          speaking: false,
          calm: false,
        });
      }
      play.update(sim, nori, miso, false);
      const tap = sim.events.splice(0).some((e) => e.type === "wood" && e.sound === "tap");
      for (let i = 0; i < 2; i++) {
        if (sim.twins[i]!.carry !== "stick") continue;
        const stem = sticks[i]!,
          paw = i ? miso.pawLWorld : nori.pawRWorld;
        grips++;
        error = Math.max(error, stem.position.distanceTo(paw));
        if (tap) {
          axis.set(0, 1, 0).applyQuaternion(stem.quaternion);
          delta.copy(contact.position).sub(paw);
          expect(delta.dot(axis)).toBeGreaterThan(0.38);
          expect(delta.dot(axis)).toBeLessThan(0.835);
          expect(delta.cross(axis).length()).toBeLessThan(0.002);
          hits++;
        }
      }
    }
    expect(grips).toBeGreaterThan(750);
    expect(error).toBeLessThan(1e-6);
    expect(hits).toBe(12);
  } finally {
    play.dispose();
    nori.dispose();
    miso.dispose();
    mats.dispose();
  }
});

import { FLOURISHES, inFlight, playBeat, TAPS } from "./play";
it("stays grounded at every tap and mirrors the final leap", () => {
  for (const t of TAPS) {
    expect(inFlight(t)).toBe(false);
    for (const miso of [false, true]) {
      const pose = playBeat(t, miso);
      expect(pose.lift).toBe(0);
      expect(pose.reach).toBe(1);
    }
  }
  for (const f of FLOURISHES) {
    const time = f.start + f.duration / 2;
    const p = playBeat(time, f.player === "miso");
    expect(p.move).toBe(f.move);
    expect(p.lift).toBeGreaterThan(0.17);
    expect(playBeat(f.start, false).lift).toBe(0);
    expect(playBeat(f.start + f.duration + 0.01, true).lift).toBe(0);
    if (f.player === "both") expect(p.pitch).toBeCloseTo(-playBeat(time, true).pitch);
  }
});
it("lands before responding to a bell in mid-flip", () => {
  const s = new Simulation({ seed: 18 });
  s.setTime("noon");
  s.setWeather("clear");
  s.requestGame("duel");
  for (let frame = 0; frame < 700 && s.gameTime < 4.79; frame++) s.step(1 / 30);
  expect(s.gamePhase).toBe("taps");
  s.tapBell();
  s.tapBell();
  s.step(1 / 30);
  expect(s.activity).toBe("duel");
  for (let frame = 0; frame < 30; frame++) s.step(1 / 30);
  expect(s.activity).toBe("bell");
  expect(s.twins.every((t) => t.carry !== "stick")).toBe(true);
});
