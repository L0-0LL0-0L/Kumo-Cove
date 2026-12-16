/** One continuous mesh for each stem, from the grove to the twins' paws and finally the sand. */
import * as THREE from "three";
import { clamp, smoothstep } from "./mathx";
import { playBeat } from "./play";
import type { Simulation } from "./sim";
import { heightAt, SPOT } from "./world";
import type { PandaRig } from "./cub";
import type { Materials } from "./materials";
import { Builder, V, blob, mat4, stick } from "./geo";

const up = V(0, 1, 0),
  butt = 0.137;
function sprig(index: number) {
  const b = new Builder(93 + index);
  const ring = (y: number, h: number, r: number, color: string) => {
    b.add(new THREE.CylinderGeometry(r * 0.98, r, h, 9), { m: mat4(0, y, 0), color });
  };
  ring(0.351, 0.976, 0.034, index ? "#95c640" : "#65b341");
  for (const y of [-0.115, 0.128, 0.369, 0.605, 0.817]) {
    ring(y - 0.011, 0.019, 0.037, "#47832b");
    ring(y, 0.014, 0.039, "#e0ed76");
  }
  ring(-0.065, 0.077, 0.036, index ? "#ec931c" : "#20b6aa");
  for (const y of [-0.099, -0.032]) ring(y, 0.009, 0.037, "#ffefba");
  b.add(blob([0.034, 0.024, 0.034]), { m: mat4(0, 0.837, 0), color: "#e9ee92" });
  for (const k of [-1, 1]) {
    b.add(blob([0.032, 0.109, 0.012], 1), {
      m: mat4(k * 0.065, 0.77, k * 0.005, 0.3, 1, 0.17, k * -0.62),
      color: k > 0 ? "#a6da38" : "#55ac35",
    });
  }
  return b.build();
}
export function createCaptains(mats: Materials) {
  const group = new THREE.Group();
  group.name = "Two Captains";
  const stems = [0, 1].map((i) => {
    const mesh = new THREE.Mesh(sprig(i), mats.matte);
    mesh.name = i ? "Miso's bamboo" : "Nori's bamboo";
    mesh.castShadow = mesh.receiveShadow = true;
    const spot = i ? SPOT.bambooMiso : SPOT.bambooNori;
    const x = spot[0] + (i ? -1 : 1) * 0.23,
      z = spot[1] - 0.295;
    const y = heightAt(x, z);
    const origin = V(x, y - 0.035, z),
      breakAt = V(x, y + 0.38, z);
    const stalk = new Builder();
    stalk.add(stick(V(0, 0, 0), V(0, 0.415, 0), 0.049, 0.034, 8), { color: "#79ad35" });
    stalk.add(stick(V(0, 0.399, 0), V(0, 0.415, 0), 0.043, 0.043, 8), { color: "#e8e79d" });
    const base = new THREE.Mesh(stalk.build(), mats.matte);
    base.castShadow = base.receiveShadow = true;
    base.position.copy(origin);
    group.add(base, mesh);
    return { mesh, base, origin, breakAt, rest: V(0, 0, 0), direction: V(0, 1, 0) };
  });
  const flash = new Builder();
  for (const a of [-1.06, -0.38, 0.46, 1.14]) {
    flash.add(blob([0.015, 0.062, 0.015], 0), {
      m: mat4(Math.sin(a) * 0.165, Math.cos(a) * 0.165, 0.014, 0, 1, 0, -a),
      color: "#ffe683",
    });
  }
  const light = new THREE.MeshBasicMaterial({ vertexColors: true });
  const notes = new THREE.Mesh(flash.build(), light);
  notes.name = "Bamboo chime";
  group.add(notes);
  const meet = V(0, 0, 0),
    dir = V(0, 0, 0),
    aim = V(0, 0, 0),
    groundDir = V(0, 0, 0);
  return {
    group,
    update(sim: Simulation, n: PandaRig, m: PandaRig, calm: boolean) {
      const a = n.pawRWorld,
        b = m.pawLWorld;
      notes.visible = false;
      const phase = sim.gamePhase,
        t = sim.gameTime;
      if (phase === "taps") {
        const beat = playBeat(t, false);
        meet.copy(a).lerp(b, 0.5);
        meet.y += [0.494, 0.425, 0.54, 0.412, 0.492, 0.456][beat.i]!;
        meet.x += beat.i % 2 === 0 ? -0.012 : 0.025;
        meet.z += 0.04;
        // Leave a little stem beyond the contact even on uneven ground.
        for (const grip of [a, b]) {
          const horizontal = (grip.x - meet.x) ** 2 + (grip.z - meet.z) ** 2;
          meet.y = Math.min(meet.y, grip.y + Math.sqrt(Math.max(0.045, 0.766 ** 2 - horizontal)));
        }
        notes.visible = !calm && Math.abs(beat.d) < 0.137;
        notes.position.copy(meet);
        notes.scale.setScalar(0.6 + 0.6 * Math.cos(beat.d * 12));
      }
      for (let i = 0; i < 2; i++) {
        const s = stems[i]!,
          mesh = s.mesh,
          who = i ? sim.miso : sim.nori;
        const paw = i ? b : a,
          sign = i ? -1 : 1;
        mesh.visible = true;
        mesh.scale.setScalar(1);
        s.base.scale.y = 1;
        s.base.quaternion.identity();
        if (who.carry === "stick") {
          mesh.position.copy(paw);
          const h = who.heading;
          // Carry the stem pointing out past the shoulder regardless of heading.
          dir
            .set(
              0.52 * Math.sin(h) - sign * 0.34 * Math.cos(h),
              0.85,
              0.52 * Math.cos(h) + sign * 0.34 * Math.sin(h),
            )
            .normalize();
          if (phase === "grove") {
            const u = smoothstep(0.94, 1.39, who.gestureT);
            aim.set(sign * 0.23, 1, 0.32).normalize();
            dir.lerp(aim, 1 - u).normalize();
          } else if (phase === "taps") {
            const beat = playBeat(t, i === 1),
              edge = beat.leads ? 0.43 : 0.21;
            dir
              .set(
                sign * (0.16 + 0.07 * Math.sin(t * 4 + i) - edge * beat.wind),
                1,
                0.09 + 0.17 * beat.wind,
              )
              .normalize();
            aim.copy(meet).sub(paw).normalize();
            dir.lerp(aim, beat.reach).normalize();
          } else if (phase === "lower" || phase === "bow") {
            const u = smoothstep(0, 0.63, who.gestureT);
            aim.set(sign * 0.16, phase === "bow" ? 0.36 : -0.15, 1).normalize();
            dir.lerp(aim, u).normalize();
          }
          s.rest.copy(paw);
          s.direction.copy(dir);
        } else if (phase === "laugh") {
          const u = clamp(t / 0.39);
          groundDir.set(sign * 0.21, 0, 1).normalize();
          const x = s.rest.x,
            z = s.rest.z + 0.12 * u;
          const y = heightAt(x, z) + 0.049;
          groundDir.y = (heightAt(x + groundDir.x * 0.8, z + groundDir.z * 0.8) + 0.049 - y) / 0.8;
          dir.copy(s.direction).lerp(groundDir, u).normalize();
          mesh.position.set(
            x,
            Math.max(y, s.rest.y + (y - s.rest.y) * u * u + 0.034 * Math.sin(Math.PI * u)),
            z,
          );
          mesh.scale.setScalar(1 - smoothstep(1.96, 2.69, t));
        } else {
          const bend = who.gesture === "pluckStick" ? smoothstep(0.24, 0.78, who.gestureT) : 0;
          dir.copy(up);
          if (bend > 0) dir.lerp(aim.set(sign * 0.23, 1, 0.32).normalize(), bend).normalize();
          mesh.position.copy(s.breakAt).addScaledVector(dir, butt).lerp(paw, bend);
          // The flexible lower shoot meets the gripped segment until it springs back.
          if (bend > 0) {
            aim.copy(mesh.position).addScaledVector(dir, -butt).sub(s.origin);
            s.base.scale.y = aim.length() / 0.415;
            s.base.quaternion.setFromUnitVectors(up, aim.normalize());
          }
        }
        mesh.quaternion.setFromUnitVectors(up, dir);
      }
    },
    dispose() {
      for (const s of stems) {
        s.mesh.geometry.dispose();
        s.base.geometry.dispose();
      }
      notes.geometry.dispose();
      light.dispose();
    },
  };
}
