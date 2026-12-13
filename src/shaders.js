// Deepseam — shader upgrades layered onto three.js's standard material via
// onBeforeCompile, so every surface still receives the fire, torch and
// glowcap lights.
//
//  * Flood water: analytic wave normals (sum of directional waves using their
//    exact derivatives) plus expanding ripple rings where water drips in.
//  * Wet stone: surfaces near the flood darken and gain a glossy film. Pores fill
//    first (albedo -> albedo^~1.6, roughness down a third), then a film forms
//    (roughness -> ~0.08). Porosity is derived from roughness, as in the wetness
//    design notes of the shader skill pack.
//  * A final grade pass: vignette + TPDF dither from an integer hash (no sin() hashes).

import * as THREE from 'three';

// Shared uniforms: updated once per frame from main.js.
export const shaderUniforms = {
  uTime: { value: 0 },
  uFloodLevel: { value: 0.05 },   // world-space Y of the flood surface
  uFloodEdgeZ: { value: 5.4 },    // flood begins around this z (north edge)
};

// Drip points that make ripple rings (x, z, period seconds).
const DRIPS = [
  [8.55, 7.25, 0.62],   // pump's split seam
  [-7.0, 8.1, 1.3],     // culvert trickle
  [2.4, 8.4, 2.7],      // ceiling seep
  [-2.6, 7.0, 3.4],
];

const WAVE_GLSL = /* glsl */`
uniform float uTime;
varying vec3 vWPos;

// One travelling wave: returns (height, dh/dx, dh/dz). Exact derivatives.
vec3 dsWave(vec2 p, vec2 dir, float wavelength, float amp, float speed) {
  dir = normalize(dir);
  float k = 6.2831853 / wavelength;
  float ph = k * dot(dir, p) - speed * k * uTime;
  return vec3(amp * sin(ph), amp * k * cos(ph) * dir);
}

// Expanding ring from a drip: damped radial wave, re-triggered every 'period'.
vec3 dsRipple(vec2 p, vec2 c, float period) {
  float t = mod(uTime, period);
  vec2 d = p - c;
  float r = length(d) + 1e-4;
  float front = t * 0.55;
  float env = exp(-abs(r - front) * 9.0) * exp(-t * 1.6) * exp(-r * 1.2);
  float k = 34.0;
  float ph = k * (r - front);
  float h = 0.004 * env * sin(ph);
  float dhdr = 0.004 * env * k * cos(ph);
  return vec3(h, dhdr * d / r);
}

vec3 waterField(vec2 p) {
  vec3 s = dsWave(p, vec2(0.8, 0.6), 2.3, 0.010, 0.35)
         + dsWave(p, vec2(-0.4, 0.9), 0.9, 0.004, 0.25)
         + dsWave(p, vec2(0.95, -0.3), 0.47, 0.0018, 0.2);
  ${DRIPS.map(([x, z, per]) => `s += dsRipple(p, vec2(${x.toFixed(2)}, ${z.toFixed(2)}), ${per.toFixed(2)});`).join('\n  ')}
  return s;
}
`;

/**
 * A tiny procedural "cave" for the water to reflect: dark rock all round with
 * a warm firelight blob and a few teal glowcap spots. Baked once with PMREM.
 */
export function buildCaveReflection(renderer) {
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({ color: 0x1a1410, side: THREE.BackSide })));
  const blob = (color, x, y, z, r) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 8), new THREE.MeshBasicMaterial({ color }));
    m.position.set(x, y, z);
    env.add(m);
  };
  blob(0x6a3212, 0, 3, -9, 0.9);     // distant firelight (real highlights come from the point lights)
  blob(0x1e130b, 0, 8, 0, 9);        // faintly warm ceiling
  blob(0x2af5d5, -9, 0.5, 4, 0.6);   // glowcaps
  blob(0x2af5d5, 8, 0.5, -3, 0.5);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(env, 0.02).texture;
  pmrem.dispose();
  return tex;
}

