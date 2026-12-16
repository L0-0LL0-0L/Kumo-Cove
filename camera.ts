// Extra framing is temporary. Keep the ordinary follow distance for quiet moments at camp.
/** A damped camera that keeps both brothers framed, with drag-to-orbit, zoom, reset and an island overview. */
import * as THREE from "three";

import { clamp, damp, dampAngle } from "./mathx";
import { heightAt } from "./world";

const DEFAULT_EL = 0.135;
const PANDA_HEIGHT = 1.08;

export class CameraRig {
  readonly camera = new THREE.PerspectiveCamera(34, 1, 0.1, 2400);
  readonly target = new THREE.Vector3(0, 1.4, 0);
  overview = false;
  swimming = 0;
  acrobatics = 0;
  climb = 0;
  horizon = 0;
  birds = 0;
  hike = 0;
  inspect = 0;
  private az = 0;
  private el = DEFAULT_EL;
  private zoom = 1;
  private userAz = 0;
  private userEl = 0;
  private dist = 5;
  private aspect = 1.6;
  private first = true;
  private over = 0;
  /** A preferred viewing direction for places with one open side, such as the tent. */
  hintAz: number | null = null;
  private hint = 0;
  /** Screen space covered by open panels, so the brothers are framed in what is left. */
  insetRight = 0;
  insetBottom = 0;
  private curRight = 0;
  private curBottom = 0;
  private width = 1;
  private height = 1;
  private hintAngle = 0;

  private get baseAz(): number {
    return this.aspect < 0.85 ? 0.1 : -0.13;
  }

  resize(w: number, h: number): void {
    this.width = w;
    this.height = h;
    this.aspect = w / Math.max(1, h);
    this.camera.aspect = this.aspect;
    this.camera.fov = this.aspect < 0.85 ? 44 : this.aspect < 1.25 ? 38 : 34;
    this.camera.updateProjectionMatrix();
  }

  orbit(dx: number, dy: number): void {
    this.userAz -= dx * 0.0055;
    this.userEl = clamp(this.userEl + dy * 0.004, 0.02 - DEFAULT_EL, 1.3 - DEFAULT_EL);
  }

  zoomBy(factor: number): void {
    this.zoom = clamp(this.zoom * factor, 0.5, 7);
  }

  reset(): void {
    this.userAz = 0;
    this.userEl = 0;
    this.zoom = 1;
    this.overview = false;
  }

  update(dt: number, mid: THREE.Vector3, separation: number, calm: boolean, time: number): void {
    const half = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const fitH =
      (PANDA_HEIGHT *
        (1 +
          0.32 * this.acrobatics +
          1.156 * this.climb -
          0.102 * this.horizon +
          0.17 * this.birds +
          0.39 * this.hike -
          0.053 * this.inspect)) /
      ((0.345 + 0.088 * this.swimming) * 2 * half);
    const fitW = (separation * 0.9 + 0.8) / (0.9 * 2 * half * this.aspect);
    const wantDist =
      Math.max(fitH, fitW * (1 + (this.aspect < 0.85 ? 0.25 : 0.05) * this.swimming)) * this.zoom;
    const portrait = this.aspect < 0.85;
    const wantTarget = tmp.set(
      mid.x,
      mid.y +
        0.39 * this.acrobatics +
        0.965 * this.climb -
        0.058 * this.horizon +
        (portrait ? 0.86 : 0.74) -
        this.swimming * 0.48 +
        this.inspect * 0.103,
      mid.z,
    );
    this.over = damp(this.over, this.overview ? 1 : 0, calm ? 30 : 2.2, dt);
    const o = this.over;
    if (this.hintAz !== null) this.hintAngle = this.hintAz;
    this.hint = this.first
      ? this.hintAz !== null
        ? 1
        : 0
      : damp(this.hint, this.hintAz !== null ? 1 : 0, calm ? 30 : 1.6, dt);
    const base = this.baseAz + (this.hintAngle - this.baseAz) * this.hint;
    const azWant = base + this.userAz + o * 0.55;
    const elWant = clamp(
      DEFAULT_EL +
        this.userEl +
        this.swimming * 0.12 +
        0.13 * this.climb -
        0.013 * this.horizon +
        this.birds * 0.213 +
        this.hike * 0.615 +
        this.inspect * 0.092 +
        o * 0.42,
      0.02,
      1.35,
    );
    const distWant = wantDist * (1 - o) + 74 * this.zoom * o;
    wantTarget.lerp(OVERVIEW_TARGET, o);

    if (this.first || calm) {
      const k = this.first ? 1 : 1 - Math.exp(-8 * dt);
      this.target.lerp(wantTarget, k);
      this.az = this.first ? azWant : dampAngle(this.az, azWant, 10, dt);
      this.el = this.first ? elWant : damp(this.el, elWant, 10, dt);
      this.dist = this.first ? distWant : damp(this.dist, distWant, 8, dt);
      this.first = false;
    } else {
      this.target.x = damp(this.target.x, wantTarget.x, 2.4, dt);
      this.target.y = damp(this.target.y, wantTarget.y, 2.0, dt);
      this.target.z = damp(this.target.z, wantTarget.z, 2.4, dt);
      this.az = dampAngle(this.az, azWant, 7, dt);
      this.el = damp(this.el, elWant, 7, dt);
      this.dist = damp(this.dist, distWant, 2.6, dt);
    }
    const drift = calm ? 0 : Math.sin(time * 0.23) * 0.012;
    const ce = Math.cos(this.el);
    const cam = this.camera;
    cam.position.set(
      this.target.x + Math.sin(this.az + drift) * ce * this.dist,
      this.target.y + Math.sin(this.el) * this.dist,
      this.target.z + Math.cos(this.az + drift) * ce * this.dist,
    );
    const floor = Math.max(heightAt(cam.position.x, cam.position.z), 0.3) + 0.4;
    if (cam.position.y < floor) cam.position.y = floor;
    cam.lookAt(this.target);
    this.curRight = damp(this.curRight, this.insetRight, calm ? 40 : 5, dt);
    this.curBottom = damp(this.curBottom, this.insetBottom, calm ? 40 : 5, dt);
    if (this.curRight > 0.5 || this.curBottom > 0.5) {
      cam.setViewOffset(
        this.width,
        this.height,
        this.curRight / 2,
        this.curBottom / 2,
        this.width,
        this.height,
      );
    } else if (cam.view?.enabled) {
      cam.clearViewOffset();
    }
  }

  get distance(): number {
    return this.dist;
  }
}

const tmp = new THREE.Vector3();
const OVERVIEW_TARGET = new THREE.Vector3(-6, 2, -9);
