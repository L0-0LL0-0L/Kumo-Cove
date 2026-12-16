// The garden reflects completed work from the saved camp inventory.
/** The camp changes only after both brothers finish the work. */
import * as THREE from "three";
import type { Camp } from "./life";
import { GARDEN, TENT, heightAt, tentPoint } from "./world";
import { Builder, blob, mat4, V, leaf, stick } from "./geo";
import type { Materials } from "./materials";

function newBamboo(index: number, mats: Materials) {
  const b = new Builder();
  b.add(blob([0.255, 0.078, 0.22]), { color: "#794433", jitter: 0.14 });
  for (let j = 0; j < 9; j++) {
    const a = (j * 2 * Math.PI) / 9;
    b.add(blob([0.074, 0.055, 0.06], 0), {
      color: j % 2 ? "#deb695" : "#b88358",
      m: mat4(Math.sin(a) * 0.23, 0.027, 0.205 * Math.cos(a), a),
      jitter: 0.12,
    });
  }
  const sections = 3 + (index === 1 ? 1 : 0),
    slant = (index - 1) * 0.025;
  for (let i = 0; i < sections; i++) {
    const base = V(slant * i, 0.16 * i + 0.03, 0),
      end = V(slant * (i + 1), 0.16 * (i + 1) + 0.03, 0);
    b.add(stick(base, end, 0.041 - 0.004 * i, 0.037 - 0.004 * i, 7), {
      color: i % 2 ? "#9aaa32" : "#86a22e",
      jitter: 0.1,
    });
    b.add(stick(end, end.clone().add(V(0, 0.016, 0)), 0.043 - 0.004 * i, 0.042 - 0.004 * i, 7), {
      color: "#c7ca51",
    });
    for (let j = 0; j < 2; j++) {
      const a = index * 0.8 + i * 2.2 + j * 3.1;
      b.add(
        leaf({
          length: 0.235 + i * 0.025,
          width: 0.054,
          rise: 0.95,
          droop: 0.68,
          twist: 0.08,
          segs: 5,
        }),
        {
          m: mat4(end.x, end.y, 0, a),
          color: i === sections - 1 ? "#c3d43a" : j ? "#569430" : "#307939",
          jitter: 0.05,
        },
      );
    }
  }
  const mesh = new THREE.Mesh(b.build(), mats.matteDouble);
  const x = GARDEN[0] + 0.49 * (index - 1),
    z = GARDEN[1] - (index % 2) * 0.27;
  mesh.position.set(x, heightAt(x, z), z);
  mesh.receiveShadow = mesh.castShadow = true;
  mesh.name = "Cove bamboo " + (index + 1);
  return mesh;
}
function brace(mats: Materials) {
  const b = new Builder(),
    y = heightAt(...TENT);
  const p = (r: number, h: number) => {
    const [x, z] = tentPoint(1.67, r);
    return V(x, y + h, z);
  };
  const a = p(1.62, 0.028),
    end = p(-0.042, 2.135),
    along = (u: number) => a.clone().lerp(end, u);
  b.add(stick(a, end, 0.056, 0.04, 7), { color: "#a27b30", jitter: 0.14 });
  for (let i = 1; i < 6; i++)
    b.add(stick(along(i / 6), along(i / 6 + 0.008), 0.06, 0.059, 7), { color: "#ceab51" });
  for (const u of [0.08, 0.91]) {
    for (let i = 0; i < 5; i++) {
      const n = u + 0.009 * i;
      b.add(stick(along(n), along(n + 0.009), 0.066, 0.066, 8), {
        color: i % 2 ? "#edd193" : u > 0.5 ? "#168476" : "#da672d",
      });
    }
  }
  const joint = along(0.095);
  for (const s of [-1, 1])
    b.add(stick(joint, joint.clone().add(V(0.11 * s, -0.115, 0.075)), 0.025, 0.016), {
      color: s === 1 ? "#168476" : "#da672d",
    });
  const mesh = new THREE.Mesh(b.build(), mats.matteDouble);
  mesh.receiveShadow = mesh.castShadow = true;
  mesh.name = "Brothers’ sail brace";
  return mesh;
}
export function createProjects(mats: Materials) {
  const group = new THREE.Group(),
    plants = [0, 1, 2].map((i) => newBamboo(i, mats)),
    pole = brace(mats);
  const all = [...plants, pole];
  group.add(...all);
  for (const m of all) m.visible = false;
  return {
    group,
    update(c: Camp, dt: number) {
      pole.visible = c.brace;
      plants.forEach((m, i) => {
        if (i >= c.shoots) {
          m.visible = false;
          return;
        }
        if (!m.visible) m.scale.y = 0.18;
        m.visible = true;
        m.scale.y += (1 - m.scale.y) * (1 - Math.exp(-dt * 3.6));
      });
    },
    dispose() {
      for (const m of all) m.geometry.dispose();
    },
  };
}
