// Shared uniforms keep the tide and scene lighting consistent across the island.
/** Shared matte, flat-shaded materials. Foliage sways in the vertex shader, driven by one wind uniform set. */
import * as THREE from "three";

export const wind = {
  uTime: { value: 0 },
  uWind: { value: 0.2 },
  uWindDir: { value: new THREE.Vector2(0.86, -0.5) },
};

export const tideUniform = { value: 0 };

const SWAY_PARS = `
attribute float aSway;
uniform float uTime;
uniform float uWind;
uniform vec2 uWindDir;
`;
const SWAY_VERTEX = `
#include <begin_vertex>
{
  #ifdef USE_INSTANCING
    vec3 swp = (instanceMatrix * vec4(transformed, 1.0)).xyz;
  #else
    vec3 swp = transformed;
  #endif
  float ph = swp.x * 0.37 + swp.z * 0.29;
  float gust = 0.55 + 0.45 * sin(uTime * 0.6 + ph * 0.3);
  float s = sin(uTime * (1.3 + uWind * 1.6) + ph) * 0.6 + sin(uTime * 3.1 + ph * 1.9) * 0.22 + uWind * 0.9;
  float amt = aSway * (0.12 + uWind * 0.55) * gust * s;
  #ifdef USE_INSTANCING
    transformed.x += amt;
    transformed.z += amt * 0.4;
  #else
    transformed.x += amt * uWindDir.x;
    transformed.z += amt * uWindDir.y;
  #endif
  transformed.y -= abs(amt) * 0.22;
}
`;

function addSway(shader: { uniforms: Record<string, THREE.IUniform>; vertexShader: string }): void {
  shader.uniforms["uTime"] = wind.uTime;
  shader.uniforms["uWind"] = wind.uWind;
  shader.uniforms["uWindDir"] = wind.uWindDir;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\n${SWAY_PARS}`)
    .replace("#include <begin_vertex>", SWAY_VERTEX);
}

export interface Materials {
  matte: THREE.MeshLambertMaterial;
  matteDouble: THREE.MeshLambertMaterial;
  windy: THREE.MeshLambertMaterial;
  windyDepth: THREE.MeshDepthMaterial;
  terrain: THREE.MeshLambertMaterial;
  glossy: THREE.MeshPhongMaterial;
  dispose(): void;
}

export function createMaterials(): Materials {
  const matte = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const matteDouble = new THREE.MeshLambertMaterial({
    vertexColors: true,
    flatShading: true,
    side: THREE.DoubleSide,
  });
  const windy = new THREE.MeshLambertMaterial({
    vertexColors: true,
    flatShading: true,
    side: THREE.DoubleSide,
  });
  windy.onBeforeCompile = addSway;
  const windyDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  windyDepth.onBeforeCompile = addSway;

  const terrain = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  terrain.onBeforeCompile = (shader) => {
    shader.uniforms["uTide"] = tideUniform;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vWorldY;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvWorldY = (modelMatrix * vec4(transformed, 1.0)).y;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uTide;\nvarying float vWorldY;",
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float wet = 1.0 - smoothstep(uTide + 0.03, uTide + 0.2, vWorldY);
        float deep = 1.0 - smoothstep(uTide - 1.6, uTide - 0.1, vWorldY);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(0.7, 0.66, 0.6), wet);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.55, 0.8, 0.85), deep);`,
      );
  };

  const glossy = new THREE.MeshPhongMaterial({
    color: 0x0b0a0c,
    specular: 0x8a8f9a,
    shininess: 90,
    flatShading: false,
  });

  return {
    matte,
    matteDouble,
    windy,
    windyDepth,
    terrain,
    glossy,
    dispose() {
      for (const m of [matte, matteDouble, windy, windyDepth, terrain, glossy]) m.dispose();
    },
  };
}
