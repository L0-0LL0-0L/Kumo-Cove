import * as T from "three";
import { cub } from "./cub";
import type { Twin } from "./types";
import type { Simulation } from "./sim";
import { heightAt, sheltered } from "./world";

const V = () => new T.Vector3();
const { sin, cos, min, max, PI, abs } = Math;
const damp = T.MathUtils.damp;
function shape(parent: T.Object3D, g: T.BufferGeometry, color: number, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(g, new T.MeshStandardMaterial({ color, flatShading: true }));
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
function shadow() {
  const img = document.createElement("canvas");
  img.width = img.height = 96;
  const ctx = img.getContext("2d")!,
    g = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
  g.addColorStop(0, "#361825bf");
  g.addColorStop(0.55, "#3922365c");
  g.addColorStop(1, "#36182500");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 96, 96);
  return new T.MeshBasicMaterial({
    map: new T.CanvasTexture(img),
    transparent: true,
    depthWrite: false,
  });
}
export function actors(scene: T.Scene, sim: Simulation) {
  const orange = new T.Group(),
    peel = shape(orange, new T.IcosahedronGeometry(0.096, 1), 0xff6c00);
  peel.scale.y = 0.93;
  peel.material.emissive.setHex(0x421100);
  shape(orange, new T.CylinderGeometry(0.01, 0.015, 0.046, 6), 0x78422b, 0, 0.095);
  const leaf = shape(orange, new T.OctahedronGeometry(0.035), 0x62982d, 0.028, 0.11, 0);
  leaf.scale.set(1.54, 0.39, 0.81);
  leaf.rotation.z = 0.31;
  scene.add(orange);
  const sm = shadow();
  const models = sim.twins.map((a, i) => {
    const rig = cub(i === 1),
      { root, torso, eyes, head, arms, legs } = rig;
    const group = new T.Group();
    scene.add(group);
    group.add(root);
    root.scale.setScalar(i === 0 ? 0.558 : 0.551);
    const sh = new T.Mesh(new T.PlaneGeometry(0.98, 0.87), sm);
    sh.rotation.x = -PI / 2;
    sh.position.y = 0.021;
    group.add(sh);
    const paw = new T.Group();
    torso.add(paw);
    const cup = new T.Group();
    paw.add(cup);
    shape(cup, new T.CylinderGeometry(0.163, 0.134, 0.285, 11), 0xa88838);
    shape(cup, new T.CylinderGeometry(0.17, 0.17, 0.041, 11), 0x76873f, 0, 0.116);
    shape(cup, new T.CircleGeometry(0.138, 11), 0x82e9dd, 0, 0.144).rotation.x = -PI / 2;
    const shoot = new T.Group();
    paw.add(shoot);
    shape(shoot, new T.CylinderGeometry(0.064, 0.092, 0.69, 7), 0xa4ba40);
    for (let k = -1; k < 2; k++)
      shape(shoot, new T.CylinderGeometry(0.092, 0.092, 0.038, 7), 0x57753b, 0, k * 0.225);
    shape(shoot, new T.ConeGeometry(0.082, 0.219, 7), 0x9cd147, 0, 0.443);
    shoot.rotation.z = 0.97;
    const hand = V();
    let seat = 0,
      curl = 0,
      stretch = 0,
      heave = 0,
      lean = 0,
      hop = 0,
      reach = 0,
      tilt = 0,
      turn = 0,
      move = 0,
      shoulder = 0,
      look = 0;
    function pose(dt: number, sec: number, other: Twin, camera: T.Camera, snap: boolean) {
      const smooth = (v: number, n: number, rate = 7) => (snap ? n : damp(v, n, rate, dt));
      const w = a.gestureT,
        g = a.gesture,
        rt = a.reactionT,
        jump = a.reaction === "hop",
        shy = a.reaction === "shy";
      const stir = a.reaction === "sleepy" ? Math.sin(rt * 3.4) * Math.exp(-rt) : 0;
      seat = smooth(seat, a.posture !== "stand" ? 1 : 0);
      curl = smooth(curl, a.posture === "curl" ? 1 : 0, 4.7);
      move = smooth(move, min(1, a.speed * 1.56));
      const running = sin(a.stride * 10.4) * move;
      const holding = sim.orange.mode === "held" && sim.orange.holder === a.id;
      const lift =
        g === "throw"
          ? 1
          : g === "point"
            ? 0.85
            : g === "catch"
              ? 0.86
              : g === "ready"
                ? 0.57
                : g === "hug"
                  ? 0.87
                  : g === "warm"
                    ? 0.58
                    : g === "windup"
                      ? 0.2
                      : g === "pluck" || g === "tag" || g === "show"
                        ? 0.7
                        : g === "give"
                          ? 0.93
                          : g === "eat"
                            ? 0.81 + 0.16 * sin(4 * w)
                            : g === "cup" || a.carry !== "none"
                              ? 0.69
                              : holding
                                ? 0.61
                                : 0;
      reach = smooth(reach, lift, 14);
      stretch = smooth(
        stretch,
        g === "point" || g === "wave" || g === "cheer" || g === "stretch" || g === "startle" ? 1 : 0,
        11,
      );
      const bend = g === "bend" || g === "dig" || g === "pluck";
      heave = smooth(heave, bend ? 0.36 + 0.12 * sin(w * 6) : shy ? 0.16 : 0, 8);
      tilt = smooth(
        tilt,
        g === "giggle" ? 0.13 * cos(w * 12) : shy ? -0.2 : jump ? 0.19 * sin(rt * 12) : 0,
      );
      hop = smooth(
        hop,
        jump ? max(0, sin(rt * 7.2)) * 0.235 * (1 - rt / 2) : g === "startle" ? 0.12 : 0,
        17,
      );
      shoulder = smooth(shoulder, a.lean * 0.21 + running * 0.044);
      rig.pose(sec, seat, 0);
      group.rotation.y = a.heading;
      const bed = sheltered(a.x, a.z) && sim.activity === "sleep" ? 0.152 * seat : 0;
      group.position.set(a.x, heightAt(a.x, a.z), a.z);
      root.position.y = bed + hop + abs(running) * 0.047;
      root.position.z = -curl * 0.25;
      sh.position.z = curl * 0.04;
      sh.scale.z = 1 + curl * 0.75;
      sh.visible = !bed;
      torso.rotation.x = heave + curl * 1.395 + move * 0.1;
      torso.rotation.z = shoulder;
      torso.position.y += 0.078 * curl;
      const toward = a.look === "viewer" || jump || shy ? camera.position : other;
      const tx = a.look === "point" ? a.lookX : toward.x,
        tz = a.look === "point" ? a.lookZ : toward.z;
      const delta = Math.atan2(tx - a.x, tz - a.z) - a.heading;
      const amt = a.look === "viewer" || jump || shy ? 0.51 : sim.activity === "toss" ? 0.215 : 0.436;
      turn = smooth(
        turn,
        a.look === "ahead" ? 0 : T.MathUtils.clamp(Math.atan2(sin(delta), cos(delta)), -amt, amt),
        6,
      );
      look = smooth(
        look,
        a.look === "orange" && sim.orange.mode === "air"
          ? -0.29 * sin(PI * sim.orange.t)
          : a.look === "point"
            ? 0.16
            : 0,
        10,
      );
      head.rotation.y = turn * (1 - curl) + curl * (i === 0 ? 0.15 : -0.15);
      head.rotation.x += look + heave * 0.5 - 1.035 * curl;
      head.rotation.z += tilt + curl * ((i === 0 ? 0.16 : -0.14) + stir * 0.24);
      eyes.forEach((e) => (e.scale.y *= 1 - 0.958 * curl));
      lean = smooth(
        lean,
        holding || a.carry !== "none" || g === "catch" || g === "ready" || g === "throw" ? 0.49 : 0.16,
      );
      for (let j = 0; j < 2; j++) {
        const s = j === 0 ? -1 : 1;
        const wave = j === i || g === "cheer" || g === "stretch" || g === "startle" ? stretch : 0;
        arms[j].rotation.order = "XZY";
        arms[j].rotation.x =
          -0.37 -
          seat * 0.34 -
          reach * 1.37 -
          running * s * 0.57 * (1 - reach) +
          0.27 * curl -
          0.55 * wave;
        arms[j].rotation.z =
          -s * (lean * (1 - curl) - wave * (g === "point" ? 0.46 : 2.1 + 0.35 * sin(8 * w))) +
          curl * s * 0.42;
        legs[j].rotation.x = -seat * 1.246 + 2.31 * curl + running * s * 0.62;
      }
      paw.position.set(0, 0.29 - 0.43 * cos(-arms[0].rotation.x), 0.19 - 0.46 * sin(arms[0].rotation.x));
      cup.visible = a.carry === "cup";
      shoot.visible = a.carry === "bamboo";
      group.updateWorldMatrix(true, true);
      paw.getWorldPosition(hand);
    }
    return { group, pose, hand };
  });
  const v = V();
  function update(dt: number, sec: number, camera: T.Camera, snap = false) {
    models.forEach((model, i) => model.pose(dt, sec, sim.twins[1 - i], camera, snap));
    const fruit = sim.orange;
    const byId = (id: string) => models[id === "nori" ? 0 : 1].hand;
    v.set(fruit.x, heightAt(fruit.x, fruit.z) + 0.115, fruit.z);
    if (fruit.mode === "rest") orange.position.copy(v);
    if (fruit.mode === "held") orange.position.copy(byId(fruit.holder));
    if (fruit.mode === "air") {
      orange.position.lerpVectors(byId(fruit.from), fruit.fumble ? v : byId(fruit.to), fruit.t);
      orange.position.y += sin(PI * fruit.t) * fruit.peak;
    }
    orange.rotation.z = fruit.mode === "air" ? fruit.t * 2 * PI : 0.21;
  }
  return { models, update };
}

