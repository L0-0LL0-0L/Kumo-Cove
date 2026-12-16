// The wreck sits beyond the second tidal walk, visible from the lookout.
/** The old ship aground on the shoal beyond the arches: hull, ribs, broken masts and a torn sail. */
import * as THREE from "three";

import { makeRng, smoothstep } from "./mathx";
import { WRECK, WRECK_SHOAL_TOP, WRECK_WALK } from "./world";

import type { FloraBuilders } from "./flora";
import { V, fromTriangles, mat4, mix, noise3, stick, tube } from "./geo";

const LENGTH = 8.6;
const STATIONS = 14;
const ROWS = 5;

const halfBeam = (t: number): number =>
  1.45 * Math.pow(Math.sin(Math.PI * (0.16 + 0.84 * t)), 0.55);
const keelAt = (t: number): number =>
  0.9 * Math.pow(Math.max(0, t - 0.78) / 0.22, 2) + (0.25 * Math.max(0, 0.15 - t)) / 0.15;
const gunwaleAt = (t: number): number => 1.55 + 0.75 * (2 * t - 1) * (2 * t - 1);
const xAt = (t: number): number => -LENGTH / 2 + t * LENGTH;

/** A point on the hull skin: `t` along the keel, `j` up the side, `side` -1 or 1. */
function skin(t: number, j: number, side: number, inset = 0): THREE.Vector3 {
  const a = (j / ROWS) * (Math.PI / 2);
  const keel = keelAt(t);
  return V(
    xAt(t),
    keel + (gunwaleAt(t) - keel) * (1 - Math.cos(a)) + inset * 0.6,
    side * halfBeam(t) * Math.pow(Math.sin(Math.min(a, Math.PI / 2)), 0.8) * (1 - inset),
  );
}

