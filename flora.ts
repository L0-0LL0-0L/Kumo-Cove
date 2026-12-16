// Keep the crossing readable on both the outward walk and the return to camp.
/** Everything that grows or lies on Bellwake: palms, bamboo, leaves, grass, flowers, rocks, the arches and beach finds. */
import * as THREE from "three";

import { TAU, fbm, makeRng, smoothstep, vnoise } from "./mathx";
import {
  ARCHES,
  YARD,
  ARCH_PILLAR_Z,
  BAMBOO,
  BELL,
  CAMP,
  CAUSEWAY,
  COMB_LINE,
  FIRE,
  ORANGE_STONE,
  SPOT,
  TAG_FIELD,
  WRECK,
  WRECK_WALK,
  heightAt,
  inland,
} from "./world";

import { coastPoint } from "./exploration";
import { buildWreck } from "./wreck";
import { Builder, V, blob, fromTriangles, leaf, mat4, mix, noise3, rock, tube } from "./geo";

export interface Shade {
  x: number;
  z: number;
  r: number;
  a: number;
}

export interface FloraBuilders {
  solid: Builder;
  windy: Builder;
  shades: Shade[];
}

const col = (c: string) => new THREE.Color(c);

function palm(
  f: FloraBuilders,
  rand: () => number,
  x: number,
  z: number,
  leanX: number,
  leanZ: number,
  height: number,
  fronds = 10,
): void {
  const y0 = heightAt(x, z) - 0.15;
  const pts: THREE.Vector3[] = [];
  const n = 13;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const k = Math.pow(t, 1.7);
    pts.push(
      V(
        x + leanX * k,
        y0 + height * (t * 0.92 + 0.08 * Math.sin(t * Math.PI * 0.5)),
        z + leanZ * k,
      ),
    );
  }
  const r0 = 0.13 + height * 0.009;
  const trunkA = col("#c9ab82");
  const trunkB = col("#a88962");
  f.solid.add(
    tube(pts, (t, i) => r0 * (1 - 0.5 * t) * (i % 2 === 0 ? 1.16 : 0.96) + (i === 0 ? 0.08 : 0), 7),
    { color: (p) => mix(trunkA, trunkB, vnoise(p.y * 3.1, p.x * 2 + p.z)), jitter: 0.06 },
  );
  f.shades.push({ x, z, r: 0.75, a: 0.5 });
  const top = pts[n]!;
  const tilt = Math.atan2(leanX, leanZ);
  const green = [col("#4c9a4b"), col("#63ad4e"), col("#3f8a4a"), col("#7dbb57")];
  for (let i = 0; i < fronds; i++) {
    const a = (i / fronds) * TAU + rand() * 0.5;
    const len = 2.1 + rand() * 0.9 + height * 0.06;
    const dry = rand() < 0.14;
    const lift = dry ? -0.75 : 0.05 + rand() * 0.5 + Math.cos(a - tilt + Math.PI / 2) * 0.12;
    const base = green[Math.floor(rand() * green.length)]!;
    const tip = dry ? col("#c7b25e") : base.clone().lerp(col("#a7d06a"), 0.45);
    const from = dry ? col("#a99a55") : base;
    f.windy.add(
      leaf({
        length: len,
        width: 0.36 + rand() * 0.14,
        rise: 0.28,
        droop: 0.62 + rand() * 0.3,
        jag: 0.5,
        fold: -0.38,
        segs: 11,
      }),
      {
        m: mat4(top.x, top.y, top.z, a, 1, 0, lift),
        color: (p) => mix(from, tip, smoothstep(0, len, p.x) * 0.8 + (p.z > 0 ? 0.08 : 0)),
        sway: (p) => 0.1 + Math.pow(p.x / len, 2) * 0.95,
        jitter: 0.07,
      },
    );
  }
  for (let i = 0; i < 3; i++) {
    const a = rand() * TAU;
    f.solid.add(blob([0.15, 0.17, 0.15], 1), {
      m: mat4(top.x + Math.cos(a) * 0.2, top.y - 0.16, top.z + Math.sin(a) * 0.2),
      color: i === 0 ? "#6f8a3c" : "#7a5a38",
    });
  }
}

