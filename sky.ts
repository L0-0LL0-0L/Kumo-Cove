// Read the same day phase as the weather and activity systems.
/** Sky dome, sun and moon, stars, wind-driven clouds, far islets, and the day/night palette that lights it all. */
import * as THREE from "three";

import { TAU, clamp, lerp, makeRng, smoothstep } from "./mathx";

import { Builder, blob, mat4, rock } from "./geo";

export interface Palette {
  top: THREE.Color;
  horizon: THREE.Color;
  fog: THREE.Color;
  light: THREE.Color;
  lightI: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiI: number;
  cloud: THREE.Color;
  star: number;
  fogDensity: number;
}

type Key = [
  number,
  string,
  string,
  string,
  string,
  number,
  string,
  string,
  number,
  string,
  number,
  number,
];

// hour, top, horizon, fog, light, lightI, hemiSky, hemiGround, hemiI, cloud, stars, fog density
const KEYS: Key[] = [
  [
    0,
    "#0c1445",
    "#2a3a80",
    "#1c2a62",
    "#9db6ff",
    0.95,
    "#4a62c4",
    "#1b2550",
    1.25,
    "#35427f",
    1,
    0.0105,
  ],
  [
    4.7,
    "#101a52",
    "#34438c",
    "#22306a",
    "#9db6ff",
    0.9,
    "#4a62c4",
    "#1b2550",
    1.25,
    "#3b4888",
    1,
    0.0105,
  ],
  [
    5.6,
    "#2f3a86",
    "#b0708f",
    "#6a5a90",
    "#c9a6c8",
    0.55,
    "#7f7fd0",
    "#4a3b66",
    1.0,
    "#9a7aa8",
    0.35,
    0.0115,
  ],
  [
    6.4,
    "#6c9fdc",
    "#ffc18c",
    "#f3c2a2",
    "#ffb878",
    1.9,
    "#bccdf0",
    "#c99c70",
    0.95,
    "#ffdcc4",
    0,
    0.0105,
  ],
  [
    7.8,
    "#4fa3e8",
    "#cdeef2",
    "#d6ecee",
    "#fff0d4",
    2.5,
    "#bfe3ff",
    "#dcbb8c",
    1.05,
    "#ffffff",
    0,
    0.0075,
  ],
  [
    10.5,
    "#3d95e6",
    "#bfe9f1",
    "#cfeaf0",
    "#fff3da",
    2.75,
    "#c2e5ff",
    "#f0d6a6",
    1.1,
    "#ffffff",
    0,
    0.0068,
  ],
  [
    13.5,
    "#3a92e4",
    "#c4eaf0",
    "#d2ebf0",
    "#fff5e0",
    2.8,
    "#c4e6ff",
    "#f0d6a6",
    1.1,
    "#ffffff",
    0,
    0.0068,
  ],
  [
    16.3,
    "#4a97de",
    "#e4ecd8",
    "#e6ead8",
    "#ffe4b4",
    2.5,
    "#c6ddf6",
    "#e0b884",
    1.05,
    "#fff4e2",
    0,
    0.0075,
  ],
  [
    17.3,
    "#5b8dd2",
    "#ffcf9e",
    "#f7d0ae",
    "#ffbd78",
    2.15,
    "#c4bfe8",
    "#d99e70",
    1.0,
    "#ffe0c2",
    0,
    0.009,
  ],
  [
    18.0,
    "#5a6cc4",
    "#ff9a8e",
    "#f0a69e",
    "#ff8a68",
    1.5,
    "#c596d2",
    "#b56a72",
    0.95,
    "#ffb4ac",
    0.05,
    0.01,
  ],
  [
    18.9,
    "#2d3890",
    "#d9779c",
    "#80609a",
    "#b58ad0",
    0.5,
    "#7d70c8",
    "#4a3964",
    1.0,
    "#a47cb4",
    0.4,
    0.0115,
  ],
  [
    20.2,
    "#131b58",
    "#454b9a",
    "#2a3470",
    "#9db6ff",
    0.8,
    "#5066c4",
    "#1e2856",
    1.2,
    "#414c8c",
    0.9,
    0.011,
  ],
  [
    24,
    "#0c1445",
    "#2a3a80",
    "#1c2a62",
    "#9db6ff",
    0.95,
    "#4a62c4",
    "#1b2550",
    1.25,
    "#35427f",
    1,
    0.0105,
  ],
];

const parsed = KEYS.map((k) => ({
  hour: k[0],
  top: new THREE.Color(k[1]),
  horizon: new THREE.Color(k[2]),
  fog: new THREE.Color(k[3]),
  light: new THREE.Color(k[4]),
  lightI: k[5] * 0.9,
  hemiSky: new THREE.Color(k[6]),
  hemiGround: new THREE.Color(k[7]),
  hemiI: k[8] * 1.5,
  cloud: new THREE.Color(k[9]),
  star: k[10],
  fogDensity: k[11],
}));

