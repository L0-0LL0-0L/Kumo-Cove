// Shared mesh builders keep repeated static details out of the per-frame animation path.
/** Procedural low-poly geometry helpers. Everything on the island is shaped here, in code. */
import * as THREE from "three";

import { makeRng, vnoise } from "./mathx";

export type ColorFn = (p: THREE.Vector3) => THREE.Color;
export type SwayFn = (p: THREE.Vector3) => number;

export interface AddOptions {
  m?: THREE.Matrix4;
  color: THREE.ColorRepresentation | ColorFn;
  sway?: number | SwayFn;
  /** Per-facet lightness variation, so each face reads as its own plane. */
  jitter?: number;
}

const va = new THREE.Vector3();
const vb = new THREE.Vector3();
const vc = new THREE.Vector3();
const centroid = new THREE.Vector3();

/** Collects many small shapes into one flat-shaded, vertex-coloured mesh (one draw call). */
export class Builder {
  private pos: number[] = [];
  private col: number[] = [];
  private sway: number[] = [];
  private rand: () => number;

  constructor(seed = 1) {
    this.rand = makeRng(seed);
  }

  add(geo: THREE.BufferGeometry, opts: AddOptions): this {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const p = g.getAttribute("position");
    const fixed = typeof opts.color === "function" ? null : new THREE.Color(opts.color);
    const fn = typeof opts.color === "function" ? opts.color : null;
    const jitter = opts.jitter ?? 0.035;
    const c = new THREE.Color();
    const verts = [va, vb, vc] as const;
    for (let i = 0; i + 2 < p.count; i += 3) {
      va.fromBufferAttribute(p, i);
      vb.fromBufferAttribute(p, i + 1);
      vc.fromBufferAttribute(p, i + 2);
      centroid
        .copy(va)
        .add(vb)
        .add(vc)
        .multiplyScalar(1 / 3);
      c.copy(fn ? fn(centroid) : fixed!);
      if (jitter > 0) {
        const k = 1 + (this.rand() - 0.5) * 2 * jitter;
        c.multiplyScalar(k);
      }
      for (const v of verts) {
        const s = typeof opts.sway === "function" ? opts.sway(v) : (opts.sway ?? 0);
        if (opts.m) v.applyMatrix4(opts.m);
        this.pos.push(v.x, v.y, v.z);
        this.col.push(c.r, c.g, c.b);
        this.sway.push(s);
      }
    }
    if (g !== geo) g.dispose();
    geo.dispose();
    return this;
  }

  get triangles(): number {
    return this.pos.length / 9;
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute("aSway", new THREE.Float32BufferAttribute(this.sway, 1));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    this.pos = [];
    this.col = [];
    this.sway = [];
    return g;
  }
}

export const mat4 = (
  x = 0,
  y = 0,
  z = 0,
  ry = 0,
  s: number | [number, number, number] = 1,
  rx = 0,
  rz = 0,
): THREE.Matrix4 => {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, "YXZ"));
  const sc = typeof s === "number" ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s);
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, sc);
};

/** Cheap 3D-ish noise in 0..1 from 2D value noise. */
export const noise3 = (v: THREE.Vector3, f: number, seed = 0): number =>
  (vnoise(v.x * f + seed, v.y * f + v.z * f * 0.71 + seed * 1.7) +
    vnoise(v.z * f - seed, v.x * f * 0.63 + v.y * f + 3.1)) /
  2;

/** A faceted lump: an icosphere reshaped vertex by vertex. */
export function blob(
  radii: number | [number, number, number],
  detail = 1,
  shape?: (v: THREE.Vector3) => void,
): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.getAttribute("position");
  const r = typeof radii === "number" ? ([radii, radii, radii] as const) : radii;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.set(v.x * r[0], v.y * r[1], v.z * r[2]);
    shape?.(v);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.deleteAttribute("normal");
  g.deleteAttribute("uv");
  return g;
}

/** A carved volcanic rock: a noisy lump sliced by a few flat planes. */
export function rock(
  seed: number,
  size: [number, number, number],
  detail = 1,
): THREE.BufferGeometry {
  const rand = makeRng(seed);
  const planes: { n: THREE.Vector3; d: number }[] = [];
  for (let i = 0; i < 5; i++) {
    const n = new THREE.Vector3(rand() - 0.5, rand() * 0.9 + 0.1, rand() - 0.5).normalize();
    planes.push({ n, d: 0.62 + rand() * 0.3 });
  }
  return blob(1, detail, (v) => {
    const k = 0.78 + noise3(v, 1.9, seed) * 0.5;
    v.multiplyScalar(k);
    for (const pl of planes) {
      const over = v.dot(pl.n) - pl.d;
      if (over > 0) v.addScaledVector(pl.n, -over);
    }
    if (v.y < -0.35) v.y = -0.35;
    v.set(v.x * size[0], (v.y + 0.35) * size[1], v.z * size[2]);
  });
}

