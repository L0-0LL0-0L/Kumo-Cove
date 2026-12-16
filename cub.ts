// The moving pivot keeps the centre of the jump on its arc as the head and paws rotate.
/**
 * Nori and Miso: custom low-poly panda cubs built from reshaped icospheres,
 * with an articulated rig animated procedurally from the simulation's state.
 */
import * as THREE from "three";

import { angleDiff, clamp, damp, makeRng, smoothstep } from "./mathx";
import { ladderFraction, LADDER } from "./world";
import { playBeat } from "./play";
import type { Twin, TwinId } from "./types";

import { Builder, V, blob, fromTriangles, mat4, mix, tube } from "./geo";
import type { Materials } from "./materials";

import {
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
} from "./portrait";
function buildTorso(): THREE.BufferGeometry {
  const b = new Builder(41);
  b.add(
    blob([0.235, 0.265, 0.21], 2, (v) => {
      const t = v.y / 0.265;
      const k = 1 + 0.24 * smoothstep(0.25, -0.55, t) - 0.2 * smoothstep(0.1, 0.95, t);
      v.x *= k;
      v.z *= k;
      if (v.z > 0) v.z += 0.035 * smoothstep(0.3, -0.5, t);
      if (v.y < -0.225) v.y = -0.225 + (v.y + 0.225) * 0.35;
      v.y += 0.245;
    }),
    {
      color: (c) => {
        // black shoulder bib, dipping a little at the centre of the chest
        const bib = 0.335 - 0.03 * Math.cos(Math.atan2(c.x, c.z)) + Math.abs(c.x) * 0.06;
        if (c.y > bib) return mix(CHARCOAL, CHARCOAL_LIT, smoothstep(0.3, 0.5, c.y));
        return mix(BELLY_LOW, BELLY, smoothstep(0.02, 0.26, c.y + c.z * 0.4));
      },
      jitter: 0.02,
    },
  );
  b.add(blob([0.07, 0.065, 0.065], 1), {
    m: mat4(0, 0.12, -0.235),
    color: "#f4ecdc",
    jitter: 0.03,
  });
  return b.build();
}

function buildArm(): THREE.BufferGeometry {
  const b = new Builder(51);
  b.add(
    blob([0.078, 0.155, 0.082], 1, (v) => {
      const t = (v.y + 0.155) / 0.31;
      const k = 0.82 + 0.3 * smoothstep(0.75, 0.1, t);
      v.x *= k;
      v.z *= k;
      v.y -= 0.11;
    }),
    { color: (c) => mix(CHARCOAL, CHARCOAL_LIT, smoothstep(-0.2, 0.02, c.y)), jitter: 0.04 },
  );
  b.add(blob([0.045, 0.012, 0.04], 0), { m: mat4(0, -0.262, 0.02), color: PAD, jitter: 0.02 });
  return b.build();
}

function buildLeg(side: number): THREE.BufferGeometry {
  const b = new Builder(61);
  b.add(
    blob([0.108, 0.125, 0.12], 1, (v) => {
      const t = (v.y + 0.125) / 0.25;
      const k = 0.72 + 0.32 * smoothstep(0, 0.8, t);
      v.x *= k;
      v.z *= k;
      v.x += side * 0.02 * (1 - t);
      v.y -= 0.05;
    }),
    { color: (c) => mix(CHARCOAL, CHARCOAL_LIT, smoothstep(-0.16, 0.05, c.y)), jitter: 0.04 },
  );
  b.add(
    blob([0.088, 0.058, 0.115], 1, (v) => {
      if (v.y < -0.045) v.y = -0.045;
    }),
    { m: mat4(side * 0.02, -0.158, 0.05), color: CHARCOAL, jitter: 0.04 },
  );
  // sole pad and three little toes, seen when he sits
  b.add(blob([0.045, 0.008, 0.05], 0), {
    m: mat4(side * 0.02, -0.206, 0.03),
    color: PAD,
    jitter: 0.03,
  });
  for (const tx of [-0.045, 0, 0.045]) {
    b.add(blob([0.02, 0.012, 0.02], 0), {
      m: mat4(side * 0.02 + tx, -0.203, 0.125 - Math.abs(tx) * 0.25),
      color: PAD,
      jitter: 0.03,
    });
  }
  return b.build();
}

