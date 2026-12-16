// Underwater creatures are drawn through the sea tint, clear of the exposed walking route.
/** Life in the water around the wreck: schools of small reef fish and three slow, circling sharks. */
import * as THREE from "three";

import { TAU, makeRng } from "./mathx";
import { WRECK, WRECK_WALK } from "./world";

import { Builder, V, blob, fromTriangles, mat4 } from "./geo";
import { tideUniform } from "./materials";

export interface SeaLife {
  group: THREE.Group;
  update(time: number, tide: number, calm: boolean): void;
  dispose(): void;
}

/** Drawn after the sea, so anything below the waterline is tinted and faded as if seen through it. */
function submergedMaterial(): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({
    vertexColors: true,
    flatShading: true,
    side: THREE.DoubleSide,
    transparent: true,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms["uTide"] = tideUniform;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vSeaY;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vSeaY = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).y;
        #else
          vSeaY = (modelMatrix * vec4(transformed, 1.0)).y;
        #endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uTide;\nvarying float vSeaY;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float under = smoothstep(0.0, 0.6, uTide - vSeaY);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.46, 0.5), under * 0.7);
        diffuseColor.a *= 1.0 - under * 0.5;`,
      );
  };
  return mat;
}

function sharkParts(): { body: THREE.BufferGeometry; tail: THREE.BufferGeometry } {
  const top = new THREE.Color("#66798b");
  const fin = new THREE.Color("#52647a");
  const belly = new THREE.Color("#e3e8e4");
  const skinColor = (p: THREE.Vector3) => (p.y < -0.05 ? belly.clone() : top.clone());
  const b = new Builder(41);
  b.add(
    blob([0.26, 0.23, 0.82], 2, (v) => {
      const k =
        v.z < 0 ? 1 - 0.55 * Math.pow(-v.z / 0.82, 1.4) : 1 - 0.5 * Math.pow(v.z / 0.82, 2.4);
      v.x *= k;
      v.y *= k;
      if (v.y < 0) v.y *= 0.8;
    }),
    { m: mat4(0, 0, 0.18), color: skinColor, jitter: 0.05 },
  );
  b.add(fromTriangles([0, 0.19, 0.34, 0, 0.19, -0.14, 0, 0.66, -0.2]), { color: fin });
  for (const s of [-1, 1]) {
    b.add(fromTriangles([s * 0.19, -0.06, 0.42, s * 0.19, -0.06, 0.14, s * 0.62, -0.2, 0.02]), {
      color: fin,
    });
    b.add(blob(0.024, 0), { m: mat4(s * 0.15, 0.05, 0.78), color: "#16181c", jitter: 0 });
  }
  const t = new Builder(42);
  t.add(
    blob([0.11, 0.12, 0.42], 1, (v) => {
      const k = 1 - 0.6 * Math.max(0, -v.z / 0.42);
      v.x *= k;
      v.y *= k;
    }),
    { m: mat4(0, 0, -0.3), color: skinColor, jitter: 0.05 },
  );
  t.add(
    fromTriangles([
      0, 0.02, -0.6, 0, 0.46, -1.02, 0, 0, -0.8, 0, -0.02, -0.6, 0, 0, -0.8, 0, -0.26, -0.94,
    ]),
    { color: fin },
  );
  return { body: b.build(), tail: t.build() };
}

function fishGeometry(): THREE.BufferGeometry {
  const grey = (v: number) => new THREE.Color().setScalar(v);
  const b = new Builder(43);
  b.add(blob([0.035, 0.075, 0.14], 1), {
    color: (p) => grey(Math.abs(p.z - 0.03) < 0.022 || p.z < -0.07 ? 0.62 : 1),
    jitter: 0.03,
  });
  b.add(fromTriangles([0, 0, -0.11, 0, 0.085, -0.23, 0, -0.085, -0.23]), { color: grey(0.8) });
  b.add(fromTriangles([0, 0.06, 0.05, 0, 0.06, -0.06, 0, 0.12, -0.05]), { color: grey(0.8) });
  return b.build();
}

const SHARKS = 3;
const SCHOOLS = 4;
const PER_SCHOOL = 11;
const FISH_COLORS = ["#ff8a3c", "#ffd24a", "#5cc9e2", "#ff7482"];

interface Shark {
  curve: THREE.CatmullRomCurve3;
  length: number;
  speed: number;
  u: number;
  size: number;
}
interface Fish {
  hx: number;
  hz: number;
  r: number;
  a: number;
  w: number;
  d: number;
  s: number;
  j: number;
}

export function createSeaLife(): SeaLife {
  const group = new THREE.Group();
  const rand = makeRng(907);
  const mat = submergedMaterial();
  const end = WRECK_WALK[WRECK_WALK.length - 1]!;
  // Straight out to sea from the wreck, away from the walkway.
  const seaward = Math.atan2(WRECK[1] - end[1], WRECK[0] - end[0]);

  // --- sharks: a crescent patrol round the seaward side, never across the stones ---
  const parts = sharkParts();
  const bodies = new THREE.InstancedMesh(parts.body, mat, SHARKS);
  const tails = new THREE.InstancedMesh(parts.tail, mat, SHARKS);
  const sharks: Shark[] = [];
  for (let i = 0; i < SHARKS; i++) {
    const k = [1, 1.14, 0.9][i]!;
    const pts: THREE.Vector3[] = [];
    const arc = (r: number, from: number, to: number, n: number): void => {
      for (let s = 0; s < n; s++) {
        const a = seaward + from + ((to - from) * s) / (n - 1);
        pts.push(V(WRECK[0] + Math.cos(a) * r, 0, WRECK[1] + Math.sin(a) * r));
      }
    };
    arc(9.6 * k, -2.15, 2.15, 10);
    arc(6.1 * k, 2.15, -2.15, 8);
    const curve = new THREE.CatmullRomCurve3(pts, true, "centripetal");
    sharks.push({
      curve,
      length: curve.getLength(),
      speed: (0.95 + rand() * 0.35) * (i === 1 ? -1 : 1),
      u: i / SHARKS + rand() * 0.1,
      size: [1.15, 0.95, 1.3][i]!,
    });
  }

  // --- fish: loose schools milling in rings beside the hull ---
  const fishGeo = fishGeometry();
  const fish = new THREE.InstancedMesh(fishGeo, mat, SCHOOLS * PER_SCHOOL);
  const color = new THREE.Color();
  const shoal: Fish[] = [];
  for (let k = 0; k < SCHOOLS; k++) {
    const a = seaward + [-1.75, -0.6, 0.6, 1.75][k]!;
    const hx = WRECK[0] + Math.cos(a) * 4.7;
    const hz = WRECK[1] + Math.sin(a) * 4.7;
    const dir = k % 2 === 0 ? 1 : -1;
    for (let i = 0; i < PER_SCHOOL; i++) {
      shoal.push({
        hx,
        hz,
        r: 0.45 + rand() * 1.15,
        a: rand() * TAU,
        w: dir * (0.32 + rand() * 0.2),
        d: rand(),
        s: 1.3 + rand() * 0.8,
        j: rand(),
      });
      color.set(FISH_COLORS[k]!).multiplyScalar(0.9 + rand() * 0.2);
      fish.setColorAt(k * PER_SCHOOL + i, color);
    }
  }
  for (const mesh of [bodies, tails, fish]) {
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    group.add(mesh);
  }

  const o = new THREE.Object3D();
  const tailLocal = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const tan = new THREE.Vector3();

  return {
    group,
    update(time, tide, calm) {
      const pace = calm ? 0.5 : 1;
      sharks.forEach((s, i) => {
        const u = (((s.u + (time * s.speed * pace) / s.length) % 1) + 1) % 1;
        s.curve.getPointAt(u, p);
        s.curve.getTangentAt(u, tan);
        const dir = Math.sign(s.speed);
        const wag = Math.sin(time * 2.6 * pace + i * 2.1);
        o.position.set(p.x, tide - 0.2 * s.size + Math.sin(time * 0.4 + i) * 0.03, p.z);
        o.rotation.set(0, Math.atan2(tan.x * dir, tan.z * dir) - wag * 0.07, 0);
        o.scale.setScalar(s.size);
        o.updateMatrix();
        bodies.setMatrixAt(i, o.matrix);
        tailLocal.makeRotationY(wag * 0.42).setPosition(0, 0, -0.42);
        tails.setMatrixAt(i, tailLocal.premultiply(o.matrix));
      });
      bodies.instanceMatrix.needsUpdate = true;
      tails.instanceMatrix.needsUpdate = true;

      shoal.forEach((f, i) => {
        const a = f.a + time * f.w * pace;
        const r = f.r + Math.sin(time * 0.3 + f.a * 3) * 0.18;
        // Now and then one leaps clear of the water.
        const q = calm ? 1 : ((time * (0.035 + f.j * 0.03) + f.j * 7) % 1) / 0.04;
        const leap = q < 1 ? Math.sin(Math.PI * q) : 0;
        o.position.set(
          f.hx + Math.cos(a) * r,
          tide - 0.1 - f.d * 0.16 + leap * 0.5,
          f.hz + Math.sin(a) * r,
        );
        const dir = Math.sign(f.w);
        o.rotation.set(
          q < 1 ? -Math.cos(Math.PI * q) * 0.95 : 0,
          Math.atan2(-Math.sin(a) * dir, Math.cos(a) * dir) +
            Math.sin(time * 8 * pace + f.a * 5) * 0.16,
          0,
          "YXZ",
        );
        o.scale.setScalar(f.s);
        o.updateMatrix();
        fish.setMatrixAt(i, o.matrix);
      });
      fish.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      parts.body.dispose();
      parts.tail.dispose();
      fishGeo.dispose();
      mat.dispose();
      bodies.dispose();
      tails.dispose();
      fish.dispose();
    },
  };
}
