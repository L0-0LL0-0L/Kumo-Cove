// Camp landmarks use the same shore coordinates that guide the brothers home.
/** The brothers' camp: sailcloth tent, cracked bell, bunting, water collector, fire, lantern and their few things. */
import * as THREE from "three";

import { TAU, clamp, makeRng, smoothstep } from "./mathx";
import {
  BASKET,
  BELL,
  BELL_HEIGHT,
  COLLECTOR,
  DRIFTWOOD,
  FIRE,
  TENT,
  TENT_FRONT,
  heightAt,
  tentPoint,
} from "./world";

import type { FloraBuilders } from "./flora";
import { Builder, V, blob, fromTriangles, mat4, mix, rock, stick, tube } from "./geo";
import type { Materials } from "./materials";

const TENT_H = 2.05;
const TENT_W = 1.6;
const TENT_D = 1.55;
export const BELL_POS = new THREE.Vector3(BELL[0] + 0.42, 0, BELL[1] + 0.3);

function quad(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3): number[] {
  return [a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z];
}

function buildTent(f: FloraBuilders, cloth: Builder): THREE.Matrix4 {
  const ground = heightAt(TENT[0], TENT[1]);
  const M = mat4(TENT[0], ground, TENT[1], Math.atan2(TENT_FRONT[0], TENT_FRONT[1]));
  const dyes = ["#eaa83a", "#e39b30", "#f0b54c", "#e6a236"];
  const panelPoint = (side: number, u: number, v: number) => {
    // u: 0 ridge .. 1 hem, v: 0 back .. 1 front
    const sag = Math.sin(u * Math.PI) * 0.09 * (0.6 + 0.4 * Math.sin(v * Math.PI));
    const x = side * (u * TENT_W - sag * 0.75);
    const y = TENT_H * (1 - u) - sag * 0.55 + (u === 1 ? 0.03 : 0);
    return V(x, y, -TENT_D + v * TENT_D * 2 + (u === 1 ? (v - 0.5) * 0.2 : 0));
  };
  for (const side of [-1, 1]) {
    const nu = 4;
    const nv = 4;
    for (let j = 0; j < nv; j++) {
      const tris: number[] = [];
      for (let i = 0; i < nu; i++) {
        const a = panelPoint(side, i / nu, j / nv);
        const b = panelPoint(side, (i + 1) / nu, j / nv);
        const c = panelPoint(side, (i + 1) / nu, (j + 1) / nv);
        const d = panelPoint(side, i / nu, (j + 1) / nv);
        tris.push(...quad(a, b, c, d));
      }
      const dye = new THREE.Color(dyes[(j + (side > 0 ? 1 : 0)) % dyes.length]!);
      cloth.add(fromTriangles(tris), {
        m: M,
        color: (p) => dye.clone().multiplyScalar(0.84 + 0.16 * smoothstep(0.1, 1.2, p.y)),
        jitter: 0.03,
      });
      // hand stitches along the seam between strips
      if (j > 0) {
        const st: number[] = [];
        for (let k = 0; k < 11; k++) {
          const u0 = 0.06 + (k / 11) * 0.9;
          const p0 = panelPoint(side, u0, j / nv);
          const p1 = panelPoint(side, u0 + 0.045, j / nv);
          const o = V(side * 0.012, 0.014, 0);
          const w = V(0, 0, 0.022 * (k % 2 === 0 ? 1 : -1));
          st.push(
            ...quad(
              p0.clone().add(o).sub(w),
              p1.clone().add(o).sub(w),
              p1.clone().add(o).add(w),
              p0.clone().add(o).add(w),
            ),
          );
        }
        cloth.add(fromTriangles(st), { m: M, color: "#8a5522", jitter: 0 });
      }
    }
  }
  // ridge seam
  cloth.add(new THREE.BoxGeometry(0.11, 0.035, TENT_D * 2 + 0.06), {
    m: M.clone().multiply(mat4(0, TENT_H + 0.012, 0)),
    color: "#b9772a",
  });
  // patches: a square of orange bag on one side, a scrap of net float on the other
  const patch = (side: number, u: number, v: number, w: number, c: string) => {
    const o = V(side * 0.02, 0.022, 0);
    const a = panelPoint(side, u, v).add(o);
    const b = panelPoint(side, u + w * 0.3, v).add(o);
    const c2 = panelPoint(side, u + w * 0.3, v + w * 0.26).add(o);
    const d = panelPoint(side, u, v + w * 0.26).add(o);
    cloth.add(fromTriangles(quad(a, b, c2, d)), { m: M, color: c, jitter: 0.02 });
    const st: number[] = [];
    const corners = [a, b, c2, d];
    for (let e = 0; e < 4; e++) {
      const p = corners[e]!;
      const q = corners[(e + 1) % 4]!;
      for (let k = 0; k < 4; k++) {
        const s0 = p
          .clone()
          .lerp(q, (k + 0.2) / 4)
          .add(o.clone().multiplyScalar(0.5));
        const s1 = p
          .clone()
          .lerp(q, (k + 0.65) / 4)
          .add(o.clone().multiplyScalar(0.5));
        const w2 = V(0, 0.012, 0.012);
        st.push(
          ...quad(s0.clone().sub(w2), s1.clone().sub(w2), s1.clone().add(w2), s0.clone().add(w2)),
        );
      }
    }
    cloth.add(fromTriangles(st), { m: M, color: "#fbeacb", jitter: 0 });
  };
  patch(-1, 0.42, 0.62, 1, "#e8693a");
  patch(1, 0.3, 0.3, 0.8, "#2c9c96");
  // back wall
  cloth.add(
    fromTriangles([
      -TENT_W,
      0.03,
      -TENT_D,
      0,
      TENT_H,
      -TENT_D,
      0,
      0.03,
      -TENT_D - 0.12,
      0,
      0.03,
      -TENT_D - 0.12,
      0,
      TENT_H,
      -TENT_D,
      TENT_W,
      0.03,
      -TENT_D,
    ]),
    { m: M, color: (p) => mix("#c98a2e", "#dd9c34", smoothstep(0, 2, p.y)), jitter: 0.03 },
  );
  // rolled-back door flaps
  for (const side of [-1, 1]) {
    cloth.add(
      fromTriangles([
        side * TENT_W,
        0.03,
        TENT_D + 0.02,
        side * 0.72,
        TENT_H * 0.55,
        TENT_D + 0.03,
        side * 1.12,
        0.03,
        TENT_D + 0.16,
      ]),
      { m: M, color: "#d9942f", jitter: 0.03 },
    );
  }
  // floor cloth
  cloth.add(new THREE.BoxGeometry(TENT_W * 1.72, 0.03, TENT_D * 1.95), {
    m: M.clone().multiply(mat4(0, 0.02, -0.05)),
    color: "#d9c79a",
  });

  // wooden A frames, ridge pole, guy ropes and pegs
  const wood = (p: THREE.Vector3) => mix("#8d6a45", "#a6805a", (Math.sin(p.y * 9) + 1) / 2);
  for (const z of [TENT_D + 0.04, -TENT_D - 0.04]) {
    f.solid.add(stick(V(-TENT_W - 0.14, -0.1, z), V(0.16, TENT_H + 0.34, z), 0.055, 0.04), {
      m: M,
      color: wood,
      jitter: 0.05,
    });
    f.solid.add(
      stick(V(TENT_W + 0.14, -0.1, z + 0.03), V(-0.16, TENT_H + 0.34, z + 0.03), 0.055, 0.04),
      { m: M, color: wood, jitter: 0.05 },
    );
    // lashing
    f.solid.add(new THREE.CylinderGeometry(0.075, 0.075, 0.12, 6), {
      m: M.clone().multiply(mat4(0, TENT_H + 0.07, z + 0.015)),
      color: "#e9dcc0",
    });
  }
  f.solid.add(
    stick(V(0, TENT_H + 0.06, -TENT_D - 0.3), V(0, TENT_H + 0.07, TENT_D + 0.55), 0.04, 0.035),
    { m: M, color: wood, jitter: 0.05 },
  );
  const pegs: [number, number, number][] = [
    [-2.35, 2.25, TENT_D],
    [2.35, 2.25, TENT_D],
    [-2.3, -2.4, -TENT_D],
    [2.3, -2.4, -TENT_D],
  ];
  for (const [px, pz, z] of pegs) {
    f.solid.add(stick(V(0, TENT_H + 0.05, z), V(px, 0.08, pz), 0.012, 0.012, 4), {
      m: M,
      color: "#e4d6b4",
      jitter: 0,
    });
    f.solid.add(stick(V(px - 0.03, -0.1, pz), V(px + 0.05, 0.2, pz), 0.03, 0.022, 4), {
      m: M,
      color: "#7a5a3a",
    });
  }
  // two sleeping rolls: Nori's teal stripe nearest the door side, Miso's tangerine check
  const roll = (x: number, a: string, b: string, check: boolean) => {
    f.solid.add(new THREE.BoxGeometry(0.8, 0.07, 1.55, 4, 1, 8), {
      m: M.clone().multiply(mat4(x, 0.075, -0.3, x * 0.08)),
      color: (p) => {
        const s = Math.floor((p.z + 2) / 0.2) % 2 === 0;
        const t = check ? s !== (Math.floor((p.x + 2) / 0.2) % 2 === 0) : s;
        return new THREE.Color(t ? a : b);
      },
      jitter: 0.03,
    });
    f.solid.add(new THREE.CylinderGeometry(0.13, 0.13, 0.7, 7), {
      m: M.clone().multiply(mat4(x, 0.17, -1.12, 0, 1, 0, Math.PI / 2)),
      color: (p) => new THREE.Color(Math.abs(p.y) > 0.24 ? a : "#f1e6cc"),
      jitter: 0.03,
    });
  };
  roll(-0.62, "#2a9d95", "#eadfc6", false);
  roll(0.6, "#ef8a35", "#f3e3c0", true);
  // Nori's row of beach finds, in order of size
  const finds = ["#7fd6b0", "#f3c9b8", "#9ad8e6", "#f0efe6", "#b9ada0"];
  finds.forEach((c, i) => {
    f.solid.add(rock(40 + i, [0.04 + i * 0.014, 0.05 + i * 0.012, 0.04 + i * 0.012], 0), {
      m: M.clone().multiply(mat4(-1.25 + i * 0.17, 0.02, 1.95 + i * 0.03)),
      color: c,
      jitter: 0.06,
    });
  });
  f.shades.push({ x: TENT[0], z: TENT[1], r: 2.7, a: 0.55 });
  return M;
}

