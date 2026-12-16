// Show rewards only after the simulation records a completed discovery.
/** Brass-bound salvage, corked sea glass, and pendants fitted to the cubs' chests. */
import * as THREE from "three";
import { cacheSite, JEWELS, TIDELINE } from "./exploration";
import { clamp, lerp, smoothstep, TAU, makeRng } from "./mathx";
import { heightAt, seaSurface, tentPoint } from "./world";
import type { Simulation } from "./sim";
import { Builder, V, stick, mat4, blob, tube } from "./geo";
import type { Materials } from "./materials";
import type { PandaRig } from "./cub";

const brass = "#ffc145",
  edge = "#ffe89b",
  dark = "#643527",
  red = "#a65033";
function plank(
  b: Builder,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  color: string,
) {
  b.add(new THREE.BoxGeometry(w, h, d), { color, m: mat4(x, y, z) });
}
function salvage() {
  const box = new Builder(),
    lid = new Builder(),
    loot = new Builder(91);
  plank(box, 0, 0.04, 0, 1, 0.1, 0.58, dark);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const y = 0.134 + 0.092 * i,
        c = i === 1 ? red : "#924328";
      plank(box, 0, y, side * 0.266, 0.965, 0.089, 0.055, c);
      plank(box, side * 0.456, y, 0, 0.055, 0.089, 0.54, c);
    }
    for (const x of [-0.417, 0.417]) {
      plank(box, x, 0.217, side * 0.295, 0.083, 0.34, 0.02, brass);
      for (let i = 0; i < 3; i++)
        box.add(blob(0.017, 0), { m: mat4(x, 0.117 + i * 0.097, side * 0.31), color: "#ffe9a3" });
    }
  }
  for (const h of [0.061, 0.361]) plank(box, 0, h, 0, 1, 0.044, 0.61, brass);
  plank(box, 0, 0.292, 0.318, 0.162, 0.156, 0.046, "#e78d1b");
  plank(box, 0, 0.292, 0.344, 0.103, 0.107, 0.012, edge);
  box.add(blob(0.027), { m: mat4(0, 0.3, 0.36), color: dark });
  plank(box, 0, 0.266, 0.362, 0.022, 0.04, 0.014, dark);
  // Pivot is the long edge on the back of the coffer.
  for (let j = 0; j < 5; j++) {
    const h = 0.164 * Math.sin(((j + 0.5) * Math.PI) / 5);
    plank(lid, 0, h / 2, 0.059 + j * 0.117, 0.968, h + 0.041, 0.117, j % 2 ? red : "#843d2e");
    for (const x of [-0.412, 0.412])
      plank(lid, x, h / 2, 0.059 + j * 0.117, 0.087, h + 0.062, 0.12, brass);
  }
  plank(lid, 0, 0.016, 0.295, 1.005, 0.046, 0.61, brass);
  plank(lid, 0, 0.061, 0.59, 0.15, 0.095, 0.038, brass);
  const rand = makeRng(132);
  for (let i = 0; i < 33; i++) {
    const x = rand() * 0.72 - 0.36,
      z = rand() * 0.34 - 0.17,
      y = 0.298 + 0.064 * rand();
    loot.add(new THREE.CylinderGeometry(0.068, 0.068, 0.022, 10), {
      m: mat4(x, y, z, rand() * 6, 1, rand() * 0.65),
      color: i % 3 ? brass : edge,
    });
  }
  for (let k = 0; k < 6; k++)
    loot.add(new THREE.OctahedronGeometry(0.065), {
      color: JEWELS[k]![1],
      m: mat4(k * 0.123 - 0.302, 0.368, 0.045 * Math.sin(k * 3), k),
    });
  return { box, lid, loot };
}