function bambooClump(
  f: FloraBuilders,
  rand: () => number,
  x: number,
  z: number,
  count: number,
  spread: number,
  tall = 1,
): void {
  f.shades.push({ x, z, r: spread * 1.2, a: 0.45 });
  for (let i = 0; i < count; i++) {
    const a = rand() * TAU;
    const d = Math.sqrt(rand()) * spread;
    const bx = x + Math.cos(a) * d;
    const bz = z + Math.sin(a) * d;
    const by = heightAt(bx, bz) - 0.1;
    const h = (2.6 + rand() * 2.4) * tall;
    const lx = (rand() - 0.5) * 0.9;
    const lz = (rand() - 0.5) * 0.9;
    const pts: THREE.Vector3[] = [];
    const n = Math.round(h / 0.36);
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      pts.push(V(bx + lx * t * t, by + h * t, bz + lz * t * t));
    }
    const r = 0.04 + rand() * 0.022;
    const c1 = mix("#9cc257", "#7fae4a", rand());
    const c2 = c1.clone().multiplyScalar(0.86);
    f.windy.add(
      tube(pts, (t, k) => r * (1 - 0.45 * t) * (k % 2 === 0 ? 1.28 : 1), 5),
      {
        color: (p) => (Math.floor((p.y - by) / 0.36) % 2 === 0 ? c1 : c2),
        sway: (p) => Math.pow((p.y - by) / h, 2) * 0.55,
        jitter: 0.05,
      },
    );
    const leaves = 5 + Math.floor(rand() * 5);
    for (let k = 0; k < leaves; k++) {
      const t = 0.45 + rand() * 0.55;
      const la = rand() * TAU;
      const sw = 0.45 * t * t + 0.35;
      f.windy.add(
        leaf({
          length: 0.5 + rand() * 0.35,
          width: 0.075,
          rise: 0.25,
          droop: 0.7,
          fold: -0.2,
          segs: 3,
        }),
        {
          m: mat4(bx + lx * t * t, by + h * t, bz + lz * t * t, la, 1, 0, 0.1 + rand() * 0.5),
          color: mix("#6fae4c", "#a9cf63", rand()),
          sway: (p) => sw + p.x * 0.5,
          jitter: 0.08,
        },
      );
    }
  }
  // pale shoots at the foot of the stand
  for (let i = 0; i < Math.ceil(count / 3); i++) {
    const a = rand() * TAU;
    const sx = x + Math.cos(a) * (spread + 0.25);
    const sz = z + Math.sin(a) * (spread + 0.25);
    f.solid.add(
      blob([0.06, 0.2, 0.06], 0, (v) => {
        if (v.y > 0) {
          v.x *= 0.5;
          v.z *= 0.5;
        }
      }),
      {
        m: mat4(sx, heightAt(sx, sz) + 0.1, sz),
        color: "#e6dfa8",
      },
    );
  }
}

function broadPlant(
  f: FloraBuilders,
  rand: () => number,
  x: number,
  z: number,
  size: number,
  leaves = 7,
): void {
  const y = heightAt(x, z);
  f.shades.push({ x, z, r: size * 0.8, a: 0.4 });
  const tones = [col("#2f8f58"), col("#3fa262"), col("#278050"), col("#55b56c")];
  for (let i = 0; i < leaves; i++) {
    const a = (i / leaves) * TAU + rand() * 0.6;
    const len = size * (0.75 + rand() * 0.5);
    const base = tones[Math.floor(rand() * tones.length)]!;
    const light = base.clone().lerp(col("#9ad07a"), 0.5);
    f.windy.add(
      leaf({
        length: len,
        width: len * (0.2 + rand() * 0.07),
        rise: 0.95 - i * 0.03,
        droop: 0.75 + rand() * 0.3,
        fold: 0.22,
        segs: 6,
      }),
      {
        m: mat4(x, y - 0.03, z, a, 1, 0, 0.25 + rand() * 0.45),
        color: (p) => mix(base, light, smoothstep(0, len, p.x) * 0.55 + (p.z > 0 ? 0.14 : 0)),
        sway: (p) => 0.08 + Math.pow(p.x / len, 2) * 0.5,
        jitter: 0.05,
      },
    );
  }
}