const GREY = new THREE.Color("#8d97a3");
const GREY_LIGHT = new THREE.Color("#b9c2c9");

export function makePalette(): Palette {
  return {
    top: new THREE.Color(),
    horizon: new THREE.Color(),
    fog: new THREE.Color(),
    light: new THREE.Color(),
    lightI: 1,
    hemiSky: new THREE.Color(),
    hemiGround: new THREE.Color(),
    hemiI: 1,
    cloud: new THREE.Color(),
    star: 0,
    fogDensity: 0.007,
  };
}

/** Blend the keyed palette for an hour, then let cloud cover and rain grey and soften it. */
export function paletteAt(hour: number, cloud: number, rain: number, out: Palette): Palette {
  let i = 0;
  while (i < parsed.length - 2 && parsed[i + 1]!.hour <= hour) i++;
  const a = parsed[i]!;
  const b = parsed[i + 1]!;
  const t = smoothstep(0, 1, clamp((hour - a.hour) / (b.hour - a.hour)));
  out.top.copy(a.top).lerp(b.top, t);
  out.horizon.copy(a.horizon).lerp(b.horizon, t);
  out.fog.copy(a.fog).lerp(b.fog, t);
  out.light.copy(a.light).lerp(b.light, t);
  out.lightI = lerp(a.lightI, b.lightI, t);
  out.hemiSky.copy(a.hemiSky).lerp(b.hemiSky, t);
  out.hemiGround.copy(a.hemiGround).lerp(b.hemiGround, t);
  out.hemiI = lerp(a.hemiI, b.hemiI, t);
  out.cloud.copy(a.cloud).lerp(b.cloud, t);
  out.star = lerp(a.star, b.star, t);
  out.fogDensity = lerp(a.fogDensity, b.fogDensity, t);

  const over = smoothstep(0.45, 1, cloud);
  if (over > 0) {
    const lum = (c: THREE.Color) => 0.3 * c.r + 0.5 * c.g + 0.2 * c.b;
    const g = new THREE.Color();
    const grey = (c: THREE.Color, k: number, base: THREE.Color) => {
      g.copy(base).multiplyScalar(lum(c) / lum(base));
      c.lerp(g, k);
    };
    grey(out.top, over * 0.72, GREY);
    grey(out.horizon, over * 0.6, GREY_LIGHT);
    grey(out.fog, over * 0.6, GREY_LIGHT);
    grey(out.cloud, over * 0.55, GREY);
    out.cloud.multiplyScalar(1 - over * 0.2);
    out.lightI *= 1 - over * 0.72;
    out.hemiI *= 1 + over * 0.12;
    grey(out.hemiSky, over * 0.5, GREY_LIGHT);
    out.star *= 1 - over * 0.85;
  }
  out.fogDensity *= 1 + rain * 0.9 + over * 0.25;
  return out;
}

const AXIS_SET = new THREE.Vector3(0.74, 0, -0.67).normalize();
const AXIS_TILT = new THREE.Vector3(0.67, 0, 0.74).normalize();

/** Sun direction for an hour: rises over the land, culminates toward the south, sets over the sea. */
export function sunDirection(hour: number, out: THREE.Vector3): THREE.Vector3 {
  const a = ((hour - 6) / 12) * Math.PI;
  out
    .copy(AXIS_SET)
    .multiplyScalar(-Math.cos(a))
    .addScaledVector(AXIS_TILT, Math.sin(a) * 0.42);
  out.y = Math.sin(a) * 0.92;
  return out.normalize();
}

const SKY_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0);
  gl_Position = p.xyww;
}`;
const SKY_FRAG = /* glsl */ `
uniform vec3 uTop;
uniform vec3 uHorizon;
uniform vec3 uFog;
uniform vec3 uSunDir;
uniform vec3 uGlow;
uniform float uGlowI;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y, 0.0, 1.0);
  vec3 col = mix(uHorizon, uTop, pow(h, 0.48));
  col = mix(uFog, col, smoothstep(-0.02, 0.1, d.y));
  float sd = max(dot(d, uSunDir), 0.0);
  float g = sd * sd; g *= g; g *= g;
  col += uGlow * uGlowI * (g * 0.35 + g * g * g * 0.5);
  float band = 1.0 - smoothstep(0.0, 0.22, abs(d.y));
  col += uGlow * uGlowI * band * sd * sd * 0.18;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

interface Cloud {
  mesh: THREE.Mesh;
  base: THREE.Vector3;
  size: number;
  cover: number;
}