function bunting(
  f: FloraBuilders,
  a: THREE.Vector3,
  b: THREE.Vector3,
  n: number,
  seed: number,
): void {
  const rand = makeRng(seed);
  const pts: THREE.Vector3[] = [];
  const len = a.distanceTo(b);
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const p = a.clone().lerp(b, t);
    p.y -= Math.sin(t * Math.PI) * len * 0.07;
    pts.push(p);
  }
  f.solid.add(
    tube(pts, () => 0.011, 4, false),
    { color: "#e9dcc0", jitter: 0 },
  );
  const dir = b.clone().sub(a).setY(0).normalize();
  const colors = ["#f0705a", "#2aa39a", "#f6e3b4", "#f0705a", "#2aa39a"];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.7) / (n + 0.4);
    const p = a.clone().lerp(b, t);
    p.y -= Math.sin(t * Math.PI) * len * 0.07;
    const w = 0.13;
    const h = 0.27 + rand() * 0.05;
    const tri = [
      p.x - dir.x * w,
      p.y,
      p.z - dir.z * w,
      p.x + dir.x * w,
      p.y,
      p.z + dir.z * w,
      p.x,
      p.y - h,
      p.z,
    ];
    const geo = fromTriangles(tri);
    const top = p.y;
    f.windy.add(geo, {
      color: colors[i % colors.length]!,
      sway: (v) => clamp((top - v.y) / h) * 0.75,
      jitter: 0.04,
    });
  }
}

