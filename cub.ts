import * as T from "three";
import { portrait } from "./portrait";
export function cub(miso = false) {
  const root = new T.Group(),
    torso = new T.Group(),
    arms: T.Group[] = [],
    legs: T.Group[] = [];
  const charcoal = 0x242733,
    pearl = 0xfffbf2,
    cloth = miso ? 0xf86835 : 0x008e87;
  const add = (
    parent: T.Object3D,
    geo: T.BufferGeometry,
    c: number,
    x: number,
    y: number,
    z: number,
    flat = false,
  ) => {
    const piece = new T.Mesh(geo, new T.MeshStandardMaterial({ color: c, flatShading: flat }));
    piece.castShadow = piece.receiveShadow = true;
    piece.position.set(x, y, z);
    parent.add(piece);
    return piece;
  };
  const oval = (
    parent: T.Object3D,
    c: number,
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
  ) => {
    const mesh = add(parent, new T.SphereGeometry(1, 16, 12), c, x, y, z, true);
    mesh.scale.set(rx, ry, rz);
    return mesh;
  };
  const { head, ears, eyes } = portrait(miso);
  torso.position.y = 0.54;
  root.add(torso);
  head.position.set(0, 0.86, 0.09);
  head.scale.setScalar(0.58);
  torso.add(head);
  const bellyGeom = new T.SphereGeometry(1, 24, 16),
    attr = bellyGeom.attributes.position;
  for (let i = 0; i < attr.count; i++) {
    const y = attr.getY(i),
      s = 1 - y * 0.17;
    attr.setXYZ(i, attr.getX(i) * s, y, attr.getZ(i) * s);
  }
  bellyGeom.computeVertexNormals();
  add(torso, bellyGeom, pearl, 0, 0, 0, true).scale.set(0.48, 0.57, 0.421);
  oval(torso, charcoal, 0, 0.27, -0.01, 0.46, 0.35, 0.41);
  oval(torso, pearl, 0, -0.22, -0.407, 0.11, 0.12, 0.11);
  for (const s of [-1, 1]) {
    const upper = new T.Group();
    upper.position.set(s * 0.354, 0.298, 0.11);
    upper.rotation.z = -s * 0.18;
    torso.add(upper);
    arms.push(upper);
    oval(upper, charcoal, 0, -0.22, 0, 0.132, 0.315, 0.127);
    const leg = new T.Group();
    leg.position.set(0.265 * s, -0.215, 0.01);
    legs.push(leg);
    torso.add(leg);
    oval(leg, charcoal, 0.018 * s, -0.148, 0, 0.183, 0.255, 0.174);
    const foot = new T.Group();
    leg.add(foot);
    foot.position.set(0, -0.349, 0.058);
    oval(foot, charcoal, 0, 0, 0, 0.165, 0.134, 0.203);
    for (const k of [-1, 0, 1])
      oval(foot, 0x292b39, 0.073 * k, 0.002, 0.137 - 0.015 * Math.abs(k), 0.061, 0.08, 0.076);
    oval(foot, 0x454251, 0, -0.111, 0, 0.079, 0.023, 0.084);
  }
  const collar = add(torso, new T.TorusGeometry(0.356, 0.055, 6, 30), cloth, 0, 0.371, 0, true);
  collar.rotation.x = Math.PI * 0.5;
  collar.scale.y = 0.97;
  const bib = new T.BufferGeometry();
  bib.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      [-0.212, 0.4, 0.317, 0.195, 0.4, 0.314, -0.018, 0.179, 0.432, -0.004, 0.35, 0.435],
      3,
    ),
  );
  bib.setIndex([0, 2, 3, 3, 2, 1, 1, 0, 3]);
  bib.computeVertexNormals();
  add(torso, bib, cloth, 0, 0, 0, true).material.side = T.DoubleSide;
  oval(torso, cloth, -0.336, 0.351, 0.153, 0.087, 0.075, 0.079);
  const loose = oval(torso, cloth, -0.4, 0.349, 0.156, 0.135, 0.053, 0.045);
  loose.rotation.z = 0.42;
  const phase = miso ? 1.5 : 0;
  function pose(t: number, seated = 1, reach = 0) {
    const breath = Math.sin(2.74 * t + phase);
    torso.position.y = 0.704 - seated * 0.17 + breath * 0.005;
    head.position.y = 0.86 + 0.014 * breath;
    head.rotation.x = Math.sin(2.3 * t + phase) * 0.043 - 0.05;
    head.rotation.z = 0.035 * Math.cos(1.4 * t + phase) + (miso ? -0.063 : 0.027);
    for (let i = 0; i < 2; i++) {
      const s = i === 0 ? -1 : 1;
      arms[i].rotation.x =
        -0.58 - seated * 0.285 - Math.sin(t * 8) * s * 0.55 * (1 - seated) - reach * 0.92;
      arms[i].rotation.z = -s * (0.12 + seated * 0.17);
      legs[i].rotation.order = "YXZ";
      legs[i].rotation.y = s * seated * 0.31;
      legs[i].rotation.x = -seated * 1.277 + Math.sin(t * 8) * s * 0.59 * (1 - seated);
      eyes[i].scale.y = 1 - 0.975 * Math.pow(Math.max(0, Math.sin(1.32 * t + phase + 0.58)), 365);
      ears[i].rotation.z = -s * (0.61 + 0.12 * Math.pow(Math.max(0, Math.cos(3 * t + phase + s)), 22));
    }
  }
  pose(0);
  return { root, head, torso, arms, legs, eyes, ears, pose };
}
