// Surface crossings create rings while a submerged cub leaves a trail of small bubbles.
import * as T from "three";
import { seaSurface } from "./world";
import type { Twin } from "./types";

/** Impulses from the paw stroke. The rings stay behind on the surface,
 * the spray follows gravity and is retired on contact with the next wave. */
export function waterTrails(scene: T.Scene) {
  const capacity = 200,
    rings = 54;
  const drops = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshStandardMaterial({
      color: 0xcafffc,
      emissive: 0x17505e,
      flatShading: true,
      roughness: 0.3,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    }),
    capacity,
  );
  const foam = new T.InstancedMesh(
    new T.RingGeometry(0.87, 1, 30).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      color: 0xf8ffff,
      transparent: true,
      opacity: 0.61,
      depthWrite: false,
      side: T.DoubleSide,
    }),
    rings,
  );
  drops.frustumCulled = foam.frustumCulled = false;
  drops.count = foam.count = 0;
  scene.add(drops, foam);
  const drop = Array.from({ length: capacity }, () => ({
    t: -123,
    position: new T.Vector3(),
    vel: new T.Vector3(),
    r: 0,
  }));
  const wakes = Array.from({ length: rings }, () => ({ t: -123, x: 0, z: 0, size: 0 }));
  drops.renderOrder = foam.renderOrder = 7;
  let head = 0,
    tail = 0,
    last = [-20, -20],
    hit = [-5, -5, -5, -5],
    lastBig = [-5, -5, -5, -5];
  let waveTime = 0,
    wind = 0.2;
  function surface(x: number, z: number, _time: number, h: number) {
    return seaSurface(x, z, waveTime, h, wind);
  }
  const obj = new T.Object3D(),
    local = new T.Vector3(),
    up = new T.Vector3(0, 1, 0),
    col = new T.Color();
  const depths = [0, 0],
    exhale = [-1, -1];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function burst(
    t: Twin,
    i: number,
    submerged: number,
    phase: number,
    paws: T.Vector3[],
    now: number,
    tide: number,
  ) {
    if (submerged < 0.035) return;
    function ring(x: number, z: number, size: number) {
      Object.assign(wakes[tail++ % rings]!, { t: now, x, z, size });
    }
    if (now - last[i]! > 0.39) {
      last[i] = now;
      ring(t.x, t.z, 0.63);
    }
    const emerge = depths[i]! > 0.38 && t.dive <= 0.38;
    const dip = depths[i]! < 0.35 && t.dive >= 0.35;
    depths[i] = t.dive;
    if (dip || emerge) {
      const x = t.x + 0.48 * Math.sin(t.heading),
        z = t.z + 0.48 * Math.cos(t.heading);
      ring(x, z, 0.88);
      for (let j = 0; j < (reduced ? 4 : emerge ? 29 : 17); j++) {
        const q = drop[head++ % capacity]!,
          a = j * 2.4;
        q.t = now;
        q.r = 0.012 + 0.028 * Math.random();
        q.position.set(
          x + 0.21 * Math.cos(a),
          surface(x, z, now, tide) + 0.05,
          z + 0.21 * Math.sin(a),
        );
        q.vel.set(
          1.21 * Math.cos(a),
          (emerge ? 1.54 : 0.81) + Math.random() * 1.95,
          1.21 * Math.sin(a),
        );
      }
    }
    if (t.dive > 0.34) {
      if (now - exhale[i]! > (reduced ? 0.24 : 0.092)) {
        exhale[i] = now;
        const x = t.x + 0.66 * Math.sin(t.heading),
          z = t.z + 0.66 * Math.cos(t.heading);
        ring(
          x + (Math.random() - 0.5) * 0.4,
          z + (Math.random() - 0.5) * 0.35,
          0.09 + Math.random() * 0.13,
        );
        const bubble = drop[head++ % capacity]!;
        bubble.t = now;
        bubble.r = 0.018 + Math.random() * 0.026;
        bubble.position.set(x, surface(x, z, now, tide) + 0.018, z);
        bubble.vel.set(Math.random() - 0.5, 0.75, Math.random() - 0.5);
      }
      return;
    }
    const big = t.gesture === "splash";
    for (let side = 0; side < 2; side++) {
      const slot = 2 * i + side,
        progress = (phase + side * Math.PI) % (2 * Math.PI);
      if (hit[slot]! >= 0 && progress >= hit[slot]! && !big) {
        hit[slot] = progress;
        continue;
      }
      hit[slot] = progress;
      if (big) {
        if (now - lastBig[slot]! < 0.082) continue;
        lastBig[slot] = now;
      }
      const p = paws[side]!;
      const x = p.x,
        z = p.z;
      const y = surface(x, z, now, tide);
      if (!big || Math.random() < 0.28) ring(x, z, big ? 0.495 : 0.27);
      const amount = reduced ? 2 : big ? 6 : 9;
      for (let j = 0; j < amount; j++) {
        const q = drop[head++ % capacity]!,
          angle = t.heading + (Math.random() - 0.5) * 2.1 + (side ? 1 : -1) * 0.92;
        const v = (0.37 + Math.random() * 0.82) * (big ? 1.35 : 1);
        q.t = now;
        q.r = (0.012 + Math.random() * 0.024) * (big ? 1.14 : 1);
        q.position.set(
          x + (Math.random() - 0.5) * 0.11,
          y + 0.034,
          z + (Math.random() - 0.5) * 0.09,
        );
        q.vel.set(
          v * Math.sin(angle),
          (big ? 1.73 : 0.78) + Math.random() * (big ? 1.38 : 1.06),
          v * Math.cos(angle),
        );
      }
    }
  }
  function draw(now: number, tide: number) {
    let count = 0;
    for (const item of drop) {
      const age = now - item.t;
      if (age < 0 || age > 0.84) continue;
      const p = obj.position.copy(item.position).addScaledVector(item.vel, age);
      p.y -= 4.905 * age * age;
      if (p.y < surface(p.x, p.z, now, tide) - 0.02) continue;
      const r = item.r * (1 - 0.47 * age);
      local.copy(item.vel);
      local.y -= 9.81 * age;
      obj.quaternion.setFromUnitVectors(up, local.normalize());
      obj.scale.set(r, r * 1.65, r);
      obj.updateMatrix();
      drops.setMatrixAt(count++, obj.matrix);
    }
    drops.count = count;
    drops.instanceMatrix.needsUpdate = true;
    count = 0;
    obj.quaternion.identity();
    for (const k of wakes) {
      const u = (now - k.t) / 1.03;
      if (u < 0 || u >= 1) continue;
      const width = k.size * (0.31 + u * 1.14);
      obj.position.set(k.x, surface(k.x, k.z, now, tide) + 0.015, k.z);
      obj.scale.set(width, 1, width * 0.87);
      obj.updateMatrix();
      foam.setMatrixAt(count, obj.matrix);
      foam.setColorAt(count++, col.setRGB(1 - 0.67 * u, 1 - 0.13 * u, 1 - 0.14 * u));
    }
    foam.count = count;
    foam.instanceMatrix.needsUpdate = true;
    if (foam.instanceColor) foam.instanceColor.needsUpdate = true;
  }
  return {
    burst,
    draw,
    waves(t: number, w: number) {
      waveTime = t;
      wind = w;
    },
    dispose() {
      for (const m of [drops, foam]) {
        scene.remove(m);
        m.geometry.dispose();
        m.material.dispose();
        m.dispose();
      }
    },
  };
}
