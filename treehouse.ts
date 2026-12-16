/** The Quiet Branch. Local +z is the ladder. The open gable looks west across the water.
 * The saved number of completed jobs is the entire construction plan. No per-frame rebuilds. */
import * as THREE from "three";
import { makeRng } from "./mathx";
import type { Simulation } from "./sim";
import { TREE, TREE_AZ, LOFT_Y, LADDER, treePoint, heightAt } from "./world";
import { Builder, V, blob, mat4, stick, fromTriangles } from "./geo";
import type { Materials } from "./materials";
import type { PandaRig } from "./cub";

const bark = "#75432c",
  barkLight = "#985c38",
  beam = "#87452a",
  honey = "#cb7841",
  rope = "#e9bb72",
  teal = "#058a8c",
  coral = "#f36c32",
  linen = "#ffeaab";
const boards = ["#cc8045", "#dc9957", "#d08c4d", "#e9a762", "#de9254", "#cc7744"];
const bead = [teal, coral, "#ffc641", "#8ecfb6", "#fef3d2", "#ef8591", "#547aa3"];
const signs = [-1, 1];
const y0 = (x: number, z: number) => heightAt(...treePoint(x, z)) - LOFT_Y;
function craft(b: Builder) {
  const box = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    rz = 0,
    ry = 0,
  ) => b.add(new THREE.BoxGeometry(w, h, d), { m: mat4(x, y, z, ry, 1, 0, rz), color });
  const pole = (a: THREE.Vector3, c: THREE.Vector3, r: number, color: string, tip = r) =>
    b.add(stick(a, c, r, tip, 7), { color });
  const bud = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    detail = 0,
  ) => b.add(blob([w, h, d], detail), { m: mat4(x, y, z), color, jitter: 0.075 });
  const knot = (x: number, y: number, z: number, r: number) => {
    for (let k = -1; k <= 1; k++)
      pole(V(x, y + 0.034 * k, z), V(x, y + 0.034 * k + 0.031, z), r + 0.008, rope);
  };
  return { box, pole, bud, knot };
}
function house(timber: Builder, crown: Builder) {
  const { box, pole, knot, bud } = craft(timber);
  const rng = makeRng(3701);
  const foot = V(-1.72, y0(-1.72, 0.1) - 0.18, 0.1),
    fork = V(-1.77, 1.14, 0.1);
  pole(foot, V(-1.69, -0.76, 0.15), 0.55, bark, 0.416);
  pole(V(-1.69, -0.89, 0.15), fork, 0.44, barkLight, 0.335);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4,
      x = -1.72 + Math.cos(a) * 1.17,
      z = 0.1 + Math.sin(a) * 1.17;
    pole(
      foot.clone().add(V(0, 0.82, 0)),
      V(x, y0(x, z) - 0.09, z),
      0.33,
      i % 2 ? bark : barkLight,
      0.12,
    );
  }
  for (const [x, y, z] of [
    [-3.5, 3, -0.9],
    [-3.1, 3.5, 2.25],
    [-0.36, 4.38, 0.93],
    [-1.85, 4.55, -1.25],
    [1.82, 4.02, 0.23],
  ] as const) {
    const tip = V(x, y, z),
      bend = fork.clone().lerp(tip, 0.44);
    bend.y += 0.54;
    pole(fork, bend, 0.285, barkLight, 0.21);
    pole(bend, tip, 0.22, bark, 0.074);
    for (let j = 0; j < 7; j++) {
      const a = j * 2.4,
        r = j === 0 ? 0 : 0.67 + rng() * 0.72;
      const p = tip.clone().add(V(r * Math.cos(a), rng() * 0.51 - r * 0.32, r * Math.sin(a)));
      if (j && x < 0) pole(tip, p, 0.074, barkLight, 0.026);
      crown.add(blob([1.08 + rng() * 0.83, 0.65 + rng() * 0.56, 1.13 + rng() * 0.58], 1), {
        m: mat4(p.x, p.y, p.z, a),
        color: ["#247744", "#36833a", "#508e30", "#76ac38", "#467e23"][j % 5]!,
        sway: 0.32,
        jitter: 0.145,
      });
    }
  }
  // Pegged platform with a split around the living trunk.
  for (const s of signs) {
    const z = s * 1.24,
      x = 1.88;
    pole(V(x, y0(x, z) - 0.21, z), V(x, 0.43, z), 0.155, barkLight, 0.107);
    pole(V(x, -1.73, z), V(0.44, -0.21, z), 0.097, beam);
    pole(V(x, -1.26, z), V(x, -0.21, 0), 0.096, honey);
    pole(V(-1.72, -1.72, 0.1), V(-0.24, -0.19, z), 0.145, beam, 0.082);
    box(0, -0.22, z, 4.87, 0.24, 0.21, beam);
    knot(x, -0.43, z, 0.147);
    for (const q of signs) {
      const a = 2.22 * s,
        c = 1.44 * q;
      box(a, 0.29, c, 0.155, 1.03, 0.155, honey);
      knot(a, 0.57, c, 0.114);
      box(a, 0.83, c, 0.21, 0.073, 0.21, beam);
    }
    box(s * 2.21, 0.41, 0, 0.1, 0.103, 2.88, beam);
    for (const z of [-0.27, 1.48]) {
      pole(V(2.19 * s, 0, z), V(2.19 * s, 2.13, z), 0.097, beam);
      pole(V(2.19 * s, 1.43, z), V(1.52 * s, 2.31, z), 0.071, honey);
      knot(2.19 * s, 1.86, z, 0.108);
      pole(V(2.49 * s, 1.94, z), V(0, 3.16, z), 0.095, honey);
    }
    pole(V(s * 2.18, 2.09, -0.51), V(s * 2.18, 2.09, 1.87), 0.094, barkLight);
    for (let k = 0; k < 7; k++) {
      const y = 0.105 + k * 0.187;
      box(s * 2.19, y, 0.61, 0.093, 0.17, 1.76, boards[(k + 1) % boards.length]!);
    }
    // Small round windows with crossed mullions in the side walls.
    pole(V(2.12 * s, 0.87, 0.57), V(2.27 * s, 0.87, 0.57), 0.38, beam);
    pole(V(2.106 * s, 0.87, 0.57), V(2.286 * s, 0.87, 0.57), 0.306, "#37636a");
    box(2.194 * s, 0.87, 0.57, 0.226, 0.04, 0.661, rope);
    box(2.194 * s, 0.87, 0.57, 0.226, 0.681, 0.04, rope);
    box(s * 2.19, 1.36, 0.61, 0.215, 0.076, 2.02, honey);
    for (let k = 0; k < 5; k++)
      box(1.66 * s, 0.083 + k * 0.154, 1.48, 1.11, 0.136, 0.09, boards[(k + 2) % 6]!);
    box(1.63 * s, 0.806, 1.48, 1.27, 0.093, 0.19, beam);
  }
  for (let i = 0; i < 13; i++) {
    const z = (i - 6) * 0.258;
    box(
      0,
      -0.068,
      z,
      4.78 + rng() * 0.118,
      0.132,
      0.248,
      boards[(i * 5 + Math.floor(rng() * 3)) % 6]!,
    );
    for (const s of signs) bud(1.98 * s, -0.004, z, 0.023, 0.011, 0.022, beam);
  }
  pole(V(0, 3.13, -0.71), V(0, 3.13, 2.14), 0.123, bark);
  pole(V(0, 3.06, 1.82), V(0, 3.92, 1.82), 0.043, honey);
  crown.add(fromTriangles([0, 3.91, 1.82, 0, 3.48, 1.82, 0.68, 3.7, 1.82]), {
    color: coral,
    sway: 0.9,
  });
  // The two lanes follow the same rake, landing and tread count as the cubs.
  const z0 = LADDER.foot - 0.206,
    z1 = LADDER.top - 0.203;
  const leg = (x: number, k: number) => V(x, y0(x, LADDER.foot) * (1 - k), z0 + (z1 - z0) * k);
  for (const x of [-0.966, 0, 0.966]) {
    pole(leg(x, -0.044), leg(x, 1), 0.082, beam);
    if (x) {
      pole(leg(x, 0.83), V(x, 0.88, 1.49), 0.08, honey);
      knot(x, 0.705, 1.5, 0.102);
      bud(x, 0.89, 1.49, 0.121, 0.105, 0.12, x < 0 ? teal : coral, 1);
    }
  }
  for (let i = 1; i <= LADDER.steps; i++) {
    const k = i / LADDER.steps;
    pole(leg(-1.05, k), leg(1.05, k), 0.056, i % 3 ? honey : rope);
    for (const x of [-0.966, 0.966]) {
      const p = leg(x, k);
      knot(x, p.y - 0.051, p.z + 0.018, 0.087);
    }
  }
}

