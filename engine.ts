// Camera hints and sound cues read the same simulation frame as the animated rigs.
/** The Three.js renderer for Bellwake Island. It draws the simulation; it never decides anything. */
import * as THREE from "three";

import { angleDiff, clamp, damp, smoothstep } from "./mathx";
import type { Simulation } from "./sim";
import { waterTrails } from "./spray";
import {
  YARD,
  TREE_AZ,
  treeDepth,
  inLagoon,
  seaSurface,
  TENT_FRONT,
  heightAt,
  sheltered,
  WRECK_LOOKOUT,
} from "./world";

import type { Ambience } from "./audio";
import { createSongbirds } from "./songbirds";
import { createTreasure } from "./treasure";
import { createShipyard } from "./shipyard";
import { createTreehouse } from "./treehouse";
import { createCaptains } from "./captains";
import { CameraRig } from "./camera";
import { createProjects } from "./garden";
import { createCamp, type Camp } from "./camp";
import { createCritters, type Critters } from "./actors";
import { createSeaLife, type SeaLife } from "./sealife";
import { buildFlora, createContactShadows, createGrass, type FloraBuilders } from "./flora";
import { Builder, blob, mat4 } from "./geo";
import { createMaterials, tideUniform, wind, type Materials } from "./materials";
import { PandaRig } from "./cub";
import { Sky, createFarIslets, makePalette, paletteAt } from "./sky";
import { createSea, createTerrain, type Sea } from "./coast";
import { Rain } from "./weatherfx";

export type Quality = "auto" | "high" | "low";

export interface EngineOptions {
  container: HTMLElement;
  sim: Simulation;
  ambience: Ambience;
  quality: Quality;
  reducedMotion: boolean;
}

const ORANGE_R = 0.085;

export class Engine {
  readonly rig = new CameraRig();
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private wakes = waterTrails(this.scene);
  private nextSplash = 0;
  private sim: Simulation;
  private ambience: Ambience;
  private container: HTMLElement;
  private canvas: HTMLCanvasElement;
  private mats: Materials;
  private sky = new Sky();
  private sea: Sea;
  private camp: Camp;
  private songbirds: ReturnType<typeof createSongbirds>;
  private treasure: ReturnType<typeof createTreasure>;
  private yard: ReturnType<typeof createShipyard>;
  private tree: ReturnType<typeof createTreehouse>;
  private captains: ReturnType<typeof createCaptains>;
  private projects: ReturnType<typeof createProjects>;
  private critters: Critters;
  private sealife: SeaLife;
  private rain: Rain;
  private pandas: { nori: PandaRig; miso: PandaRig };
  private orange: THREE.Mesh;
  private blobs: THREE.Mesh[] = [];
  private sun = new THREE.DirectionalLight("#ffffff", 2.5);
  private hemi = new THREE.HemisphereLight("#ffffff", "#ffffff", 1);
  private fog = new THREE.FogExp2("#cfeaf0", 0.007);
  private pal = makePalette();
  private time = 0;
  private visHour: number;
  private tide: number;
  private calm: boolean;
  private quality: Quality;
  private pixelRatio = 1;
  private maxRatio = 1;
  private frameAvg = 16;
  private frames = 0;
  private goodWindows = 0;
  private shadowTier = 2;
  private shadowHalf = 0;
  private ready = false;
  private disposables: { dispose(): void }[] = [];
  private cleanup: (() => void)[] = [];
  private airStart = new THREE.Vector3();
  private wasAir = false;
  private orangeTarget = new THREE.Vector3();
  private mid = new THREE.Vector3();
  private lightDir = new THREE.Vector3(0, 1, 0);
  private windDir = wind.uWindDir.value;
  private ray = new THREE.Raycaster();
  private sphere = new THREE.Sphere();
  private hit = new THREE.Vector3();

  static supported(): boolean {
    try {
      const c = document.createElement("canvas");
      return !!c.getContext("webgl2");
    } catch {
      return false;
    }
  }

