/** Someday Yard, built from the twins' driftwood and a torn strip of sail.
 * The stranded, carried and shelved versions all use the same little models. */
import * as THREE from "three";
import { smoothstep } from "./mathx";
import type { Simulation } from "./sim";
import { PARTS, available, kitReady, type Yard } from "./salvage";
import { YARD, cubbyX, heightAt, seaSurface } from "./world";
import { Builder, V, blob, mat4, stick, fromTriangles } from "./geo";
import type { Materials } from "./materials";
import type { PandaRig } from "./cub";

const wood = "#985230",
  bark = "#583122",
  cedar = "#d78641",
  edge = "#ffbf65",
  brass = "#ffb538",
  cream = "#fff2c8",
  orange = "#ed5525",
  red = "#ac3a23",
  tar = "#402b32",
  rope = "#e1a349",
  teal = "#00898b",
  pine = "#075655",
  iron = "#375062",
  copper = "#ce693a";

const base = V(YARD[0], heightAt(...YARD), YARD[1]);
const shelfY = (i: number) => 0.206 + (i % 3) * 0.337;
const slot = (i: number) => V(cubbyX(i), shelfY(i), 0.107);

function tools(b: Builder, origin = V(0, 0, 0)) {
  const { x: ox, y: oy, z: oz } = origin;
  const add = (
    g: THREE.BufferGeometry,
    x: number,
    y: number,
    z: number,
    color: string,
    rz = 0,
    rx = 0,
  ) => b.add(g, { m: mat4(x + ox, y + oy, z + oz, 0, 1, rx, rz), color });
  const box = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    rz = 0,
    rx = 0,
  ) => add(new THREE.BoxGeometry(w, h, d), x, y, z, color, rz, rx);
  const ball = (x: number, y: number, z: number, r: number, color: string) =>
    add(blob([r, r, r], 0), x, y, z, color);
  const ring = (x: number, y: number, z: number, r: number, w: number, color: string, rx = 0) =>
    add(new THREE.TorusGeometry(r, w, 5, 13), x, y, z, color, 0, rx);
  const rod = (a: THREE.Vector3, c: THREE.Vector3, r: number, color: string, end = r) =>
    b.add(stick(a.add(origin), c.add(origin), r, end, 8), { color });
  const flag = (coords: number[], color: string) => add(fromTriangles(coords), 0, 0, 0, color);
  return { box, ball, ring, rod, flag };
}
const sides = [-1, 1];
function item(b: Builder, i: number, origin?: THREE.Vector3) {
  const { box, rod, ball, ring } = tools(b, origin);
  switch (i) {
    case 0: // planks with old rivets and worn ends
      box(0.008, -0.045, 0, 0.619, 0.071, 0.18, wood);
      box(0, 0.024, 0, 0.67, 0.091, 0.192, cedar);
      box(-0.016, 0.075, 0, 0.586, 0.016, 0.18, edge);
      box(0.02, 0.084, -0.053, 0.309, 0.006, 0.012, wood, 0.003);
      box(-0.064, 0.032, 0.097, 0.184, 0.009, 0.005, wood, 0.02);
      ring(0.102, 0.02, 0.099, 0.021, 0.007, wood);
      box(-0.103, -0.043, 0.092, 0.27, 0.007, 0.006, cedar, -0.028);
      for (const k of sides) {
        box(k * 0.202, 0.003, 0, 0.045, 0.179, 0.201, teal);
        ball(k * 0.278, 0.029, 0.098, 0.019, brass);
      }
      break;
    case 1:
      rod(V(0, -0.121, 0), V(0, 0.079, 0), 0.103, red, 0.141);
      rod(V(0, 0.08, 0), V(0, 0.1, 0), 0.144, tar);
      ring(0, 0.095, 0, 0.14, 0.016, brass, Math.PI / 2);
      ring(0, -0.072, 0, 0.113, 0.013, bark, Math.PI / 2);
      rod(V(-0.05, 0.05, 0), V(0.185, 0.159, 0.01), 0.02, cedar);
      box(0, 0, 0.123, 0.108, 0.085, 0.018, cream);
      ball(0, 0.004, 0.137, 0.031, tar);
      break;
    case 2:
      rod(V(-0.283, -0.045, 0), V(0.125, 0.028, 0), 0.035, cedar);
      box(0.142, 0.022, 0, 0.162, 0.244, 0.162, wood, 0.16);
      box(0.124, 0.128, 0, 0.17, 0.061, 0.166, edge, 0.16);
      box(0.16, -0.081, 0, 0.17, 0.046, 0.166, edge, 0.16);
      ring(0.144, 0.024, 0.08, 0.032, 0.01, brass);
      rod(V(-0.3, -0.048, 0), V(-0.163, -0.023, 0), 0.044, teal);
      break;
    case 3:
      rod(V(-0.265, 0, 0), V(0.265, 0, 0), 0.109, cream);
      box(-0.01, -0.067, 0.034, 0.487, 0.065, 0.177, cream);
      box(-0.01, -0.059, 0.123, 0.488, 0.025, 0.012, orange);
      for (const k of sides) {
        rod(V(k * 0.144, 0, 0), V(k * 0.19, 0, 0), 0.119, teal);
        rod(V(k * 0.13, 0, 0), V(k * 0.145, 0, 0), 0.12, brass);
      }
      break;
    case 4:
      rod(V(-0.16, 0, 0), V(0.16, 0, 0), 0.099, orange);
      for (let k = -4; k <= 4; k++)
        rod(V(k * 0.033, 0, 0), V(k * 0.033 + 0.015, 0, 0), 0.106, k < 3 ? "#ff8a37" : cream);
      for (const k of sides) rod(V(k * 0.148, 0, 0), V(k * 0.184, 0, 0), 0.138, cedar);
      break;
    case 5:
      box(0, -0.015, 0, 0.254, 0.186, 0.089, wood, 0.19);
      ring(0.11, 0.055, 0, 0.077, 0.031, cedar);
      ring(-0.023, -0.01, 0.046, 0.073, 0.02, brass);
      ball(-0.023, -0.01, 0.06, 0.051, iron);
      box(-0.14, -0.043, 0, 0.044, 0.14, 0.108, orange, 0.19);
      break;
    case 6:
      for (let k = 0; k < 4; k++) ring(0, 0, k * 0.039 - 0.06, 0.115, 0.026, k % 2 ? edge : rope);
      for (const k of sides) box(k * 0.109, 0, 0, 0.064, 0.061, 0.2, red);
      rod(V(0.02, -0.11, 0.061), V(0.244, -0.096, 0), 0.022, rope);
      break;
    case 7:
      ring(0.148, 0, 0, 0.06, 0.019, iron);
      ring(-0.114, 0, 0, 0.074, 0.022, iron);
      box(0, 0, 0, 0.233, 0.198, 0.134, cedar);
      ring(0, 0, 0.074, 0.07, 0.018, bark);
      ball(0, 0, 0.088, 0.041, brass);
      for (const k of sides) box(k * 0.089, 0, 0, 0.019, 0.212, 0.15, brass);
      break;
    case 8:
      box(0, -0.08, 0, 0.32, 0.053, 0.161, iron);
      for (const k of sides) {
        box(k * 0.068, 0, 0, 0.07, 0.17, 0.099, iron, -k * 0.24);
        rod(V(0, 0.061, 0), V(k * 0.263, 0.097, 0), 0.052, teal, 0.035);
        ball(k * 0.256, 0.097, 0, 0.044, brass);
      }
      break;
    case 9:
      rod(V(-0.31, 0.046, 0), V(0.188, -0.049, 0), 0.033, cedar, 0.067);
      rod(V(-0.32, 0.046, 0), V(-0.16, 0.013, 0), 0.047, red);
      box(0.196, -0.04, 0, 0.168, 0.134, 0.121, iron, -0.17);
      ball(0.2, -0.04, 0.061, 0.039, brass);
      break;
    case 10:
      for (const k of sides) {
        box(k * 0.112, 0, 0, 0.182, 0.191, 0.04, brass);
        for (const j of sides) ball(k * 0.146, j * 0.049, 0.024, 0.024, wood);
      }
      rod(V(0, -0.125, 0), V(0, 0.125, 0), 0.038, copper);
      for (const k of sides) ring(0, k * 0.071, 0, 0.035, 0.012, edge, Math.PI / 2);
      break;
    case 11:
      box(0, -0.06, 0, 0.318, 0.098, 0.155, pine);
      for (let k = -1; k <= 1; k++) {
        const dx = k * 0.095;
        rod(V(dx, -0.03, 0), V(dx, 0.1, 0), 0.032, copper);
        rod(V(dx, 0.089, 0), V(dx, 0.139, 0), 0.055, brass);
        ball(dx, -0.055, 0.079, 0.015, edge);
      }
      break;
  }
}
function workshop(b: Builder) {
  const { box, ring, ball, rod, flag } = tools(b);
  // Shiplap back, deep blue cubbies and pale, worn shelf edges.
  for (let i = 0; i < 9; i++)
    box((i - 4) * 0.368, 0.634, -0.176, 0.364, 1.231, 0.074, i % 2 ? pine : "#186566");
  for (let k = 0; k <= 4; k++) {
    const x = (k - 2) * 0.81;
    box(x, 0.62, 0.061, 0.071, 1.27, 0.438, wood);
    box(x, 0.604, 0.28, 0.051, 1.14, 0.017, cedar);
    for (let j = 0; j < 4; j++) ball(x, 0.056 + j * 0.337, 0.305, 0.019, brass);
  }
  for (let j = 0; j < 4; j++) {
    box(0, 0.043 + j * 0.337, 0.054, 3.432, 0.052, 0.458, cedar);
    box(0, 0.06 + j * 0.337, 0.286, 3.45, 0.023, 0.039, edge);
  }
  for (const side of sides) {
    const x = 1.726 * side;
    rod(V(x, -0.52, 0), V(x, 1.963, 0), 0.081, wood, 0.058);
    box(x, -0.016, 0, 0.321, 0.18, 0.62, bark);
    box(x, 1.2, 0, 0.135, 0.456, 0.14, side < 0 ? orange : teal);
    for (const y of [0.13, 0.18, 1.44, 1.49, 1.548, 1.824, 1.872])
      ring(x, y, 0, 0.079, 0.021, rope, Math.PI / 2);
    ball(x, 1.991, 0, 0.087, brass);
    rod(V(x, 1.8, 0), V(x, 1.704, 0.478), 0.032, bark);
    rod(V(x, 1.641, 0.382), V(x, 1.446, 0.382), 0.018, brass);
    for (const y of [1.43, 1.2]) box(x, y, 0.382, 0.18, 0.041, 0.18, wood);
    for (const s of sides) box(x + s * 0.069, 1.316, 0.455, 0.014, 0.222, 0.014, bark);
    box(x, 1.315, 0.382, 0.141, 0.202, 0.133, "#ffdb65");
  }
  // Canvas scallops, a sailboat sign and the two little paw prints.
  for (let i = 0; i < 13; i++) {
    const x = (i - 6) * 0.278,
      c = i % 2 ? cream : teal;
    box(x, 1.785, 0, 0.279, 0.038, 0.995, c, 0, 0.262);
    box(x, 1.61, 0.479, 0.279, 0.123, 0.035, c);
    flag([x - 0.139, 1.552, 0.492, x + 0.139, 1.552, 0.492, x, 1.476, 0.487], c);
  }
  box(0, 1.278, -0.028, 2.434, 0.425, 0.118, wood);
  box(0, 1.278, 0.04, 2.326, 0.349, 0.03, bark);
  for (const s of sides) {
    ball(s * 0.877, 1.234, 0.07, 0.081, s === 1 ? orange : teal);
    for (let i = -1; i <= 1; i++)
      ball(s * 0.877 + i * 0.084, 1.387 - Math.abs(i) * 0.042, 0.071, 0.039, cream);
    box(s * 0.481, 1.28, 0.065, 0.356, 0.02, 0.024, edge);
  }
  box(0, 1.196, 0.075, 0.386, 0.061, 0.038, edge);
  box(0, 1.292, 0.08, 0.021, 0.264, 0.025, brass);
  flag([0.022, 1.253, 0.086, 0.022, 1.416, 0.086, 0.181, 1.253, 0.086], cream);
  flag([-0.025, 1.253, 0.086, -0.025, 1.37, 0.086, -0.138, 1.253, 0.086], orange);
  for (let j = 0; j < 4; j++) ring(cubbyX(j * 3), 1.107, 0.29, 0.036, 0.012, brass);
  // A mooring coil and a red and white float.
  for (let i = 0; i < 4; i++)
    ring(-1.814, 0.053 + i * 0.052, 0.52, 0.175, 0.031, rope, Math.PI / 2);
  ring(1.82, 0.286, 0.414, 0.231, 0.061, cream);
  for (const side of sides) {
    box(1.82 + side * 0.238, 0.286, 0.414, 0.116, 0.105, 0.14, orange);
    box(1.82, 0.286 + side * 0.238, 0.414, 0.111, 0.117, 0.145, orange);
  }
}
function supplies(yard: Yard) {
  const b = new Builder();
  const { flag, rod } = tools(b);
  for (const [i, stamp] of yard.entries()) if (stamp >= 0) item(b, i, slot(i));
  for (let k = 0; k < 4; k++)
    if (kitReady(yard, k)) {
      const x = cubbyX(k * 3);
      rod(V(x, 1.79, -0.15), V(x, 2.24, -0.15), 0.022, wood);
      flag(
        [x, 2.25, -0.14, x, 2.021, -0.14, x + 0.314, 2.146, -0.1],
        [orange, cream, teal, brass][k]!,
      );
    }
  return b.build();
}
export function createShipyard(mats: Materials) {
  const group = new THREE.Group(),
    bench = new Builder();
  workshop(bench);
  const fixed = new THREE.Mesh(bench.build(), mats.matteDouble);
  fixed.position.copy(base);
  fixed.castShadow = fixed.receiveShadow = true;
  const rack = new THREE.Mesh(new THREE.BufferGeometry(), mats.matteDouble);
  rack.position.copy(base);
  rack.receiveShadow = true;
  group.add(fixed, rack);
  const cargo = PARTS.map((_, i) => {
    const b = new Builder();
    item(b, i);
    return b.build();
  });
  const glow = new THREE.MeshBasicMaterial({ color: "#ffeb96" });
  const spark = new THREE.OctahedronGeometry(0.054, 0);
  const froth = new Builder();
  // A small crescent of breaking water moves with the drifting piece.
  for (let i = 0; i < 10; i++) {
    const a = (i / 9 - 0.5) * 3.18;
    froth.add(blob([0.042 + 0.043 * Math.abs(Math.sin(i * 2)), 0.025, 0.087], 0), {
      m: mat4(-Math.cos(a) * 0.25, 0.0, Math.sin(a) * 0.38, -a),
      color: i % 2 ? cream : "#cefffa",
    });
  }
  const foam = froth.build();
  const pieces = Array.from({ length: 4 }, () => {
    const obj = new THREE.Mesh(cargo[0], mats.matteDouble);
    obj.castShadow = obj.receiveShadow = true;
    const star = new THREE.Mesh(spark, glow);
    const wash = new THREE.Mesh(foam, mats.matteDouble);
    group.add(obj, star, wash);
    return { obj, star, wash };
  });
  let signature = -1,
    wave = -1,
    first = 0;
  const hands = V(0, 0, 0),
    rest = V(0, 0, 0);
  return {
    group,
    update(
      sim: Simulation,
      nori: PandaRig,
      miso: PandaRig,
      time: number,
      night: number,
      calm: boolean,
      tide: number,
    ) {
      const h = sim.haul,
        active = h.find,
        yard = sim.life.yard;
      const mask = yard.reduce((m, t, i) => (t >= 0 ? m | (1 << i) : m), 0);
      if (signature !== mask) {
        rack.geometry.dispose();
        rack.geometry = supplies(yard);
        signature = mask;
        rack.visible = mask > 0;
      }
      const current = sim.ashore;
      if (wave !== current[0]!.wave) {
        wave = current[0]!.wave;
        first = sim.elapsed;
      }
      for (let j = 0; j < pieces.length; j++) {
        const { obj, star, wash } = pieces[j]!;
        const f = j === 3 && active?.wave !== wave ? active : current[j];
        wash.visible = star.visible = obj.visible = false;
        if (!f) continue;
        const chosen = active === f;
        // A shared confirmation can arrive during the local walk.
        const moving =
          chosen &&
          (h.phase === "inspect" ||
            h.phase === "lift" ||
            h.phase === "carry" ||
            h.phase === "place");
        if (!moving && !available(yard, f)) continue;
        obj.visible = true;
        obj.geometry = cargo[f.part]!;
        const atSea =
          calm || (chosen && h.phase !== "search")
            ? 0
            : 1 - smoothstep(0, 2.47, sim.elapsed - first);
        const z = f.at[1] + atSea * 0.46,
          x = f.at[0] + atSea * (3.78 + 0.23 * j);
        const sand = heightAt(x, z),
          water = seaSurface(x, z, time, tide, sim.weather.wind);
        const bob = calm ? 0 : Math.sin(time * 3.27 + f.part);
        if (atSea > 0 && water > sand - 0.12) {
          wash.visible = true;
          wash.position.set(x, Math.max(sand, water) + 0.022, z);
          wash.scale.setScalar(smoothstep(0, 0.25, atSea) * smoothstep(-0.12, 0, water - sand));
        }
        const y = Math.max(sand + 0.106, water + 0.082);
        obj.position.set(x, y, z);
        obj.rotation.set(0.071 * bob * atSea, 0.38 + atSea * 0.65, 0.18 * atSea * bob);
        const inPaws = chosen && (h.phase === "lift" || h.phase === "carry" || h.phase === "place");
        if (inPaws) {
          const rig = h.carrier === "nori" ? nori : miso;
          const lift = h.phase === "lift" ? smoothstep(0, 0.59, h.age) : 1;
          const stow = h.phase === "place" ? smoothstep(0.14, 1.01, h.age) : 0;
          const heading = sim.twin(h.carrier).heading;
          hands.lerpVectors(rig.pawLWorld, rig.pawRWorld, 0.5);
          hands.x += 0.057 * Math.sin(heading);
          hands.z += 0.057 * Math.cos(heading);
          hands.y -= 0.007;
          obj.position.lerp(hands, lift);
          obj.rotation.y = heading;
          if (stow > 0) {
            rest.copy(base).add(slot(f.part));
            obj.position.lerp(rest, stow);
            obj.position.y += 0.162 * Math.sin(Math.PI * stow);
            obj.rotation.y = heading + Math.atan2(-Math.sin(heading), Math.cos(heading)) * stow;
          }
        } else {
          star.visible = true;
          star.scale
            .set(0.76, 1.29, 0.73)
            .multiplyScalar(0.88 + night * 0.26 + (calm ? 0 : bob * 0.36));
          star.position.set(x, y + 0.318 + 0.031 * bob, z);
        }
      }
    },
    dispose() {
      fixed.geometry.dispose();
      rack.geometry.dispose();
      foam.dispose();
      spark.dispose();
      glow.dispose();
      cargo.forEach((geo) => geo.dispose());
    },
  };
}
