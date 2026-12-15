import * as T from "three";

// Dimensions relative to half head width. The same implicit surface places the
// eye markings and defines the muzzle, so neither pops free in profile.
export function portrait(miso: boolean) {
  const head = new T.Group(),
    eyes: T.Group[] = [],
    ears: T.Group[] = [];
  const ivory = 0xfffbf2,
    patch = 0x33333e,
    fur = 0x282937,
    ink = 0x100f19;
  const solid = (
    parent: T.Object3D,
    geo: T.BufferGeometry,
    c: number,
    x: number,
    y: number,
    z: number,
    flat = false,
  ) => {
    const mesh = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({ color: c, flatShading: flat, roughness: 0.88 }),
    );
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const oval = (
    p: T.Object3D,
    c: number,
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    d: number,
  ) => {
    const o = solid(p, new T.SphereGeometry(1, 16, 10), c, x, y, z);
    o.scale.set(a, b, d);
    return o;
  };
  const width = (y: number) => 1 - 0.085 * y + 0.034 * Math.cos((y + 0.32) * 3.8);
  const cheek = (x: number, y: number) => Math.exp(-(x * x * 7 + (y + 0.35) ** 2 * 8)) * 0.135;
  const sp = (x: number, e: number) => Math.sign(x) * Math.abs(x) ** e;
  const depth = (x: number, y: number) =>
    0.842 *
      Math.pow(
        Math.max(0.001, 1 - Math.abs(y / 0.92) ** 2.48 - Math.abs(x / width(y)) ** 2.48),
        1 / 2.48,
      ) +
    cheek(x, y);
  const skin = new T.SphereGeometry(1, 32, 18),
    pos = skin.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = sp(pos.getY(i), 2 / 2.48) * 0.92,
      x = sp(pos.getX(i), 2 / 2.48) * width(y),
      z = sp(pos.getZ(i), 2 / 2.48) * 0.842;
    pos.setXYZ(i, x, y, z + cheek(x, y) * T.MathUtils.smoothstep(z, 0, 0.5));
  }
  skin.computeVertexNormals();
  solid(head, skin, ivory, 0, 0, 0, true);
  for (const side of [-1, 1]) {
    const ear = new T.Group();
    ear.position.set(side * 0.729, 0.713, 0.235);
    ear.rotation.z = -side * 0.61;
    head.add(ear);
    ears.push(ear);
    oval(ear, fur, 0, 0.025, 0, 0.317, 0.326, 0.224);
    oval(ear, 0x464450, 0, 0.04, 0.095, 0.215, 0.227, 0.145);
    const style = miso ? 0.03 : 0;
    const marking = new T.BufferGeometry(),
      v: number[] = [],
      tri: number[] = [];
    for (let i = 0; i <= 5; i++)
      for (let j = 0; j < 32; j++) {
        const t = (j * Math.PI) / 16,
          r = i / 5,
          u = r * Math.cos(t),
          b = r * Math.sin(t);
        const x = side * (0.463 + (0.249 - 0.022 * b) * u - 0.063 * b),
          y = -0.115 + style + b * 0.318;
        v.push(x, y, depth(x, y) + 0.012 + 0.011 * (1 - r * r));
        if (i) {
          const q = 32 * i + j,
            w = 32 * i + ((j + 1) % 32);
          tri.push(q - 32, q, w, w, w - 32, q - 32);
        }
      }
    marking.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    marking.setIndex(tri);
    marking.computeVertexNormals();
    const m = solid(head, marking, patch, 0, 0, 0);
    m.material.side = T.DoubleSide;
    const eye = new T.Group();
    eye.position.set(side * 0.435, -0.072 + style, depth(0.435, -0.072 + style) + 0.029);
    eye.rotation.y = side * 0.305;
    head.add(eye);
    eyes.push(eye);
    const iris = oval(eye, ink, 0, 0, 0, 0.162, 0.182, 0.062);
    iris.material.roughness = 0.32;
    const star = oval(eye, 0xffffff, -0.05, 0.057, 0.058, 0.036, 0.047, 0.016);
    star.material.emissive.set(0xeeeeff);
    star.castShadow = false;
    const dot = oval(eye, 0xe9f8ff, 0.058, -0.055, 0.058, 0.015, 0.018, 0.007);
    dot.castShadow = false;
  }
  const nose = new T.SphereGeometry(1, 12, 9),
    n = nose.attributes.position;
  for (let i = 0; i < n.count; i++) n.setX(i, n.getX(i) * (0.86 + 0.45 * n.getY(i)));
  nose.computeVertexNormals();
  solid(head, nose, ink, 0, -0.27, depth(0, -0.27) + 0.017).scale.set(0.146, 0.094, 0.076);
  const points = [-0.082, -0.04, 0, 0.04, 0.082].map((x) => {
    const y = -0.437 + (miso ? 0.028 : -0.025) * Math.abs(x / 0.082);
    return new T.Vector3(x, y, depth(x, y) + 0.01);
  });
  solid(head, new T.TubeGeometry(new T.CatmullRomCurve3(points), 8, 0.012, 6, false), ink, 0, 0, 0);
  return { head, eyes, ears };
}
