import { sheltered } from "./world";
import * as T from "three";
import type { coast } from "./coast";
const { sin, cos, PI, min, max } = Math;
const sat = (n: number) => min(1, max(0, n)),
  smooth = T.MathUtils.smoothstep;
export function sky(world: T.Scene, beach: ReturnType<typeof coast>) {
  const { light, fill, upper, lower, fireLight, uniforms } = beach;
  const dark = new T.Color(0x142456),
    twilight = new T.Color(0xa48fcb),
    day = new T.Color(0x69b9fb);
  const horizonNight = new T.Color(0x6c7cbe),
    late = new T.Color(0xffaf7b),
    noon = new T.Color(0xfff5dc);
  const grey = new T.Color(0x718fa4),
    fog = world.fog as T.FogExp2;
  const sun = new T.Mesh(
    new T.SphereGeometry(4, 32, 24),
    new T.MeshBasicMaterial({ color: 0xfff8c6, fog: false }),
  );
  const moon = new T.Mesh(
    new T.SphereGeometry(3.3, 32, 24),
    new T.MeshBasicMaterial({ color: 0xfff9d9, fog: false }),
  );
  const points = new Float32Array(2000 * 3);
  for (let i = 0; i < points.length; i += 3) {
    const a = Math.random() * PI * 2,
      y = Math.random(),
      r = 128 * Math.sqrt(1 - y * y);
    points.set([r * cos(a), 128 * y, r * sin(a)], i);
  }
  const starMat = new T.PointsMaterial({
    color: 0xffffff,
    transparent: true,
    size: 1.65,
    sizeAttenuation: false,
    depthWrite: false,
    fog: false,
  });
  const stars = new T.Points(
    new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(points, 3)),
    starMat,
  );
  const stamp = document.createElement("canvas");
  stamp.width = stamp.height = 128;
  const ctx = stamp.getContext("2d")!,
    grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "#ffffffff");
  grad.addColorStop(0.18, "#ffffff9c");
  grad.addColorStop(0.48, "#ffffff31");
  grad.addColorStop(1, "#ffffff00");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const aura = new T.CanvasTexture(stamp);
  function glow(hue: number, size: number) {
    const s = new T.Sprite(
      new T.SpriteMaterial({
        map: aura,
        color: hue,
        fog: false,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    s.scale.setScalar(size);
    world.add(s);
    return s;
  }
  const sunGlow = glow(0xffb553, 36),
    moonGlow = glow(0xb9dcff, 22),
    ember = glow(0xff7127, 2.7),
    fireGlow = glow(0xffcd66, 0.91);
  ember.position.copy(fireLight.position);
  fireGlow.position.copy(ember.position);
  const bugs = new T.Points(
    new T.BufferGeometry().setAttribute("position", new T.BufferAttribute(new Float32Array(79 * 3), 3)),
    new T.PointsMaterial({
      size: 0.108,
      color: 0xffde73,
      transparent: true,
      map: aura,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const base = new Float32Array(4350 * 3);
  for (let i = 0; i < base.length; i += 3)
    base.set([Math.random() * 28 - 14, Math.random() * 12, Math.random() * 27 - 12], i);
  const line = new T.BufferGeometry(),
    loc = new T.BufferAttribute(new Float32Array(base.length * 2), 3);
  line.setAttribute("position", loc);
  const rain = new T.LineSegments(
    line,
    new T.LineBasicMaterial({ color: 0xd3f3ff, transparent: true, depthWrite: false }),
  );
  rain.frustumCulled = bugs.frustumCulled = false;
  const splash = new T.InstancedMesh(
    new T.RingGeometry(0.76, 1, 9).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      transparent: true,
      color: 0xd1f2ff,
      depthWrite: false,
      side: T.DoubleSide,
    }),
    172,
  );
  splash.frustumCulled = false;
  const temp = new T.Object3D();
  world.add(moon, sun, stars, bugs, rain, splash);
  const windTint = new T.Color(),
    seaTint = new T.Color(),
    mix = new T.Color();
  function update(t: number, hour: number, wet: number, breeze: number, cloud = 0.16) {
    const a = ((hour - 6) / 12) * PI,
      p = sin(a),
      d = smooth(p, -0.22, 0.37),
      rose = 1 - smooth(Math.abs(p), 0.015, 0.345),
      rainfall = Math.max(wet, (cloud - 0.32) * 0.91) * (0.35 + 0.65 * d);
    upper
      .copy(dark)
      .lerp(day, d)
      .lerp(twilight, rose * 0.88)
      .lerp(grey, rainfall * 0.84);
    lower
      .copy(horizonNight)
      .lerp(noon, d)
      .lerp(late, rose)
      .lerp(mix.set(0xb7cbd2), rainfall * 0.91);
    fog.color.copy(lower).lerp(upper, 0.39);
    fog.density = 0.028 + 0.046 * wet + 0.004 * (1 - d);
    uniforms.mist.value.copy(fog.color);
    uniforms.shine.value = (0.17 + d * 0.83) * (1 - 0.44 * wet);
    uniforms.aqua.value
      .set(0x46ded6)
      .lerp(windTint.set(0x436db2), 1 - d)
      .lerp(grey, wet * 0.6);
    uniforms.deep.value
      .set(0x1687a8)
      .lerp(seaTint.set(0x222c75), 1 - d)
      .lerp(grey, wet * 0.51);
    light.position.set(6 * cos(a) + 3 * p, 2.3 + Math.max(p, 0) * 8, 4 - 13 * rose);
    light.color
      .set(0xffedcd)
      .lerp(mix.set(0xff8c4f), rose)
      .lerp(mix.set(0x8bafff), 1 - d);
    light.intensity = (0.51 + d * 1.59) * (1 - wet * 0.82);
    fill.color
      .set(0x89a8ea)
      .lerp(mix.set(0xe4efff), d)
      .lerp(mix.set(0xffc2bd), rose * 0.4);
    fill.groundColor.set(0x887bce).lerp(mix.set(0xffdfc4), d);
    fill.intensity = (1.17 + 0.71 * d) * (1 - 0.18 * wet);
    sun.position.set(-cos(a) * 18, p * 69 + 4.2, -86);
    moon.position.set(9 * cos(a) + 9, 2 - 7 * p, -86);
    moonGlow.position.copy(moon.position);
    sunGlow.position.copy(sun.position);
    sunGlow.material.opacity = 0.72 - 0.59 * wet;
    moonGlow.material.opacity = 0.5 - 0.42 * wet;
    sunGlow.visible = sun.visible = p > -0.105 && wet < 0.7;
    moonGlow.visible = moon.visible = p < -0.1 && wet < 0.7;
    starMat.opacity = (1 - d) * (1 - wet);
    stars.visible = starMat.opacity > 0.025;
    stars.rotation.y = t * 0.00079;
    fireLight.intensity = (0.68 + 1.61 * (1 - d)) * (1 + 0.15 * sin(9 * t)) * (1 - 0.79 * wet);
    beach.lampLight.intensity = 0.052 + 0.61 * (1 - d) + 0.07 * wet;
    ember.material.opacity = (0.051 + 0.24 * (1 - d)) * (1 - wet * 0.8);
    fireGlow.material.opacity = (0.206 + 0.098 * sin(3.76 * t)) * (1 - 0.82 * wet);
    bugs.visible = d < 0.9 && wet < 0.8;
    bugs.material.opacity = (1 - d) * (1 - wet);
    if (bugs.visible) {
      const pts = bugs.geometry.attributes.position;
      for (let i = 0; i < pts.count; i++)
        pts.setXYZ(
          i,
          -3 + sin(4.5 * i) * 5.2 + 0.57 * sin(0.73 * t + i),
          1 + 0.57 * cos(i * 2 + 0.84 * t) + 0.28 * sin(0.32 * t + i),
          1.44 + cos(0.2 * t + i * 0.29) * 5.19,
        );
      pts.needsUpdate = true;
    }
    rain.visible = splash.visible = wet > 0.015;
    if (rain.visible) {
      rain.material.opacity = 0.65 * wet;
      splash.material.opacity = 0.46 * wet;
      for (let i = 0; i < base.length; i += 3) {
        const y = (base[i + 1] - ((t * 8.41) % 12) + 12) % 12,
          x = base[i] + y * 0.18 * breeze,
          z = base[i + 2];
        const skip = y < 2.54 && sheltered(x, z);
        loc.setXYZ((i / 3) * 2, x, skip ? -5 : y, z);
        loc.setXYZ((i / 3) * 2 + 1, x + 0.052 * breeze, skip ? -5 : y + 0.275, z - 0.019);
      }
      loc.needsUpdate = true;
      for (let i = 0; i < splash.count; i++) {
        const u = (t * 2.4 + i * 0.467) % 1,
          x = base[3 * i] * 0.53,
          z = base[3 * i + 2] * 0.57;
        temp.position.set(x, Math.max(beach.h(x, z) + 0.02, uniforms.tide.value + 0.034), z);
        temp.scale.setScalar(u < 0.74 && !sheltered(x, z) ? 0.142 * u : 0);
        temp.updateMatrix();
        splash.setMatrixAt(i, temp.matrix);
      }
      splash.instanceMatrix.needsUpdate = true;
    }
  }
  return { update };
}