export class Sky {
  readonly group = new THREE.Group();
  readonly sunDir = new THREE.Vector3(0, 1, 0);
  readonly moonDir = new THREE.Vector3(0, -1, 0);
  private dome: THREE.Mesh;
  private domeMat: THREE.ShaderMaterial;
  private sun: THREE.Mesh;
  private moon: THREE.Mesh;
  private stars: THREE.Points;
  private clouds: Cloud[] = [];
  private cloudMat: THREE.MeshLambertMaterial;
  private drift = 0;
  private disposables: { dispose(): void }[] = [];

  constructor() {
    this.domeMat = new THREE.ShaderMaterial({
      uniforms: {
        uTop: { value: new THREE.Color() },
        uHorizon: { value: new THREE.Color() },
        uFog: { value: new THREE.Color() },
        uSunDir: { value: this.sunDir },
        uGlow: { value: new THREE.Color() },
        uGlowI: { value: 1 },
      },
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: true,
    });
    const domeGeo = new THREE.IcosahedronGeometry(1, 4);
    this.dome = new THREE.Mesh(domeGeo, this.domeMat);
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -10;
    this.group.add(this.dome);

    const sunGeo = new THREE.CircleGeometry(1, 20);
    const sunMat = new THREE.MeshBasicMaterial({ color: "#fff3cf", fog: false, depthWrite: false });
    this.sun = new THREE.Mesh(sunGeo, sunMat);
    this.sun.renderOrder = -9;
    const moonGeo = blob(1, 1);
    moonGeo.computeVertexNormals();
    const moonMat = new THREE.MeshBasicMaterial({
      color: "#f3f0dc",
      fog: false,
      depthWrite: false,
    });
    this.moon = new THREE.Mesh(moonGeo, moonMat);
    this.moon.renderOrder = -9;
    this.group.add(this.sun, this.moon);

    const rand = makeRng(4242);
    const starPos: number[] = [];
    for (let i = 0; i < 520; i++) {
      const y = rand() * 0.95 + 0.04;
      const a = rand() * TAU;
      const r = Math.sqrt(1 - y * y);
      starPos.push(Math.cos(a) * r * 700, y * 700, Math.sin(a) * r * 700);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: "#fff6dc",
      size: 2.1,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
    });
    this.stars = new THREE.Points(starGeo, starMat);
    this.stars.frustumCulled = false;
    this.stars.renderOrder = -8;
    this.group.add(this.stars);