  constructor(opts: EngineOptions) {
    this.sim = opts.sim;
    this.ambience = opts.ambience;
    this.container = opts.container;
    this.calm = opts.reducedMotion;
    this.quality = opts.quality;
    this.visHour = this.sim.hour;
    this.tide = this.sim.tide;

    const coarse = window.matchMedia("(pointer: coarse)").matches;
    this.renderer = new THREE.WebGLRenderer({
      antialias: !coarse,
      powerPreference: "high-performance",
    });
    this.canvas = this.renderer.domElement;
    this.maxRatio = Math.min(
      window.devicePixelRatio || 1,
      opts.quality === "low" ? 1 : coarse ? 1.6 : 2,
    );
    this.pixelRatio = opts.quality === "high" ? this.maxRatio : Math.min(this.maxRatio, 1.5);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 0.86;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.canvas.className = "island-canvas";
    this.canvas.tabIndex = 0;
    this.canvas.setAttribute("role", "img");
    this.canvas.setAttribute(
      "aria-label",
      "Kumo Cove on Bellwake Island. Two panda cub brothers, Nori and Miso, at their beach camp. Drag to look around, scroll or pinch to zoom, tap a brother to say hello, tap the hanging bell twice to call them together. Press T to visit their treehouse or climb down. Press R to look for ship parts.",
    );
    opts.container.appendChild(this.canvas);

    this.scene.fog = this.fog;
    this.mats = createMaterials();
    this.disposables.push(this.mats, this.sky);

    // lights
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.035;
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 160;
    this.scene.add(this.sun, this.sun.target, this.hemi);

    // world
    const terrain = createTerrain(this.mats.terrain);
    this.scene.add(terrain);
    this.disposables.push(terrain.geometry);

    const builders: FloraBuilders = { solid: new Builder(1), windy: new Builder(2), shades: [] };
    buildFlora(builders);
    this.camp = createCamp(builders, this.mats);
    this.scene.add(this.camp.group);
    this.disposables.push(this.camp);
    this.projects = createProjects(this.mats);
    this.scene.add(this.projects.group);
    this.disposables.push(this.projects);

    const solidGeo = builders.solid.build();
    const solid = new THREE.Mesh(solidGeo, this.mats.matte);
    solid.castShadow = true;
    solid.receiveShadow = true;
    const windyGeo = builders.windy.build();
    const windy = new THREE.Mesh(windyGeo, this.mats.windy);
    windy.castShadow = true;
    windy.receiveShadow = true;
    windy.customDepthMaterial = this.mats.windyDepth;
    windy.frustumCulled = false;
    this.scene.add(solid, windy);
    this.disposables.push(solidGeo, windyGeo);

    const grass = createGrass(this.mats.windy);
    this.scene.add(grass);
    this.disposables.push(grass.geometry, grass);

    const shades = createContactShadows(builders.shades);
    this.scene.add(shades.mesh);
    this.disposables.push(shades, shades.mesh);
    this.songbirds = createSongbirds(this.mats, shades.mesh);
    this.captains = createCaptains(this.mats);
    this.yard = createShipyard(this.mats);
    this.scene.add(this.yard.group);
    this.disposables.push(this.yard);
    this.tree = createTreehouse(this.mats);
    this.scene.add(this.tree.group);
    this.disposables.push(this.tree);
    this.scene.add(this.songbirds.group, this.captains.group);
    this.disposables.push(this.songbirds, this.captains);
    for (let i = 0; i < 2; i++) {
      const m = new THREE.Mesh(shades.mesh.geometry, shades.mesh.material);
      m.renderOrder = 1;
      this.blobs.push(m);
      this.scene.add(m);
    }

    const far = createFarIslets(this.mats.matte);
    this.scene.add(far);
    this.disposables.push(far.geometry);

    this.sea = createSea();
    this.scene.add(this.sea.mesh);
    this.disposables.push(this.sea);
    this.scene.add(this.sky.group);

    this.critters = createCritters(this.mats);
    this.scene.add(this.critters.group);
    this.disposables.push(this.critters);

    this.sealife = createSeaLife();
    this.scene.add(this.sealife.group);
    this.disposables.push(this.sealife);

    this.rain = new Rain(opts.reducedMotion || coarse ? 600 : 1300);
    this.scene.add(this.rain.group);
    this.disposables.push(this.rain);

    this.pandas = { nori: new PandaRig("nori", this.mats), miso: new PandaRig("miso", this.mats) };
    this.scene.add(this.pandas.nori.root, this.pandas.miso.root);
    this.disposables.push(this.pandas.nori, this.pandas.miso);
    this.treasure = createTreasure(this.mats, this.pandas.nori, this.pandas.miso);
    this.scene.add(this.treasure.group);
    this.disposables.push(this.treasure);

    const ob = new Builder(12);
    ob.add(
      blob([ORANGE_R, ORANGE_R * 0.9, ORANGE_R], 1, (v) => {
        if (v.x > 0.05 && v.y < 0) v.x -= 0.012; // the side that has gone a little soft
      }),
      { color: (p) => new THREE.Color(p.y > 0.03 ? "#ffa33a" : "#f58a22"), jitter: 0.05 },
    );
    ob.add(blob([0.018, 0.012, 0.018], 0), { m: mat4(0, ORANGE_R * 0.88, 0), color: "#5f8f3a" });
    const orangeGeo = ob.build();
    this.orange = new THREE.Mesh(orangeGeo, this.mats.matte);
    this.orange.castShadow = true;
    this.scene.add(this.orange);
    this.disposables.push(orangeGeo);

    this.bindInput();
    this.resize();
    const ro = new ResizeObserver(() => this.resize());
    ro.observe(opts.container);
    this.cleanup.push(() => ro.disconnect());
    const lost = (e: Event) => e.preventDefault();
    this.canvas.addEventListener("webglcontextlost", lost);
    this.cleanup.push(() => this.canvas.removeEventListener("webglcontextlost", lost));
  }