function rockCluster(
  f: FloraBuilders,
  rand: () => number,
  x: number,
  z: number,
  size: number,
  count: number,
): void {
  for (let i = 0; i < count; i++) {
    const a = rand() * TAU;
    const d = i === 0 ? 0 : (0.5 + rand() * 0.9) * size;
    const s = i === 0 ? size : size * (0.3 + rand() * 0.4);
    const rx = x + Math.cos(a) * d;
    const rz = z + Math.sin(a) * d;
    const y = heightAt(rx, rz) - s * 0.12;
    const dims: [number, number, number] = [
      s * (0.8 + rand() * 0.5),
      s * (0.75 + rand() * 0.7),
      s * (0.8 + rand() * 0.5),
    ];
    const dark = mix("#544c48", "#463f3e", rand());
    const lit = mix("#857a70", "#93867a", rand());
    const moss = rand() < 0.45 && inland(rx, rz) > 3;
    f.solid.add(rock(Math.floor(rand() * 9999), dims, s > 0.6 ? 2 : 1), {
      m: mat4(rx, y, rz, rand() * TAU),
      color: (p) => {
        const t = smoothstep(0.1, 0.85, p.y / dims[1]);
        const c = mix(dark, lit, t * 0.8 + noise3(p, 2.5) * 0.25);
        if (moss && t > 0.75) c.lerp(col("#7fa457"), 0.6);
        return c;
      },
      jitter: 0.06,
    });
    f.shades.push({ x: rx, z: rz, r: Math.max(dims[0], dims[2]) * 1.25, a: 0.5 });
  }
}

function arches(f: FloraBuilders): void {
  const [ax, az] = ARCHES;
  const y = heightAt(ax, ARCH_PILLAR_Z) - 0.12;
  const basalt = (h: number) => (p: THREE.Vector3) => {
    const c = mix("#4a4543", "#7b7168", smoothstep(0, h, p.y) * 0.75 + noise3(p, 1.3) * 0.3);
    if (p.y > h * 0.86) c.lerp(col("#7c9a5a"), 0.45);
    return c;
  };
  const one = (ox: number, lean: number, seed: number, ry: number) => {
    const g = new THREE.Group();
    g.position.set(ax + ox, y, ARCH_PILLAR_Z);
    g.rotation.set(0, ry, lean, "YXZ");
    g.scale.setScalar(0.74);
    g.updateMatrix();
    const put = (geo: THREE.BufferGeometry, m: THREE.Matrix4, h: number) =>
      f.solid.add(geo, { m: g.matrix.clone().multiply(m), color: basalt(h), jitter: 0.07 });
    put(rock(seed, [0.62, 4.2, 0.75], 2), mat4(-1.25, 0, 0, 0.4), 4.2);
    put(rock(seed + 1, [0.58, 3.9, 0.7], 2), mat4(1.2, 0, 0.1, 1.9), 3.9);
    put(rock(seed + 2, [2.25, 0.95, 0.85], 2), mat4(0, 3.6, 0.03, 0.1), 0.95);
    put(rock(seed + 3, [0.9, 0.6, 0.7], 1), mat4(0.5, 4.2, 0, 2), 0.6);
  };
  one(-2.15, -0.16, 311, 0.5);
  one(2.15, 0.18, 517, 0.25);
  // Low tide pools and worn slabs along the back edge; the south terrace stays open.
  const rand = makeRng(731);
  for (const [dx, dz, scale] of [
    [-3.8, -1.1, 0.3],
    [3.8, -0.5, 0.26],
    [-2.8, -2.5, 0.24],
  ] as const)
    rockCluster(f, rand, ax + dx, az + dz, scale, 3);
  f.shades.push({ x: ax, z: ARCH_PILLAR_Z, r: 3.2, a: 0.28 });
}

