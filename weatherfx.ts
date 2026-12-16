// Visual rain follows the simulated storm and winds down as the sky clears.
/** Rain: angled translucent streaks around the camera and little splashes, none of it under the sailcloth. */
import * as THREE from "three";

import { makeRng } from "./mathx";
import { heightAt, sheltered } from "./world";

const BOX = new THREE.Vector3(24, 13, 24);

export class Rain {
  readonly group = new THREE.Group();
  private streaks: THREE.InstancedMesh;
  private splashes: THREE.InstancedMesh;
  private seeds: Float32Array;
  private splash: { x: number; y: number; z: number; t: number; life: number }[] = [];
  private mat: THREE.MeshBasicMaterial;
  private splashMat: THREE.MeshBasicMaterial;
  private rand = makeRng(555);
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private v = new THREE.Vector3();
  private p = new THREE.Vector3();
  private s = new THREE.Vector3();
  private centre = new THREE.Vector3();
  private fall = 0;

  constructor(readonly count: number) {
    const geo = new THREE.CylinderGeometry(0.0045, 0.0045, 0.7, 3, 1, true);
    this.mat = new THREE.MeshBasicMaterial({
      color: "#dcefff",
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.streaks = new THREE.InstancedMesh(geo, this.mat, count);
    this.streaks.frustumCulled = false;
    this.streaks.renderOrder = 6;
    this.seeds = new Float32Array(count * 3);
    for (let i = 0; i < count * 3; i++) this.seeds[i] = this.rand();
    const ring = new THREE.RingGeometry(0.55, 1, 7);
    ring.rotateX(-Math.PI / 2);
    this.splashMat = new THREE.MeshBasicMaterial({
      color: "#f2fbff",
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.splashes = new THREE.InstancedMesh(ring, this.splashMat, 90);
    this.splashes.frustumCulled = false;
    this.splashes.renderOrder = 5;
    for (let i = 0; i < 90; i++)
      this.splash.push({ x: 0, y: -99, z: 0, t: this.rand(), life: 0.3 + this.rand() * 0.25 });
    this.group.add(this.streaks, this.splashes);
    this.group.visible = false;
  }

  update(
    dt: number,
    rain: number,
    wind: number,
    windDir: THREE.Vector2,
    camera: THREE.Camera,
    focus: THREE.Vector3,
    tide: number,
  ): void {
    this.group.visible = rain > 0.02;
    if (!this.group.visible) return;
    this.mat.opacity = 0.2 + rain * 0.32;
    this.splashMat.opacity = rain * 0.55;
    const active = Math.floor(this.count * Math.min(1, rain * 1.15));
    this.streaks.count = active;
    this.fall += dt;
    this.v.set(windDir.x * (1.5 + wind * 6), -15, windDir.y * (1.5 + wind * 6));
    this.q.setFromUnitVectors(UP, this.p.copy(this.v).normalize().negate());
    camera.getWorldDirection(this.centre).multiplyScalar(7).add(camera.position);
    this.centre.y = Math.max(this.centre.y, focus.y + 3);
    const wrap = (value: number, size: number) => ((value % size) + size) % size;
    for (let i = 0; i < active; i++) {
      const sx = this.seeds[i * 3]!;
      const sy = this.seeds[i * 3 + 1]!;
      const sz = this.seeds[i * 3 + 2]!;
      const speed = 0.85 + sy * 0.3;
      const x =
        this.centre.x -
        BOX.x / 2 +
        wrap(sx * BOX.x + this.v.x * this.fall * speed - this.centre.x, BOX.x);
      const y =
        this.centre.y -
        BOX.y / 2 +
        wrap(sy * BOX.y + this.v.y * this.fall * speed - this.centre.y, BOX.y);
      const z =
        this.centre.z -
        BOX.z / 2 +
        wrap(sz * BOX.z + this.v.z * this.fall * speed - this.centre.z, BOX.z);
      const dry =
        (sheltered(x, z) && y < 3.4) ||
        this.p.set(x, y, z).distanceToSquared(camera.position) < 2.2;
      this.s.set(1, dry ? 0 : 0.7 + sx * 0.7, 1);
      this.m.compose(this.p.set(x, y, z), this.q, this.s);
      this.streaks.setMatrixAt(i, this.m);
    }
    this.streaks.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < this.splash.length; i++) {
      const sp = this.splash[i]!;
      sp.t += dt / sp.life;
      if (sp.t >= 1) {
        sp.t = 0;
        const a = this.rand() * Math.PI * 2;
        const d = Math.sqrt(this.rand()) * 9;
        sp.x = focus.x + Math.cos(a) * d;
        sp.z = focus.z + Math.sin(a) * d;
        sp.y =
          sheltered(sp.x, sp.z) || this.rand() > rain
            ? -99
            : Math.max(heightAt(sp.x, sp.z), tide) + 0.025;
      }
      const size = 0.03 + sp.t * 0.13;
      this.s.set(size, 1, size);
      this.m.compose(this.p.set(sp.x, sp.y, sp.z), IDENTITY, this.s);
      this.splashes.setMatrixAt(i, this.m);
    }
    this.splashes.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.streaks.geometry.dispose();
    this.splashes.geometry.dispose();
    this.mat.dispose();
    this.splashMat.dispose();
  }
}

const UP = new THREE.Vector3(0, 1, 0);
const IDENTITY = new THREE.Quaternion();
