import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
const { sin, cos, abs, pow, max, min, PI, sqrt } = Math,
  tau = PI * 2;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const ease = T.MathUtils.smoothstep;
let seed = 34251;
function rnd() {
  seed = (Math.imul(1664525, seed) + 1013904223) | 0;
  return (seed >>> 0) / 4294967296;
}
const pick = <A>(choices: A[]) => choices[Math.floor(rnd() * choices.length)];
const col = (c: number | string) => new T.Color(c);
import { boundary as b, heightAt as h, sheltered } from "./world";
const greenery = (x: number, z: number) =>
  max(
    ease(-x + 0.41 * sin(z), 4.05, 5.2),
    ease(-z - 0.45 * x + 0.4 * sin(x * 1.38), 4.83, 5.8),
    ease(z, 5.9, 7.4),
  ) *
  (1 - ease(b(x, z), 0.76, 0.9));
export function coast(scene: T.Scene) {
  seed = 34251;
  let fixed = new T.Group();
  scene.add(fixed);
  const mat = new T.MeshLambertMaterial({ flatShading: true, vertexColors: true, side: T.DoubleSide });
  const paint = (g: T.BufferGeometry, c: number, p: T.Object3D = fixed, x = 0, y = 0, z = 0) => {
    const m = new T.Mesh(
      g,
      new T.MeshLambertMaterial({ color: c, flatShading: true, side: T.DoubleSide }),
    );
    p.add(m);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    return m;
  };
  const egg = (
    c: number,
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    p: T.Object3D = fixed,
    details = 0,
  ) => {
    const m = paint(new T.DodecahedronGeometry(1, details), c, p, x, y, z);
    m.scale.set(rx, ry, rz);
    m.rotation.y = rnd() * tau;
    return m;
  };
  const stick = (
    c: number,
    a: T.Vector3,
    end: T.Vector3,
    r: number,
    r2 = r,
    p: T.Object3D = fixed,
    sides = 7,
  ) => {
    const dir = end.clone().sub(a),
      mid = a.clone().lerp(end, 0.5);
    const m = paint(new T.CylinderGeometry(r2, r, dir.length(), sides), c, p, mid.x, mid.y, mid.z);
    m.quaternion.setFromUnitVectors(V(0, 1, 0), dir.normalize());
    return m;
  };
  function tri(c: number, list: T.Vector3[], p: T.Object3D = fixed) {
    const g = new T.BufferGeometry().setFromPoints(list);
    g.computeVertexNormals();
    return paint(g, c, p);
  }
  const merge = (group: T.Group) => {
    group.updateWorldMatrix(true, true);
    const gs: T.BufferGeometry[] = [],
      inv = group.matrixWorld.clone().invert();
    group.traverse((m) => {
      if (!(m instanceof T.Mesh)) return;
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      g.applyMatrix4(inv.clone().multiply(m.matrixWorld));
      g.deleteAttribute("uv");
      const colors = new Float32Array(g.attributes.position.count * 3);
      for (let j = 0; j < colors.length; j += 3) m.material.color.toArray(colors, j);
      g.setAttribute("color", new T.BufferAttribute(colors, 3));
      gs.push(g);
      m.geometry.dispose();
      m.material.dispose();
    });
    const merged = mergeGeometries(gs);
    group.clear();
    const obj = new T.Mesh(merged, mat);
    obj.castShadow = obj.receiveShadow = true;
    group.add(obj);
    gs.forEach((o) => o.dispose());
  };
  // Heightfield follows the same profile that colours the reef.
  const terrain = new T.PlaneGeometry(34, 34, 194, 194)
    .rotateX(-PI / 2)
    .translate(-3, 0, 2)
    .toNonIndexed();
  const positions = terrain.attributes.position,
    colors = [];
  for (let i = 0; i < positions.count; i += 3) {
    const x = positions.getX(i),
      z = positions.getZ(i),
      y = h(x, z);
    const shade = col(0xffe4b6)
      .lerp(col(0xe7bb8e), 1 - ease(y, 0.045, 0.28))
      .lerp(col(0x8c7966), z < 0 && x > 1.3 ? 1 - ease(y, -0.07, 0.15) : 0)
      .lerp(col(0x98c850), greenery(x, z))
      .multiplyScalar(0.946 + 0.062 * rnd());
    for (let j = 0; j < 3; j++) {
      positions.setY(i + j, h(positions.getX(i + j), positions.getZ(i + j)));
      colors.push(shade.r, shade.g, shade.b);
    }
  }
  terrain.computeVertexNormals();
  terrain.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const land = new T.Mesh(terrain, mat);
  land.receiveShadow = true;
  scene.add(land);
  const uniforms = {
    t: { value: 0 },
    tide: { value: 0 },
    shine: { value: 1 },
    mist: { value: col(0xfff7e3) },
    deep: { value: col(0x138bab) },
    aqua: { value: col(0x49ddd0) },
  };
  const waterGeo = new T.PlaneGeometry(1, 1, 180, 180).rotateX(-PI / 2);
  const waterPos = waterGeo.attributes.position,
    raw = [];
  for (let i = 0; i < waterPos.count; i++) {
    let x = waterPos.getX(i) * 2,
      z = waterPos.getZ(i) * 2;
    x = x * 22 + pow(x, 7) * 190;
    z = z * 22 + pow(z, 7) * 190;
    waterPos.setXYZ(i, x, 0, z);
    raw.push(h(x, z));
  }
  waterGeo.setAttribute("floorH", new T.Float32BufferAttribute(raw, 1));
  const ocean = new T.Mesh(
    waterGeo,
    new T.ShaderMaterial({
      uniforms,
      vertexShader: `
 uniform float t,tide;
 attribute float floorH;
 varying vec2 uvw;
 varying float depth,lum;
 void main(){
   vec3 p=position; uvw=p.xz;
   float wave=.03*sin(p.z*2.8+p.x*1.2-t*1.7)+.022*cos(p.z*1.2+t*1.23-p.x*2.2);
   p.y=wave+tide;depth=p.y-floorH;
   lum=.5+wave*6.;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`,
      fragmentShader: `
 varying vec2 uvw;varying float depth,lum;uniform vec3 mist,deep,aqua;uniform float shine,t;
 float wave(vec2 p){return sin(2.0*p.x+.5*sin(4.*p.y+t*.4)+t*.82)+cos(6.*p.y+t*.76+sin(3.*p.x+t*.22));}
 void main(){
    float d=length(uvw-cameraPosition.xz);
    float n=wave(uvw*vec2(1.3,2.8));
    float h=depth+.018*n;
    vec3 sea=mix(vec3(.51,.92,.73),aqua,smoothstep(0.,.82,h));
    sea=mix(sea,deep,smoothstep(.6,4.,h))*(.85+.3*lum+.035*n);
    float sheen=smoothstep(1.86,2.,n)*.94;
    float w=sin(h*20.+t*2.05+sin(uvw.x*1.36)+.42*n);
    float edge=max(1.-smoothstep(.018,.085,h),smoothstep(.90,.99,w)*(1.-smoothstep(.0,.67,h))*.74);
    vec3 c=mix(sea,vec3(.95,1.,1.),clamp(edge+sheen,0.,1.))*shine;
    c=mix(c,mist,smoothstep(14.,115.,d)*.86);
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
 }`,
    }),
  );
  scene.add(ocean);
  const fronds: { group: T.Group; id: number }[] = [];
  const leaf = (
    a: T.Vector3,
    angle: number,
    len: number,
    up: number,
    curve: number,
    w: number,
    c: number,
    p: T.Object3D = fixed,
    slits = false,
  ) => {
    const steps = slits ? 19 : 6,
      points: T.Vector3[] = [];
    const ridge = (k: number, s: number) => {
      const f = k / steps,
        span = w * (0.06 + pow(sin(PI * f), 0.75)) * (slits && s && k % 4 === 3 ? 0.22 : 1);
      return a
        .clone()
        .add(
          V(
            cos(angle) * f * len + s * sin(angle) * span,
            up * f + curve * sin(PI * f) - abs(s) * w * 0.32,
            sin(angle) * f * len - s * cos(angle) * span,
          ),
        );
    };
    for (let j = 0; j < steps; j++)
      for (let s of [-1, 1])
        points.push(
          ridge(j, 0),
          ridge(j, s),
          ridge(j + 1, 0),
          ridge(j + 1, 0),
          ridge(j, s),
          ridge(j + 1, s),
        );
    tri(c, points, p);
  };
  const bark = [0x83452c, 0xa45f38, 0xad693e, 0xc37b46];
  const leafs = [0x447e3a, 0x77b949, 0x428f55, 0x9cc83f, 0x398847, 0x60b45d];
  const bush = (x: number, z: number, k: number) => {
    if (sheltered(x, z) || (x > -4.5 && x < -1.55 && z < -1.4 && z > -3.88)) return;
    const y = h(x, z) - 0.05;
    for (let n = 0; n < 10; n++)
      leaf(
        V(x, y, z),
        n * 2.4,
        0.38 * k + rnd() * k,
        (0.23 + rnd() * 0.77) * k,
        k * 0.29,
        k * (0.09 + rnd() * 0.14),
        pick(leafs),
      );
  };
  const palm = (x: number, z: number, height: number, lean: number, side: number) => {
    const top = (k: number) => V(x + lean * k * (1.5 - k * 0.5), h(x, z) + k * height, z + side * k * k);
    for (let i = 0; i < 14; i++) {
      let a = top(i / 14),
        e = top((i + 1) / 14),
        w = 0.048 * height * (1 - i * 0.023);
      stick(pick(bark), a, e, w, w * 0.81, fixed, 9);
      stick(0x754633, a, a.clone().lerp(e, 0.12), w + 0.004, w * 0.96);
    }
    const group = new T.Group();
    group.position.copy(top(1));
    scene.add(group);
    fronds.push({ group, id: rnd() * 5 });
    for (let j = 0; j < 16; j++) {
      let size = height * (0.43 + 0.25 * rnd());
      leaf(
        V(),
        j * 2.4,
        size,
        size * (-0.57 + j * 0.052),
        size * 0.27,
        size * 0.165,
        pick(leafs),
        group,
        true,
      );
    }
    for (let j = 0; j < 6; j++)
      egg(
        0x84512b,
        0.22 * cos(j * 1.2),
        -0.17 - rnd() * 0.18,
        0.22 * sin(j * 1.2),
        0.18,
        0.245,
        0.18,
        group,
      );
    merge(group);
    bush(x, z, 1.3);
  };
  palm(-4.65, -0.75, 4.3, 0.66, 0.3);
  palm(-5.4, -2.6, 5.3, -1, -0.3);
  palm(-1.68, -4.4, 3.57, 0.56, 0.1);
  palm(-2.3, -4.9, 3.95, 0.48, 0.4);
  palm(4.23, 2.35, 3.71, -0.48, 0.6);
  palm(-8.3, 2, 5.4, 1, -0.4);
  palm(-7.2, 6.5, 4.9, 0.5, -0.5);
  for (let i = 0; i < 68; i++) {
    let x = rnd() * 12 - 10.6,
      z = rnd() * 14 - 6;
    if (greenery(x, z) > 0.46) bush(x, z, 0.65 + rnd() * 0.87);
  }
  for (let i = 0; i < 90; i++) {
    let x = -3.35 + rnd() * 5.2,
      z = -4 - rnd() * 1.13;
    if (h(x, z) > 0.04 && x < 0.25) bush(x, z, 0.26 + rnd() * 0.44);
  }
  for (let i = 0; i < 52; i++) {
    const x = -5.4 + rnd() * 3,
      z = -5.05 + rnd() * 1.45,
      y = h(x, z);
    if (y < 0 || (x > -4.37 && x < -1.3 && z > -4.16)) continue;
    const a = V(x, y - 0.03, z),
      end = V(x - 0.42 + rnd() * 0.75, y + 1.12 + rnd() * 2.8, z + 0.34 * rnd());
    stick(pick([0x6aa142, 0x97bb41, 0xb8c650]), a, end, 0.064, 0.044);
    for (let j = 1; j <= 6; j++) {
      const mid = a.clone().lerp(end, j / 6);
      stick(0x59832d, mid.clone().add(V(0, -0.03, 0)), mid, 0.065, 0.065);
      if (j >= 4)
        for (let k = 0; k < 3; k++) leaf(mid, j * 5 + k * 0.75, 0.55, -0.18, 0.21, 0.078, pick(leafs));
    }
  }
  // Stones and little offshore stacks
  const rocks = [0x68717e, 0x746866, 0x847f84, 0x9d9492];
  for (let i = 0; i < 110; i++) {
    const x = rnd() * 15 - 10,
      z = rnd() * 12 - 6;
    if (b(x, z) < 0.86 || b(x, z) > 1.03 || (x > -1 && x < 4 && z < 0)) continue;
    const r = 0.16 + rnd() * 0.69;
    egg(pick(rocks), x, h(x, z) - 0.06, z, r, r * (0.31 + rnd() * 0.53), r * 0.81);
  }
  for (const [x, z, base] of [
    [5.9, -23, 2],
    [11.3, -24.3, 3.4],
    [16, -25, 2],
    [-6, -31, 3.5],
    [-19, -21, 5],
    [31, 4, 3],
    [-21, 23, 2.8],
    [12, 30, 3.3],
  ]) {
    for (let j = 0; j < 14; j++) {
      const px = x + (rnd() - 0.5) * base,
        pz = z + (rnd() - 0.5) * base,
        sz = 0.7 + base * rnd();
      egg(pick(rocks), px, 0.1, pz, 0.46 * sz, sz, 0.45 * sz);
      if (j % 3 === 1) egg(pick(leafs), px, sz * 0.8, pz, sz * 0.29, sz * 0.175, sz * 0.29);
    }
  }
  for (let j = 0; j < 8; j++)
    egg(pick(rocks), 6.12 + j * 0.686, 2.04 + 0.71 * sin(j * 0.35), -23 - j * 0.18, 0.68, 0.55, 0.83);
  // The old causeway and its leaning stone gates.
  for (let j = 0; j < 2; j++) {
    const x = 4.58 + j * 2.26,
      z = -8.76 - j * 0.46,
      side = j ? -0.21 : 0.19;
    for (const s of [-1, 1]) {
      stick(
        0x7d808d,
        V(x + s * 0.99, -0.65, z),
        V(x + s * 0.83 + side, 1.59 + 0.35 * j, z + 0.14),
        0.425,
        0.28,
      );
      egg(0x929399, x + s * 0.44 + side, 1.68 + 0.35 * j, z + 0.12, 0.69, 0.27, 0.48);
      egg(0x82847d, x + s * 1.02, 0.03, z, 0.61, 0.525, 0.64);
      egg(0x7ca94c, x + s * 0.57 + side, 1.89 + 0.35 * j, z + 0.08, 0.37, 0.085, 0.34);
    }
  }
  for (let j = 0; j < 8; j++) {
    const x = -4.67 + 0.49 * (rnd() - 0.5),
      z = 0.29 - j * 0.22,
      y = h(x, z);
    const a = V(x, y, z),
      e = V(x - 0.33, y + 1.72 + rnd(), z - 0.13);
    stick(0x839e3c, a, e, 0.057, 0.037);
    for (let k = 0; k < 5; k++)
      leaf(a.clone().lerp(e, 0.61 + rnd() * 0.4), k * 2.43, 0.53, -0.14, 0.16, 0.088, pick(leafs));
  }
  for (let j = 0; j < 4; j++) {
    const x = -1.04 + j * 0.105;
    stick(0xb2ae55, V(x, 0.32, -2.66), V(x, 0.86 + j * 0.036, -2.66), 0.057);
    stick(0x849444, V(x, 0.76, -2.66), V(x, 0.78, -2.66), 0.061);
  }
  stick(0x8a6631, V(-1.25, 0.94, -2.69), V(-0.48, 1.02, -2.69), 0.042);
  egg(0x978675, 1.83, h(1.83, -0.68) - 0.042, -0.68, 0.26, 0.088, 0.212);
  // The sail shelter
  const hut = new T.Group();
  hut.position.set(-2.78, h(-2.78, -2.4) - 0.01, -2.41);
  hut.rotation.y = 0.42;
  fixed.add(hut);
  const mast = 0x774224,
    canvas = 0xffb631,
    lightCanvas = 0xffd773,
    detail = 0xd05732;
  const border = (a: T.Vector3, b: T.Vector3) => stick(0xffe3aa, a, b, 0.021, 0.022, hut, 5);
  for (const s of [-1, 1]) {
    for (const z of [-1.08, 1.08]) {
      stick(mast, V(s * 1.34, -0.08, z), V(s * -0.12, 2.25, z), 0.066, 0.058, hut);
      stick(0xffe2a2, V(s * 1.18, 0.23, z), V(s * 1.64, 0, z * 1.54), 0.014, 0.013, hut);
      stick(mast, V(s * 1.64, -0.05, z * 1.54), V(s * 1.68, 0.19, z * 1.54), 0.036, 0.038, hut);
    }
    for (let j = 0; j < 7; j++) {
      const panel = (n: number, f: number) =>
        V(
          s * (1.36 * f - 0.035 * sin(f * PI)),
          2.2 - 2.15 * f - 0.16 * sin((n * PI) / 7),
          -1.2 + (n * 2.4) / 7,
        );
      for (let k = 0; k < 3; k++) {
        const a = panel(j, k / 3),
          b = panel(j + 1, k / 3),
          d = panel(j, (k + 1) / 3),
          e = panel(j + 1, (k + 1) / 3);
        tri(
          [0xffac29, canvas, 0xffb638, 0xffba33, canvas, 0xffb638, lightCanvas][j],
          [a, b, d, d, b, e],
          hut,
        );
        if (j === 6) border(b, e);
        if (j === 2 || j === 5) border(a, d);
      }
      border(panel(j, 1), panel(j + 1, 1));
    }
    tri(0xdf8725, [V(0, 2.06, 1.19), V(s * 1.32, 0.038, 1.19), V(s * 0.895, 0.26, 1.19)], hut);
    ovalBed(s);
    function ovalBed(side: number) {
      const hue = side < 0 ? 0x149993 : 0xff643c;
      egg(hue, side * 0.48, 0.115, 0.04, 0.43, 0.12, 0.89, hut, 1);
      stick(
        0xffedc9,
        V(side * 0.48 - 0.34, 0.22, -0.55),
        V(side * 0.48 + 0.34, 0.22, -0.55),
        0.16,
        0.15,
        hut,
        10,
      );
      for (let l = -1; l <= 1; l += 2)
        stick(
          0xa95d32,
          V(side * 0.48 + l * 0.23, 0.22, -0.55),
          V(side * 0.48 + l * 0.23 + 0.045, 0.22, -0.55),
          0.165,
          0.165,
          hut,
          10,
        );
    }
  }
  tri(0xb46728, [V(-1.32, 0, -1.08), V(1.32, 0, -1.08), V(0, 2.08, -1.08)], hut);
  stick(mast, V(0, 2.066, -1.42), V(0, 2.066, 1.39), 0.061, 0.061, hut);
  for (let j = 0; j < 4; j++)
    stick(0xffd999, V(0, 2.065, 1.11 + j * 0.044), V(0, 2.065, 1.145 + j * 0.044), 0.099, 0.099, hut);
  const flags: T.Group[] = [];
  function garland(a: T.Vector3, e: T.Vector3, count: number) {
    const knot = (i: number) =>
      a
        .clone()
        .lerp(e, i / count)
        .add(V(0, -0.36 * sin((PI * i) / count), 0));
    for (let j = 0; j < count; j++) {
      stick(0x9a5427, knot(j), knot(j + 1), 0.012);
      const g = new T.Group();
      scene.add(g);
      flags.push(g);
      g.position.copy(knot(j + 0.5));
      const v = knot(j + 1)
        .sub(knot(j))
        .multiplyScalar(0.4);
      tri(
        [0xf56645, 0xffdc7e, 0xfdf2c9, 0x279e96][j % 4],
        [v, v.clone().negate(), V(0.02, -0.236, 0.055)],
        g,
      );
    }
  }
  const ridge = hut.localToWorld(V(0, 2.18, 1.16));
  garland(ridge, V(-1.21, 3.05, -4.4), 10);
  garland(ridge, V(-4.1, 3.25, -0.54), 7);
  const bell = new T.Group();
  scene.add(bell);
  bell.position.copy(hut.localToWorld(V(0, 2.08, 1.39)));
  stick(0x6b4935, V(), V(0, -0.23, 0), 0.022, 0.022, bell);
  stick(0xe79919, V(0, -0.21, 0), V(0, -0.44, 0), 0.085, 0.168, bell, 12);
  stick(0xffcf54, V(0, -0.42, 0), V(0, -0.465, 0), 0.181, 0.181, bell, 12);
  egg(0x895321, 0, -0.486, 0, 0.054, 0.06, 0.054, bell);
  // The fine crack is just visible along the swinging lip.
  stick(0x774823, V(0.021, -0.334, 0.133), V(-0.015, -0.4, 0.157), 0.009, 0.007, bell);
  stick(0x774823, V(-0.015, -0.4, 0.157), V(0.026, -0.465, 0.18), 0.007, 0.012, bell);
  const lamp = new T.Group();
  lamp.position.copy(hut.localToWorld(V(-0.966, 0.91, 1.28)));
  scene.add(lamp);
  stick(0x582f1f, V(0, 0.23, 0), V(0, 0.026, 0), 0.012, 0.012, lamp);
  stick(0x623923, V(0, 0.027, 0), V(0, -0.029, 0), 0.062, 0.12, lamp);
  const pane = stick(0xf9aa39, V(0, -0.029, 0), V(0, -0.205, 0), 0.092, 0.092, lamp);
  pane.material.emissive.setHex(0xffa743);
  stick(0x603926, V(0, -0.205, 0), V(0, -0.239, 0), 0.101, 0.103, lamp);
  for (let i = 0; i < 4; i++) {
    const x = 0.093 * cos(i * PI * 0.5),
      z = 0.093 * sin(i * PI * 0.5);
    stick(0x774023, V(x, -0.018, z), V(x, -0.222, z), 0.009, 0.009, lamp);
  }
  const lampLight = new T.PointLight(0xffb157, 0.32, 2.62);
  lampLight.position.copy(lamp.position).add(V(0.19, -0.073, 0.18));
  scene.add(lampLight);
  const fx = 0.12,
    fz = -1.82,
    fy = h(fx, fz);
  for (let j = 0; j < 11; j++)
    egg(
      pick(rocks),
      fx + 0.52 * cos((j * tau) / 11),
      fy + 0.076,
      fz + 0.46 * sin((j * tau) / 11),
      0.151,
      0.125,
      0.16,
    );
  for (let j = 0; j < 6; j++) {
    const a = V(fx + 0.4 * cos((j * PI) / 3), fy + 0.13, fz + 0.33 * sin((j * PI) / 3)),
      d = V(fx - 0.15 * cos((j * PI) / 3), fy + 0.36, fz - 0.13 * sin((j * PI) / 3));
    stick(0x71381c, a, d, 0.082, 0.073);
    stick(0xffb962, a.clone().lerp(d, -0.015), a, 0.072);
  }
  const sparks = new T.Points(
    new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(new Float32Array(3 * 34), 3)),
    new T.PointsMaterial({ size: 0.023, color: 0xffb132, transparent: true, depthWrite: false }),
  );
  sparks.frustumCulled = false;
  scene.add(sparks);
  const flames: T.Mesh[] = [];
  for (let j = 0; j < 8; j++) {
    const f = new T.Mesh(
      new T.OctahedronGeometry(1),
      new T.MeshBasicMaterial({ color: [0xff6826, 0xff4519, 0xffdd58, 0xffb322][j % 4] }),
    );
    scene.add(f);
    flames.push(f);
    f.position.set(fx + 0.116 * cos(j * 2.4), fy + 0.43, fz + 0.14 * sin(j * 2.4));
    f.scale.set(0.095, 0.29, 0.096);
  }
  const fireLight = new T.PointLight(0xff8c36, 2, 4.5);
  fireLight.position.set(fx, fy + 0.49, fz);
  scene.add(fireLight);
  const wood = V(-3.34, h(-3.34, -0.35) + 0.1, -0.35);
  for (let i = 0; i < 6; i++) {
    const row = i < 3 ? 0 : i < 5 ? 1 : 2;
    const p = wood.clone().add(V(i < 3 ? i * 0.19 : i < 5 ? (i - 2.5) * 0.19 : 0.19, row * 0.19, 0)),
      e = p.clone().add(V(0.15, 0, 0.95 + rnd() * 0.16));
    stick(0x864624, p, e, 0.105, 0.104);
    stick(0xe7a073, e, e.clone().add(V(0, 0, 0.01)), 0.085);
  }
  // Woven basket, with an open handle.
  const hoop = paint(new T.TorusGeometry(0.303, 0.019, 5, 14, PI), 0x8d5231, fixed, -1.4, 0.607, -1.11);
  hoop.rotation.y = 0.14;
  for (let k = 0; k < 10; k++) {
    const x = -1.58 + rnd() * 0.365,
      z = -1.29 + rnd() * 0.365;
    egg(k % 2 ? 0xb7bf41 : 0xdeb43b, x, h(x, z) + 0.22 + rnd() * 0.126, z, 0.102, 0.099, 0.102);
  }
  stick(0xb9703d, V(-1.4, 0.34, -1.11), V(-1.4, 0.625, -1.11), 0.226, 0.312, fixed, 14);
  for (let i = 0; i < 4; i++)
    stick(
      0xf5ae5f,
      V(-1.4, 0.392 + i * 0.071, -1.11),
      V(-1.4, 0.418 + i * 0.071, -1.11),
      0.258 + 0.023 * i,
      0.258 + 0.023 * i,
      fixed,
      14,
    );
  for (let i = 0; i < 1900; i++) {
    const x = rnd() * 15 - 10,
      z = rnd() * 13 - 5,
      y = h(x, z),
      greenness = greenery(x, z);
    if (sheltered(x, z)) continue;
    if (
      greenness > 0.17 ||
      (x < -3.48 && x > -5 && y > 0) ||
      (x > 3.3 && y > 0.08 && z > 1.63) ||
      (z < -3.75 && x < -0.2 && y > 0.2)
    ) {
      const size = 0.08 + rnd() * 0.25;
      for (let j = 0; j < 5; j++) {
        const angle = 2.4 * j,
          dx = cos(angle) * size * 0.68,
          dz = sin(angle) * size * 0.68;
        tri(pick([0x68a637, 0x8ec947, 0xb3cc38, 0x509544]), [
          V(x - dz * 0.16, y - 0.044, z + dx * 0.16),
          V(x + dx, y + size * rnd() + 0.08, z + dz),
          V(x + dz * 0.16, y - 0.045, z - dx * 0.16),
        ]);
      }
      if (i % 9 === 1) egg(pick([0xff6337, 0xffdb21, 0xfffae1]), x, y + size, z, 0.072, 0.055, 0.07);
    } else if (y > -0.2 && rnd() < 0.92) {
      const r = 0.014 + rnd() ** 4 * 0.09;
      egg(
        pick([0xf6c183, 0xeeb679, 0xffe9c2, 0xfff6d7, 0xe3a666]),
        x,
        y + 0.004,
        z,
        r,
        r * 0.33,
        r * 0.76,
      );
    }
  }
  for (const [x, z, r] of [
    [2.42, 1.37, 0.21],
    [-1.94, 2.04, 0.18],
    [1.43, 2.67, 0.11],
    [-2.23, 0.45, 0.11],
    [3.95, -0.7, 0.15],
    [0.94, -2.65, 0.15],
  ]) {
    for (let j = 0; j < 5; j++) {
      const a = (j * tau) / 5 + 0.42;
      stick(
        0xed6333,
        V(x, h(x, z) + 0.046, z),
        V(x + cos(a) * r, h(x, z) + 0.023, z + sin(a) * r),
        r * 0.34,
        0.009,
      );
    }
    egg(0xff9862, x, h(x, z) + 0.08, z, r * 0.25, 0.036, r * 0.25);
  }
  for (let i = 0; i < 38; i++) {
    const theta = i * 0.825,
      dist = 45 + rnd() * 29,
      x = cos(theta) * dist,
      z = sin(theta) * dist,
      sy = 4.3 + rnd() * 9;
    for (let n = 0; n < 6; n++)
      egg(0xfffaf1, x + rnd() * 9, sy + rnd() * 1.5, z, 1.6 + rnd() * 3, 1.5 + rnd() * 1.23, 2.9);
  }
  merge(fixed);
  const upper = new T.Color(0x6cbafa),
    lower = new T.Color(0xffefd5);
  const sky = new T.Mesh(
    new T.SphereGeometry(157, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      uniforms: { upper: { value: upper }, lower: { value: lower } },
      vertexShader: `
 varying vec3 d;
 void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `
 varying vec3 d;
 uniform vec3 upper,lower;
 void main(){
   gl_FragColor=vec4(mix(lower, upper,pow(smoothstep(-.052,.25,d.y),.48)),1.);
   #include <colorspace_fragment>
 }`,
    }),
  );
  scene.add(sky);
  const light = new T.DirectionalLight(0xffedcd, 2.08);
  light.position.set(5, 8, 4);
  light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048);
  Object.assign(light.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 0.5, far: 33 });
  light.shadow.camera.updateProjectionMatrix();
  light.shadow.normalBias = 0.012;
  light.shadow.bias = -0.00028;
  light.shadow.radius = 2.5;
  const fill = new T.HemisphereLight(0xe0efff, 0xffe5cf, 1.84);
  scene.add(light, fill);
  scene.fog = new T.FogExp2(0xd5ecfa, 0.034);
  function update(t: number, wind = 1, rain = 0) {
    const particles = sparks.geometry.attributes.position;
    sparks.material.opacity = 0.88 * (1 - rain);
    for (let j = 0; j < particles.count; j++) {
      const age = (t * (0.74 + (j % 5) * 0.047) + j * 0.618) % 1;
      particles.setXYZ(
        j,
        fx + 0.157 * sin(j * 17.3 + t + age * 2) - age * age * wind * 0.32,
        fy + 0.28 + age * (0.79 + 0.345 * cos(j)),
        fz + 0.156 * cos(4.32 * j + t),
      );
    }
    particles.needsUpdate = true;
    uniforms.t.value = t;
    uniforms.tide.value = 0.046 * sin(t * 0.87) + 0.09 * cos(0.026 * t);
    fronds.forEach(({ group, id }) => (group.rotation.z = 0.042 * sin(t * 1.63 + id) * wind));
    flags.forEach((flag, i) => (flag.rotation.x = -0.18 + 0.22 * wind * sin(i * 0.34 + t * 3.14)));
    bell.rotation.z = 0.04 * sin(t * 1.46);
    flames.forEach((f, i) => {
      f.scale.y = (0.158 + 0.083 * sin(t * 6 + i * 3.1) + 0.038 * cos(t * 9 + i)) * (1 - 0.79 * rain);
      f.rotation.z = 0.18 * cos(i + t * 4.93);
      f.position.y = fy + 0.301 + f.scale.y * 0.62;
    });
    fireLight.intensity = 1.57 + 0.48 * sin(9.23 * t);
  }
  return { h, update, fill, light, upper, lower, fireLight, bell, uniforms, flames, lampLight };
}