function buildScarf(look: Look): THREE.BufferGeometry {
  const b = new Builder(71);
  b.add(new THREE.TorusGeometry(0.17, 0.03, 5, 12), {
    m: mat4(0, 0, 0.005, 0, [1.06, 1, 0.7], Math.PI / 2),
    color: look.scarf,
    jitter: 0.05,
  });
  // the tiny triangular kerchief, slightly proud of the chest
  const w = 0.105;
  const tri = fromTriangles([
    -w,
    0.0,
    0.0,
    0,
    -0.155,
    0.035,
    0,
    -0.005,
    0.03,
    0,
    -0.005,
    0.03,
    0,
    -0.155,
    0.035,
    w,
    0.0,
    0.0,
  ]);
  b.add(tri, {
    m: mat4(look.scarfTilt * 0.1, -0.01, 0.185, 0, 1, -0.32, look.scarfTilt),
    color: (c) => mix(look.scarf, look.scarfDark, smoothstep(-0.02, -0.15, c.y)),
    jitter: 0.04,
  });
  b.add(blob([0.03, 0.026, 0.026], 0), {
    m: mat4(look.scarfTilt * 0.1, -0.005, 0.2),
    color: look.scarfDark,
  });
  return b.build();
}

interface Pose {
  hipY: number;
  pitch: number;
  roll: number;
  legLX: number;
  legLO: number;
  legRX: number;
  legRO: number;
  armLX: number;
  armLO: number;
  armRX: number;
  armRO: number;
  headYaw: number;
  headPitch: number;
  headRoll: number;
}
const POSE_KEYS: (keyof Pose)[] = [
  "hipY",
  "pitch",
  "roll",
  "legLX",
  "legLO",
  "legRX",
  "legRO",
  "armLX",
  "armLO",
  "armRX",
  "armRO",
  "headYaw",
  "headPitch",
  "headRoll",
];

const STAND_HIP = 0.208;

export interface RigContext {
  swim: number;
  surface: number;
  phase: number;
  speaking: boolean;
  ground: number;
  brotherHead: THREE.Vector3;
  camera: THREE.Vector3;
  orange: THREE.Vector3;
  calm: boolean;
}

export class PandaRig {
  readonly root = new THREE.Group();
  readonly headWorld = new THREE.Vector3();
  readonly pawLWorld = new THREE.Vector3();
  readonly pawRWorld = new THREE.Vector3();
  readonly centreWorld = new THREE.Vector3();
  private lip: THREE.Mesh;
  private pelvis = new THREE.Group();
  readonly neck = new THREE.Group();
  private torso: THREE.Mesh;
  private chest = new THREE.Group();
  private head = new THREE.Group();
  private ears: THREE.Mesh[] = [];
  private eyes: {
    group: THREE.Group;
    ball: THREE.Mesh;
    shine: THREE.Mesh;
    base: THREE.Vector3;
    tx: THREE.Vector3;
    ty: THREE.Vector3;
  }[] = [];
  private armL = new THREE.Group();
  private armR = new THREE.Group();
  private legL = new THREE.Group();
  private legR = new THREE.Group();
  private pawL = new THREE.Object3D();
  private pawR = new THREE.Object3D();
  private bamboo: THREE.Mesh;
  private cup: THREE.Mesh;
  private cur: Pose;
  private rand: () => number;
  private blinkAt: number;
  private blink = 0;
  private twitchAt: number;
  private twitchEar = 0;
  private twitchT = 9;
  private glance = 0;
  private glanceAt = 2;
  private tiltAt: number;
  private tilt = 0;
  private groundY = Number.NaN;
  private phase: number;
  private geos: THREE.BufferGeometry[] = [];
  private ownMats: THREE.Material[] = [];

  constructor(
    readonly id: TwinId,
    mats: Materials,
  ) {
    const look = LOOKS[id];
    this.rand = makeRng(id === "nori" ? 1009 : 2003);
    this.phase = id === "nori" ? 0 : 1.7;
    this.blinkAt = 1.2 + this.rand() * 2.5 + (id === "miso" ? 0.9 : 0);
    this.twitchAt = 2 + this.rand() * 4;
    this.tiltAt = 3 + this.rand() * 4;
    const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material = mats.matte) => {
      this.geos.push(geo);
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      m.receiveShadow = true;
      return m;
    };

    this.root.add(this.pelvis);
    this.torso = mesh(buildTorso());
    this.pelvis.add(this.torso, this.chest, this.legL, this.legR);
    this.legL.position.set(0.128, 0.055, 0.0);
    this.legR.position.set(-0.128, 0.055, 0.0);
    this.legL.add(mesh(buildLeg(1)));
    this.legR.add(mesh(buildLeg(-1)));