function additions(days: number, b: Builder, lights: Builder) {
  const { box, pole, bud, knot } = craft(b),
    glow = craft(lights);
  const repeats = Math.max(0, days - 12);
  const colour = (n: number) => bead[(n + Math.floor(repeats / 48)) % bead.length]!;
  for (const s of signs) {
    const accent = s < 0 ? teal : coral;
    if (days >= 1) {
      const x = s * 0.368;
      bud(x, 0.046, -1.02, 0.397, 0.083, 0.405, accent, 2);
      bud(x, 0.046, -1.02, 0.398, 0.037, 0.416, linen, 2);
      for (const side of signs) bud(x + 0.26 * side, 0.04, -0.74, 0.054, 0.043, 0.051, accent);
    }
    if (days >= 2) {
      for (const i of [0, 1]) {
        const end = V(1.04 * s, 0.48 + i * 0.32, -1.48);
        pole(V(1.04 * s, -0.025, -1.48), end, 0.052, honey);
        knot(end.x, end.y - 0.08, end.z, 0.058);
        const centre = V(1.6 * s, end.y - 0.22, end.z);
        pole(end, centre, 0.021, rope);
        pole(centre, V(s * 2.22, end.y, -1.44), 0.021, rope);
        pole(V(2.22 * s, end.y, -1.44), V(2.22 * s, end.y, -0.27), 0.021, rope);
        if (i) bud(end.x, 0.813, end.z, 0.073, 0.073, 0.073, accent);
      }
    }
    if (days >= 3)
      for (let k = 0; k < 8; k++) {
        const z = -0.45 + 0.311 * k,
          c = k % 2 ? linen : "#e16c35";
        box(1.24 * s, 2.592, z, 2.795, 0.056, 0.315, c, -s * 0.461);
        bud(2.475 * s, 1.973, z, 0.044, 0.145, 0.215, c, 1);
      }
    if (days >= 4) {
      const x = s * 1.318,
        z = -0.27;
      pole(V(x, 2.44, z), V(x, 1.56, z), 0.015, beam);
      pole(V(x, 1.13, z), V(x, 1.57, z), 0.146, accent, 0.16);
      glow.bud(x, 1.35, z, 0.209, 0.256, 0.208, "#ffce78", 2);
      for (const y of [1.14, 1.56]) pole(V(x, y - 0.035, z), V(x, y + 0.035, z), 0.157, beam);
      for (let i = 0; i < 3; i++)
        pole(V(x + 0.04 * (i - 1), 1.14, z), V(x + 0.06 * (i - 1), 1.006, z), 0.012, coral);
    }
  }
  if (days >= 5) {
    box(1.82, 0.155, -0.785, 0.453, 0.295, 0.969, beam);
    box(1.82, 0.296, -0.785, 0.495, 0.064, 1.014, honey);
    for (let i = 0; i < 7; i++) {
      const x = 1.82 + Math.sin(i * 3.7) * 0.118,
        z = -1.17 + i * 0.13,
        y = 0.538 + Math.sin(i * 7) * 0.131;
      pole(V(x, 0.31, z), V(x, y, z), 0.016, "#478246");
      bud(x, y - 0.12, z, 0.092, 0.044, 0.092, "#65a33c");
      bud(x, y, z, 0.085, 0.087, 0.089, bead[1 + (i % 5)]!, 1);
      bud(x, y + 0.045, z + 0.042, 0.051, 0.038, 0.049, "#ffca27");
    }
  }
  if (days >= 7)
    for (let k = 0; k < 14; k++) {
      const x = -2.17 + 0.31 * k,
        high = (a: number) => 1.89 + 0.123 * a * a;
      const l = high(x),
        r = high(x + 0.31);
      pole(V(x, l, 1.62), V(x + 0.31, r, 1.62), 0.015, rope);
      b.add(fromTriangles([x, l, 1.62, x + 0.31, r, 1.62, x + 0.165, (l + r) / 2 - 0.318, 1.62]), {
        color: bead[k % 5]!,
      });
    }
  if (days >= 8) {
    const base = V(-1.39, 0.998, -0.91);
    for (let i = 0; i < 3; i++)
      pole(
        base,
        V(-1.39 + 0.26 * Math.cos(2.094 * i), 0, -0.91 + 0.26 * Math.sin(2.094 * i)),
        0.029,
        beam,
      );
    pole(V(-1.25, 0.968, -0.57), V(-1.55, 1.112, -1.41), 0.078, "#326572", 0.12);
    for (let i = 0; i <= 2; i++) {
      const p = V(-1.26 - i * 0.143, 0.97 + i * 0.067, -0.594 - i * 0.398);
      pole(p, p.clone().add(V(-0.023, 0.009, -0.057)), 0.095 + 0.021 * i, "#d99837");
    }
  }
  if (days >= 9) {
    box(0, 0.009, 0.456, 2.22, 0.019, 1.48, "#9d3c2a");
    for (let i = 0; i < 11; i++)
      box(0, 0.022, -0.18 + 0.13 * i, 2.176, 0.011, 0.095, i % 2 ? linen : teal);
    for (let i = 0; i < 19; i++) box(-1.04 + 0.115 * i, 0.013, 1.212, 0.057, 0.014, 0.15, rope);
  }
  if (days >= 10) {
    box(-1.69, 0.694, 1.18, 1.026, 0.092, 0.312, honey);
    for (let i = 0; i < 6; i++)
      bud(
        -2.092 + i * 0.158,
        0.799,
        1.17,
        0.079,
        0.077 + 0.036 * Math.sin(i * 24),
        0.072,
        bead[i]!,
        1,
      );
  }
  if (days >= 11)
    for (let i = 0; i < 21; i++) {
      const a = i * 0.39;
      bud(
        -1.744 + 0.384 * Math.cos(a),
        1.967 - i * 0.086,
        0.1 + 0.374 * Math.sin(a),
        0.116,
        0.131,
        0.083,
        i % 2 ? "#619b3c" : "#337946",
      );
    }
  if (days >= 12)
    for (let i = 0; i <= 20; i++) {
      const x = (i - 10) * 0.214,
        y = 1.561 + 0.121 * x * x;
      if (i > 0)
        pole(V(x - 0.214, 1.561 + 0.121 * (x - 0.214) ** 2, -0.328), V(x, y, -0.328), 0.01, beam);
      glow.bud(x, y - 0.038, -0.328, 0.046, 0.056, 0.047, i % 2 ? "#ffde87" : "#fff4ae", 1);
    }
  // Each season fills 12 spaces per craft, then older pieces are repainted.
  // This keeps the cost bounded even after years of real-world uptime.
  for (let i = 0; i < Math.min(48, repeats); i++) {
    const k = Math.floor(i / 4),
      x = k % 2 ? 1 : -1,
      j = Math.floor(k / 2);
    const c = colour(i + (i < repeats % 48 && repeats >= 48 ? 1 : 0));
    if (i % 4 === 0)
      box(x * (1.166 + 0.173 * j), 0.448, 1.555, 0.139, 0.183, 0.047, c, 0.1 * Math.sin(i));
    if (i % 4 === 1) box((j - 2.5) * 0.294, 0.039, 0.445 + x * 0.208, 0.265, 0.016, 0.287, c);
    if (i % 4 === 2) {
      const u = x * (1.09 + j * 0.202),
        v = 0.691 - 0.212 * Math.sin(0.58 * j);
      pole(V(u, v, -1.474), V(u, v - 0.151, -1.474), 0.01, linen);
      bud(u, v - 0.169, -1.474, 0.043, 0.064, 0.043, c, 1);
    }
    if (i % 4 === 3) {
      const u = x * 2.122,
        z = -1.3 + j * 0.171;
      pole(V(u, 0.02, z), V(u, 0.522, z), 0.015, "#467738");
      bud(u, 0.54, z, 0.086, 0.115, 0.102, c, 1);
    }
  }
}

