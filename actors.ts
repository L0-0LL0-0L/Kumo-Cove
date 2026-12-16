// These background creatures are scenery. The flock that reacts to the twins lives in
// songbirds.ts.
/** Small lives that share the island: a red sand crab, circling seabirds and night fireflies. */
import * as THREE from "three";

import { TAU, clamp, damp, makeRng } from "./mathx";
import { heightAt } from "./world";

import { Builder, V, blob, fromTriangles, mat4, stick } from "./geo";
import type { Materials } from "./materials";

export interface Critters {
  group: THREE.Group;
  update(
    dt: number,
    time: number,
    night: number,
    tide: number,
    avoid: readonly { x: number; z: number }[],
    calm: boolean,
  ): void;
  dispose(): void;
}

export function createCritters(mats: Materials): Critters {
  const group = new THREE.Group();
  const rand = makeRng(64);
  const geos: THREE.BufferGeometry[] = [];
  const ownMats: THREE.Material[] = [];

  // --- crab ------------------------------------------------------------
  const cb = new Builder(9);
  cb.add(blob([0.085, 0.04, 0.06], 1), {
    m: mat4(0, 0.06, 0),
    color: (p) => new THREE.Color(p.y > 0 ? "#dd4630" : "#f08a6a"),
    jitter: 0.06,
  });
  for (const s of [-1, 1]) {
    cb.add(blob([0.04, 0.028, 0.03], 0), {
      m: mat4(s * 0.1, 0.075, 0.06, s * 0.5),
      color: "#e85a3c",
      jitter: 0.05,
    });
    cb.add(stick(V(s * 0.03, 0.09, 0.04), V(s * 0.035, 0.125, 0.05), 0.006, 0.006, 4), {
      color: "#b8382a",
    });
    cb.add(blob(0.012, 0), { m: mat4(s * 0.035, 0.13, 0.05), color: "#1a1416" });
    for (let i = 0; i < 3; i++) {
      const z = -0.03 + i * 0.03;
      cb.add(stick(V(s * 0.07, 0.055, z), V(s * 0.13, 0.07, z - 0.01), 0.008, 0.007, 4), {
        color: "#c93f2c",
      });
      cb.add(stick(V(s * 0.13, 0.07, z - 0.01), V(s * 0.16, 0.0, z - 0.02), 0.007, 0.004, 4), {
        color: "#c93f2c",
      });
    }
  }
  const crabGeo = cb.build();
  geos.push(crabGeo);
  const crab = new THREE.Mesh(crabGeo, mats.matte);
  crab.castShadow = true;
  crab.scale.setScalar(1.25);
  group.add(crab);
  const crabState = { x: 1.25, z: 1.75, tx: 1.25, tz: 1.75, wait: 1.5, facing: 0.4, speed: 0 };

  // --- seabirds --------------------------------------------------------
  const wingGeo = fromTriangles([
    0, 0, -0.09, 0.62, 0.03, -0.02, 0, 0, 0.11, 0.62, 0.03, -0.02, 1.05, 0, 0.05, 0.3, 0.015, 0.09,
  ]);
  wingGeo.computeVertexNormals();
  const bodyB = new Builder(3);
  bodyB.add(blob([0.09, 0.08, 0.3], 1), {
    color: (p) => new THREE.Color(p.z > 0.2 ? "#f2c35a" : "#fbf7ee"),
    jitter: 0.03,
  });
  const bodyGeo = bodyB.build();
  const birdMat = new THREE.MeshLambertMaterial({
    color: "#f6f2ea",
    flatShading: true,
    side: THREE.DoubleSide,
  });
  geos.push(wingGeo, bodyGeo);
  ownMats.push(birdMat);
  const birds: {
    g: THREE.Group;
    l: THREE.Mesh;
    r: THREE.Mesh;
    radius: number;
    height: number;
    speed: number;
    phase: number;
    cx: number;
    cz: number;
  }[] = [];
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(bodyGeo, mats.matte);
    const l = new THREE.Mesh(wingGeo, birdMat);
    const r = new THREE.Mesh(wingGeo, birdMat);
    r.scale.x = -1;
    g.add(body, l, r);
    g.scale.setScalar(0.9 + rand() * 0.5);
    birds.push({
      g,
      l,
      r,
      radius: 7 + rand() * 12,
      height: 8.5 + rand() * 7,
      speed: (0.16 + rand() * 0.1) * (i % 2 === 0 ? 1 : -1),
      phase: rand() * TAU,
      cx: 12 + rand() * 10,
      cz: -16 + rand() * 8,
    });
    group.add(g);
  }

  // --- fireflies -------------------------------------------------------
  const flyCount = 44;
  const flyPos = new Float32Array(flyCount * 3);
  const flySeed: [number, number, number, number][] = [];
  for (let i = 0; i < flyCount; i++) {
    const a = rand() * TAU;
    const d = 2 + rand() * 11;
    const x = -4 + Math.cos(a) * d;
    const z = -7 + Math.sin(a) * d * 0.8;
    flySeed.push([x, z, rand() * TAU, 0.5 + rand()]);
  }
  const flyGeo = new THREE.BufferGeometry();
  flyGeo.setAttribute("position", new THREE.BufferAttribute(flyPos, 3));
  const flyMat = new THREE.PointsMaterial({
    color: "#eaff9a",
    size: 0.09,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const flies = new THREE.Points(flyGeo, flyMat);
  flies.frustumCulled = false;
  group.add(flies);
  geos.push(flyGeo);
  ownMats.push(flyMat);

  return {
    group,
    update(dt, time, night, tide, avoid, calm) {
      // crab: sideways scuttles with pauses, keeping clear of paws
      const c = crabState;
      c.wait -= dt;
      let scared = false;
      for (const a of avoid) {
        const d = Math.hypot(a.x - c.x, a.z - c.z);
        if (d < 1.0) {
          scared = true;
          c.tx = clamp(c.x + ((c.x - a.x) / (d || 1)) * 1.6, 0.6, 3.6);
          c.tz = clamp(c.z + ((c.z - a.z) / (d || 1)) * 1.6, 1.0, 3.2);
        }
      }
      if (c.wait < 0 && !scared) {
        c.wait = 1.2 + rand() * 3.2;
        c.tx = 0.7 + rand() * 2.6;
        c.tz = 1.25 + rand() * 1.6;
      }
      if (heightAt(c.tx, c.tz) < tide + 0.08) c.tx -= 0.6;
      const dx = c.tx - c.x;
      const dz = c.tz - c.z;
      const d = Math.hypot(dx, dz);
      c.speed = damp(c.speed, d > 0.05 ? (scared ? 1.5 : 0.65) : 0, 8, dt);
      if (d > 0.02) {
        const step = Math.min(d, c.speed * dt);
        c.x += (dx / d) * step;
        c.z += (dz / d) * step;
        const want = Math.atan2(dx, dz) + Math.PI / 2;
        c.facing = damp(c.facing, c.facing + Math.sin(want - c.facing) * 0.9, 6, dt);
      }
      crab.position.set(
        c.x,
        heightAt(c.x, c.z) + Math.abs(Math.sin(time * 22)) * 0.012 * clamp(c.speed),
        c.z,
      );
      crab.rotation.y = c.facing;
      crab.rotation.z = Math.sin(time * 22) * 0.08 * clamp(c.speed);

      for (const b of birds) {
        const a = b.phase + time * b.speed * (calm ? 0.6 : 1);
        const x = b.cx + Math.cos(a) * b.radius;
        const z = b.cz + Math.sin(a) * b.radius * 0.8;
        b.g.position.set(x, b.height + Math.sin(a * 2.3) * 0.8, z);
        const dir = Math.sign(b.speed);
        b.g.rotation.set(
          0,
          Math.atan2(-Math.sin(a) * b.radius * dir, Math.cos(a) * b.radius * 0.8 * dir),
          -0.3 * dir,
          "YXZ",
        );
        const glide = Math.sin(time * 0.5 + b.phase) > 0.3;
        const flap = glide ? 0.12 : Math.sin(time * 7 + b.phase) * 0.55;
        b.l.rotation.z = flap;
        b.r.rotation.z = -flap;
        b.g.visible = night < 0.8;
      }

      flyMat.opacity = night * 0.95;
      flies.visible = night > 0.03;
      if (flies.visible) {
        for (let i = 0; i < flyCount; i++) {
          const s = flySeed[i]!;
          const x = s[0] + Math.sin(time * 0.4 * s[3] + s[2]) * 0.9;
          const z = s[1] + Math.cos(time * 0.33 * s[3] + s[2] * 2) * 0.9;
          const blink = Math.max(0, Math.sin(time * 1.7 * s[3] + s[2] * 3));
          flyPos[i * 3] = x;
          flyPos[i * 3 + 1] =
            heightAt(s[0], s[1]) +
            0.5 +
            s[3] * 0.9 +
            Math.sin(time * 0.8 + s[2]) * 0.3 -
            (1 - blink) * 40;
          flyPos[i * 3 + 2] = z;
        }
        flyGeo.attributes["position"]!.needsUpdate = true;
      }
    },
    dispose() {
      for (const g of geos) g.dispose();
      for (const m of ownMats) m.dispose();
    },
  };
}