function starfish(): THREE.BufferGeometry {
  const tris: number[] = [];
  const c = [0, 0.045, 0];
  for (let i = 0; i < 5; i++) {
    const a0 = (i / 5) * TAU;
    const a1 = ((i + 0.5) / 5) * TAU;
    const a2 = ((i + 1) / 5) * TAU;
    const tip = [Math.cos(a0) * 0.2, 0.012, Math.sin(a0) * 0.2];
    const in1 = [Math.cos(a1) * 0.075, 0.03, Math.sin(a1) * 0.075];
    const tip2 = [Math.cos(a2) * 0.2, 0.012, Math.sin(a2) * 0.2];
    tris.push(...c, ...in1, ...tip, ...c, ...tip2, ...in1);
  }
  return fromTriangles(tris);
}

function conch(): THREE.BufferGeometry {
  // a short spiral of shrinking whorls with a flared lip
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const a = t * TAU * 1.6;
    const r = 0.085 * (1 - t * 0.85);
    pts.push(V(Math.cos(a) * r, 0.1 + t * 0.2, Math.sin(a) * r));
  }
  return tube(pts, (t) => 0.1 * (1 - t * 0.9) + 0.012, 6);
}

/** Build all static scenery into the shared builders. */
export function buildFlora(f: FloraBuilders): void {
  const rand = makeRng(31337);

  // Palms: a leaning one that frames the opening shot, a sun-side one for dappled shade, groves behind the camp.
  palm(f, rand, -6.6, -2.0, 3.6, -0.9, 4.5, 11);
  palm(f, rand, 5.2, 8.8, 0.6, -2.2, 6.8, 10);
  const grove: [number, number, number, number, number][] = [
    [-7.6, -11.6, 0.9, 0.6, 6.4],
    [-5.0, -13.2, -0.5, 1.2, 7.4],
    [-2.2, -13.9, 1.4, 0.4, 6.0],
    [1.2, -14.6, 0.8, 1.0, 6.8],
    [2.43, -14.17, 0.71, -0.7, 5.32],
    [5.0, -15.2, 1.9, 0.2, 5.8],
    [-9.8, -8.6, -0.9, 0.9, 7.0],
    [-11.5, -3.4, -1.2, 1.2, 6.2],
    [-10.6, 2.2, 0.6, 1.4, 5.6],
    [-7.8, 4.9, -1.5, 0.5, 5.4],
    [-13.5, -14.5, 0.5, 0.5, 8.0],
    [-17, -8, -0.8, 0.4, 8.4],
    [-15.5, 1.5, 0.3, 1.0, 7.4],
    [-3.8, -19.5, 1.2, -0.3, 6.6],
    [-9.5, -20.5, 0.4, 0.8, 7.6],
    [0.4, -22.5, 1.6, 0.2, 5.4],
    [-6.5, -26, 1.0, -0.6, 6.5],
    [-14, -24, 0.2, 0.6, 7.2],
    [-21, -16, -0.6, 0.2, 8.8],
    [-22, -2, -0.4, 0.8, 8.2],
    [-18, 9, 0.5, 1.2, 7.0],
    [-11, 12, 1.0, 1.4, 6.0],
    [-4.5, 16.8, 2.65, 2.2, 5.5],
    [-9, 20, 1.2, 1.0, 6.4],
    [-17, -30, 0.5, -0.8, 7.0],
    [-26, 12, -0.5, 0.9, 8.0],
  ];
  for (const [x, z, lx, lz, h] of grove) palm(f, rand, x, z, lx, lz, h, 9);

  // Bamboo: the stand the brothers pick from, and thickets around the camp.
  bambooClump(f, rand, BAMBOO[0], BAMBOO[1], 16, 0.8);
  bambooClump(f, rand, BAMBOO[0] + 0.45, BAMBOO[1] - 0.74, 7, 0.44);
  bambooClump(f, rand, -9.4, -4.6, 14, 0.8);
  bambooClump(f, rand, -7.4, -10.2, 12, 0.7, 1.1);
  bambooClump(f, rand, -0.2, -12.2, 9, 0.6);
  bambooClump(f, rand, -12, -7, 12, 0.9, 1.2);
  bambooClump(f, rand, -3.5, -16.5, 10, 0.8, 1.15);

  // Broad tropical leaves in layers behind the camp, on the mound, and two framing the foreground.
  const plants: [number, number, number][] = [
    [-1.7, 2.6, 0.8],
    [1.75, 2.8, 0.9],
    [-6.6, -5.2, 1.4],
    [-7.2, -7.8, 1.6],
    [-6.2, -11.2, 1.5],
    [-3.4, -11.6, 1.3],
    [-1.6, -11.4, 1.1],
    [0.3, -11.2, 1.3],
    [3.17, -9.3, 0.56],
    [2.63, -11.46, 0.54],
    [1.8, -13.2, 1.7],
    [-8.4, -1.6, 1.3],
    [-10.4, -5.8, 1.5],
    [-9.6, 0.6, 1.2],
    [-6.0, 3.0, 1.2],
    [-4.2, -14.6, 1.6],
    [-8.8, -14.2, 1.7],
    [-11.4, -11, 1.6],
  ];
  for (const [x, z, s] of plants) broadPlant(f, rand, x, z, s, 6 + Math.floor(rand() * 3));
  for (let i = 0; i < 46; i++) {
    const x = -34 + rand() * 30;
    const z = -34 + rand() * 60;
    if (heightAt(x, z) > 1.7 && Math.hypot(x - CAMP[0], z - CAMP[1]) > 9)
      broadPlant(f, rand, x, z, 1.3 + rand() * 1.2, 6);
  }

  // Carved volcanic rocks in clusters.
  rockCluster(f, rand, 6.36, -4.98, 0.78, 4);
  rockCluster(f, rand, 6.72, 3.3, 0.48, 3);
  rockCluster(f, rand, 5.16, 5.91, 0.34, 3);
  rockCluster(f, rand, -7.9, -8.9, 0.85, 3);
  rockCluster(f, rand, 6.7, -14.7, 0.73, 4);
  rockCluster(f, rand, -7.4, -3.4, 0.5, 3);
  rockCluster(f, rand, -8.6, 2.6, 0.8, 3);
  rockCluster(f, rand, 4.6, -18, 1.3, 5);
  rockCluster(f, rand, 1, -27, 1.6, 5);
  rockCluster(f, rand, 7.4, 9, 1.2, 4);
  rockCluster(f, rand, -12, -17, 1.4, 4);
  rockCluster(f, rand, -14, 6, 1.2, 3);
  CAUSEWAY.forEach((p, i) => {
    const side = i % 2 === 0 ? 1 : -1;
    rockCluster(f, rand, p[0] + side * 1.8, p[1] + side * 0.8, 0.22, 2);
  });
  arches(f);

  // The orange's flat stone.
  f.solid.add(rock(88, [0.3, 0.14, 0.26], 1), {
    m: mat4(
      ORANGE_STONE[0],
      heightAt(ORANGE_STONE[0], ORANGE_STONE[1]) - 0.035,
      ORANGE_STONE[1],
      0.6,
    ),
    color: (p) => mix("#8f867c", "#b3a999", smoothstep(0, 0.12, p.y)),
  });
  f.shades.push({ x: ORANGE_STONE[0], z: ORANGE_STONE[1], r: 0.42, a: 0.45 });

  // Beach finds in the foreground: starfish, a coral conch, sea glass, shells and pebbles.
  const on = (x: number, z: number, lift = 0) => heightAt(x, z) + lift;
  f.solid.add(starfish(), {
    m: mat4(-1.35, on(-1.35, 1.25, 0.005), 1.25, 0.4, 1.15),
    color: (p) => mix("#f08a5a", "#f6b07a", smoothstep(0.01, 0.045, p.y)),
    jitter: 0.05,
  });
  f.solid.add(starfish(), {
    m: mat4(4.9, on(4.9, 1.2, 0.005), 1.2, 1.3, 0.8),
    color: "#e9785a",
    jitter: 0.05,
  });
  f.solid.add(conch(), {
    m: mat4(1.55, on(1.55, 1.35, 0.06), 1.35, 0.8, 1.15, 0, 1.35),
    color: (p) => mix("#f7c9b4", "#f08f84", smoothstep(0.1, 0.3, p.y)),
    jitter: 0.05,
  });
  f.shades.push({ x: 1.55, z: 1.35, r: 0.34, a: 0.4 }, { x: -1.35, z: 1.25, r: 0.22, a: 0.25 });
  const glass: [number, number, string][] = [
    [0.3, 1.5, "#7fd6b0"],
    [0.52, 1.62, "#9ad8e6"],
    [-0.55, 1.75, "#5fc59a"],
    [3.6, -0.6, "#8fdcc0"],
  ];
  for (const [x, z, c] of glass) {
    f.solid.add(rock(Math.floor(rand() * 999), [0.07, 0.06, 0.05], 0), {
      m: mat4(x, on(x, z, -0.01), z, rand() * 3),
      color: c,
      jitter: 0.1,
    });
  }
  for (let i = 0; i < 70; i++) {
    const x = -4 + rand() * 11;
    const z = -9 + rand() * 13;
    const s = inland(x, z);
    if (s < 0.5 || s > 9.5) continue;
    const shell = rand() < 0.4;
    f.solid.add(
      shell
        ? blob([0.05, 0.02, 0.04], 0)
        : rock(i, [0.05 + rand() * 0.05, 0.05, 0.05 + rand() * 0.04], 0),
      {
        m: mat4(x, on(x, z, shell ? 0.012 : -0.01), z, rand() * 3),
        color: shell ? mix("#fbe9dc", "#f3b9a8", rand()) : mix("#9b9288", "#6f6862", rand()),
        jitter: 0.08,
      },
    );
  }
  // Bleached driftwood here and there.
  const drift: [number, number, number, number][] = [
    [3.2, 3.4, 0.7, 1.5],
    [-3.6, 2.2, 2.2, 1.1],
    [4.8, -5.6, 1.1, 1.8],
  ];
  for (const [x, z, a, len] of drift) {
    const y = on(x, z, 0.06);
    f.solid.add(
      tube(
        [
          V(-len / 2, 0, 0),
          V(-len * 0.1, 0.05, 0.06),
          V(len * 0.25, 0.02, -0.04),
          V(len / 2, 0.09, 0.03),
        ],
        (t) => 0.075 * (1 - t * 0.5),
        5,
      ),
      { m: mat4(x, y, z, a), color: mix("#cdbfa8", "#b5a58c", rand()), jitter: 0.07 },
    );
    f.shades.push({ x, z, r: len * 0.5, a: 0.3 });
  }

  // Wildflowers in drifts along the dune edge.
  const petals = ["#fff6ea", "#f6a09a", "#f7d463", "#c9a6e8", "#f58f6a"];
  for (let i = 0; i < 520; i++) {
    const cx = -14 + rand() * 22;
    const cz = -18 + rand() * 26;
    const y = heightAt(cx, cz);
    if (y < 1.2 || y > 2.9 || Math.hypot(cx - CAMP[0], cz - CAMP[1]) < 5.6) continue;
    if (fbm(cx * 0.5 + 3, cz * 0.5, 2) < 0.48) continue;
    const pc = col(petals[Math.floor(rand() * petals.length)]!);
    const h = 0.2 + rand() * 0.22;
    const tris: number[] = [0.012, 0, 0, -0.012, 0, 0, 0, h, 0];
    const stemTris = fromTriangles(tris);
    f.windy.add(stemTris, {
      m: mat4(cx, y, cz, rand() * 3),
      color: "#6aa24a",
      sway: (p) => (p.y / h) * 0.5,
      jitter: 0,
    });
    const head: number[] = [];
    for (let k = 0; k < 5; k++) {
      const a0 = (k / 5) * TAU;
      const a1 = ((k + 0.7) / 5) * TAU;
      head.push(
        0,
        0,
        0,
        Math.cos(a1) * 0.07,
        0.025,
        Math.sin(a1) * 0.07,
        Math.cos(a0) * 0.07,
        0.025,
        Math.sin(a0) * 0.07,
      );
    }
    f.windy.add(fromTriangles(head), {
      m: mat4(cx, y + h, cz, rand() * 3, 0.8 + rand() * 0.6, 0.3),
      color: pc,
      sway: 0.5,
      jitter: 0.06,
    });
  }

  // The outer walkway: stones either side, then the wreck on its shoal.
  const outer = makeRng(4107);
  WRECK_WALK.forEach((p, i) => {
    const side = i % 2 === 0 ? -1 : 1;
    rockCluster(f, outer, p[0] + side * 0.7, p[1] + side * 1.9, 0.22, 2);
  });
  rockCluster(f, outer, WRECK[0] + 2.6, WRECK[1] - 3.6, 1.15, 4);
  rockCluster(f, outer, WRECK[0] - 1.2, WRECK[1] + 4.2, 0.8, 3);
  // The far coast has its own palm line, shell banks and low flowering dunes.
  // Keep the outer strip of sand and the ridge trail open for the brothers.
  const west = makeRng(3281);
  for (let k = 0; k < 60; k++) {
    const a = (TAU * k) / 60,
      [x, z] = coastPoint(a, 8.9 + west() * 4.3);
    if (x > -27 && Math.abs(z) < 24) continue;
    const u = west();
    if (u < 0.49) palm(f, west, x, z, Math.cos(a) * 1.1, Math.sin(a) * 1.4, 4.4 + west() * 3.3, 8);
    else if (u < 0.74) broadPlant(f, west, x, z, 1.2, 5);
    else rockCluster(f, west, x, z, 0.49 + west() * 0.51, 3);
    const [sx, sz] = coastPoint(a, 2 + west() * 0.65);
    for (let n = 0; n < 6; n++) {
      const dx = sx + west() - 0.5,
        dz = sz + west() - 0.5;
      f.solid.add(blob([0.095, 0.043, 0.075], 0), {
        m: mat4(dx, heightAt(dx, dz) + 0.023, dz, west() * 5, 0.45 + west()),
        color: ["#ffb390", "#fff6d6", "#77d7ca", "#bc8574"][n % 4]!,
      });
    }
    if (k % 3 === 0)
      f.solid.add(starfish(), {
        m: mat4(sx, heightAt(sx, sz) + 0.027, sz, west() * 3),
        color: "#fa7851",
      });
  }
  buildWreck(f);
}

