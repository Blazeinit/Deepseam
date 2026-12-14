// Deepseam — the Deeps' rock material: triplanar stone (the cave meshes have no UVs), vertex
// tint (moss, minerals, soot), and baked light from static landmarks (crystals, river glow,
// castle braziers) added as emissive so huge caverns read without dozens of real lights.

import * as THREE from 'three';
import { stoneTextures } from '../textures.js';

let cache = null;

export function deepsRockMaterial() {
  if (cache) return cache;
  const stone = stoneTextures(53, [118, 110, 100]);
  for (const t of [stone.map, stone.bump]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0, vertexColors: true });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTri = { value: stone.map };
    shader.uniforms.uTriBump = { value: stone.bump };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 baked;\nvarying vec3 vBaked;\nvarying vec3 vTriPos;\nvarying vec3 vTriN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBaked = baked;\n#ifdef USE_INSTANCING\nvTriPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;\nvTriN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal);\n#else\nvTriPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvTriN = normalize(mat3(modelMatrix) * objectNormal);\n#endif');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D uTri;
        uniform sampler2D uTriBump;
        varying vec3 vBaked;
        varying vec3 vTriPos;
        varying vec3 vTriN;
        vec3 triW() { vec3 w = pow(abs(normalize(vTriN)), vec3(4.0)); return w / (w.x + w.y + w.z); }
        vec3 triSample(sampler2D t, float scale) {
          vec3 w = triW();
          vec3 p = vTriPos * scale;
          return texture2D(t, p.zy).rgb * w.x + texture2D(t, p.xz).rgb * w.y + texture2D(t, p.xy).rgb * w.z;
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 tri = triSample(uTri, 0.33);
        vec3 triFine = triSample(uTri, 1.1);
        diffuseColor.rgb *= tri * 0.75 + triFine * 0.45;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          // Cheap triplanar bump: perturb the normal by the stone height gradient.
          float h0 = triSample(uTriBump, 0.33).r;
          vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
          float dhx = dFdx(h0), dhy = dFdy(h0);
          vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
          float det = dot(dpx, r1);
          vec3 grad = sign(det) * (dhx * r1 + dhy * r2);
          normal = normalize(abs(det) * normal - grad * 0.55);
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * vBaked;`);
  };
  mat.customProgramCacheKey = () => 'deeps-rock-1';
  cache = mat;
  return mat;
}