    this.chest.position.set(0, 0.4, 0);
    this.armL.position.set(0.212, 0.0, 0.02);
    this.armR.position.set(-0.212, 0.0, 0.02);
    const armGeo = buildArm();
    this.armL.add(mesh(armGeo), this.pawL);
    this.armR.add(mesh(armGeo), this.pawR);
    this.pawL.position.set(0, -0.27, 0.035);
    this.pawR.position.set(0, -0.27, 0.035);
    const scarf = mesh(buildScarf(look));
    scarf.position.set(0, 0.075, 0);
    this.chest.add(this.neck, this.armL, this.armR, scarf, this.head);

    this.head.position.set(0, 0.275, 0.012);
    this.head.rotation.order = "YXZ";
    this.head.add(mesh(buildHead(id)));
    this.lip = mesh(new THREE.SphereGeometry(1, 12, 9), mats.glossy);
    this.lip.position.copy(surf(0, -0.351, 1, 1.017));
    this.lip.visible = false;
    this.head.add(this.lip);
    const earGeo = buildEar();
    for (const s of [1, -1]) {
      const ear = mesh(earGeo);
      const at = surf(s * 0.78, 0.66, -0.06, 0.88);
      ear.position.copy(at);
      ear.rotation.set(-0.1, s * 0.22, -s * 0.5);
      this.ears.push(ear);
      this.head.add(ear);
    }
    const ballGeo = new THREE.SphereGeometry(1, 10, 8);
    ballGeo.scale(0.036, 0.047, 0.02);
    const shineGeo = new THREE.OctahedronGeometry(1, 1);
    this.geos.push(ballGeo, shineGeo);
    const shineMat = new THREE.MeshBasicMaterial({ color: "#ffffff", fog: false });
    this.ownMats.push(shineMat);
    for (const s of [1, -1]) {
      const centre = new THREE.Vector3(s * 0.43, -0.02, 0.9).normalize();
      const base = headPoint(centre, new THREE.Vector3()).multiplyScalar(1.045);
      const group = new THREE.Group();
      group.position.copy(base);
      group.lookAt(
        base
          .clone()
          .multiplyScalar(2)
          .add(new THREE.Vector3(0, 0.02, 0.1)),
      );
      const ball = new THREE.Mesh(ballGeo, mats.glossy);
      const shine = new THREE.Mesh(shineGeo, shineMat);
      shine.scale.setScalar(0.0085);
      shine.position.set(-0.011, 0.017, 0.019);
      const shine2 = new THREE.Mesh(shineGeo, shineMat);
      shine2.scale.setScalar(0.004);
      shine2.position.set(0.012, -0.012, 0.019);
      shine.add(shine2);
      shine2.position.set(0.023 / 0.0085, -0.029 / 0.0085, 0);
      shine2.scale.setScalar(0.45);
      group.add(ball, shine);
      const tx = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), centre).normalize();
      const ty = new THREE.Vector3().crossVectors(centre, tx).normalize();
      this.eyes.push({ group, ball, shine, base, tx, ty });
      this.head.add(group);
    }

    // small props carried in the left paw
    const bb = new Builder(5);
    bb.add(
      blob([0.035, 0.13, 0.035], 0, (v) => {
        if (v.y > 0) {
          v.x *= 0.45;
          v.z *= 0.45;
        }
      }),
      {
        m: mat4(0, 0.06, 0.03, 0, 1, 0.5),
        color: (c) => mix("#d9d59a", "#a9c864", smoothstep(-0.05, 0.15, c.y)),
      },
    );
    this.bamboo = mesh(bb.build());
    const cb = new Builder(6);
    cb.add(new THREE.CylinderGeometry(0.06, 0.045, 0.07, 7, 1, true), {
      m: mat4(0, 0, 0.05),
      color: "#8a6a48",
    });
    cb.add(new THREE.CylinderGeometry(0.05, 0.05, 0.01, 7), {
      m: mat4(0, 0.012, 0.05),
      color: "#8fd6dc",
    });
    this.cup = mesh(cb.build(), mats.matteDouble);
    this.pawL.add(this.bamboo, this.cup);
    this.bamboo.visible = false;
    this.cup.visible = false;

    this.cur = this.basePose("stand", 1);
    this.root.scale.setScalar(0.9);
    void V;
  }

  private basePose(posture: Twin["posture"], side: number): Pose {
    if (posture === "sit") {
      return {
        hipY: 0.03,
        pitch: -0.1,
        roll: 0,
        legLX: -1.42,
        legLO: 0.46,
        legRX: -1.42,
        legRO: 0.46,
        armLX: -0.55,
        armLO: 0.1,
        armRX: -0.55,
        armRO: 0.1,
        headYaw: 0,
        headPitch: 0.06,
        headRoll: 0,
      };
    }
    if (posture === "curl") {
      return {
        hipY: 0.115,
        pitch: 1.18,
        roll: 0.26 * side,
        legLX: 0.25,
        legLO: 0.6,
        legRX: 0.25,
        legRO: 0.6,
        armLX: -2.5,
        armLO: 0.42,
        armRX: -2.5,
        armRO: 0.42,
        headYaw: 0.5 * side,
        headPitch: -0.92,
        headRoll: 0.34 * side,
      };
    }
    return {
      hipY: STAND_HIP,
      pitch: 0.04,
      roll: 0,
      legLX: 0,
      legLO: 0.05,
      legRX: 0,
      legRO: 0.05,
      armLX: 0.08,
      armLO: 0.2,
      armRX: 0.08,
      armRO: 0.2,
      headYaw: 0,
      headPitch: 0,
      headRoll: 0,
    };
  }

  private pivotOffset = new THREE.Vector3();
  update(dt: number, time: number, twin: Twin, ctx: RigContext): void {
    const side = this.id === "nori" ? 1 : -1;
    const t = time + this.phase;
    const T = this.basePose(twin.posture, side);
    const standing = twin.posture === "stand";
    const asleep = twin.posture === "curl";
    let hop = 0;
    let quick = 11;
    const dance =
      twin.gesture === "duel" && !ctx.calm ? playBeat(twin.gestureT, this.id === "miso") : null;

    // --- walking and running ------------------------------------------
    const moving = standing ? clamp(twin.speed / 0.45) : 0;
    const run = clamp((twin.speed - 1.3) / 1.1);
    if (moving > 0.01) {
      const ph = twin.stride * (6.6 - run * 1.4);
      const s = Math.sin(ph);
      const amp = (0.5 + run * 0.4) * moving;
      T.legLX = s * amp;
      T.legRX = -s * amp;
      T.armLX = -s * amp * 0.95 + 0.05 - run * 0.2;
      T.armRX = s * amp * 0.95 + 0.05 - run * 0.2;
      T.armLO = 0.24 + run * 0.12;
      T.armRO = 0.24 + run * 0.12;
      T.roll = s * 0.075 * moving;
      T.pitch = 0.07 + run * 0.2;
      hop += (0.5 - 0.5 * Math.cos(ph * 2)) * (0.03 + run * 0.035) * moving;
      T.headRoll = -s * 0.04 * moving;
      quick = 22;
    }

    // --- gestures --------------------------------------------------------
    const gt = twin.gestureT;
    const g = twin.gesture;
    const both = (x: number, o: number) => {
      T.armLX = x;
      T.armRX = x;
      T.armLO = o;
      T.armRO = o;
    };
    switch (g) {
      case "wave":
        T.armLX = -0.25;
        T.armLO = 2.35 + Math.sin(gt * 9) * 0.32;
        T.headRoll = 0.14;
        hop += standing ? Math.abs(Math.sin(gt * 5)) * 0.02 : 0;
        quick = 18;
        break;
      case "hug":
        both(-1.38, -0.12);
        T.pitch += 0.14;
        T.headRoll = 0.12 * side;
        break;
      case "ready":
        both(-0.95, 0.22);
        hop += standing ? Math.abs(Math.sin(gt * 6)) * 0.012 : 0;
        break;
      case "windup":
        both(-0.6, -0.62);
        T.pitch -= 0.12;
        T.hipY -= 0.025;
        break;
      case "throw":
        both(-2.05, -0.3);
        T.pitch += 0.16;
        hop += Math.sin(clamp(gt * 3.2) * Math.PI) * 0.05;
        quick = 26;
        break;
      case "catch":
        both(-1.5, 0.12);
        T.pitch -= 0.04;
        quick = 16;
        break;
      case "hold":
        both(-1.02, -0.62);
        break;
      case "bend":
        both(-0.85, -0.3);
        T.pitch = 0.82;
        T.hipY -= 0.03;
        break;
      case "pluck":
        both(-2.55 + Math.sin(gt * 7) * 0.12, 0.12);
        T.pitch -= 0.08;
        T.hipY += 0.015;
        break;
      case "dig":
        T.pitch = 0.78;
        T.hipY -= 0.05;
        T.armLX = -0.95 + Math.sin(gt * 11) * 0.5;
        T.armRX = -0.95 - Math.sin(gt * 11) * 0.5;
        T.armLO = -0.15;
        T.armRO = -0.15;
        quick = 24;
        break;
      case "show":
        T.armLX = -2.3;
        T.armLO = 0.3;
        T.headRoll = 0.16;
        hop += standing ? Math.abs(Math.sin(gt * 6)) * 0.025 : 0;
        break;
      case "eat":
        both(-1.95, -0.55);
        T.headPitch += 0.16 + Math.sin(gt * 8) * 0.07;
        break;
      case "give":
        T.armLX = -1.45;
        T.armLO = -0.1;
        break;
      case "cup":
        T.armLX = -1.5;
        T.armLO = 0.05;
        break;
      case "warm":
        both(-1.28 + Math.sin(gt * 5) * 0.05, 0.1);
        T.pitch += 0.08;
        break;
      case "cheer":
        both(-0.3, 2.45 + Math.sin(gt * 8) * 0.15);
        hop += standing ? Math.abs(Math.sin(gt * 7)) * 0.075 : 0.012 * Math.sin(gt * 9);
        quick = 18;
        break;
      case "stretch":
        both(-0.4, clamp(gt * 1.4) * 2.5);
        T.pitch -= 0.14;
        T.headPitch -= 0.25;
        quick = 6;
        break;
      case "tag":
        T.armLX = -1.55;
        T.armLO = -0.1;
        T.pitch += 0.22;
        quick = 24;
        break;
      case "point":
        T.armLX = -1.5;
        T.armLO = 0.12;
        break;
      case "startle":
        both(-0.5, 1.15);
        hop += Math.sin(clamp(gt * 2.6) * Math.PI) * 0.09;
        T.pitch -= 0.12;
        quick = 26;
        break;
      case "giggle":
        both(-0.75, -0.3);
        hop += standing ? Math.abs(Math.sin(gt * 13)) * 0.014 : 0;
        T.pitch += 0.1 + Math.sin(gt * 13) * 0.03;
        T.headRoll = 0.16 * side;
        break;
      case "stir":
        T.headPitch += 0.42;
        T.headYaw *= 0.3;
        T.armLX += 0.4;
        break;
      default:
        break;
    }
    if (twin.carry !== "none" && twin.carry !== "stick" && g === "none") {
      T.armLX = -1.0;
      T.armLO = -0.1;
    }

    // --- personal reactions to a tap ---------------------------------
    let lookViewer = false;
    if (twin.reaction === "shy") {
      T.armLX = -0.3;
      T.armLO = 1.5 + Math.sin(twin.reactionT * 10) * 0.25;
      T.headRoll = 0.24;
      T.pitch += 0.05;
      lookViewer = true;
    } else if (twin.reaction === "hop") {
      both(-0.3, 2.3);
      hop += standing ? Math.abs(Math.sin(twin.reactionT * 8)) * 0.11 : 0.02;
      T.headRoll = Math.sin(twin.reactionT * 8) * 0.15;
      lookViewer = true;
      quick = 20;
    } else if (twin.reaction === "sleepy") {
      T.headPitch += 0.4 * Math.sin(clamp(twin.reactionT / 1.8) * Math.PI);
    }

    // --- snuggling lean ----------------------------------------------
    if (twin.lean !== 0) {
      T.roll += twin.lean * 0.22;
      T.headRoll += twin.lean * 0.3;
    }

    // --- where the head looks ----------------------------------------
    if (!asleep) {
      let target: THREE.Vector3 | null = null;
      const mode = lookViewer ? "viewer" : twin.look;
      if (mode === "brother") target = ctx.brotherHead;
      else if (mode === "viewer") target = ctx.camera;
      else if (mode === "orange") target = ctx.orange;
      else if (mode === "point") target = lookTmp.set(twin.lookX, twin.lookY, twin.lookZ);
      if (target) {
        const dx = target.x - this.headWorld.x;
        const dy = target.y - this.headWorld.y;
        const dz = target.z - this.headWorld.z;
        const yaw = angleDiff(twin.heading, Math.atan2(dx, dz));
        const elev = Math.atan2(dy, Math.hypot(dx, dz));
        T.headYaw += clamp(yaw, -1.15, 1.15);
        T.headPitch += clamp(-elev, -0.6, 0.55) - T.pitch * 0.75;
        this.glance = clamp((yaw - clamp(yaw, -1.15, 1.15)) / 0.6, -1, 1);
      } else {
        // idle glances
        this.glanceAt -= dt;
        if (this.glanceAt < 0) {
          this.glanceAt = 1.4 + this.rand() * 3;
          this.glance = (this.rand() - 0.5) * 1.6;
        }
        T.headYaw += this.glance * 0.22 * (1 - moving);
        T.headPitch -= T.pitch * 0.75;
      }
      // little head tilts
      this.tiltAt -= dt;
      if (this.tiltAt < 0) {
        this.tiltAt = 3.5 + this.rand() * 5;
        this.tilt = (this.rand() - 0.5) * 0.4;
      }
      T.headRoll += this.tilt * (1 - moving * 0.6) + Math.sin(t * 0.7) * 0.02;
    }

    // --- breathing and sway -------------------------------------------
    const breath = Math.sin(t * (asleep ? 1.25 : 2.1));
    const calmK = ctx.calm ? 0.5 : 1;
    T.roll += Math.sin(t * 0.83) * 0.014 * (1 - moving) * calmK;

    // A buoyant shoulder and a counter-rotated head keep the nose clear.
    // Hind feet and forearms move in opposite pairs. Each paw sweeps out
    // before pulling back under the surface.
    const wet = ctx.swim,
      phase = ctx.phase;
    if (wet > 0) {
      const mix = (a: number, b: number) => a + (b - a) * wet;
      const big = twin.gesture === "splash";
      const stroke = big ? Math.sin(twin.gestureT * 15) : Math.sin(phase);
      const dive = twin.dive,
        tilt = 1.09 + 0.52 * dive + 0.043 * Math.cos(phase * 2);
      T.hipY = mix(T.hipY, -0.012 - 0.51 * dive + 0.024 * Math.sin(phase * 2));
      T.pitch = mix(T.pitch, tilt);
      T.roll = mix(T.roll, 0.105 * Math.sin(phase));
      T.headPitch = mix(T.headPitch, -tilt - 0.072 + 0.69 * dive + 0.055 * Math.sin(phase));
      T.headYaw = mix(T.headYaw, Math.min(0.74, Math.max(-0.74, T.headYaw)) * (1 - dive));
      T.armLX = mix(
        T.armLX,
        big ? -2.95 + 0.74 * stroke : -2.15 - 0.74 * dive + (0.91 - 0.38 * dive) * stroke,
      );
      T.armRX = mix(
        T.armRX,
        big ? -2.95 + 0.74 * stroke : -2.15 - 0.74 * dive - (0.91 - 0.38 * dive) * stroke,
      );
      T.armLO = mix(T.armLO, 0.61 + 0.49 * Math.cos(phase));
      T.armRO = mix(T.armRO, 0.61 - 0.49 * Math.cos(phase));
      T.legLX = mix(T.legLX, 0.45 - 0.5 * Math.sin(phase));
      T.legRX = mix(T.legRX, 0.45 + 0.5 * Math.sin(phase));
      T.legLO = mix(T.legLO, 0.27 + 0.06 * Math.sin(phase));
      T.legRO = mix(T.legRO, 0.27 - 0.06 * Math.sin(phase));
      quick = 18;
      hop *= 1 - wet;
    }
    this.lip.visible = ctx.speaking && !asleep;
    this.lip.scale.set(
      0.028,
      0.005 + 0.017 * (1 + Math.sin(time * (this.id === "nori" ? 21 : 26))) * 0.5,
      0.009,
    );
    if (g === "pluckStick" || twin.carry === "stick") {
      const miso = this.id === "miso";
      let x = -1.21 + 0.09 * Math.sin(twin.stride * 6),
        out = 0.37;
      if (g === "pluckStick") {
        const bend = smoothstep(0.29, 0.82, gt),
          pull = smoothstep(0.94, 1.23, gt);
        x = -1.61 + 0.29 * bend - 0.46 * pull;
        out = 0.055 + 0.26 * pull;
        T.pitch = 0.055 * (1 - pull) - 0.165 * pull;
        T.headRoll = side * 0.11;
        hop += Math.sin(Math.PI * pull) * 0.054;
      } else if (g === "lower") {
        const bow = smoothstep(0, 0.48, gt);
        T.pitch = 0.39 * bow;
        T.headPitch += bow * 0.18;
        x = -1.27 + 0.52 * bow;
        out = 0.24;
      } else if (g === "duel") {
        const { reach, wind, leads, skip } = playBeat(gt, miso);
        const bounce = Math.sin(gt * 4 + (miso ? 0 : 1)) * 0.5 + 0.5;
        T.pitch = -0.06 - 0.1 * wind + reach * (leads ? 0.16 : 0.095);
        T.roll = side * (0.04 - 0.09 * wind + 0.056 * skip);
        T.hipY -= 0.024 * (wind + bounce);
        T.legLX += 0.16 * skip;
        T.legRX -= 0.2 * skip;
        T.headRoll += side * 0.115 * (1 - reach);
        x = -1.17 - 0.28 * reach - 0.84 * wind - 0.11 * bounce;
        out = 0.23 + 0.24 * wind - 0.14 * reach;
        hop += 0.081 * skip + 0.019 * bounce;
        if (miso) {
          T.armRX = -0.55 + 0.71 * reach;
          T.armRO = 0.77 + 0.23 * wind;
        } else {
          T.armLX = -0.47 + 0.68 * reach;
          T.armLO = 0.69 + 0.23 * wind;
        }
        if (dance) {
          const { tuck, compress, arc, breath, watch, move } = dance;
          const spin = move === "spin" || move === "leap";
          T.hipY -= compress * 0.093 + 0.054 * watch;
          T.headPitch += 0.36 * tuck - 0.19 * watch;
          T.headYaw *= 1 - breath;
          T.pitch += compress * 0.26 + 0.13 * watch + 0.21 * tuck;
          T.legLX -= 0.93 * tuck + arc * (miso ? 0.22 : 0.59);
          T.legRX -= 0.93 * tuck + arc * (miso ? 0.58 : 0.24);
          T.legLO += 0.21 * arc;
          T.legRO += 0.2 * arc;
          x -= tuck * 0.32;
          out += 0.59 * breath;
          if (miso) {
            T.armRO += 0.88 * breath;
            T.armRX -= 0.8 * arc + 0.56 * watch;
          } else {
            T.armLO += 0.88 * breath;
            T.armLX -= 0.8 * arc + 0.56 * watch;
          }
          if (spin) x += 0.44 * breath;
        }
        quick = 26;
      }
      if (miso) {
        T.armLX = x;
        T.armLO = out;
      } else {
        T.armRX = x;
        T.armRO = out;
      }
    }
    if (g === "climb") {
      // Drive opposed paws and feet from the actual rungs, also on the way down.
      const phase = ladderFraction(twin.x, twin.z) * LADDER.steps * Math.PI;
      const high = Math.sin(phase + 0.42);
      quick = 27;
      T.pitch = 0.084;
      T.roll = 0.051 * high;
      T.armLX = -1.81 - 0.61 * high;
      T.armRX = -1.81 + 0.61 * high;
      T.armLO = T.armRO = 0.178;
      T.legLX = -0.37 + 0.48 * high;
      T.legRX = -0.37 - 0.48 * high;
      T.headPitch = -0.245;
      T.headYaw = 0.044 * high;
      T.hipY += 0.022 * Math.cos(phase * 2);
    } else if (g === "join") {
      const pull = Math.sin(gt * 5.15 + (side > 0 ? 0 : Math.PI));
      quick = 16;
      T.armLX = -1.22 - 0.39 * pull;
      T.armRX = -1.22 + 0.39 * pull;
      T.armLO = T.armRO = -0.145;
      T.pitch = 0.184 + 0.048 * pull;
      T.headPitch = 0.17 + 0.046 * pull;
      T.roll = side * 0.035 * pull;
    } else if (g === "horizon") {
      const slowBreath = Math.sin(gt * 1.45 + side * 0.63);
      quick = 5;
      T.armLX = T.armRX = -0.57 + 0.026 * slowBreath;
      T.armLO = T.armRO = 0.068;
      T.pitch = -0.108 + 0.016 * slowBreath;
      T.roll = twin.lean * 0.258;
      T.headRoll = twin.lean * 0.34 + 0.018 * slowBreath;
      T.headPitch = -0.049 + 0.023 * slowBreath;
      T.headYaw = -side * 0.095 * Math.max(0, Math.sin(gt * 0.442 + side * 0.5));
    }
    // --- damp joints toward the pose ----------------------------------
    const c = this.cur;
    for (const k of POSE_KEYS) {
      const slow =
        k === "hipY" || k === "pitch" ? Math.min(quick, 8) : k.startsWith("head") ? 9 : quick;
      c[k] = damp(c[k], T[k], slow, dt);
    }

    this.groundY = Number.isFinite(this.groundY)
      ? damp(this.groundY, ctx.ground, 14, dt)
      : ctx.ground;
    if (Math.abs(this.groundY - ctx.ground) > 1.5) this.groundY = ctx.ground;
    const base = this.groundY + (ctx.surface - this.groundY) * wet;
    this.root.position.set(twin.x, base, twin.z);
    // Rotate about the tucked torso. Root translation keeps the centre of
    // mass on a smooth arc instead of swinging the entire cub about its toes.
    this.root.rotation.set(
      dance?.pitch ?? 0,
      twin.heading + (dance?.yaw ?? 0),
      dance?.bank ?? 0,
      "YXZ",
    );
    if (dance?.move) {
      const pivot = 0.68;
      this.pivotOffset.set(0, pivot, 0).applyQuaternion(this.root.quaternion);
      this.root.position.sub(this.pivotOffset);
      this.root.position.y += pivot + dance.lift;
      this.root.position.x -= side * (0.19 * dance.arc + 0.12 * dance.breath);
      this.root.position.z += side * 0.11 * dance.breath;
    }
    this.pelvis.position.y = c.hipY + hop;
    this.pelvis.rotation.set(c.pitch, 0, c.roll);
    const b = 1 + breath * (asleep ? 0.028 : 0.016);
    this.torso.scale.set(b, 1, b);
    this.chest.position.y = 0.4 + breath * 0.004;
    this.legL.rotation.set(c.legLX, 0, c.legLO);
    this.legR.rotation.set(c.legRX, 0, -c.legRO);
    if (moving > 0.01) {
      const ph = twin.stride * (6.6 - run * 1.4);
      this.legL.position.y = 0.055 + Math.max(0, Math.cos(ph)) * 0.04 * moving;
      this.legR.position.y = 0.055 + Math.max(0, -Math.cos(ph)) * 0.04 * moving;
    } else {
      this.legL.position.y = 0.055;
      this.legR.position.y = 0.055;
    }
    this.armL.rotation.set(c.armLX, 0, c.armLO);
    this.armR.rotation.set(c.armRX, 0, -c.armRO);
    this.head.rotation.order = wet > 0.33 ? "XYZ" : "YXZ";
    this.head.rotation.set(c.headPitch, c.headYaw, c.headRoll);

    // --- blinking, eyes, ears -----------------------------------------
    this.blinkAt -= dt;
    if (this.blinkAt < 0) {
      this.blinkAt = 2.2 + this.rand() * 3.6;
      this.blink = 1;
      if (this.rand() < 0.2) this.blinkAt = 0.28;
    }
    this.blink = Math.max(0, this.blink - dt * 7.5);
    const closed =
      asleep && twin.reaction !== "sleepy" && g !== "stir" ? 1 : Math.sin(this.blink * Math.PI);
    const squint = g === "giggle" || g === "cheer" || twin.reaction === "hop" ? 0.35 : 0;
    const open = clamp(1 - Math.max(closed, squint, smoothstep(0.05, 0.52, twin.dive)));
    for (const e of this.eyes) {
      e.ball.scale.y = 0.1 + 0.9 * open;
      e.shine.visible = open > 0.45;
      const gx = clamp(this.glance, -1, 1) * 0.011;
      e.group.position
        .copy(e.base)
        .addScaledVector(e.tx, gx)
        .addScaledVector(e.ty, -0.004 * (1 - open));
    }
    this.twitchAt -= dt;
    if (this.twitchAt < 0) {
      this.twitchAt = 2.5 + this.rand() * 5.5;
      this.twitchEar = this.rand() < 0.5 ? 0 : 1;
      this.twitchT = 0;
    }
    this.twitchT += dt;
    const tw =
      this.twitchT < 0.36 ? Math.sin(this.twitchT * 35) * (1 - this.twitchT / 0.36) * 0.3 : 0;
    this.ears.forEach((ear, i) => {
      const s = i === 0 ? 1 : -1;
      ear.rotation.z =
        -s * 0.5 + (i === this.twitchEar ? tw * s : 0) + (g === "startle" ? -s * 0.15 : 0);
      ear.rotation.x = -0.1 + hop * 1.5;
    });

    this.bamboo.visible = twin.carry === "bamboo";
    this.cup.visible = twin.carry === "cup";

    this.root.updateMatrixWorld(true);
    this.head.getWorldPosition(this.headWorld);
    this.pawL.getWorldPosition(this.pawLWorld);
    this.pawR.getWorldPosition(this.pawRWorld);
    this.chest.getWorldPosition(this.centreWorld);
  }

  dispose(): void {
    for (const g of new Set(this.geos)) g.dispose();
    for (const m of this.ownMats) m.dispose();
  }
}

const lookTmp = new THREE.Vector3();