/** Turn a MeshStandardMaterial into the flood-water material. */
export function makeWaterMaterial() {
  const mat = new THREE.MeshStandardMaterial({
    color: 0x0a1d25, roughness: 0.05, metalness: 0.0, transparent: true, opacity: 0.9,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = shaderUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + WAVE_GLSL)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec3 w = waterField(vWPos.xz);
          vec3 wn = normalize(vec3(-w.y, 1.0, -w.z));
          normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz);
        }`)
      .replace('#include <opaque_fragment>', `
        // Grazing views reflect more and see less of the murky body (Schlick).
        {
          vec3 V = normalize(cameraPosition - vWPos);
          float F = 0.02 + 0.98 * pow(1.0 - clamp(V.y, 0.0, 1.0), 5.0);
          diffuseColor.a = mix(diffuseColor.a, 1.0, F);
        }
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'deepseam-water';
  return mat;
}

/**
 * Add flood wetness to a stone material. Wetness grows toward the flood (south)
 * and toward the ground, so wall bases by the water glisten.
 */
export function addWetness(mat, key) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uFloodLevel = shaderUniforms.uFloodLevel;
    shader.uniforms.uFloodEdgeZ = shaderUniforms.uFloodEdgeZ;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uFloodLevel;
        uniform float uFloodEdgeZ;
        varying vec3 vWPos;
        float wetAmount() {
          float nearFlood = smoothstep(uFloodEdgeZ - 1.2, uFloodEdgeZ + 0.8, vWPos.z);
          float height = 1.0 - smoothstep(uFloodLevel + 0.1, uFloodLevel + 1.6, vWPos.y);
          // Seep streaks running down the south wall.
          float streak = smoothstep(0.55, 1.0, sin(vWPos.x * 3.1 + sin(vWPos.x * 0.7) * 2.0) * 0.5 + 0.5)
                       * smoothstep(8.4, 9.0, vWPos.z) * (1.0 - smoothstep(1.0, 6.5, vWPos.y));
          return clamp(nearFlood * height + streak * 0.7, 0.0, 1.0);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float wet = wetAmount();
        float wPore = smoothstep(0.0, 0.6, wet);
        float wFilm = smoothstep(0.6, 1.0, wet);
        float porosity = smoothstep(0.3, 0.8, roughness);
        diffuseColor.rgb = pow(max(diffuseColor.rgb, vec3(1e-4)), vec3(1.0 + 0.6 * wPore * porosity));`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.66, wPore);
        roughnessFactor = mix(roughnessFactor, 0.08, wFilm);`);
  };
  mat.customProgramCacheKey = () => 'deepseam-wet-' + key;
  return mat;
}

/** Final grade: gentle vignette, a hint of warmth in the mids, TPDF dither. */
export const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uFrame: { value: 0 },
    uVignette: { value: 0.32 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse;
    uniform float uFrame;
    uniform float uVignette;
    varying vec2 vUv;

    // PCG-style integer hash (Jarzynski & Olano 2020): bit-exact on every GPU.
    uvec3 pcg3d(uvec3 v) {
      v = v * 1664525u + 1013904223u;
      v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
      v ^= v >> 16u;
      v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
      return v;
    }
    vec2 rand2(vec2 fragCoord, float frame) {
      uvec3 h = pcg3d(uvec3(uvec2(fragCoord), uint(frame)));
      return vec2(h.xy >> 8u) * (1.0 / 16777216.0);
    }

    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      vec2 q = vUv - 0.5;
      float vig = 1.0 - uVignette * smoothstep(0.15, 0.75, dot(q, q) * 2.2);
      vec3 col = c.rgb * vig;
      // Lift shadows a touch toward cold blue, warm the mids (cave firelight grade).
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col += vec3(-0.004, 0.0, 0.012) * (1.0 - smoothstep(0.0, 0.25, l));
      col *= mix(vec3(1.0), vec3(1.04, 1.0, 0.95), smoothstep(0.1, 0.6, l));
      // Triangular-PDF dither (sum of two uniforms) removes banding in the dark gradients.
      vec2 r = rand2(gl_FragCoord.xy, uFrame);
      col += (r.x + r.y - 1.0) / 255.0;
      gl_FragColor = vec4(col, c.a);
    }`,
};