export interface Camp {
  group: THREE.Group;
  bell: THREE.Group;
  bellWorld: THREE.Vector3;
  fireLight: THREE.PointLight;
  lanternLight: THREE.PointLight;
  ring(strength: number): void;
  update(
    dt: number,
    time: number,
    night: number,
    rain: number,
    wind: number,
    windDir: THREE.Vector2,
  ): void;
  dispose(): void;
}

export function createCamp(f: FloraBuilders, mats: Materials): Camp {
  const group = new THREE.Group();
  const cloth = new Builder(606);
  const M = buildTent(f, cloth);
  const disposables: { dispose(): void }[] = [];
  const rand = makeRng(808);

  // --- Bell post -------------------------------------------------------
  const by = heightAt(BELL[0], BELL[1]);
  const postTop = V(BELL[0] + 0.05, by + 2.15, BELL[1] + 0.03);
  const armEnd = V(BELL_POS.x, by + 2.02, BELL_POS.z);
  f.solid.add(
    tube(
      [V(BELL[0] - 0.06, by - 0.2, BELL[1]), V(BELL[0] + 0.03, by + 1.0, BELL[1] - 0.02), postTop],
      (t) => 0.085 - t * 0.03,
      6,
    ),
    { color: (p) => mix("#b9a78c", "#978468", (Math.sin(p.y * 7) + 1) / 2), jitter: 0.06 },
  );
  f.solid.add(
    stick(
      postTop.clone().add(V(-0.1, -0.12, -0.07)),
      armEnd.clone().add(V(0.1, 0.04, 0.07)),
      0.05,
      0.032,
    ),
    { color: "#a8957a", jitter: 0.06 },
  );
  f.solid.add(
    stick(V(BELL[0] + 0.03, by + 1.5, BELL[1]), armEnd.clone().lerp(postTop, 0.35), 0.03, 0.025, 4),
    { color: "#9a876c" },
  );
  f.shades.push({ x: BELL[0], z: BELL[1], r: 0.45, a: 0.45 });

  const bell = new THREE.Group();
  bell.position.copy(armEnd);
  const ropeLen = armEnd.y - (by + BELL_HEIGHT) - 0.16;
  const bb = new Builder(11);
  bb.add(stick(V(0, 0, 0), V(0, -ropeLen, 0), 0.012, 0.012, 4), { color: "#d8c9a4", jitter: 0 });
  const profile = [
    new THREE.Vector2(0.001, 0.21),
    new THREE.Vector2(0.06, 0.2),
    new THREE.Vector2(0.115, 0.13),
    new THREE.Vector2(0.135, 0.02),
    new THREE.Vector2(0.155, -0.1),
    new THREE.Vector2(0.205, -0.17),
    new THREE.Vector2(0.215, -0.2),
  ];
  bb.add(new THREE.LatheGeometry(profile, 10), {
    m: mat4(0, -ropeLen - 0.2, 0),
    color: (p) =>
      mix("#b7862f", "#e2b552", smoothstep(-0.2, 0.2, p.y) * 0.6 + (p.x > 0 ? 0.25 : 0)),
    jitter: 0.07,
  });
  bb.add(new THREE.TorusGeometry(0.035, 0.012, 4, 8), {
    m: mat4(0, -ropeLen + 0.02, 0),
    color: "#8d6a2a",
  });
  // the crack: a dark sliver running up from the rim
  bb.add(
    fromTriangles([
      0.212, -0.2, 0.03, 0.14, 0.0, 0.012, 0.212, -0.2, -0.02, 0.14, 0.0, 0.012, 0.125, 0.07,
      -0.004, 0.15, -0.06, -0.012,
    ]),
    {
      m: mat4(0.006, -ropeLen - 0.2, 0, -0.5),
      color: "#3a2a1c",
      jitter: 0,
    },
  );
  bb.add(blob(0.045, 0), { m: mat4(0, -ropeLen - 0.39, 0), color: "#4a3a2a" });
  const bellGeo = bb.build();
  const bellMesh = new THREE.Mesh(bellGeo, mats.matteDouble);
  bellMesh.castShadow = true;
  bell.add(bellMesh);
  group.add(bell);
  disposables.push(bellGeo);
  const bellWorld = new THREE.Vector3(BELL_POS.x, by + BELL_HEIGHT, BELL_POS.z);

  // --- Bunting, flag ---------------------------------------------------
  const apex = V(0, TENT_H + 0.3, TENT_D + 0.04).applyMatrix4(M);
  bunting(f, apex, postTop.clone().add(V(0, 0.02, 0)), 11, 1);
  const cy = heightAt(COLLECTOR[0], COLLECTOR[1]);
  const colPole = V(COLLECTOR[0] - 0.55, cy + 2.2, COLLECTOR[1] - 0.45);
  bunting(f, apex, colPole, 8, 2);
  const mastBase = V(0, TENT_H + 0.25, -TENT_D - 0.04).applyMatrix4(M);
  const mastTop = mastBase.clone().add(V(0, 0.95, 0));
  f.solid.add(stick(mastBase, mastTop, 0.02, 0.014, 4), { color: "#8d6a45" });
  f.windy.add(
    fromTriangles([0, 0, 0, 0.62, -0.13, 0, 0, -0.3, 0, 0, 0, 0, 0.3, 0.02, 0.0, 0.62, -0.13, 0]),
    {
      m: mat4(mastTop.x, mastTop.y, mastTop.z, -0.5),
      color: "#f0705a",
      sway: (p) => p.x * 1.5,
      jitter: 0.05,
    },
  );

  // --- Water collector -------------------------------------------------
  const C = mat4(COLLECTOR[0], cy, COLLECTOR[1], -0.5);
  const poles: [number, number, number][] = [
    [-0.6, 2.2, -0.5],
    [0.6, 2.05, -0.5],
    [-0.55, 1.45, 0.5],
    [0.55, 1.4, 0.5],
  ];
  for (const [px, ph, pz] of poles) {
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 6; k++)
      pts.push(
        V(
          px * (1 + (1 - k / 6) * 0.12),
          -0.15 + (ph + 0.15) * (k / 6),
          pz * (1 + (1 - k / 6) * 0.12),
        ),
      );
    f.solid.add(
      tube(pts, (_t, i) => 0.04 * (i % 2 === 0 ? 1.25 : 1), 5),
      {
        m: C,
        color: (p) =>
          Math.floor(p.y / 0.36) % 2 === 0
            ? new THREE.Color("#a9c860")
            : new THREE.Color("#93b552"),
        jitter: 0.05,
      },
    );
  }
  const sheet = (u: number, v: number) => {
    const back = 1 - v;
    const x = (u - 0.5) * 1.2 * (0.95 + 0.05 * v);
    const y =
      1.42 + back * 0.72 - Math.sin(u * Math.PI) * 0.26 * (0.4 + 0.6 * v) - (u - 0.5) * 0.1 * back;
    return V(x, y, -0.5 + v);
  };
  const st: number[] = [];
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 4; i++)
      st.push(
        ...quad(
          sheet(i / 4, j / 4),
          sheet(i / 4, (j + 1) / 4),
          sheet((i + 1) / 4, (j + 1) / 4),
          sheet((i + 1) / 4, j / 4),
        ),
      );
  cloth.add(fromTriangles(st), {
    m: C,
    color: (p) => mix("#f0d9a0", "#eaa83a", smoothstep(-0.5, 0.5, p.z) * 0.5),
    jitter: 0.04,
  });
  // split cane spout and bucket
  f.solid.add(
    tube([V(0, 1.14, 0.48), V(0, 1.0, 0.72), V(0, 0.78, 0.95)], () => 0.045, 5, false),
    { m: C, color: "#b9cf74" },
  );
  f.solid.add(new THREE.CylinderGeometry(0.24, 0.19, 0.42, 9, 1, true), {
    m: C.clone().multiply(mat4(0, 0.21, 1.02)),
    color: (p) => mix("#8a6642", "#a57f55", (Math.sin(Math.atan2(p.z, p.x) * 9) + 1) / 2),
    jitter: 0.05,
  });
  f.solid.add(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 9), {
    m: C.clone().multiply(mat4(0, 0.34, 1.02)),
    color: "#7fd0d6",
    jitter: 0.02,
  });
  f.solid.add(new THREE.TorusGeometry(0.235, 0.014, 4, 9), {
    m: C.clone().multiply(mat4(0, 0.36, 1.02, 0, 1, Math.PI / 2)),
    color: "#5b4632",
  });
  f.shades.push({ x: COLLECTOR[0], z: COLLECTOR[1], r: 1.15, a: 0.4 });

  // --- Basket of fruit ---------------------------------------------------
  const gy = heightAt(BASKET[0], BASKET[1]);
  const basketProfile = [
    new THREE.Vector2(0.001, 0),
    new THREE.Vector2(0.2, 0),
    new THREE.Vector2(0.3, 0.14),
    new THREE.Vector2(0.31, 0.27),
    new THREE.Vector2(0.27, 0.28),
    new THREE.Vector2(0.2, 0.12),
  ];
  f.solid.add(new THREE.LatheGeometry(basketProfile, 10), {
    m: mat4(BASKET[0], gy, BASKET[1]),
    color: (p) =>
      Math.floor(p.y / 0.045) % 2 === 0 ? new THREE.Color("#c39a5c") : new THREE.Color("#a67c44"),
    jitter: 0.07,
  });
  const fruits: [number, number, number, string, [number, number, number]][] = [
    [-0.09, 0.3, 0.03, "#f3b23c", [0.1, 0.12, 0.1]],
    [0.09, 0.31, -0.05, "#ef8748", [0.11, 0.13, 0.1]],
    [0.02, 0.29, 0.13, "#a5c85c", [0.09, 0.09, 0.09]],
    [0.0, 0.38, 0.0, "#f6c84c", [0.09, 0.1, 0.09]],
    [-0.12, 0.3, -0.11, "#d6584e", [0.07, 0.07, 0.07]],
    [0.14, 0.28, 0.1, "#8a4d86", [0.06, 0.06, 0.06]],
  ];
  for (const [fx, fy, fz, c, r] of fruits)
    f.solid.add(blob(r, 1), {
      m: mat4(BASKET[0] + fx, gy + fy, BASKET[1] + fz, rand() * 3),
      color: c,
      jitter: 0.06,
    });
  f.shades.push({ x: BASKET[0], z: BASKET[1], r: 0.5, a: 0.45 });

  // --- Driftwood stack -----------------------------------------------------
  const dy = heightAt(DRIFTWOOD[0], DRIFTWOOD[1]);
  for (let layer = 0; layer < 3; layer++) {
    for (let i = 0; i < 3 - (layer === 2 ? 1 : 0); i++) {
      const across = layer % 2 === 1;
      const off = (i - 1) * 0.3 + (layer === 2 ? 0.15 : 0);
      const len = 1.25 + rand() * 0.4;
      const pts = [
        V(-len / 2, 0, 0),
        V(-len * 0.15, 0.03, 0.03),
        V(len * 0.2, -0.02, -0.03),
        V(len / 2, 0.02, 0),
      ];
      f.solid.add(
        tube(pts, (t) => 0.095 - t * 0.02 + rand() * 0.004, 6),
        {
          m: mat4(
            DRIFTWOOD[0] + (across ? 0 : off * 0.2),
            dy + 0.1 + layer * 0.17,
            DRIFTWOOD[1] + (across ? off : off),
            across ? Math.PI / 2 + 0.6 : 0.6 + (rand() - 0.5) * 0.2,
          ),
          color: mix("#c9bba2", "#a8987e", rand()),
          jitter: 0.07,
        },
      );
    }
  }
  f.shades.push({ x: DRIFTWOOD[0], z: DRIFTWOOD[1], r: 1.0, a: 0.45 });

  // --- Fire ---------------------------------------------------------------
  const fy = heightAt(FIRE[0], FIRE[1]);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + rand() * 0.2;
    const s = 0.15 + rand() * 0.07;
    f.solid.add(rock(60 + i, [s, s * 0.9, s * 0.85], 1), {
      m: mat4(FIRE[0] + Math.cos(a) * 0.5, fy - 0.03, FIRE[1] + Math.sin(a) * 0.5, rand() * 3),
      color: (p) => mix("#5d5651", "#8c8279", smoothstep(0, 0.14, p.y)),
      jitter: 0.07,
    });
  }
  f.solid.add(new THREE.CylinderGeometry(0.4, 0.42, 0.04, 9), {
    m: mat4(FIRE[0], fy + 0.02, FIRE[1]),
    color: "#3a3230",
    jitter: 0.1,
  });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.3;
    f.solid.add(
      stick(
        V(Math.cos(a) * 0.36, 0.03, Math.sin(a) * 0.36),
        V(-Math.cos(a) * 0.1, 0.34, -Math.sin(a) * 0.1),
        0.04,
        0.028,
        5,
      ),
      {
        m: mat4(FIRE[0], fy, FIRE[1]),
        color: (p) => mix("#5a4634", "#1f1a18", smoothstep(0.05, 0.28, p.y)),
        jitter: 0.08,
      },
    );
  }
  f.shades.push({ x: FIRE[0], z: FIRE[1], r: 0.85, a: 0.5 });

  const flameMats = [
    new THREE.MeshBasicMaterial({
      color: "#ff8a2a",
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    }),
    new THREE.MeshBasicMaterial({
      color: "#ffc247",
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    }),
    new THREE.MeshBasicMaterial({
      color: "#fff0a8",
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    }),
  ];
  const flameGeo = blob([0.13, 0.3, 0.13], 1, (v) => {
    const t = (v.y + 0.3) / 0.6;
    const k = t < 0.3 ? 0.7 + t : 1 - Math.pow((t - 0.3) / 0.7, 1.3);
    v.x *= k;
    v.z *= k;
    v.y += 0.3;
  });
  flameGeo.computeVertexNormals();
  const flames: { mesh: THREE.Mesh; seed: number; size: number; ox: number; oz: number }[] = [];
  const flameSpecs: [number, number, number, number][] = [
    [0, 0, 1.25, 0],
    [0.12, 0.05, 0.85, 0],
    [-0.1, 0.08, 0.8, 0],
    [0.02, -0.12, 0.75, 0],
    [0, 0.01, 0.8, 1],
    [0.05, -0.02, 0.5, 2],
  ];
  for (const [ox, oz, size, mi] of flameSpecs) {
    const mesh = new THREE.Mesh(flameGeo, flameMats[mi]!);
    mesh.position.set(FIRE[0] + ox, fy + 0.08, FIRE[1] + oz);
    mesh.renderOrder = 3;
    flames.push({ mesh, seed: rand() * 10, size, ox, oz });
    group.add(mesh);
  }
  const emberMat = new THREE.MeshBasicMaterial({ color: "#ff6a22" });
  const emberGeo = new THREE.CylinderGeometry(0.24, 0.3, 0.05, 8);
  const ember = new THREE.Mesh(emberGeo, emberMat);
  ember.position.set(FIRE[0], fy + 0.06, FIRE[1]);
  group.add(ember);

  const sparkCount = 26;
  const sparkPos = new Float32Array(sparkCount * 3);
  const sparkSeed = Array.from({ length: sparkCount }, () => rand());
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
  const sparkMat = new THREE.PointsMaterial({
    color: "#ffd27a",
    size: 0.05,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sparks = new THREE.Points(sparkGeo, sparkMat);
  sparks.frustumCulled = false;
  group.add(sparks);

  const smokeGeo = blob(1, 1);
  smokeGeo.computeVertexNormals();
  const smokes: { mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; phase: number }[] = [];
  for (let i = 0; i < 7; i++) {
    const mat = new THREE.MeshLambertMaterial({
      color: "#d9d2cc",
      flatShading: true,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(smokeGeo, mat);
    mesh.renderOrder = 4;
    smokes.push({ mesh, mat, phase: i / 7 });
    group.add(mesh);
    disposables.push(mat);
  }

  const fireLight = new THREE.PointLight("#ff9a45", 0, 9, 1.6);
  fireLight.position.set(FIRE[0], fy + 0.55, FIRE[1]);
  group.add(fireLight);

  // --- Lantern ------------------------------------------------------------
  const lanternPos = V(0, TENT_H - 0.32, TENT_D + 0.5).applyMatrix4(M);
  f.solid.add(
    stick(V(0, TENT_H + 0.05, TENT_D + 0.5), V(0, TENT_H - 0.16, TENT_D + 0.5), 0.008, 0.008, 4),
    { m: M, color: "#4a3a2a", jitter: 0 },
  );
  f.solid.add(new THREE.CylinderGeometry(0.035, 0.085, 0.07, 6), {
    m: mat4(lanternPos.x, lanternPos.y + 0.14, lanternPos.z),
    color: "#5b4632",
  });
  f.solid.add(new THREE.CylinderGeometry(0.085, 0.07, 0.04, 6), {
    m: mat4(lanternPos.x, lanternPos.y - 0.13, lanternPos.z),
    color: "#5b4632",
  });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4;
    f.solid.add(
      stick(
        V(Math.cos(a) * 0.075, -0.12, Math.sin(a) * 0.075),
        V(Math.cos(a) * 0.075, 0.11, Math.sin(a) * 0.075),
        0.007,
        0.007,
        4,
      ),
      { m: mat4(lanternPos.x, lanternPos.y, lanternPos.z), color: "#5b4632", jitter: 0 },
    );
  }
  const glowMat = new THREE.MeshBasicMaterial({ color: "#ffd98a" });
  const glowGeo = new THREE.CylinderGeometry(0.06, 0.055, 0.2, 6);
  const glow = new THREE.Mesh(glowGeo, glowMat);
  glow.position.copy(lanternPos);
  group.add(glow);
  const lanternLight = new THREE.PointLight("#ffc878", 0, 7, 1.7);
  lanternLight.position.copy(lanternPos).add(V(0, -0.05, 0.1));
  group.add(lanternLight);

  const clothGeo = cloth.build();
  const clothMesh = new THREE.Mesh(clothGeo, mats.matteDouble);
  clothMesh.castShadow = true;
  clothMesh.receiveShadow = true;
  group.add(clothMesh);
  disposables.push(
    clothGeo,
    flameGeo,
    emberGeo,
    emberMat,
    sparkGeo,
    sparkMat,
    smokeGeo,
    glowGeo,
    glowMat,
    ...flameMats,
  );

  let swing = 0;
  let swingV = 0;
  const dayGlow = new THREE.Color("#c9b98a");
  const nightGlow = new THREE.Color("#ffd98a");

  return {
    group,
    bell,
    bellWorld,
    fireLight,
    lanternLight,
    ring(strength: number) {
      swingV += strength * 3.2;
    },
    update(dt, time, night, rain, windStrength, windDir) {
      // bell: a damped pendulum nudged by wind and taps
      swingV += (-swing * 30 - swingV * 1.6 + Math.sin(time * 1.3) * windStrength * 1.4) * dt;
      swing += swingV * dt;
      bell.rotation.z = swing * 0.5;
      bell.rotation.x = swing * 0.28 + Math.sin(time * 0.9) * 0.02 * windStrength;

      const strength = (0.55 + night * 0.55) * (1 - rain * 0.45);
      for (const fl of flames) {
        const n =
          Math.sin(time * 9 + fl.seed * 7) * 0.5 + Math.sin(time * 14.3 + fl.seed * 3) * 0.3;
        const s = fl.size * strength;
        fl.mesh.scale.set(s * (1 + n * 0.12), s * (1.15 + n * 0.35), s * (1 - n * 0.1));
        fl.mesh.rotation.y = time * 2 + fl.seed;
        fl.mesh.rotation.z = Math.sin(time * 5 + fl.seed) * 0.14 + windDir.x * windStrength * 0.25;
        fl.mesh.rotation.x = Math.cos(time * 4 + fl.seed) * 0.1 - windDir.y * windStrength * 0.25;
      }
      const flick = 0.82 + Math.sin(time * 11) * 0.09 + Math.sin(time * 23.7) * 0.07;
      fireLight.intensity = (2.5 + night * 26) * flick * (1 - rain * 0.4);
      emberMat.color.setRGB(1, 0.36 + flick * 0.1, 0.1);
      for (let i = 0; i < sparkCount; i++) {
        const sd = sparkSeed[i]!;
        const t = (time * (0.35 + sd * 0.3) + sd * 9) % 1;
        const a = sd * 40 + t * 3;
        sparkPos[i * 3] =
          FIRE[0] + Math.cos(a) * (0.05 + t * 0.3) + windDir.x * windStrength * t * 0.9;
        sparkPos[i * 3 + 1] = fy + 0.3 + t * (1.2 + sd * 1.2);
        sparkPos[i * 3 + 2] =
          FIRE[1] + Math.sin(a) * (0.05 + t * 0.3) + windDir.y * windStrength * t * 0.9;
      }
      sparkGeo.attributes["position"]!.needsUpdate = true;
      sparkMat.opacity = 0.35 + night * 0.6;
      for (const sm of smokes) {
        const t = (time * 0.11 + sm.phase) % 1;
        const drift = t * t * (2 + windStrength * 7);
        sm.mesh.position.set(
          FIRE[0] + windDir.x * drift + Math.sin(sm.phase * 20 + t * 4) * 0.12,
          fy + 0.7 + t * 3.4,
          FIRE[1] + windDir.y * drift,
        );
        const s = 0.1 + t * 0.5;
        sm.mesh.scale.setScalar(s);
        sm.mesh.rotation.y = sm.phase * 9 + t;
        sm.mat.opacity = Math.sin(t * Math.PI) * (0.26 + rain * 0.22) * (1 - night * 0.4);
      }
      lanternLight.intensity = night * 9;
      glowMat.color
        .copy(dayGlow)
        .lerp(nightGlow, night)
        .multiplyScalar(1 + night * 0.5);
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}

export { tentPoint };