export function buildWreck(f: FloraBuilders): void {
  const rand = makeRng(1873);
  const end = WRECK_WALK[WRECK_WALK.length - 1]!;
  // The bow points back along the walkway; the deck heels south, toward the camp.
  const heading = Math.atan2(-(end[1] - WRECK[1]), end[0] - WRECK[0]);
  const m = mat4(WRECK[0], WRECK_SHOAL_TOP - 0.15, WRECK[1], heading, 1, -0.36, 0.1);
  const w = new THREE.Vector3();
  const algae = new THREE.Color("#4f6f5a");
  const weathered =
    (base: THREE.ColorRepresentation, pale: THREE.ColorRepresentation) => (p: THREE.Vector3) => {
      const c = mix(base, pale, noise3(p, 1.7) * 0.7);
      const wy = w.copy(p).applyMatrix4(m).y;
      c.lerp(algae, smoothstep(0.4, -0.3, wy) * 0.65);
      return c;
    };
  const wood = weathered("#6b4a36", "#8a6748");
  const dark = weathered("#5a4130", "#6f523b");
  const paint = weathered("#4d7f7a", "#7fa59a");
  const add = (
    geo: THREE.BufferGeometry,
    color: THREE.ColorRepresentation | ((p: THREE.Vector3) => THREE.Color) = wood,
    local?: THREE.Matrix4,
  ) => f.solid.add(geo, { m: local ? m.clone().multiply(local) : m, color, jitter: 0.07 });
  const both = (
    out: number[],
    a: THREE.Vector3,
    b: THREE.Vector3,
    c: THREE.Vector3,
    d: THREE.Vector3,
  ) => {
    for (const v of [a, b, c, a, c, d, a, c, b, a, d, c]) out.push(v.x, v.y, v.z);
  };

  // Planking, one colour per strake, seen from both sides.
  const strakes = [
    weathered("#49372c", "#5a4435"),
    weathered("#73523a", "#8a6748"),
    weathered("#65472f", "#7d5a40"),
    weathered("#7a573d", "#93704f"),
    paint,
  ];
  for (let j = 0; j < ROWS; j++) {
    const tris: number[] = [];
    for (const side of [-1, 1]) {
      for (let i = 0; i < STATIONS; i++) {
        const stove = side === 1 && i >= 5 && i <= 7 && (j === 2 || j === 3);
        const torn = j === ROWS - 1 && ((side === -1 && i >= 4 && i <= 6) || rand() < 0.14);
        if (stove || torn) continue;
        const t0 = i / STATIONS;
        const t1 = (i + 1) / STATIONS;
        both(
          tris,
          skin(t0, j, side),
          skin(t1, j, side),
          skin(t1, j + 1, side),
          skin(t0, j + 1, side),
        );
      }
    }
    both(tris, skin(0, j, -1), skin(0, j, 1), skin(0, j + 1, 1), skin(0, j + 1, -1));
    add(fromTriangles(tris), strakes[j]!);
  }

  // Ribs along the inside of the planking.
  for (let i = 1; i < STATIONS; i++) {
    const t = i / STATIONS;
    for (const side of [-1, 1]) {
      const pts: THREE.Vector3[] = [];
      for (let j = 0; j <= ROWS; j++) pts.push(skin(t, j * 0.98, side, 0.05));
      add(
        tube(pts, () => 0.055, 4),
        dark,
      );
    }
  }

  // Decks fore and aft, with bare beams across the collapsed waist.
  const deck: number[] = [];
  const deckY = (t: number): number => gunwaleAt(t) - 0.3;
  for (let i = 0; i < STATIONS; i++) {
    if (i >= 4 && i <= 8) continue;
    const t0 = i / STATIONS;
    const t1 = Math.min(0.985, (i + 1) / STATIONS);
    const b0 = halfBeam(t0) * 0.93;
    const b1 = halfBeam(t1) * 0.93;
    both(
      deck,
      V(xAt(t0), deckY(t0), -b0),
      V(xAt(t1), deckY(t1), -b1),
      V(xAt(t1), deckY(t1), b1),
      V(xAt(t0), deckY(t0), b0),
    );
  }
  add(fromTriangles(deck), weathered("#8a6a4c", "#a5845f"));
  for (let i = 4; i <= 9; i++) {
    const t = i / STATIONS;
    const b = halfBeam(t) * 0.9;
    const broken = i === 6 || i === 7;
    add(
      stick(
        V(xAt(t), deckY(t), -b),
        V(xAt(t), deckY(t) - (broken ? 0.5 : 0), broken ? 0.1 : b),
        0.07,
        0.06,
        4,
      ),
    );
  }

  // Stern cabin with two dark windows on the low side, and the rudder.
  const cabinY = deckY(0.1) + 0.42;
  add(new THREE.BoxGeometry(1.5, 0.84, 1.7), wood, mat4(-3.35, cabinY, 0));
  add(new THREE.BoxGeometry(1.8, 0.1, 2), paint, mat4(-3.35, cabinY + 0.47, 0, 0, 1, 0, 0.05));
  for (const wx of [-3.7, -3.0])
    add(new THREE.BoxGeometry(0.3, 0.3, 0.06), "#2a2422", mat4(wx, cabinY + 0.05, -0.86));
  add(new THREE.BoxGeometry(0.9, 1.3, 0.09), dark, mat4(-4.55, 0.85, 0));

  // Foremast still standing with its yard; the mainmast snapped and fell over the low side.
  const mastTop = V(1.3, 5.3, 0.05);
  add(stick(V(1.5, 0.3, 0), mastTop, 0.13, 0.07, 6));
  add(stick(V(1.36, 4.05, -1.55), V(1.36, 4.15, 1.55), 0.055, 0.045, 5));
  add(new THREE.CylinderGeometry(0.3, 0.22, 0.26, 7), dark, mat4(1.32, 4.7, 0.04));
  add(stick(V(-1, 0.3, 0), V(-1.08, 2.1, 0.08), 0.15, 0.13, 6));
  add(stick(V(-1.1, 2.0, 0), V(-0.1, 0.75, -3.9), 0.12, 0.06, 6));
  add(stick(V(-0.75, 1.6, -1.2), V(-0.55, 1.75, -2.9), 0.04, 0.035, 4));
  const bowT = 0.96;
  const sprit = V(5.7, gunwaleAt(bowT) + 0.85, 0);
  add(stick(V(xAt(bowT) - 0.5, gunwaleAt(bowT) - 0.1, 0), sprit, 0.085, 0.04, 5));
  const rope = "#b9a57f";
  add(stick(mastTop, sprit, 0.014, 0.014, 4), rope);
  for (const side of [-1, 1])
    add(stick(V(1.34, 4.6, 0), skin(0.5, ROWS, side), 0.014, 0.014, 4), rope);

  // A cask left on the foredeck.
  add(
    new THREE.CylinderGeometry(0.2, 0.2, 0.42, 8),
    (p) => mix("#8f6a45", "#4a3a30", Math.abs(p.y) > 0.1 && Math.abs(p.y) < 0.17 ? 1 : 0),
    mat4(2.9, deckY(0.85) + 0.2, 0.25, 0.4, 1, 0, 1.45),
  );

  // What is left of the sail, hanging from the yard and moving with the wind.
  const cols = 6;
  const rows = 5;
  const hem = Array.from({ length: cols + 1 }, () => 1.75 + rand() * 0.75);
  const cloth = (c: number, r: number): THREE.Vector3 => {
    const u = c / cols;
    const v = r / rows;
    const y = 4.05 + (hem[c]! - 4.05) * v + 0.1 * (u - 0.5);
    return V(1.34 - 0.32 * Math.sin(Math.PI * u) * v, y, -1.4 + 2.8 * u);
  };
  for (let r = 0; r < rows; r++) {
    const tris: number[] = [];
    for (let c = 0; c < cols; c++) {
      if (r >= 2 && rand() < 0.2 + r * 0.08) continue;
      const a = cloth(c, r);
      const b = cloth(c + 1, r);
      const d = cloth(c, r + 1);
      const e = cloth(c + 1, r + 1);
      for (const v of [a, d, b, b, d, e]) tris.push(v.x, v.y, v.z);
    }
    if (tris.length === 0) continue;
    f.windy.add(fromTriangles(tris), {
      m,
      color: r % 2 === 1 ? "#c98a70" : "#e2d2ac",
      sway: (p) => smoothstep(4.0, 1.8, p.y) * 0.7,
      jitter: 0.05,
    });
  }
  const px = mastTop.x;
  f.windy.add(
    fromTriangles([
      px,
      5.28,
      0.05,
      px,
      5.02,
      0.05,
      px,
      5.2,
      0.45,
      px,
      5.2,
      0.45,
      px,
      5.02,
      0.05,
      px,
      5.06,
      0.75,
    ]),
    { m, color: "#c2604f", sway: (p) => Math.abs(p.z - 0.05) * 0.9, jitter: 0.04 },
  );
}