    this.cloudMat = new THREE.MeshLambertMaterial({
      color: "#ffffff",
      flatShading: true,
      fog: false,
      emissive: new THREE.Color("#ffffff"),
      emissiveIntensity: 0.3,
    });
    for (let i = 0; i < 26; i++) {
      const b = new Builder(900 + i);
      const puffs = 4 + Math.floor(rand() * 4);
      for (let p = 0; p < puffs; p++) {
        const r = 0.55 + rand() * 0.6;
        const x = (p - (puffs - 1) / 2) * 0.85 + (rand() - 0.5) * 0.3;
        b.add(
          blob([r * 1.25, r, r * 1.05], 1, (v) => {
            if (v.y < -r * 0.35) v.y = -r * 0.35;
          }),
          {
            m: mat4(x, r * 0.35 + (rand() - 0.5) * 0.15, (rand() - 0.5) * 0.7, rand() * 3),
            color: "#ffffff",
            jitter: 0.02,
          },
        );
      }
      const geo = b.build();
      geo.deleteAttribute("color");
      geo.deleteAttribute("aSway");
      const mesh = new THREE.Mesh(geo, this.cloudMat);
      const always = i < 9;
      const ang = always ? -1.9 + (i / 9) * 2.9 + (rand() - 0.5) * 0.25 : rand() * TAU;
      const dist = always ? 210 + rand() * 120 : 60 + rand() * 280;
      const size = always ? 9 + rand() * 7 : 11 + rand() * 11;
      const base = new THREE.Vector3(
        Math.sin(ang) * dist,
        (always ? 16 : 62) + rand() * (always ? 26 : 34),
        -Math.cos(ang) * dist,
      );
      mesh.frustumCulled = false;
      this.clouds.push({ mesh, base, size, cover: always ? 0 : 0.5 + rand() * 0.45 });
      this.group.add(mesh);
      this.disposables.push(geo);
    }
    this.disposables.push(
      domeGeo,
      this.domeMat,
      sunGeo,
      sunMat,
      moonGeo,
      moonMat,
      starGeo,
      starMat,
      this.cloudMat,
    );
  }

  update(
    dt: number,
    hour: number,
    pal: Palette,
    cloud: number,
    windStrength: number,
    camera: THREE.Camera,
  ): void {
    sunDirection(hour, this.sunDir);
    sunDirection((hour + 12.6) % 24, this.moonDir);
    const u = this.domeMat.uniforms;
    (u["uTop"]!.value as THREE.Color).copy(pal.top);
    (u["uHorizon"]!.value as THREE.Color).copy(pal.horizon);
    (u["uFog"]!.value as THREE.Color).copy(pal.fog);
    (u["uGlow"]!.value as THREE.Color).copy(pal.light);
    const sunUp = smoothstep(-0.12, 0.08, this.sunDir.y);
    u["uGlowI"]!.value = sunUp * (1 - smoothstep(0.5, 1, cloud) * 0.75) * 0.9;

    this.dome.position.copy(camera.position);
    this.dome.scale.setScalar(900);
    this.sun.position.copy(camera.position).addScaledVector(this.sunDir, 800);
    this.sun.lookAt(camera.position);
    this.sun.scale.setScalar(26 + (1 - clamp(this.sunDir.y * 2.5)) * 12);
    (this.sun.material as THREE.MeshBasicMaterial).color
      .set("#fff6da")
      .lerp(pal.light, 0.55 * (1 - clamp(this.sunDir.y * 2)));
    this.sun.visible = this.sunDir.y > -0.08 && cloud < 0.82;
    this.moon.position.copy(camera.position).addScaledVector(this.moonDir, 800);
    this.moon.scale.setScalar(24);
    this.moon.visible = this.moonDir.y > -0.05 && pal.star > 0.15;
    this.stars.position.copy(camera.position);
    (this.stars.material as THREE.PointsMaterial).opacity = pal.star;
    this.stars.visible = pal.star > 0.02;

    this.drift += dt * (0.9 + windStrength * 6);
    this.cloudMat.color.copy(pal.cloud);
    this.cloudMat.emissive.copy(pal.cloud);
    this.cloudMat.emissiveIntensity = 0.8 + pal.star * 0.1;
    for (const c of this.clouds) {
      const span = 700;
      let x = c.base.x + this.drift * 0.86;
      let z = c.base.z - this.drift * 0.5;
      x = ((((x + span / 2) % span) + span) % span) - span / 2;
      z = ((((z + span / 2) % span) + span) % span) - span / 2;
      const edge = Math.min(1, (span / 2 - Math.max(Math.abs(x), Math.abs(z))) / 40);
      const show = c.cover === 0 ? 1 : smoothstep(c.cover - 0.25, c.cover + 0.1, cloud);
      const s = c.size * show * clamp(edge);
      c.mesh.visible = s > 0.3;
      c.mesh.position.set(x, c.base.y, z);
      c.mesh.scale.set(s, s * 0.8, s);
    }
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}

/** Distant stacked arches and islets that fade into the haze on the sea horizon. */
export function createFarIslets(material: THREE.Material): THREE.Mesh {
  const b = new Builder(5150);
  const rand = makeRng(5150);
  const tint = (p: THREE.Vector3) =>
    new THREE.Color("#5f7f9a").lerp(new THREE.Color("#7fa58a"), smoothstep(0.55, 1, p.y) * 0.8);
  const stack = (x: number, z: number, s: number, arch: boolean) => {
    if (arch) {
      b.add(rock(rand() * 99, [0.7, 2.4, 0.8], 1), {
        m: mat4(x - s * 0.9, -1, z, rand() * 3, s, 0, 0.08),
        color: tint,
      });
      b.add(rock(rand() * 99, [0.75, 2.2, 0.8], 1), {
        m: mat4(x + s * 0.9, -1, z, rand() * 3, s, 0, -0.1),
        color: tint,
      });
      b.add(rock(rand() * 99, [1.9, 0.75, 0.85], 1), {
        m: mat4(x, s * 1.75, z, rand() * 0.4, s),
        color: tint,
      });
    } else {
      b.add(rock(rand() * 99, [1.3, 1.5 + rand(), 1.1], 1), {
        m: mat4(x, -1, z, rand() * 3, s),
        color: tint,
      });
      if (rand() < 0.6)
        b.add(rock(rand() * 99, [0.6, 1.2, 0.6], 1), {
          m: mat4(x + s * 1.5, -1, z + s * 0.4, rand() * 3, s * 0.8),
          color: tint,
        });
    }
  };
  stack(40, -190, 6, true);
  stack(100, -170, 5, false);
  stack(30, -190, 5, false);
  stack(150, -170, 6.5, true);
  stack(-30, -210, 6, false);
  stack(190, -60, 5, false);
  stack(150, 70, 6, true);
  stack(-80, 190, 6, false);
  const mesh = new THREE.Mesh(b.build(), material);
  mesh.name = "far-islets";
  return mesh;
}