const KEEP_CLEAR: readonly (readonly [number, number, number])[] = [
  ...Object.values(SPOT).map((p) => [p[0], p[1], 0.8] as const),
  ...TAG_FIELD.map((p) => [p[0], p[1], 0.9] as const),
  ...COMB_LINE.map((p) => [p[0], p[1], 0.9] as const),
  [YARD[0], YARD[1], 2.23],
  [0, 0, 2.4],
  [CAMP[0], CAMP[1], 4.3],
  [FIRE[0], FIRE[1], 1.6],
  [BELL[0], BELL[1], 1.1],
];

/** Thousands of grass tufts as one instanced, wind-swayed mesh. */
export function createGrass(material: THREE.Material): THREE.InstancedMesh {
  const rand = makeRng(2718);
  const tris: number[] = [];
  const cols: number[] = [];
  const sway: number[] = [];
  const blades = 6;
  const baseC = new THREE.Color("#5f9a44");
  const tipC = new THREE.Color("#b8d874");
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * TAU + rand();
    const h = 0.26 + rand() * 0.24;
    const out = 0.07 + rand() * 0.13;
    const w = 0.035;
    const cx = Math.cos(a);
    const sz = Math.sin(a);
    const bx = cx * 0.04;
    const bz = sz * 0.04;
    tris.push(
      bx - sz * w,
      0,
      bz + cx * w,
      bx + sz * w,
      0,
      bz - cx * w,
      bx + cx * out,
      h,
      bz + sz * out,
    );
    cols.push(baseC.r, baseC.g, baseC.b, baseC.r, baseC.g, baseC.b, tipC.r, tipC.g, tipC.b);
    sway.push(0, 0, 0.8);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(tris, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
  geo.setAttribute("aSway", new THREE.Float32BufferAttribute(sway, 1));
  geo.computeVertexNormals();

  const spots: { x: number; y: number; z: number; s: number; dry: number }[] = [];
  const tryPlace = (x: number, z: number, force: boolean) => {
    const y = heightAt(x, z);
    if (y < 0.75) return;
    for (const [kx, kz, kr] of KEEP_CLEAR) if (Math.hypot(x - kx, z - kz) < kr) return;
    const n1 = fbm(x * 0.35, z * 0.35, 3);
    const n2 = vnoise(x * 1.7, z * 1.7);
    const g = smoothstep(1.22, 1.62, y + (n1 - 0.5) * 0.5 + (n2 - 0.5) * 0.18);
    if (y > 3.6) return;
    if (g < 0.15) {
      // irregular edge tufts creeping onto the sand
      if (!force && (rand() > 0.07 || vnoise(x * 0.6 + 9, z * 0.6) < 0.55)) return;
      spots.push({ x, y, z, s: 0.7 + rand() * 0.5, dry: 0.6 + rand() * 0.4 });
      return;
    }
    if (rand() > 0.35 + g * 0.65) return;
    spots.push({ x, y, z, s: 0.8 + rand() * 0.9, dry: (1 - g) * 0.7 + rand() * 0.25 });
  };
  for (let i = 0; i < 26000 && spots.length < 5200; i++) {
    const r = Math.pow(rand(), 0.7) * 30;
    const a = rand() * TAU;
    tryPlace(-3 + Math.cos(a) * r, -5 + Math.sin(a) * r, false);
  }
  const mesh = new THREE.InstancedMesh(geo, material, spots.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const c = new THREE.Color();
  const green = new THREE.Color("#ffffff");
  const dry = new THREE.Color("#f3e08c");
  spots.forEach((s, i) => {
    q.setFromAxisAngle(up, rand() * TAU);
    m.compose(
      new THREE.Vector3(s.x, s.y - 0.02, s.z),
      q,
      new THREE.Vector3(s.s, s.s * (0.8 + rand() * 0.5), s.s),
    );
    mesh.setMatrixAt(i, m);
    c.copy(green)
      .lerp(dry, Math.min(1, s.dry))
      .multiplyScalar(0.85 + rand() * 0.3);
    mesh.setColorAt(i, c);
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.name = "grass";
  return mesh;
}

/** Soft dark discs under things: cheap contact shadow / ambient occlusion. */
export function createContactShadows(shades: Shade[]): {
  mesh: THREE.InstancedMesh;
  texture: THREE.Texture;
  dispose(): void;
} {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.45, "rgba(255,255,255,0.55)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const texture = new THREE.CanvasTexture(canvas);
  const geo = new THREE.PlaneGeometry(2, 2);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: "#2b1d2e",
    alphaMap: texture,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, shades.length);
  const m = new THREE.Matrix4();
  const c = new THREE.Color();
  shades.forEach((s, i) => {
    m.makeScale(s.r * 0.8, 1, s.r * 0.8).setPosition(s.x, heightAt(s.x, s.z) + 0.03, s.z);
    mesh.setMatrixAt(i, m);
    c.setScalar(1 - s.a);
    mesh.setColorAt(i, c);
  });
  // colour multiplies toward white = lighter shadow; keep them dark but varied
  mat.color.set("#2b1d2e");
  mesh.renderOrder = 1;
  mesh.frustumCulled = false;
  return {
    mesh,
    texture,
    dispose() {
      geo.dispose();
      mat.dispose();
      texture.dispose();
    },
  };
}