/** A tube along a path with a radius that can change (trunks, poles, ropes, sticks). */
export function tube(
  pts: THREE.Vector3[],
  radius: (t: number, i: number) => number,
  sides = 6,
  caps = true,
): THREE.BufferGeometry {
  const rings: THREE.Vector3[][] = [];
  const tangent = new THREE.Vector3();
  const normal = new THREE.Vector3();
  const binormal = new THREE.Vector3();
  let prevNormal: THREE.Vector3 | null = null;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)]!;
    const b = pts[Math.min(pts.length - 1, i + 1)]!;
    tangent.copy(b).sub(a).normalize();
    if (!prevNormal) {
      normal.set(1, 0, 0);
      if (Math.abs(tangent.x) > 0.9) normal.set(0, 0, 1);
    } else {
      normal.copy(prevNormal);
    }
    normal.addScaledVector(tangent, -normal.dot(tangent)).normalize();
    prevNormal = normal.clone();
    binormal.crossVectors(tangent, normal);
    const r = radius(pts.length > 1 ? i / (pts.length - 1) : 0, i);
    const ring: THREE.Vector3[] = [];
    for (let s = 0; s < sides; s++) {
      const a2 = (s / sides) * Math.PI * 2 + (i % 2) * (Math.PI / sides) * 0;
      ring.push(
        pts[i]!.clone()
          .addScaledVector(normal, Math.cos(a2) * r)
          .addScaledVector(binormal, Math.sin(a2) * r),
      );
    }
    rings.push(ring);
  }
  const out: number[] = [];
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) =>
    out.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  for (let i = 0; i < rings.length - 1; i++) {
    const r0 = rings[i]!;
    const r1 = rings[i + 1]!;
    for (let s = 0; s < sides; s++) {
      const s1 = (s + 1) % sides;
      tri(r0[s]!, r1[s]!, r0[s1]!);
      tri(r0[s1]!, r1[s]!, r1[s1]!);
    }
  }
  if (caps) {
    const first = rings[0]!;
    const last = rings[rings.length - 1]!;
    for (let s = 1; s < sides - 1; s++) {
      tri(first[0]!, first[s]!, first[s + 1]!);
      tri(last[0]!, last[s + 1]!, last[s]!);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(out, 3));
  return g;
}

export const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** A straight stick between two points. */
export const stick = (a: THREE.Vector3, b: THREE.Vector3, r0: number, r1 = r0, sides = 5) =>
  tube([a, a.clone().lerp(b, 0.5), b], (t) => r0 + (r1 - r0) * t, sides);

export function fromTriangles(tris: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(tris, 3));
  return g;
}

/**
 * A leaf or palm frond growing along +x from the origin.
 * `jag` > 0 cuts the edge into leaflets; `fold` lifts (+) or drops (-) the edges around the midrib.
 */
export function leaf(o: {
  length: number;
  width: number;
  rise?: number;
  droop?: number;
  jag?: number;
  fold?: number;
  segs?: number;
  twist?: number;
}): THREE.BufferGeometry {
  const segs = o.segs ?? 8;
  const rise = o.rise ?? 0.2;
  const droop = o.droop ?? 0.5;
  const jag = o.jag ?? 0;
  const fold = o.fold ?? -0.3;
  const spine: THREE.Vector3[] = [];
  const left: THREE.Vector3[] = [];
  const right: THREE.Vector3[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = t * o.length * (1 - droop * 0.18 * t);
    const y = (rise * t - droop * t * t) * o.length;
    const zc = (o.twist ?? 0) * t * t * o.length;
    let w = o.width * Math.pow(Math.sin(Math.PI * Math.min(0.999, 0.06 + t * 0.94)), 0.7);
    if (jag > 0) w *= i % 2 === 0 ? 1 : 1 - jag;
    if (i === segs) w = 0;
    spine.push(new THREE.Vector3(x, y, zc));
    const back = jag > 0 && i % 2 === 0 ? -o.length * 0.03 : 0;
    left.push(new THREE.Vector3(x + back, y + w * fold, zc + w));
    right.push(new THREE.Vector3(x + back, y + w * fold, zc - w));
  }
  const out: number[] = [];
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) =>
    out.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  for (let i = 0; i < segs; i++) {
    tri(spine[i]!, left[i]!, left[i + 1]!);
    tri(spine[i]!, left[i + 1]!, spine[i + 1]!);
    tri(spine[i]!, right[i + 1]!, right[i]!);
    tri(spine[i]!, spine[i + 1]!, right[i + 1]!);
  }
  return fromTriangles(out);
}

export const hex = (c: THREE.ColorRepresentation): THREE.Color => new THREE.Color(c);
export const mix = (
  a: THREE.ColorRepresentation,
  b: THREE.ColorRepresentation,
  t: number,
): THREE.Color => new THREE.Color(a).lerp(new THREE.Color(b), t);
