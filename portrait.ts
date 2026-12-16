// Build facial features in the head’s local space so they travel together through every pose.
/**
 * Nori and Miso: custom low-poly panda cubs built from reshaped icospheres,
 * with an articulated rig animated procedurally from the simulation's state.
 */
import * as THREE from "three";

import { angleDiff, clamp, damp, makeRng, smoothstep } from "./mathx";
import type { Twin, TwinId } from "./types";

import { Builder, V, blob, fromTriangles, mat4, mix, tube } from "./geo";
import type { Materials } from "./materials";

const IVORY = new THREE.Color("#f1e7d3");
const IVORY_LOW = new THREE.Color("#e2d2b8");
const BELLY = new THREE.Color("#efe5d2");
const BELLY_LOW = new THREE.Color("#dccbb0");
const CHARCOAL = new THREE.Color("#2e2a2d");
const CHARCOAL_LIT = new THREE.Color("#3d383c");
const PAD = new THREE.Color("#6e5c60");
const INSET = new THREE.Color("#55484c");

/** The head as a radial shape: rounded-square, widest at the low cheeks, flattened chin, small muzzle. */
function headPoint(dir: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
  const n = 2.6;
  const a = 0.3;
  const b = 0.25;
  const c = 0.268;
  const r = Math.pow(
    Math.pow(Math.abs(dir.x / a), n) +
      Math.pow(Math.abs(dir.y / b), n) +
      Math.pow(Math.abs(dir.z / c), n),
    -1 / n,
  );
  out.copy(dir).multiplyScalar(r);
  const low = smoothstep(0.1, -0.16, out.y);
  out.x *= 1 + 0.17 * low - 0.07 * smoothstep(0.04, 0.24, out.y);
  if (out.y < -0.185) out.y = -0.185 + (out.y + 0.185) * 0.4;
  if (out.z > 0) {
    const mx = out.x / 0.115;
    const my = (out.y + 0.085) / 0.085;
    out.z += 0.048 * Math.exp(-(mx * mx + my * my));
  }
  return out;
}

const tmpDir = new THREE.Vector3();
const surf = (x: number, y: number, z: number, lift = 1): THREE.Vector3 => {
  tmpDir.set(x, y, z).normalize();
  return headPoint(tmpDir, new THREE.Vector3()).multiplyScalar(lift);
};

interface Look {
  patchSlant: number;
  patchSize: number;
  scarf: string;
  scarfDark: string;
  scarfTilt: number;
}
const LOOKS: Record<TwinId, Look> = {
  nori: { patchSlant: 0.5, patchSize: 1, scarf: "#1f9f97", scarfDark: "#157f7a", scarfTilt: 0 },
  miso: {
    patchSlant: 0.62,
    patchSize: 1.06,
    scarf: "#f28a2e",
    scarfDark: "#d56f1c",
    scarfTilt: 0.28,
  },
};

/** A slanting bean-shaped eye patch that follows the curve of the cheek. */
function eyePatch(side: number, look: Look, asym: number): THREE.BufferGeometry {
  const centre = new THREE.Vector3(side * 0.47, -0.035, 0.88).normalize();
  const t1 = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), centre).normalize();
  const t2 = new THREE.Vector3().crossVectors(centre, t1).normalize();
  const ru = 0.2 * look.patchSize * (1 + asym * 0.06);
  const rv = 0.285 * look.patchSize;
  const slant = side * (look.patchSlant + asym * 0.1);
  const rings = [0.55, 1];
  const seg = 14;
  const pt = (ang: number, f: number, lift: number) => {
    let u = Math.cos(ang) * ru * f;
    const v = Math.sin(ang) * rv * f;
    const vn = v / rv;
    u *= 1 + 0.26 * -vn; // wider at the bottom
    u += side * 0.05 * (vn * vn - 0.3); // bean curve
    const us = u * Math.cos(slant) - v * Math.sin(slant);
    const vs = u * Math.sin(slant) + v * Math.cos(slant);
    tmpDir.copy(centre).addScaledVector(t1, us).addScaledVector(t2, vs).normalize();
    return headPoint(tmpDir, new THREE.Vector3()).multiplyScalar(lift);
  };
  const tris: number[] = [];
  const push = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => {
    // The tangent frame faces outwards on both cheeks.
    tris.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  };
  const mid = pt(0, 0, 1.03);
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2;
    const a1 = ((i + 1) / seg) * Math.PI * 2;
    const p0 = pt(a0, rings[0]!, 1.026);
    const p1 = pt(a1, rings[0]!, 1.026);
    const q0 = pt(a0, rings[1]!, 1.012);
    const q1 = pt(a1, rings[1]!, 1.012);
    push(mid, p0, p1);
    push(p0, q0, q1);
    push(p0, q1, p1);
  }
  return fromTriangles(tris);
}

