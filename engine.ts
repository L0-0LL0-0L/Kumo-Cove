import * as T from "three";
import { coast } from "./coast";
import { sky } from "./sky";
import { actors, wildlife } from "./actors";
import type { Simulation } from "./sim";
import { heightAt } from "./world";

const { PI, cos, sin, max, min } = Math;
const { damp, clamp } = T.MathUtils;
export function renderIsland(
  canvas: HTMLCanvasElement,
  sim: Simulation,
  action: (name: string) => void,
) {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: true,
    powerPreference: "high-performance",
  });
  if (!gl) return null;
  const renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true, alpha: false });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(32, 1, 0.046, 260);
  const beach = coast(scene),
    air = sky(scene, beach),
    players = actors(scene, sim),
    critters = wildlife(scene);
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let w = 0,
    h = 0,
    ratio = Math.min(window.devicePixelRatio, 1.64),
    frames = 0,
    budget = 0;
  let viewHour = sim.hour,
    pendulum = -100,
    tilt = 0.128,
    az = 0,
    zoom = 1,
    far = false,
    userMoved = false,
    first = true;
  let yaw = 0,
    pitch = 0.128,
    distance = 5.4,
    front = 0,
    focus = new T.Vector3(),
    target = new T.Vector3();
  const touch = new Map<number, { x: number; z: number }>();
  let pinch = 0,
    tapX = 0,
    tapY = 0,
    slip = false;
  const ray = new T.Raycaster();
  const coarse = matchMedia("(pointer:coarse)").matches;
  const listener = new AbortController(),
    signal = listener.signal;
  function reset() {
    far = false;
    zoom = 1;
    tilt = 0.128;
    az = 0;
    userMoved = false;
  }
  function overview() {
    if (far) reset();
    else {
      reset();
      far = true;
    }
  }
  function span() {
    const [a, b] = [...touch.values()];
    return Math.hypot(a.x - b.x, a.z - b.z);
  }
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      touch.set(e.pointerId, { x: e.clientX, z: e.clientY });
      tapX = e.clientX;
      tapY = e.clientY;
      slip = touch.size > 1;
      if (touch.size === 2) pinch = span();
    },
    { signal },
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      const from = touch.get(e.pointerId);
      if (!from) return;
      if (Math.hypot(tapX - e.clientX, tapY - e.clientY) > 5) slip = true;
      touch.set(e.pointerId, { x: e.clientX, z: e.clientY });
      if (!slip) return;
      if (touch.size === 2) {
        const d = span();
        if (pinch > 1 && d > 1) zoom = clamp((zoom * pinch) / d, 0.62, 3.65);
        pinch = d;
      } else {
        az -= (e.clientX - from.x) * 0.006;
        tilt = clamp(tilt + (e.clientY - from.z) * 0.005, 0.062, 1.28);
        userMoved = true;
      }
    },
    { signal },
  );
  function hit(x: number, y: number) {
    ray.setFromCamera(new T.Vector2((x / w) * 2 - 1, 1 - (y / h) * 2), camera);
    const list = [beach.bell, ...players.models.map((p) => p.group)];
    const inter = ray
      .intersectObjects(list, true)
      .find(
        (q) =>
          !(q.object as T.Mesh).material || !((q.object as T.Mesh).material as T.Material).transparent,
      );
    if (inter) {
      let node: T.Object3D | null = inter.object;
      while (node) {
        const ix = list.indexOf(node as T.Group);
        if (ix !== -1) {
          action(["bell", "nori", "miso"][ix]);
          return;
        }
        node = node.parent;
      }
    }
    const pos = beach.bell.localToWorld(new T.Vector3(0, -0.28, 0)).project(camera);
    if (Math.hypot((pos.x + 1) * w * 0.5 - x, (1 - pos.y) * h * 0.5 - y) < (coarse ? 38 : 23))
      action("bell");
  }
  canvas.addEventListener(
    "pointerup",
    (e) => {
      touch.delete(e.pointerId);
      if (!slip) hit(e.clientX, e.clientY);
    },
    { signal },
  );
  canvas.addEventListener(
    "pointercancel",
    (e) => {
      touch.delete(e.pointerId);
      slip = true;
    },
    { signal },
  );
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      if (far && e.deltaY < 0) {
        reset();
        return;
      }
      zoom = clamp(zoom * Math.exp(e.deltaY * 0.0011), 0.62, 4.75);
    },
    { passive: false, signal },
  );
  canvas.addEventListener("dblclick", (e) => e.preventDefault(), { signal });
  function draw(dt: number) {
    const s = sim.elapsed,
      weather = sim.weather;
    if (dt > 0 && dt < 0.4 && !document.hidden && s > 1) {
      budget += dt;
      frames++;
      if (budget >= 3.2) {
        if (frames / budget < 24 && ratio > 0.85) {
          ratio = max(0.85, ratio * 0.81);
          w = 0;
        }
        frames = budget = 0;
      }
    }
    if (w !== canvas.clientWidth || h !== canvas.clientHeight) {
      w = max(canvas.clientWidth, 1);
      h = max(canvas.clientHeight, 1);
      renderer.setPixelRatio(Math.min(ratio, Math.sqrt(3100000 / (w * h))));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.fov = clamp(32 + max(0, 1.16 - w / h) * 28, 32, 54);
      camera.updateProjectionMatrix();
    }
    const smooth = (v: number, n: number, r: number) => (first ? n : damp(v, n, reduce ? r * 2 : r, dt));
    const a = sim.nori,
      b = sim.miso;
    const middleX = (a.x + b.x) / 2,
      middleZ = (a.z + b.z) / 2,
      space = Math.hypot(b.x - a.x, b.z - a.z);
    const tent =
      middleZ < -0.62 && middleX < -1.76 && (sim.activity === "rain" || sim.activity === "sleep");
    const atHome = tent || sim.activity === "fire";
    const resting = sim.twins.every((x) => x.posture !== "stand");
    const y = (heightAt(a.x, a.z) + heightAt(b.x, b.z)) / 2;
    const focusY = y + (resting ? 0.61 : 0.72);
    if (far) target.set(-3.38, 0.55, 2.32);
    else target.set(middleX, focusY, middleZ);
    focus.lerp(target, first ? 1 : 1 - Math.exp(-dt * (reduce ? 14 : 5.5)));
    front = smooth(
      front,
      tent
        ? 0.42
        : sim.activity === "fire"
          ? 0.14
          : sim.activity === "arches" && middleZ < -3
            ? -0.51
            : 0,
      3.4,
    );
    const desiredYaw = az + (userMoved ? 0 : front);
    yaw = smooth(yaw, desiredYaw, 8);
    pitch = smooth(pitch, far ? 1.18 : !userMoved && atHome ? (tent ? 0.105 : 0.314) : tilt, 7);
    const fov = Math.tan((camera.fov * PI) / 360),
      wide = camera.aspect;
    const groupSize = max((space + 0.99) / (2 * fov * wide * 0.84), (atHome ? 1.35 : 1.635) / fov);
    let to = far ? max(12.94 / fov, 11.92 / (fov * wide)) : zoom * groupSize;
    if (userMoved && !far) to = Math.min(32, to);
    distance = smooth(distance, to, 6);
    const x = focus.x + distance * sin(yaw) * cos(pitch),
      z = focus.z + distance * cos(yaw) * cos(pitch);
    camera.position.set(x, max(heightAt(x, z) + 0.39, focus.y + distance * sin(pitch), 0.37), z);
    camera.lookAt(focus);
    camera.updateMatrixWorld();
    const hourDelta = ((sim.hour - viewHour + 36) % 24) - 12;
    viewHour = (viewHour + smooth(0, hourDelta, 2.4) + 24) % 24;
    const gust = reduce ? 0.05 : 0.38 + weather.wind * 2.23;
    beach.update(s, gust, weather.rain);
    beach.uniforms.tide.value =
      -0.02 + 0.27 * Math.cos(((viewHour - 8) * PI) / 6) + 0.007 * sin(s * 0.78);
    const aBell = s - pendulum;
    if (aBell < 2.1) beach.bell.rotation.z = 0.7 * sin(aBell * 13) * Math.exp(-aBell * 1.74);
    air.update(s, viewHour, weather.rain, gust, weather.cloud);
    // Keep haze local to the landscape as the camera rises into the map view.
    const fog = scene.fog as T.FogExp2;
    fog.density *= Math.min(1, 6.4 / distance);
    players.update(dt, s, camera, first);
    critters(s);
    renderer.render(scene, camera);
    first = false;
  }
  const dispose = () => {
    listener.abort();
    const resources = new Set<{ dispose: () => void }>();
    scene.traverse((o) => {
      if (o instanceof T.Mesh || o instanceof T.Line || o instanceof T.Points || o instanceof T.Sprite) {
        resources.add(o.geometry);
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
          resources.add(m);
          if (m.map) resources.add(m.map);
        }
        if (o instanceof T.InstancedMesh) resources.add(o);
      }
    });
    for (const item of resources) item.dispose();
    beach.light.shadow.dispose();
    renderer.dispose();
  };
  return {
    draw,
    reset,
    overview,
    dispose,
    ring: () => {
      pendulum = sim.elapsed;
    },
    get isFar() {
      return far;
    },
  };
}