export function createTreasure(mats: Materials, nori: PandaRig, miso: PandaRig) {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [],
    own: THREE.Material[] = [];
  function part(
    b: Builder,
    name: string,
    parent: THREE.Object3D = group,
    mat: THREE.Material = mats.matte,
  ) {
    const geometry = b.build();
    geos.push(geometry);
    const m = new THREE.Mesh(geometry, mat);
    m.name = name;
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  const { box, lid, loot } = salvage();
  const chest = part(box, "Saltwood chest"),
    cover = part(lid, "Hinged brass lid", chest);
  cover.position.set(0, 0.387, -0.291);
  part(loot, "Coins and gems", chest);
  const disc = new Builder();
  disc.add(new THREE.CylinderGeometry(0.075, 0.075, 0.024, 12), { color: brass });
  for (const s of [-1, 1])
    disc.add(new THREE.CylinderGeometry(0.052, 0.052, 0.01, 9), {
      m: mat4(0, s * 0.013),
      color: edge,
    });
  const coinGeo = disc.build(),
    coins = new THREE.InstancedMesh(coinGeo, mats.matte, 10);
  geos.push(coinGeo);
  coins.frustumCulled = false;
  coins.castShadow = true;
  coins.name = "Sun coins";
  chest.add(coins);
  const flash = new Builder();
  for (const yaw of [0, Math.PI / 2])
    for (const a of [0, Math.PI / 2]) {
      flash.add(blob([0.019, 0.086, 0.019], 0), {
        m: mat4(0, 0, 0, yaw, 1, 0, a),
        color: "#fff8b2",
      });
    }
  const shine = new THREE.MeshBasicMaterial({ vertexColors: true });
  own.push(shine);
  const sparks = new THREE.InstancedMesh(flash.build(), shine, 9);
  geos.push(sparks.geometry);
  sparks.frustumCulled = false;
  chest.add(sparks);
  const pendants = [nori, miso].map((rig, i) => {
    const chain = new Builder(),
      gem = new Builder();
    for (const s of [-1, 1]) {
      chain.add(
        tube(
          [
            V(0.155 * s, 0.038, 0.108),
            V(0.125 * s, -0.044, 0.216),
            V(0.064 * s, -0.104, 0.244),
            V(0, -0.124, 0.254),
          ],
          () => 0.011,
          5,
        ),
        { color: brass },
      );
      for (let j = 0; j < 3; j++)
        chain.add(blob(0.016, 0), {
          m: mat4((0.121 - 0.036 * j) * s, -0.052 - 0.026 * j, 0.224 + 0.013 * j),
          color: edge,
        });
    }
    chain.add(new THREE.TorusGeometry(0.065, 0.0155, 5, 10), {
      m: mat4(0, -0.164, 0.267),
      color: brass,
    });
    chain.add(blob(0.016), { m: mat4(0, -0.246, 0.267), color: edge });
    const holder = part(chain, i ? "Miso's necklace" : "Nori's necklace", rig.neck);
    gem.add(new THREE.OctahedronGeometry(0.067, 1), {
      m: mat4(0, -0.164, 0.272, 0.16, [0.96, 1, 0.67]),
      color: "#ffffff",
    });
    gem.add(blob(0.012, 0), { m: mat4(-0.023, -0.135, 0.305), color: "#ffffff" });
    const mat = new THREE.MeshPhongMaterial({
      shininess: 58,
      specular: "#f2e4d9",
      flatShading: true,
    });
    own.push(mat);
    part(gem, "Faceted pendant", holder, mat);
    return { holder, mat };
  });
  const seaGlass = new Builder();
  seaGlass.add(new THREE.CylinderGeometry(0.098, 0.093, 0.25, 9), { color: "#39c4b0" });
  seaGlass.add(blob([0.098, 0.073, 0.098], 1), { m: mat4(0, 0.117), color: "#62dfbf" });
  seaGlass.add(new THREE.CylinderGeometry(0.043, 0.048, 0.114, 8), {
    color: "#169c90",
    m: mat4(0, 0.207),
  });
  for (const y of [-0.12, 0.256])
    seaGlass.add(
      new THREE.CylinderGeometry(y < 0 ? 0.098 : 0.054, y < 0 ? 0.098 : 0.054, 0.027, 9),
      { color: "#277f79", m: mat4(0, y) },
    );
  seaGlass.add(stick(V(-0.043, -0.09, 0.084), V(-0.043, 0.072, 0.084), 0.009, 0.008), {
    color: "#e5fff3",
  });
  const bottle = part(seaGlass, "Sea glass letter bottle");
  const cork = new Builder();
  cork.add(new THREE.CylinderGeometry(0.04, 0.033, 0.063, 8), { color: "#bf7750" });
  const top = part(cork, "Cork", bottle);
  top.position.y = 0.289;
  const scroll = new Builder();
  plank(scroll, 0, 0, 0, 0.4, 0.256, 0.012, "#ffe7a9");
  for (const y of [-0.126, 0.126])
    scroll.add(stick(V(-0.214, y, 0.01), V(0.214, y, 0.01), 0.021, 0.021, 7), { color: "#efc886" });
  for (let l = 0; l < 5; l++)
    plank(
      scroll,
      -0.017,
      0.075 - l * 0.036,
      0.007,
      l === 4 ? 0.166 : 0.306,
      0.008,
      0.004,
      "#865332",
    );
  scroll.add(blob([0.039, 0.039, 0.009]), { m: mat4(0.132, -0.057, 0.011), color: "#ce513b" });
  const paper = part(scroll, "A letter in sea ink");
  const lantern = new Builder();
  lantern.add(blob([0.105, 0.149, 0.105], 1), { color: "#ffb73f" });
  for (const y of [-0.122, 0.122])
    lantern.add(new THREE.CylinderGeometry(0.075, 0.075, 0.041, 8), {
      color: "#974330",
      m: mat4(0, y),
    });
  for (const y of [-0.066, 0.061])
    lantern.add(new THREE.CylinderGeometry(0.106, 0.106, 0.014, 9), { color: edge, m: mat4(0, y) });
  const glow = new THREE.MeshLambertMaterial({
    vertexColors: true,
    flatShading: true,
    emissive: "#ff7d24",
  });
  own.push(glow);
  const lights = new THREE.InstancedMesh(lantern.build(), glow, 7);
  lights.name = "Coin lanterns";
  lights.frustumCulled = false;
  group.add(lights);
  geos.push(lights.geometry);
  const [lx, lz] = tentPoint(1.48, 0),
    ly = heightAt(lx, lz);
  const string = new Builder();
  const line = (u: number) =>
    V(lx - 3.6 + u * 6.8, ly + 2.79 - 0.69 * Math.sin(Math.PI * u), lz + 0.28 + 1.28 * u);
  string.add(
    tube(
      Array.from({ length: 17 }, (_, i) => line(i / 16)),
      () => 0.012,
      4,
    ),
    { color: "#6c442a" },
  );
  for (const u of [0, 1]) {
    const end = line(u);
    string.add(stick(V(end.x, heightAt(end.x, end.z) - 0.1, end.z), end, 0.042, 0.031), {
      color: "#846035",
    });
  }
  for (let i = 0; i < 7; i++) {
    const at = line((i + 1) / 8);
    string.add(stick(at, at.clone().add(V(0, -0.16, 0)), 0.01), { color: dark });
    lights.setMatrixAt(i, mat4(at.x, at.y - 0.264, at.z));
  }
  const rope = part(string, "Lantern line");
  const obj = new THREE.Object3D(),
    start = V(0, 0, 0),
    target = V(0, 0, 0);
  let lastKey = "",
    spot = cacheSite(0, 0);
  return {
    group,
    update(s: Simulation, time: number, night: number, calm: boolean) {
      const j = s.journey,
        f = s.life.finds,
        p = j.phase,
        t = j.age;
      const key = s.day + "/" + f.boxes;
      if (key !== lastKey) {
        spot = cacheSite(s.day, f.boxes);
        lastKey = key;
      }
      const site = j.site && j.busy ? j.site : spot,
        [x, z] = site.point;
      chest.position.set(x, heightAt(x, z) - 0.012, z);
      chest.rotation.y = site.az;
      const opened = p === "loot" || p === "home" || p === "opening";
      cover.rotation.x = -(p === "opening" ? smoothstep(0.1, 1.08, t) : opened ? 1 : 0) * 1.93;
      coins.count = 0;
      if (p === "loot" && t < 2.1)
        for (let i = 0; i < j.coins; i++) {
          const u = clamp((t - i * 0.083) / 1.1);
          if (!u || u === 1) continue;
          obj.position.set(
            (i % 2 ? 1 : -1) * (0.12 + u * 0.61),
            0.39 + u * 0.31 + Math.sin(Math.PI * u) * (0.54 + 0.06 * (i % 3)),
            Math.sin(i * 4) * 0.145 - 0.17 * u,
          );
          obj.rotation.set(time * (calm ? 1 : 10) + i, 0, 0.38);
          obj.scale.setScalar(1 - smoothstep(0.76, 1, u));
          obj.updateMatrix();
          coins.setMatrixAt(coins.count++, obj.matrix);
        }
      coins.instanceMatrix.needsUpdate = true;
      sparks.count = 0;
      if (p !== "home" && Math.hypot(x - s.nori.x, z - s.nori.z) < 13) {
        for (let i = 0; i < 9; i++) {
          const k = (i * TAU) / 9,
            scale = calm ? 0.26 : Math.max(0, Math.sin(time * 3.31 + i * 1.81));
          obj.position.set(
            Math.sin(k) * 0.66,
            0.53 + 0.32 * Math.cos(k * 3) + scale * 0.24,
            Math.cos(k) * 0.36,
          );
          obj.rotation.set(0, time * 0.64, 0);
          obj.scale.setScalar(scale);
          obj.updateMatrix();
          sparks.setMatrixAt(sparks.count++, obj.matrix);
        }
      }
      sparks.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < 2; i++) {
        const gem = JEWELS[i ? f.worn.miso : f.worn.nori],
          { holder, mat } = pendants[i]!;
        holder.visible = !!gem;
        if (gem) {
          mat.color.set(gem[1]);
          holder.rotation.z = calm ? 0 : 0.04 * Math.sin(4 * time + i);
        }
      }
      lights.count = Math.min(7, Math.floor(f.coins / 5));
      glow.emissiveIntensity = 0.08 + 1.2 * night;
      rope.visible = lights.visible = lights.count > 0;
      const surf = p === "surf",
        reading = p === "read",
        pickup = p === "pickup";
      bottle.visible = surf || pickup || reading;
      paper.visible = reading || (pickup && t > 0.86);
      if (bottle.visible) {
        const u = surf ? smoothstep(0.26, 4.16, t) : 1;
        const bx = lerp(8.98, TIDELINE[0], u),
          bz = TIDELINE[1] + (1 - u) * Math.sin(time * 1.59) * 0.225;
        const ground = heightAt(bx, bz);
        const waves = seaSurface(bx, bz, time, s.tide, s.weather.wind);
        start.set(bx, Math.max(ground + 0.099, waves + 0.049), bz);
        const grab = pickup ? smoothstep(0.46, 1.09, t) : reading ? 1 : 0;
        bottle.position.copy(start).lerp(nori.pawLWorld, grab);
        bottle.rotation.set(
          0.08 * Math.sin(time * 3),
          -0.51,
          (1 - grab) * (1.32 + 0.15 * Math.sin(time * 3)) + 0.42 * grab,
        );
        top.visible = !reading && (!pickup || t < 1.14);
        top.position.y = 0.289 + (pickup ? smoothstep(0.86, 1.14, t) * 0.18 : 0);
        if (paper.visible) {
          const take = reading ? 1 : smoothstep(0.86, 1.5, t);
          target.copy(miso.pawRWorld).lerp(miso.pawLWorld, 0.5);
          target.y += 0.098;
          paper.position.copy(bottle.position).lerp(target, take);
          paper.scale.set(take, Math.max(0.1, take), take);
          paper.rotation.set(-0.31, -1.98, 0.08 + 0.055 * Math.sin(time * 2.1), "YXZ");
        }
      }
    },
    dispose() {
      for (const g of new Set(geos)) g.dispose();
      for (const mat of own) mat.dispose();
      coins.dispose();
      lights.dispose();
      sparks.dispose();
    },
  };
}
