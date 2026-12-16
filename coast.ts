// The shoreline mesh samples the terrain used by the walking simulation.
/** The hand-shaped beach, dunes and seabed, plus the depth-coloured sea that laps over it. */
import * as THREE from "three";

import { fbm, makeRng, smoothstep, vnoise } from "./mathx";
import {
  YARD,
  ARCHES,
  CAMP,
  causewayDistance,
  heightAt,
  inland,
  wreckWalkDistance,
} from "./world";

import { tideUniform } from "./materials";

const CX = 0;
const CZ = -5;
const HALF = 72;
const SEGS = 150;

const warp = (u: number): number => Math.sign(u) * Math.pow(Math.abs(u), 1.4) * HALF;

export function createTerrain(material: THREE.Material): THREE.Mesh {
  const rand = makeRng(77);
  const n = SEGS + 1;
  const px = new Float32Array(n * n);
  const py = new Float32Array(n * n);
  const pz = new Float32Array(n * n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const u = (i / SEGS) * 2 - 1;
      const v = (j / SEGS) * 2 - 1;
      const cell = Math.max(0.2, Math.abs(warp(u + 1 / SEGS) - warp(u)));
      const edge = i === 0 || j === 0 || i === SEGS || j === SEGS;
      const x = CX + warp(u) + (edge ? 0 : (rand() - 0.5) * cell * 0.55);
      const z = CZ + warp(v) + (edge ? 0 : (rand() - 0.5) * cell * 0.55);
      const k = j * n + i;
      px[k] = x;
      pz[k] = z;
      py[k] = heightAt(x, z);
    }
  }
  const pos: number[] = [];
  const col: number[] = [];
  const c = new THREE.Color();
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const d = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const sandA = new THREE.Color("#f4e1b4");
  const sandB = new THREE.Color("#e8c98f");
  const sandWarm = new THREE.Color("#f0d3a0");
  const dry = new THREE.Color("#c9cc7c");
  const grassA = new THREE.Color("#93c25c");
  const grassB = new THREE.Color("#5ea24b");
  const jungleA = new THREE.Color("#3f8f4f");
  const jungleB = new THREE.Color("#2c6f45");
  const rockC = new THREE.Color("#6f655c");
  const basalt = new THREE.Color("#4b4743");
  const seabed = new THREE.Color("#e9dcb4");

  const face = (ia: number, ib: number, ic: number) => {
    a.set(px[ia]!, py[ia]!, pz[ia]!);
    b.set(px[ib]!, py[ib]!, pz[ib]!);
    d.set(px[ic]!, py[ic]!, pz[ic]!);
    if (a.y < -9 && b.y < -9 && d.y < -9) return;
    const x = (a.x + b.x + d.x) / 3;
    const y = (a.y + b.y + d.y) / 3;
    const z = (a.z + b.z + d.z) / 3;
    e1.subVectors(b, a);
    e2.subVectors(d, a);
    const ny = Math.abs(e1.cross(e2).normalize().y);
    const s = inland(x, z);
    const n1 = fbm(x * 0.35, z * 0.35, 3);
    const n2 = vnoise(x * 1.7, z * 1.7);
    c.copy(sandA)
      .lerp(sandB, n1 * 0.8)
      .lerp(sandWarm, n2 * 0.35);
    if (y < 0) c.lerp(seabed, smoothstep(0, -1.5, y) * 0.7);
    const camp = smoothstep(6.4, 4.6, Math.hypot(x - CAMP[0], z - CAMP[1]));
    const g = smoothstep(1.22, 1.62, y + (n1 - 0.5) * 0.5 + (n2 - 0.5) * 0.18) * (1 - camp);
    if (g > 0) {
      c.lerp(dry, Math.min(1, g * 1.6));
      c.lerp(grassA, smoothstep(0.35, 0.8, g));
      c.lerp(grassB, smoothstep(0.6, 1, g) * n2);
    }
    const j = smoothstep(2.8, 4.4, y + (n1 - 0.5));
    if (j > 0) c.lerp(jungleA, j).lerp(jungleB, j * n2);
    if (ny < 0.8 && y > 1.5) c.lerp(rockC, smoothstep(0.8, 0.62, ny));
    if (s < 2.5) {
      const cw = Math.min(
        causewayDistance(x, z),
        Math.hypot((x - ARCHES[0]) / 5.2, (z - ARCHES[1]) / 4.1) * 0.8,
        wreckWalkDistance(x, z) * 0.74,
      );
      const stone = smoothstep(1.25, 0.6, cw + (n2 - 0.5) * 0.5) * smoothstep(2.5, 0.5, s);
      // The raised shelf is dry sand even where the path passes underneath.
      if (stone > 0)
        c.lerp(basalt, stone * smoothstep(2.12, 3.28, Math.hypot(x - YARD[0], z - YARD[1])));
    }
    c.multiplyScalar(0.955 + rand() * 0.09);
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, d.x, d.y, d.z);
    for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b);
  };

  for (let j = 0; j < SEGS; j++) {
    for (let i = 0; i < SEGS; i++) {
      const k00 = j * n + i;
      const k10 = k00 + 1;
      const k01 = k00 + n;
      const k11 = k01 + 1;
      if ((i + j) % 2 === 0) {
        face(k00, k01, k10);
        face(k10, k01, k11);
      } else {
        face(k00, k01, k11);
        face(k00, k11, k10);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  mesh.name = "terrain";
  return mesh;
}

// --- Sea ------------------------------------------------------------------
const H_SIZE = 384;
const H_HALF = 96;

function heightTexture(): THREE.DataTexture {
  const data = new Uint16Array(H_SIZE * H_SIZE);
  for (let j = 0; j < H_SIZE; j++) {
    for (let i = 0; i < H_SIZE; i++) {
      const x = CX - H_HALF + ((i + 0.5) / H_SIZE) * H_HALF * 2;
      const z = CZ - H_HALF + ((j + 0.5) / H_SIZE) * H_HALF * 2;
      data[j * H_SIZE + i] = THREE.DataUtils.toHalfFloat(Math.max(-14, heightAt(x, z)));
    }
  }
  const tex = new THREE.DataTexture(data, H_SIZE, H_SIZE, THREE.RedFormat, THREE.HalfFloatType);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

const SEA_VERT = /* glsl */ `
uniform float uTime;
uniform float uWind;
varying vec3 vWorld;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  float amp = 0.022 + uWind * 0.035;
  float far = smoothstep(20.0, 120.0, length(wp.xz));
  wp.y += (sin(wp.x * 1.25 + uTime * 1.2) + sin(wp.z * 1.6 - uTime * 0.95 + wp.x * 0.55)) * amp * (1.0 + far * 5.0);
  wp.y += sin(wp.x * 0.21 - wp.z * 0.17 + uTime * 0.5) * 0.03;
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const SEA_FRAG = /* glsl */ `
uniform sampler2D uHeight;
uniform vec4 uRect;
uniform float uTide;
uniform float uTime;
uniform float uRain;
uniform float uSparkle;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uAmbient;
uniform vec3 uSkyColor;
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform vec3 uShallow;
uniform vec3 uMid;
uniform vec3 uDeep;
varying vec3 vWorld;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

void main() {
  vec2 huv = (vWorld.xz - uRect.xy) * uRect.zw;
  float ground = -14.0;
  if (huv.x > 0.0 && huv.x < 1.0 && huv.y > 0.0 && huv.y < 1.0) ground = texture2D(uHeight, huv).r;
  float depth = uTide - ground;
  if (depth < -0.03) discard;

  vec3 n = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
  if (n.y < 0.0) n = -n;
  n = normalize(vec3(n.x * 3.5, n.y, n.z * 3.5));
  vec3 view = normalize(cameraPosition - vWorld);

  vec3 water = mix(uShallow, uMid, smoothstep(0.05, 1.0, depth));
  water = mix(water, uDeep, smoothstep(0.8, 5.0, depth));
  float ndl = clamp(dot(n, uSunDir), 0.0, 1.0);
  vec3 col = water * (uAmbient + uSunColor * (0.3 + 0.7 * ndl));

  float fres = 1.0 - clamp(dot(n, view), 0.0, 1.0);
  fres = fres * fres * fres;
  col = mix(col, uSkyColor, fres * 0.6);

  vec3 hlf = normalize(uSunDir + view);
  float sp = clamp(dot(n, hlf), 0.0, 1.0);
  float spec = sp * sp; spec *= spec; spec *= spec; spec *= spec; spec *= spec; spec *= spec;
  float twinkle = smoothstep(0.55, 0.9, noise(vWorld.xz * 2.4 + vec2(uTime * 0.9, -uTime * 0.6)));
  col += uSunColor * uSparkle * (spec * 0.9 + twinkle * sp * sp * sp * sp * 0.22);

  float fn = noise(vWorld.xz * 1.5 + vec2(uTime * 0.11, -uTime * 0.07));
  float fn2 = noise(vWorld.xz * 5.0 - vec2(uTime * 0.2, uTime * 0.13));
  float edge = 1.0 - smoothstep(0.0, 0.05 + 0.035 * fn, depth);
  float b1 = 1.0 - smoothstep(0.0, 0.035, abs(depth - (0.17 + 0.07 * sin(uTime * 0.7 + fn * 6.283))));
  float b2 = 1.0 - smoothstep(0.0, 0.035, abs(depth - (0.44 + 0.11 * sin(uTime * 0.45 + 1.7 + fn * 5.0))));
  float broken = smoothstep(0.36, 0.6, fn2 * 0.75 + fn * 0.55 - 0.12);
  float foam = max(edge * (0.55 + 0.45 * broken), max(b1, b2 * 0.75) * broken);
  foam *= step(0.0, depth);
  float rainRing = uRain * smoothstep(0.86, 0.95, noise(vWorld.xz * 7.0 + floor(uTime * 6.0) * 3.7)) * 0.35;
  vec3 foamCol = (uAmbient + uSunColor * 0.8) * vec3(0.97, 0.96, 0.93);
  col = mix(col, foamCol, clamp(foam * 0.92 + rainRing, 0.0, 1.0));

  float alpha = smoothstep(-0.02, 0.06, depth) * mix(0.62, 0.97, smoothstep(0.0, 1.3, depth));
  alpha = max(alpha, foam * 0.95);

  float dist = length(cameraPosition - vWorld);
  float fog = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
  col = mix(col, uFogColor, fog);
  gl_FragColor = vec4(col, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export interface Sea {
  mesh: THREE.Mesh;
  uniforms: Record<string, THREE.IUniform>;
  dispose(): void;
}

export function createSea(): Sea {
  const segs = 128;
  const half = 420;
  const cx = 8;
  const cz = -6;
  const n = segs + 1;
  const pos = new Float32Array(n * n * 3);
  const sw = (u: number) => Math.sign(u) * Math.pow(Math.abs(u), 2.3) * half;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const k = (j * n + i) * 3;
      pos[k] = cx + sw((i / segs) * 2 - 1);
      pos[k + 1] = 0;
      pos[k + 2] = cz + sw((j / segs) * 2 - 1);
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < segs; j++) {
    for (let i = 0; i < segs; i++) {
      const a = j * n + i;
      const b = a + 1;
      const c = a + n;
      const d = c + 1;
      if ((i + j) % 2 === 0) idx.push(a, c, b, b, c, d);
      else idx.push(a, c, d, a, d, b);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const tex = heightTexture();
  const uniforms: Record<string, THREE.IUniform> = {
    uHeight: { value: tex },
    uRect: {
      value: new THREE.Vector4(CX - H_HALF, CZ - H_HALF, 1 / (H_HALF * 2), 1 / (H_HALF * 2)),
    },
    uTide: tideUniform,
    uTime: { value: 0 },
    uWind: { value: 0.2 },
    uRain: { value: 0 },
    uSparkle: { value: 1 },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uSunColor: { value: new THREE.Color(1, 1, 1) },
    uAmbient: { value: new THREE.Color(0.4, 0.4, 0.4) },
    uSkyColor: { value: new THREE.Color(0.7, 0.85, 1) },
    uFogColor: { value: new THREE.Color(0.8, 0.9, 0.95) },
    uFogDensity: { value: 0.006 },
    uShallow: { value: new THREE.Color("#9fe8d6") },
    uMid: { value: new THREE.Color("#2fb5a3") },
    uDeep: { value: new THREE.Color("#1b6fb0") },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: SEA_VERT,
    fragmentShader: SEA_FRAG,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  mesh.name = "sea";
  return {
    mesh,
    uniforms,
    dispose() {
      geo.dispose();
      mat.dispose();
      tex.dispose();
    },
  };
}