  setReducedMotion(on: boolean): void {
    this.calm = on;
  }

  resize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h, false);
    this.rig.resize(w, h);
    if (this.ready) this.renderer.render(this.scene, this.rig.camera);
  }

  // --- input ------------------------------------------------------------
  private bindInput(): void {
    const el = this.canvas;
    const pointers = new Map<number, { x: number; y: number }>();
    let moved = 0;
    let pinch = 0;
    let downAt = 0;
    const down = (e: PointerEvent) => {
      el.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) {
        moved = 0;
        downAt = performance.now();
      }
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch = Math.hypot(a!.x - b!.x, a!.y - b!.y);
        moved = 99;
      }
    };
    const move = (e: PointerEvent) => {
      const p = pointers.get(e.pointerId);
      if (!p) {
        if (e.pointerType === "mouse")
          el.style.cursor = this.pick(e.clientX, e.clientY) ? "pointer" : "grab";
        return;
      }
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      if (pointers.size === 1) {
        moved += Math.abs(dx) + Math.abs(dy);
        if (moved > 6) {
          this.rig.orbit(dx, dy);
          el.style.cursor = "grabbing";
        }
      } else if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a!.x - b!.x, a!.y - b!.y);
        if (pinch > 0 && d > 0) this.rig.zoomBy(pinch / d);
        pinch = d;
      }
    };
    const up = (e: PointerEvent) => {
      const had = pointers.delete(e.pointerId);
      if (had && pointers.size === 0 && moved <= 6 && performance.now() - downAt < 600) {
        const what = this.pick(e.clientX, e.clientY);
        if (what === "bell") this.sim.tapBell();
        else if (what) this.sim.poke(what);
      }
      if (pointers.size < 2) pinch = 0;
      el.style.cursor = "grab";
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      this.rig.zoomBy(Math.exp(clamp(e.deltaY, -120, 120) * 0.0016));
    };
    const key = (e: KeyboardEvent) => {
      const step = 28;
      if (e.key === "ArrowLeft") this.rig.orbit(step, 0);
      else if (e.key === "ArrowRight") this.rig.orbit(-step, 0);
      else if (e.key === "ArrowUp") this.rig.orbit(0, step);
      else if (e.key === "ArrowDown") this.rig.orbit(0, -step);
      else if (e.key === "+" || e.key === "=") this.rig.zoomBy(0.88);
      else if (e.key === "-" || e.key === "_") this.rig.zoomBy(1.14);
      else return;
      e.preventDefault();
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("keydown", key);
    el.style.cursor = "grab";
    this.cleanup.push(() => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("keydown", key);
    });
  }

  private pick(clientX: number, clientY: number): "nori" | "miso" | "bell" | null {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - r.left) / r.width) * 2 - 1,
      -((clientY - r.top) / r.height) * 2 + 1,
    );
    this.ray.setFromCamera(ndc, this.rig.camera);
    let best: "nori" | "miso" | "bell" | null = null;
    let bestD = Infinity;
    const test = (name: "nori" | "miso" | "bell", centre: THREE.Vector3, radius: number) => {
      this.sphere.set(centre, radius);
      const p = this.ray.ray.intersectSphere(this.sphere, this.hit);
      if (!p) return;
      const d = p.distanceTo(this.rig.camera.position);
      if (d < bestD) {
        bestD = d;
        best = name;
      }
    };
    const far = clamp(this.rig.distance / 9, 1, 2.2);
    test("nori", this.pandas.nori.centreWorld, 0.5 * far);
    test("miso", this.pandas.miso.centreWorld, 0.5 * far);
    test("bell", this.camp.bellWorld, 0.42 * far);
    return best;
  }

  // --- frame ------------------------------------------------------------
  frame(dt: number): void {
    const sim = this.sim;
    this.time += dt;
    const time = this.time;
    const w = sim.weather;

    // smooth the visible hour so choosing a time glides rather than snaps
    const hourGap =
      angleDiff((this.visHour / 24) * Math.PI * 2, (sim.hour / 24) * Math.PI * 2) *
      (24 / (Math.PI * 2));
    this.visHour = (this.visHour + hourGap * (1 - Math.exp(-(this.calm ? 6 : 1.5) * dt)) + 24) % 24;
    const pal = paletteAt(this.visHour, w.cloud, w.rain, this.pal);

    this.sky.update(
      dt,
      this.visHour,
      pal,
      w.cloud,
      this.calm ? w.wind * 0.3 : w.wind,
      this.rig.camera,
    );
    const sunY = this.sky.sunDir.y;
    const night = 1 - smoothstep(-0.14, 0.1, sunY);
    const useSun = sunY > -0.03;
    this.lightDir.copy(useSun ? this.sky.sunDir : this.sky.moonDir);
    const edge = useSun
      ? smoothstep(-0.03, 0.1, sunY)
      : smoothstep(0.03, 0.2, -sunY) * smoothstep(-0.05, 0.12, this.sky.moonDir.y) * 0.9 + 0.1;
    if (this.lightDir.y < 0.16) {
      this.lightDir.y = 0.16;
      this.lightDir.normalize();
    }
    const lightI = pal.lightI * edge;
    this.sun.color.copy(pal.light);
    this.sun.intensity = lightI;
    this.hemi.color.copy(pal.hemiSky);
    this.hemi.groundColor.copy(pal.hemiGround);
    this.hemi.intensity = pal.hemiI;
    this.fog.color.copy(pal.fog);
    this.fog.density = pal.fogDensity;
    this.renderer.setClearColor(pal.fog);

    wind.uTime.value = time;
    wind.uWind.value = this.calm ? w.wind * 0.35 : w.wind;
    this.tide = damp(this.tide, sim.tide, 0.6, dt);
    tideUniform.value = this.tide;
    this.sea.mesh.position.y = this.tide;

    const su = this.sea.uniforms;
    su["uTime"]!.value = this.calm ? time * 0.4 : time;
    su["uWind"]!.value = w.wind;
    su["uRain"]!.value = w.rain;
    (su["uSunDir"]!.value as THREE.Vector3).copy(this.lightDir);
    (su["uSunColor"]!.value as THREE.Color).copy(pal.light).multiplyScalar(lightI / Math.PI);
    (su["uAmbient"]!.value as THREE.Color).copy(pal.hemiSky).multiplyScalar(pal.hemiI / Math.PI);
    (su["uSkyColor"]!.value as THREE.Color).copy(pal.horizon).lerp(pal.top, 0.3);
    (su["uFogColor"]!.value as THREE.Color).copy(pal.fog);
    su["uFogDensity"]!.value = pal.fogDensity;
    su["uSparkle"]!.value = (useSun ? 1 : 0.35) * edge * (1 - smoothstep(0.4, 1, w.cloud) * 0.85);

    const waveTime = this.calm ? time * 0.4 : time;
    this.wakes.waves(waveTime, w.wind);
    // the brothers
    const { nori, miso } = this.pandas;
    const camPos = this.rig.camera.position;
    for (const [rig, twin, other] of [
      [nori, sim.nori, miso],
      [miso, sim.miso, nori],
    ] as const) {
      const surface = seaSurface(twin.x, twin.z, waveTime, this.tide, w.wind);
      const swim =
        sim.activity === "swim" && inLagoon(twin.x, twin.z)
          ? smoothstep(0.095, 0.39, surface - heightAt(twin.x, twin.z))
          : 0;
      const i = twin.id === "nori" ? 0 : 1;
      const phase = time * (i === 0 ? 6.88 : 7.57) + i * 1.43;
      rig.update(dt, time, twin, {
        swim,
        surface,
        phase,
        speaking: sim.speaking === twin.id && twin.dive < 0.15,
        ground: sim.treeFloor(twin) + (sheltered(twin.x, twin.z) ? 0.045 : 0),
        brotherHead: other.headWorld,
        camera: camPos,
        orange: this.orange.position,
        calm: this.calm,
      });
      this.wakes.burst(twin, i, swim, phase, [rig.pawLWorld, rig.pawRWorld], time, this.tide);
    }
    this.wakes.draw(time, this.tide);
    if (sim.inSea && time >= this.nextSplash) {
      this.ambience.splash(0.09);
      this.nextSplash = time + 0.36;
    }
    this.updateOrange(dt);
    [nori, miso].forEach((rig, i) => {
      const b = this.blobs[i]!;
      const t = i === 0 ? sim.nori : sim.miso;
      const s = t.posture === "stand" ? 0.3 : 0.44;
      b.position.set(
        rig.centreWorld.x,
        sim.treeFloor(t) + (sheltered(t.x, t.z) ? 0.075 : 0.03),
        rig.centreWorld.z,
      );
      b.visible = t.gesture !== "climb";
      b.scale.set(s, 1, s);
    });

    for (const ev of sim.events.splice(0)) {
      if (ev.type === "discovery") this.ambience.discovery(ev.kind);
      if (ev.type === "swish") this.ambience.swish(ev.index);
      if (ev.type === "wood") this.ambience.wood(ev.sound, ev.index);
      if (ev.type === "chirp") this.ambience.chirp(ev.call);
      if (ev.type === "splash") this.ambience.splash();
      if (ev.type === "bell") {
        this.camp.ring(ev.count === 2 ? 1.3 : 1);
        this.ambience.bell(ev.count === 2);
      } else if (ev.type === "catch") {
        this.ambience.pat();
      }
    }
    this.songbirds.update(sim.flock, this.calm);
    this.treasure.update(sim, time, night, this.calm);
    this.captains.update(sim, nori, miso, this.calm);
    this.yard.update(sim, nori, miso, time, night, this.calm, this.tide);
    this.tree.update(sim, nori, miso, time, night, this.calm);
    this.projects.update(sim.life.camp, dt);
    this.camp.update(dt, time, night, w.rain, wind.uWind.value, this.windDir);
    this.critters.update(dt, time, night, this.tide, sim.twins, this.calm);
    this.sealife.update(time, this.tide, this.calm);

    this.mid.set(
      (sim.nori.x + sim.miso.x) / 2,
      (sim.treeFloor(sim.nori) + sim.treeFloor(sim.miso)) / 2,
      (sim.nori.z + sim.miso.z) / 2,
    );
    // separation as seen across the screen
    const camRightX = Math.cos(
      Math.atan2(camPos.x - this.rig.target.x, camPos.z - this.rig.target.z),
    );
    const camRightZ = -Math.sin(
      Math.atan2(camPos.x - this.rig.target.x, camPos.z - this.rig.target.z),
    );
    const lateral = Math.abs(
      (sim.nori.x - sim.miso.x) * camRightX + (sim.nori.z - sim.miso.z) * camRightZ,
    );
    const depth = Math.hypot(sim.nori.x - sim.miso.x, sim.nori.z - sim.miso.z);
    const inTent = sheltered(sim.nori.x, sim.nori.z) && sheltered(sim.miso.x, sim.miso.z);
    const swimming = sim.activity === "swim" ? smoothstep(3, 6.55, this.mid.x) : 0;
    this.rig.swimming = swimming;
    this.rig.acrobatics = damp(
      this.rig.acrobatics,
      !this.calm && (sim.gamePhase === "taps" || sim.gamePhase === "bow") ? 1 : 0,
      4.45,
      dt,
    );
    if (swimming > 0) this.mid.y = Math.max(this.mid.y, this.tide);
    this.rig.hintAz =
      swimming > 0
        ? -0.11 + 1.55 * swimming
        : inTent
          ? Math.atan2(TENT_FRONT[0], TENT_FRONT[1]) - 0.12
          : Math.hypot(this.mid.x - WRECK_LOOKOUT[0], this.mid.z - WRECK_LOOKOUT[1]) < 3
            ? -Math.PI / 2
            : null;
    if (sim.gamePhase === "grove" && this.mid.z < -5.5) this.rig.hintAz = 0.49;
    if (this.rig.acrobatics > 0.05)
      this.rig.hintAz = this.calm ? 0 : 0.095 * Math.sin(sim.gameTime * 1.18);
    const j = sim.journey;
    const far =
      Math.hypot(this.mid.x, this.mid.z) > 12 && sim.perch === "off" && sim.haul.phase === "off";
    this.rig.hike = damp(
      this.rig.hike,
      (j.walking && j.age > 0.7) || (far && !j.busy) ? 1 : 0,
      2.5,
      dt,
    );
    const arrival =
      j.phase === "trail"
        ? 1 -
          smoothstep(
            1.8,
            8.5,
            Math.hypot(this.mid.x - j.destination[0], this.mid.z - j.destination[1]),
          )
        : 1;
    if (j.busy && j.phase !== "home" && arrival > 0) this.rig.hintAz = j.az * arrival;
    this.rig.inspect = damp(this.rig.inspect, j.busy && !j.walking ? 1 : 0, 3.7, dt);
    let span = lateral * 0.85 + depth * 0.25;
    span += this.rig.acrobatics * 2.86;
    const flock = sim.flock;
    const watching = sim.activity === "birds" && flock.visible;
    this.rig.birds = damp(this.rig.birds, watching ? 1 : 0, 3.9, dt);
    if (watching) {
      let x = 0,
        z = 0,
        y = 0,
        count = 0;
      let lo = -lateral / 2,
        hi = lateral / 2;
      for (const b of flock.birds) {
        const weight = 1 - smoothstep(1.15, 3.3, b.lift);
        if (b.motion === "away" || !weight) continue;
        const dx = b.x - this.mid.x,
          dz = b.z - this.mid.z;
        const across = (dx * camRightX + dz * camRightZ) * weight;
        hi = Math.max(hi, across);
        lo = Math.min(lo, across);
        x += dx * weight;
        z += dz * weight;
        y += b.lift * weight;
        count += weight;
      }
      const k = 1 / Math.max(2.4, count);
      this.mid.x += x * k * 0.47;
      this.mid.z += z * k * 0.47;
      this.mid.y += y * k * 0.5 - 0.12;
      span = Math.max(span, (hi - lo) * 1.19 + 0.43, flock.chasing ? 3.25 : 2.15);
    }
    // Pull out for the climb, then settle just behind the brothers at the open gable.
    const onLadder = sim.twins.some((t) => t.gesture === "climb");
    const path = sim.perch === "path";
    const approach = smoothstep(3.88, 1.25, treeDepth(this.mid.x, this.mid.z));
    this.rig.climb = damp(this.rig.climb, path ? 0.82 : onLadder ? 1 : 0, 2.6, dt);
    this.rig.horizon = damp(this.rig.horizon, sim.perch === "quiet" ? 1 : 0, 1.24, dt);
    if (sim.perch !== "off") {
      this.rig.hintAz = TREE_AZ + (path ? 0.17 - 1.06 * approach : onLadder ? 0.17 : 0);
    }
    const haul = sim.haul;
    if (haul.phase !== "off") {
      const walk = haul.phase === "carry" || haul.phase === "visit";
      const arrived = haul.phase === "place" || haul.phase === "admire";
      const dock = arrived ? 1 : walk ? smoothstep(-6.5, -11.38, this.mid.z) : 0;
      const swerve = haul.phase === "admire" ? smoothstep(0.18, 2.18, haul.age) : 0;
      const nearSea = haul.phase === "search" ? smoothstep(0.1, 3.1, haul.age) : 1;
      this.rig.hintAz =
        (walk ? (haul.phase === "visit" ? 0.48 : 2.27) : -0.45 + 1.24 * nearSea) * (1 - dock) +
        dock * (0.54 - 0.416 * swerve);
      if (haul.phase === "search" && this.mid.z < -5) this.rig.hintAz = 0.53;
      const finish = haul.phase === "admire" ? smoothstep(0, 1.6, haul.age) : 0;
      this.mid.x += (YARD[0] - this.mid.x) * dock * 0.8;
      this.mid.y += 0.31 * dock;
      this.mid.z -= 0.44 * dock;
      this.rig.hike += 0.52 * (1 - swerve) * dock * (1 - Math.exp(-2.5 * dt));
      span = Math.max(span, (2.84 + finish * 0.31) * dock);
    }
    this.rig.update(dt, this.mid, span, this.calm, time);
    this.rain.update(dt, w.rain, w.wind, this.windDir, this.rig.camera, this.rig.target, this.tide);

    // shadows follow what the camera looks at
    const half = clamp(this.rig.distance * 1.6 + 16, 24, 70);
    if (Math.abs(half - this.shadowHalf) > this.shadowHalf * 0.12) {
      this.shadowHalf = half;
      const sc = this.sun.shadow.camera;
      sc.left = -half;
      sc.right = half;
      sc.top = half;
      sc.bottom = -half;
      sc.updateProjectionMatrix();
    }
    this.sun.target.position.copy(this.rig.target);
    this.sun.position.copy(this.rig.target).addScaledVector(this.lightDir, 70);

    this.ambience.setLevels(w.wind, w.rain, night);
    this.renderer.render(this.scene, this.rig.camera);
    if (!this.ready) {
      this.ready = true;
      this.container.setAttribute("data-scene-ready", "true");
    }
    this.adapt(dt);
  }

  private updateOrange(dt: number): void {
    const o = this.sim.orange;
    const target = this.orangeTarget;
    const pawsOf = (id: "nori" | "miso") => {
      const rig = this.pandas[id];
      return target.copy(rig.pawLWorld).add(rig.pawRWorld).multiplyScalar(0.5);
    };
    if (o.mode === "held") {
      pawsOf(o.holder);
      const k = this.wasAir ? 1 : 1 - Math.exp(-26 * dt);
      this.orange.position.lerp(target, k);
      this.wasAir = false;
    } else if (o.mode === "rest") {
      target.set(
        o.x,
        heightAt(o.x, o.z) + ORANGE_R * 0.85 + (Math.hypot(o.x - 1.7, o.z + 1.1) < 0.2 ? 0.1 : 0),
        o.z,
      );
      this.orange.position.lerp(target, 1 - Math.exp(-(this.wasAir ? 60 : 12) * dt));
      this.wasAir = false;
    } else {
      if (!this.wasAir) {
        this.airStart.copy(this.orange.position);
        this.wasAir = true;
      }
      if (o.fumble) target.set(o.x, heightAt(o.x, o.z) + ORANGE_R * 0.85, o.z);
      else pawsOf(o.to);
      const t = clamp(o.t);
      this.orange.position.lerpVectors(this.airStart, target, t);
      this.orange.position.y += Math.sin(Math.PI * t) * o.peak;
      this.orange.rotation.x += dt * 5;
      this.orange.rotation.z += dt * 3;
    }
  }

  /** Adaptive resolution and shadows: back off when frames run long, recover when there is headroom. */
  private adapt(dt: number): void {
    if (this.quality !== "auto") return;
    this.frameAvg = this.frameAvg * 0.95 + dt * 1000 * 0.05;
    if (++this.frames < 90) return;
    this.frames = 0;
    if (this.frameAvg > 30) {
      this.goodWindows = 0;
      if (this.pixelRatio > 0.75) {
        this.pixelRatio = Math.max(0.75, this.pixelRatio - 0.2);
        this.renderer.setPixelRatio(this.pixelRatio);
        this.resize();
      } else if (this.shadowTier > 0) {
        this.shadowTier--;
        if (this.shadowTier === 1) {
          this.sun.shadow.mapSize.set(1024, 1024);
          this.sun.shadow.map?.dispose();
          this.sun.shadow.map = null;
        } else {
          this.sun.castShadow = false;
        }
      }
    } else if (this.frameAvg < 15 && this.pixelRatio < this.maxRatio) {
      if (++this.goodWindows >= 3) {
        this.goodWindows = 0;
        this.pixelRatio = Math.min(this.maxRatio, this.pixelRatio + 0.15);
        this.renderer.setPixelRatio(this.pixelRatio);
        this.resize();
      }
    }
  }

  speaker(id: "nori" | "miso") {
    const head = this.pandas[id].headWorld.clone();
    head.y += 0.388;
    head.project(this.rig.camera);
    return {
      x: ((head.x + 1) * this.container.clientWidth) / 2,
      y: ((1 - head.y) * this.container.clientHeight) / 2,
    };
  }
  dispose(): void {
    this.wakes.dispose();
    for (const c of this.cleanup) c();
    for (const d of this.disposables) d.dispose();
    this.sun.shadow.map?.dispose();
    this.renderer.dispose();
    this.canvas.remove();
    this.container.removeAttribute("data-scene-ready");
  }
}