function buildHead(id: TwinId): THREE.BufferGeometry {
  const look = LOOKS[id];
  const b = new Builder(id === "nori" ? 21 : 22);
  const p = new THREE.Vector3();
  b.add(
    blob(1, 2, (v) => {
      headPoint(v.normalize(), p);
      v.copy(p);
    }),
    {
      color: (c) => mix(IVORY_LOW, IVORY, smoothstep(-0.2, 0.08, c.y + c.z * 0.25)),
      jitter: 0.018,
    },
  );
  const asym = id === "nori" ? 1 : -1;
  b.add(eyePatch(1, look, asym), {
    color: (c) => mix(CHARCOAL, CHARCOAL_LIT, smoothstep(-0.1, 0.1, c.y)),
    jitter: 0.03,
  });
  b.add(eyePatch(-1, look, -asym), {
    color: (c) => mix(CHARCOAL, CHARCOAL_LIT, smoothstep(-0.1, 0.1, c.y)),
    jitter: 0.03,
  });
  // nose: a small soft triangle pointing down
  const nose = surf(0, -0.215, 1, 1.0);
  b.add(
    blob([0.04, 0.026, 0.022], 1, (v) => {
      const t = (v.y + 0.026) / 0.052;
      v.x *= 0.38 + 0.62 * Math.pow(t, 0.8);
    }),
    { m: mat4(nose.x, nose.y, nose.z + 0.012, 0, 1, -0.15), color: "#1b181a", jitter: 0.02 },
  );
  // mouth: a short line and two fine upturned strokes
  const stroke = (pts: THREE.Vector3[]) =>
    b.add(
      tube(pts, () => 0.0045, 4),
      { color: "#2a2326", jitter: 0 },
    );
  stroke([surf(0, -0.27, 1, 1.012), surf(0, -0.305, 1, 1.014), surf(0, -0.335, 1, 1.014)]);
  for (const s of [-1, 1]) {
    stroke([
      surf(0, -0.335, 1, 1.014),
      surf(s * 0.03, -0.352, 1, 1.014),
      surf(s * 0.062, -0.348, 1, 1.014),
      surf(s * 0.088, -0.325, 1, 1.012),
    ]);
  }
  return b.build();
}

function buildEar(): THREE.BufferGeometry {
  const b = new Builder(31);
  b.add(
    blob([0.104, 0.098, 0.06], 1, (v) => {
      if (v.y < -0.05) v.y = -0.05 + (v.y + 0.05) * 0.5;
    }),
    {
      m: mat4(0, 0.07, 0),
      color: (c) => mix(CHARCOAL, CHARCOAL_LIT, smoothstep(-0.05, 0.1, c.y)),
      jitter: 0.04,
    },
  );
  b.add(blob([0.056, 0.052, 0.02], 1), { m: mat4(0, 0.07, 0.05), color: INSET, jitter: 0.03 });
  return b.build();
}

export {
  LOOKS,
  surf,
  buildHead,
  buildEar,
  headPoint,
  BELLY,
  BELLY_LOW,
  CHARCOAL,
  CHARCOAL_LIT,
  PAD,
  INSET,
  IVORY,
  IVORY_LOW,
  type Look,
};