// A partly made piece held in both sets of paws. It changes with the job.
function handicraft(days: number) {
  const b = new Builder(882);
  const { bud, pole, box } = craft(b);
  const project = days < 12 ? days : [12, 8, 5, 4][days % 4]!;
  if (project === 0 || project === 8 || project === 2) {
    for (const s of signs) {
      const colour = project === 2 ? (s === 1 ? linen : coral) : s < 0 ? teal : coral;
      bud(0.107 * s, 0, 0, 0.163, 0.07, 0.15, colour, 1);
      box(0.107 * s, 0.032, 0, 0.037, 0.076, 0.219, linen);
    }
  } else if (project === 7) {
    pole(V(-0.22, 0, 0), V(0.2, 0, 0), 0.041, "#326572", 0.09);
    for (const x of [-0.21, 0, 0.19])
      pole(V(x, 0, 0), V(x + 0.032, 0, 0), 0.077 + x * 0.14, "#d99837");
  } else if (project === 4 || project === 10) {
    box(0, -0.043, 0, 0.35, 0.13, 0.186, honey);
    for (let i = 0; i < 3; i++) {
      bud((i - 1) * 0.099, 0.041, 0, 0.073, 0.087, 0.086, "#589b32");
      bud((i - 1) * 0.099, 0.111, 0, 0.051, 0.053, 0.049, bead[i + 1]!);
    }
  } else if (project === 3) {
    bud(0, 0, 0, 0.142, 0.135, 0.124, "#ffb951", 2);
    for (const s of signs) box(0, 0.123 * s, 0, 0.182, 0.044, 0.166, beam);
  } else if (project === 12) {
    box(0, 0, 0, 0.37, 0.153, 0.058, bead[days % 7]!, 0.06);
    box(0, 0, 0.032, 0.093, 0.091, 0.01, linen, 0.78);
  } else {
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * 0.069,
        y = 0.99 * x * x - 0.063;
      bud(x, y, 0, 0.046, project === 6 ? 0.134 : 0.064, 0.051, project === 1 ? rope : bead[i]!, 1);
    }
  }
  return b;
}
export function createTreehouse(mats: Materials) {
  const group = new THREE.Group();
  group.position.set(TREE[0], LOFT_Y, TREE[1]);
  group.rotation.y = TREE_AZ;
  const frame = new Builder(88),
    leaves = new Builder(95);
  house(frame, leaves);
  const mesh = (b: Builder, m: THREE.Material, shadow = true) => {
    const part = new THREE.Mesh(b.build(), m);
    part.castShadow = shadow;
    part.receiveShadow = shadow;
    group.add(part);
    return part;
  };
  mesh(frame, mats.matteDouble);
  const canopy = mesh(leaves, mats.windy);
  canopy.customDepthMaterial = mats.windyDepth;
  const lightMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  const fittings = mesh(new Builder(), mats.matteDouble),
    lamps = mesh(new Builder(), lightMat, false);
  const unlit = new THREE.PointLight(0xffac57, 0, 5.7, 2);
  unlit.position.set(0, 1.54, 0.36);
  group.add(unlit);
  const chime = new Builder();
  const c = craft(chime);
  c.pole(V(0, 0.065, 0), V(0, -0.28, 0), 0.012, rope);
  c.pole(V(-0.236, -0.28, 0), V(0.236, -0.28, 0), 0.022, honey);
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.096;
    c.pole(V(x, -0.28, 0), V(x, -0.74 + 0.08 * Math.abs(i), 0), 0.008, rope);
    for (let j = 0; j < 3; j++)
      c.bud(
        x,
        -0.394 - j * 0.152 + 0.031 * j * Math.abs(i),
        0,
        0.049,
        0.059,
        0.038,
        bead[(i + j + 4) % 7]!,
      );
  }
  const chimes = mesh(chime, mats.matteDouble);
  chimes.position.set(1.866, 2.192, 0.55);
  const bundle = mesh(new Builder(), mats.matte);
  const line = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.014, 1, 6),
    new THREE.MeshLambertMaterial({ color: rope }),
  );
  group.add(line);
  const a = V(0, 0, 0),
    d = V(0, 0, 0),
    up = V(0, 1, 0);
  let current = -1;
  return {
    group,
    update(
      sim: Simulation,
      nori: PandaRig,
      miso: PandaRig,
      time: number,
      night: number,
      calm: boolean,
    ) {
      const days = sim.life.treehouse.days;
      if (days !== current) {
        current = days;
        const b = new Builder(331),
          lit = new Builder(991);
        additions(days, b, lit);
        bundle.geometry.dispose();
        bundle.geometry = handicraft(days).build();
        fittings.geometry.dispose();
        lamps.geometry.dispose();
        fittings.geometry = b.build();
        lamps.geometry = lit.build();
        fittings.visible = days > 0;
        lamps.visible = days >= 4;
        chimes.visible = days >= 6;
      }
      chimes.rotation.z = calm ? 0 : Math.sin(time * 1.421) * (0.035 + 0.076 * sim.weather.wind);
      unlit.intensity =
        days < 4 ? 0 : (1.7 + night * 2.9) * (calm ? 1 : 1 + 0.012 * Math.sin(time * 3.6));
      line.visible = bundle.visible = sim.perch === "work" && sim.nori.gesture === "join";
      if (bundle.visible) {
        group.worldToLocal(a.copy(nori.pawRWorld));
        group.worldToLocal(d.copy(miso.pawLWorld));
        line.position.lerpVectors(a, d, 0.5);
        d.sub(a);
        line.scale.y = d.length();
        line.quaternion.setFromUnitVectors(up, d.normalize());
        bundle.position.copy(line.position);
        bundle.rotation.y = 0.11 * Math.sin(sim.perchAge * 5);
      }
    },
    dispose() {
      group.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
      lightMat.dispose();
      line.material.dispose();
      unlit.dispose();
    },
  };
}