export function wildlife(scene: T.Scene) {
  const crab = new T.Group();
  scene.add(crab);
  const blob = (x: number, y: number, z: number, r: number, color: number) =>
    shape(crab, new T.IcosahedronGeometry(r, 1), color, x, y, z);
  const red = 0xe74523;
  blob(0, 0.08, 0, 0.095, red).scale.set(1.44, 0.67, 1);
  for (const s of [-1, 1]) {
    blob(s * 0.067, 0.15, 0.054, 0.029, 0x231e2b);
    blob(s * 0.061, 0.16, 0.078, 0.008, 0xfffeef);
    blob(s * 0.168, 0.115, 0.067, 0.052, red);
    blob(s * 0.192, 0.156, 0.065, 0.028, red);
    for (let j = 0; j < 3; j++)
      shape(
        crab,
        new T.CylinderGeometry(0.012, 0.014, 0.131, 5),
        red,
        s * 0.138,
        0.045,
        j * 0.054 - 0.064,
      ).rotation.z = s * 0.98;
  }
  const birds = Array.from({ length: 7 }, (_, i) => {
    const bird = new T.Group();
    scene.add(bird);
    for (let s of [-1, 1]) {
      const w = shape(
        bird,
        new T.OctahedronGeometry(0.21),
        i % 2 ? 0xfaf2df : 0xf9f8ec,
        s * 0.201,
        0,
        0,
      );
      w.scale.set(1.27, 0.084, 0.45);
    }
    return bird;
  });
  function update(t: number) {
    const x = 2.14 + sin(t * 0.47) * 0.64,
      z = 1.23 + 0.31 * cos(0.84 * t);
    crab.position.set(x, heightAt(x, z) + 0.01 * sin(14 * t), z);
    crab.rotation.y = -0.31 + 0.19 * sin(1.42 * t);
    birds.forEach((bird, i) => {
      const a = t * (0.061 + i * 0.003) + i * 0.53;
      bird.position.set(cos(a) * 11 + 2, 2.53 + i * 0.293 + 0.37 * sin(3 * a), sin(a) * 7 - 12);
      bird.rotation.y = -a;
      bird.children.forEach((wing, j) => {
        wing.rotation.z = (j ? 1 : -1) * (0.25 + 0.33 * sin(3.2 * t + i));
        wing.position.y = 0.18 * Math.sin(wing.rotation.z) * (j ? 1 : -1);
      });
    });
  }
  return update;
}
