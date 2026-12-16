// The renderer follows flock state, including landing, hopping and the escape flight.
/** Three azure visitors. One draw call per articulated part across the flock. */
import * as THREE from "three";
import type { BluebirdFlock } from "./bluebirds";
import { Builder, V, blob, mat4, stick } from "./geo";
import type { Materials } from "./materials";

export function createSongbirds(mats: Materials, shade: THREE.InstancedMesh) {
  const group = new THREE.Group();
  group.name = "Tidepool bluebirds";
  group.visible = false;
  const meshes: THREE.InstancedMesh[] = [];
  const part = (
    name: string,
    g: THREE.BufferGeometry,
    m: THREE.Material | THREE.Material[] = mats.matte,
  ) => {
    const mesh = new THREE.InstancedMesh(g, m, 3);
    mesh.name = name;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = name !== "Bird footprints";
    meshes.push(mesh);
    group.add(mesh);
    return mesh;
  };
  const breast = new Builder(62),
    face = new Builder(36),
    toes = new Builder();
  breast.add(blob([0.136, 0.13, 0.176], 2), { color: "#087ce1" });
  breast.add(blob([0.116, 0.111, 0.122], 1), { m: mat4(0, -0.019, 0.077), color: "#ffefc7" });
  face.add(blob([0.137, 0.127, 0.132], 2), { color: "#139dff" });
  face.add(blob([0.116, 0.07, 0.1]), { m: mat4(0, -0.056, 0.055), color: "#def8ff" });
  face.add(stick(V(0, -0.026, 0.104), V(0, -0.035, 0.205), 0.046, 0.007, 7), { color: "#ffab23" });
  face.add(stick(V(0, -0.047, 0.113), V(0, -0.038, 0.19), 0.029, 0.004, 6), { color: "#ec7322" });
  for (const s of [-1, 1]) {
    breast.add(blob([0.047, 0.021, 0.139]), {
      m: mat4(0.033 * s, 0.01, -0.2, -s * 0.19, 1, 0.31),
      color: "#1158b4",
    });
    face.add(blob([0.025, 0.031, 0.022]), {
      m: mat4(0.075 * s, 0.011, 0.105),
      color: "#091327",
      jitter: 0,
    });
    face.add(blob(0.009), {
      m: mat4(0.075 * s - 0.004, 0.022, 0.125),
      color: "#ffffff",
      jitter: 0,
    });
    face.add(blob([0.029, 0.016, 0.015]), {
      m: mat4(0.101 * s, -0.031, 0.075, s * 0.8),
      color: "#92eaff",
    });
    face.add(blob([0.025, 0.06, 0.025]), {
      m: mat4(0.019 * s, 0.117, -0.027, 0, s === 1 ? 1 : 0.77, -0.66, -0.27 * s),
      color: s === 1 ? "#36c6ff" : "#066cd7",
    });
    toes.add(stick(V(0.051 * s, -0.066, 0), V(0.051 * s, -0.144, 0.008), 0.013, 0.009), {
      color: "#d67714",
    });
    for (const k of [-1, 1])
      toes.add(
        stick(V(0.051 * s, -0.143, 0), V(0.051 * s + 0.022 * k, -0.145, 0.062), 0.011, 0.007),
        { color: "#f39923" },
      );
  }
  const body = part("Sapphire back", breast.build()),
    head = part("Blue cap", face.build()),
    feet = part("Golden feet", toes.build());
  const wings = [-1, 1].map((s) => {
    const w = new Builder(9);
    for (let j = 0; j < 4; j++) {
      const len = 0.154 - 0.014 * j;
      w.add(blob([len, 0.021, 0.042]), {
        m: mat4(s * (0.128 - 0.01 * j), -0.006, 0.029 - 0.046 * j, s * (0.13 + j * 0.118)),
        color: ["#0555c7", "#155ad1", "#0662cb", "#084eb9"][j]!,
      });
    }
    w.add(blob([0.125, 0.046, 0.112]), {
      m: mat4(s * 0.096, 0.018, -0.015, s * 0.18),
      color: "#158af7",
    });
    w.add(blob([0.083, 0.018, 0.044]), {
      m: mat4(s * 0.118, 0.055, 0.006, s * 0.31),
      color: "#8ce6ff",
    });
    return part(s < 0 ? "Bluebird left wing" : "Bluebird right wing", w.build());
  });
  const shadows = part("Bird footprints", shade.geometry, shade.material);
  shadows.renderOrder = 1;
  const root = new THREE.Object3D(),
    joint = new THREE.Object3D(),
    matrix = new THREE.Matrix4();
  function place(m: THREE.InstancedMesh, index: number) {
    joint.updateMatrix();
    m.setMatrixAt(index, matrix.multiplyMatrices(root.matrix, joint.matrix));
  }
  return {
    group,
    update(flock: BluebirdFlock, calm: boolean) {
      group.visible = flock.visible;
      if (!group.visible) return;
      let index = 0;
      for (const b of flock.birds) {
        if (b.motion === "away") continue;
        const p = b.peck * (calm ? 0.35 : 1),
          a = b.spread;
        const size = 0.8 - b.index * 0.038;
        root.position.set(b.x, b.y + 0.15 * size, b.z);
        root.rotation.set(b.pitch + p * 0.34, b.heading, b.bank, "YXZ");
        root.scale.setScalar(size);
        root.updateMatrix();
        body.setMatrixAt(index, root.matrix);
        joint.position.set(0, 0.106 - 0.074 * p, 0.075 + 0.074 * p);
        joint.rotation.set(0.83 * p, b.glance, -0.085 * Math.sin(flock.age * 3 + b.index), "YXZ");
        joint.scale.set(1, 1, 1);
        place(head, index);
        joint.position.set(0, 0.028 * a, -0.016 * a);
        joint.rotation.set(0.67 * a, 0, 0);
        place(feet, index);
        for (let j = 0; j < 2; j++) {
          const side = j === 0 ? -1 : 1;
          joint.position.set(side * (0.113 - 0.019 * a), 0.018, 0.037 - 0.03 * a);
          joint.rotation.set(
            -side * 0.02,
            side * 1.51 * (1 - a),
            side * ((0.17 + (calm ? 0.39 : 0.98) * b.wing) * a - 0.22 * (1 - a)),
            "YXZ",
          );
          joint.scale.set(0.79 + 0.25 * a, 1, 0.66 + 0.34 * a);
          place(wings[j]!, index);
        }
        const r = 0.172 / (1 + 1.7 * b.lift);
        shadows.setMatrixAt(
          index,
          matrix.makeScale(r, 1, r * 0.86).setPosition(b.x, b.y - b.lift + 0.024, b.z),
        );
        index++;
      }
      for (const mesh of meshes) {
        mesh.count = index;
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
    dispose() {
      for (const mesh of meshes) {
        if (mesh !== shadows) mesh.geometry.dispose();
        mesh.dispose();
      }
    },
  };
}
