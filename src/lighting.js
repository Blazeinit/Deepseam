// Deepseam — light bookkeeping for gameplay.
//
// getLightLevelAt(pos) answers "how lit is this spot?" (0 = pitch black, 1 =
// standing in firelight) from the real light sources, so stealth, guard
// perception and the HUD visibility readout all agree with what is rendered.
// flicker() gives organic flame motion: layered sines plus smooth value noise,
// never per-frame Math.random() jitter.

import { noise3 } from './noise.js';

import * as THREE from 'three';

const sources = [];   // { light: THREE.PointLight, weight, pooled }
let ambient = 0.04;

// --- Light pool -----------------------------------------------------------------------
// Forward rendering pays for every light on every pixel, and adding/removing lights
// recompiles shaders. So: dedicated lights (torch, the two shadow-casting fires) stay
// real; every other emitter is "virtual" and the POOL_SIZE nearest the camera borrow
// one of a fixed set of real lights each frame. Shader light count never changes.
const POOL_SIZE = 6;
const pool = [];
const pooled = [];

export function initLightPool(scene) {
  for (let i = 0; i < POOL_SIZE; i++) {
    const l = new THREE.PointLight(0xffffff, 0, 1, 2);
    scene.add(l);
    pool.push(l);
  }
}

/**
 * Register an emitter for gameplay light queries. With `pooled` (default) it is
 * detached from the scene and rendered through the pool; keep updating its
 * position/intensity as usual.
 */
export function registerLight(light, weight = 1, { pooled: usePool = true } = {}) {
  sources.push({ light, weight });
  if (usePool && !light.castShadow && !(light.parent && light.parent.isCamera)) {
    if (light.parent) light.parent.remove(light);
    pooled.push(light);
  }
}

const _p = new THREE.Vector3();
export function updateLightPool(cameraPos) {
  // Score by brightness reaching the camera; ignore dark emitters.
  const ranked = [];
  for (const l of pooled) {
    if (l.intensity <= 0.01) continue;
    const d = l.position.distanceTo(cameraPos);
    if (l.distance > 0 && d > l.distance + 18) continue;
    ranked.push({ l, score: l.intensity / (1 + d * d * 0.05) });
  }
  ranked.sort((a, b) => b.score - a.score);
  for (let i = 0; i < pool.length; i++) {
    const p = pool[i], r = ranked[i];
    if (!r) { p.intensity = 0; continue; }
    p.position.copy(r.l.position);
    p.color.copy(r.l.color);
    p.intensity = r.l.intensity;
    p.distance = r.l.distance;
    p.decay = r.l.decay;
  }
  void _p;
}
export function setAmbientLevel(v) { ambient = v; }

/** 0..1 light level at a world position. `extra` adds a carried light (your own torch). */
export function getLightLevelAt(pos, extra = 0) {
  let sum = ambient + extra;
  for (const { light, weight } of sources) {
    if (light.intensity <= 0) continue;
    // Attached lights (torch on the camera) use their world matrix; pooled ones are top-level.
    const p = light.parent ? light.matrixWorld.elements : null;
    const lx = p ? p[12] : light.position.x, ly = p ? p[13] : light.position.y, lz = p ? p[14] : light.position.z;
    const d2 = (pos.x - lx) ** 2 + (pos.y - ly) ** 2 + (pos.z - lz) ** 2;
    if (light.distance > 0 && d2 > light.distance * light.distance) continue;
    sum += weight * light.intensity / (1 + d2) * 0.06;
  }
  return Math.min(1, sum);
}

/** Readable bucket for the HUD (text + shape, not colour alone). */
export function visibilityLabel(level) {
  if (level < 0.12) return { label: 'Hidden', cls: 'hidden-vis' };
  if (level < 0.35) return { label: 'Dim', cls: 'dim-vis' };
  return { label: 'Lit', cls: 'lit-vis' };
}

/** Organic flicker in roughly [1 - depth, 1]: two sines + smooth noise. */
export function flicker(t, seed = 0, depth = 0.25) {
  const s = 0.5 + 0.25 * Math.sin(t * 9.3 + seed) + 0.15 * Math.sin(t * 23.1 + seed * 2.3);
  const n = noise3(t * 6.0, seed, 0.5, 7);
  return 1 - depth + depth * Math.min(1, Math.max(0, 0.45 * s + 0.55 * n));
}
