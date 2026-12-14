// Deepseam — procedural PBR material library (3d-model-sculptor skill).
//
// Every archetype is generated once, deterministically, into offscreen canvases: an albedo
// `map`, a `roughnessMap` and a `bumpMap`, all tileable (periodic noise). Materials are cached by
// archetype + tint + repeat, and share the same canvases (texture clones share their source, so
// a new repeat costs no extra GPU upload).
//
//   steel    hammered steel: dents, directional brushing, crevice patina   metal 0.88, rough 0.22-0.48
//   bronze   tarnished bronze: warm metal under green-brown patina blooms   metal 0.85
//   leather  boiled leather: pebbled grain, scuffs, stitched border          rough ~0.65
//   linen    woven linen: over-under weave, slubs                             rough ~0.88
//   wool     coarse wool: thicker weave, felted                               rough ~0.95
//   skin     skin: warm/cool mottling, pores (tinted by colour)              rough ~0.6
//   chitin   chitin/scales: glossy plates with dark seams                     rough ~0.35
//   stone    carved stone: strata, chisel marks, soot low down                rough ~0.9
//   wood     timber: long grain fibres, knots                                 rough ~0.8
//
// Usage: MaterialLibrary.get('leather', { color: 0x6a4a30, repeat: [2, 2] })

import * as THREE from 'three';

const SIZE = 256;

// --- tileable value noise ----------------------------------------------------------------------
function hash(x, y, s) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Periodic value noise: period p cells across the texture. */
function pnoise(u, v, p, s) {
  const x = u * p, y = v * p;
  const x0 = Math.floor(x), y0 = Math.floor(y);
  let fx = x - x0, fy = y - y0;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const w = (a) => ((a % p) + p) % p;
  const a = hash(w(x0), w(y0), s), b = hash(w(x0 + 1), w(y0), s), c = hash(w(x0), w(y0 + 1), s), d = hash(w(x0 + 1), w(y0 + 1), s);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
function fbm(u, v, p, oct, s) {
  let sum = 0, amp = 0.5, norm = 0;
  for (let i = 0; i < oct; i++) { sum += amp * pnoise(u, v, p << i, s + i * 31); norm += amp; amp *= 0.5; }
  return sum / norm;
}
/** Periodic Worley-ish cell distance (for pebbles, scales, dents). */
function cells(u, v, p, s) {
  const x = u * p, y = v * p, xi = Math.floor(x), yi = Math.floor(y);
  let d1 = 9, d2 = 9;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = xi + i, cy = yi + j;
    const wx = ((cx % p) + p) % p, wy = ((cy % p) + p) % p;
    const px = cx + hash(wx, wy, s), py = cy + hash(wx, wy, s + 7);
    const d = Math.hypot(px - x, py - y);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
  }
  return [d1, d2];
}
const clamp = (v) => Math.max(0, Math.min(1, v));

// --- archetypes: each returns per-texel { r, g, b (0..1), rough (0..1), h (0..1) } -------------------
const ARCH = {
  steel(u, v) {
    const brush = pnoise(u * 0.5, v * 24, 16, 3) * 0.5 + pnoise(u, v * 48, 32, 4) * 0.5;
    const [dent] = cells(u, v, 9, 5);
    const ham = Math.pow(clamp(dent * 1.2), 0.6);
    const pat = fbm(u, v, 4, 4, 9);
    const crevice = clamp((0.55 - pat) * 3);
    const base = 0.58 + brush * 0.12 + ham * 0.08 - crevice * 0.25;
    return { r: base * 0.95, g: base * 0.97, b: base * 1.02, rough: clamp(0.22 + brush * 0.12 + crevice * 0.3 + (1 - ham) * 0.06), h: ham * 0.7 + brush * 0.3 };
  },
  bronze(u, v) {
    const pat = fbm(u, v, 5, 5, 21);
    const bloom = clamp((pat - 0.52) * 4);
    const [dent] = cells(u, v, 7, 23);
    const base = 0.62 + dent * 0.08;
    const r = base * 0.86 * (1 - bloom) + 0.27 * bloom, g = base * 0.62 * (1 - bloom) + 0.42 * bloom, b = base * 0.32 * (1 - bloom) + 0.33 * bloom;
    return { r, g, b, rough: clamp(0.3 + bloom * 0.5 + dent * 0.1), h: dent * 0.6 + bloom * 0.4 };
  },
  leather(u, v) {
    const [d1, d2] = cells(u, v, 22, 41);
    const peb = clamp((d2 - d1) * 3);
    const blot = fbm(u, v, 4, 4, 43);
    const scuff = Math.pow(clamp(pnoise(u * 3, v * 0.6, 12, 45) * 1.6 - 0.75), 2);
    // Stitched border near the texture edges.
    const edge = Math.min(u, v, 1 - u, 1 - v);
    const stitch = edge > 0.035 && edge < 0.05 && ((Math.floor((u + v) * 60) % 2) === 0) ? 1 : 0;
    const base = 0.55 + blot * 0.25 - (1 - peb) * 0.08 + scuff * 0.3 - stitch * 0.25;
    return { r: base, g: base * 0.97, b: base * 0.92, rough: clamp(0.58 + (1 - peb) * 0.12 - scuff * 0.15), h: peb * 0.7 + stitch * 0.3 };
  },
  linen(u, v) {
    const n = 64;
    const wx = Math.sin(u * n * Math.PI * 2), wy = Math.sin(v * n * Math.PI * 2);
    const over = (Math.floor(u * n) + Math.floor(v * n)) % 2 === 0;
    const thread = over ? Math.abs(wy) : Math.abs(wx);
    const slub = pnoise(u, v * 8, 8, 61) * 0.5 + pnoise(u * 8, v, 8, 63) * 0.5;
    const base = 0.72 + thread * 0.12 + slub * 0.12 - fbm(u, v, 3, 3, 65) * 0.1;
    return { r: base, g: base * 0.98, b: base * 0.94, rough: clamp(0.82 + (1 - thread) * 0.1), h: thread * 0.8 + slub * 0.2 };
  },
  wool(u, v) {
    const n = 32;
    const over = (Math.floor(u * n) + Math.floor(v * n * 0.5)) % 2 === 0;
    const t = over ? Math.abs(Math.sin(v * n * Math.PI)) : Math.abs(Math.sin(u * n * Math.PI));
    const felt = fbm(u, v, 16, 3, 71);
    const base = 0.6 + t * 0.15 + felt * 0.2;
    return { r: base, g: base, b: base * 0.97, rough: clamp(0.9 + felt * 0.08), h: t * 0.6 + felt * 0.4 };
  },
  skin(u, v) {
    const warm = fbm(u, v, 6, 4, 81), cool = fbm(u, v, 3, 3, 83);
    const [p1] = cells(u, v, 48, 85);
    const pore = clamp(1 - p1 * 3.2);
    const base = 0.82 + warm * 0.12 - pore * 0.06;
    return { r: base * (0.98 + warm * 0.05), g: base * (0.93 - warm * 0.04 + cool * 0.03), b: base * (0.9 + cool * 0.06), rough: clamp(0.55 + pore * 0.15 + (1 - warm) * 0.08), h: 1 - pore * 0.5 + warm * 0.1 };
  },
  chitin(u, v) {
    const [d1, d2] = cells(u, v, 10, 91);
    const seam = clamp((d2 - d1) * 6);
    const sheen = fbm(u, v, 4, 3, 93);
    const base = 0.35 + seam * 0.4 + sheen * 0.15;
    return { r: base * 0.85, g: base * 0.95, b: base * 0.9, rough: clamp(0.22 + (1 - seam) * 0.45), h: seam };
  },
  stone(u, v) {
    const strata = Math.sin((v + fbm(u, v, 4, 3, 101) * 0.25) * 18 * Math.PI) * 0.5 + 0.5;
    const chisel = Math.pow(pnoise(u * 2, v * 12, 16, 103), 3);
    const grit = fbm(u, v, 32, 2, 105);
    const soot = clamp(v * 1.4 - 0.6) * 0.3;
    const base = 0.5 + strata * 0.12 + grit * 0.16 - chisel * 0.2 - soot;
    return { r: base * 0.98, g: base * 0.95, b: base * 0.9, rough: clamp(0.85 + grit * 0.1), h: strata * 0.4 + grit * 0.4 - chisel * 0.4 + 0.3 };
  },
  wood(u, v) {
    const grain = Math.sin((u * 26 + fbm(u, v, 4, 4, 111) * 4) * Math.PI) * 0.5 + 0.5;
    const fib = pnoise(u * 16, v, 64, 113);
    const [knot] = cells(u, v * 0.5, 3, 115);
    const k = clamp(1 - knot * 5);
    const base = 0.5 + grain * 0.18 + fib * 0.1 - k * 0.25;
    return { r: base, g: base * 0.86, b: base * 0.7, rough: clamp(0.72 + fib * 0.15), h: grain * 0.6 + fib * 0.4 - k * 0.3 };
  },
};

const setCache = new Map();
/** Build (once) the three canvases for an archetype. */
function textureSet(name) {
  if (setCache.has(name)) return setCache.get(name);
  const fn = ARCH[name];
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = SIZE; return c; };
  const cm = mk(), cr = mk(), cb = mk();
  const im = cm.getContext('2d').createImageData(SIZE, SIZE);
  const ir = cr.getContext('2d').createImageData(SIZE, SIZE);
  const ib = cb.getContext('2d').createImageData(SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const t = fn(x / SIZE, y / SIZE);
    const i = (y * SIZE + x) * 4;
    im.data[i] = clamp(t.r) * 255; im.data[i + 1] = clamp(t.g) * 255; im.data[i + 2] = clamp(t.b) * 255; im.data[i + 3] = 255;
    const rr = clamp(t.rough) * 255; ir.data[i] = ir.data[i + 1] = ir.data[i + 2] = rr; ir.data[i + 3] = 255;
    const hh = clamp(t.h) * 255; ib.data[i] = ib.data[i + 1] = ib.data[i + 2] = hh; ib.data[i + 3] = 255;
  }
  cm.getContext('2d').putImageData(im, 0, 0);
  cr.getContext('2d').putImageData(ir, 0, 0);
  cb.getContext('2d').putImageData(ib, 0, 0);
  const tex = (c, srgb) => {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  const set = { map: tex(cm, true), roughnessMap: tex(cr, false), bumpMap: tex(cb, false) };
  setCache.set(name, set);
  return set;
}

const PRESETS = {
  steel: { metalness: 0.88, roughness: 1, bumpScale: 0.6, color: 0xffffff },
  bronze: { metalness: 0.85, roughness: 1, bumpScale: 0.6, color: 0xffffff },
  leather: { metalness: 0, roughness: 1, bumpScale: 0.45, color: 0x8a6040 },
  linen: { metalness: 0, roughness: 1, bumpScale: 0.5, color: 0xd8cbb0 },
  wool: { metalness: 0, roughness: 1, bumpScale: 0.7, color: 0x6a5a4a },
  skin: { metalness: 0, roughness: 1, bumpScale: 0.25, color: 0xc08a6a },
  chitin: { metalness: 0.25, roughness: 1, bumpScale: 0.8, color: 0x3a4a3a },
  stone: { metalness: 0, roughness: 1, bumpScale: 1.6, color: 0xb0a898 },
  wood: { metalness: 0, roughness: 1, bumpScale: 1.0, color: 0x8a6040 },
};

const matCache = new Map();

// A tiny warm "torch-lit cave" environment for metals only (so steel reads as steel without an
// image-based ambient brightening the whole world): dark roof, ember band at the horizon, soot floor.
let envCube = null;
function caveEnv() {
  if (envCube) return envCube;
  const face = (kind) => {
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const g = c.getContext('2d');
    if (kind === 'top') { g.fillStyle = '#0b0c10'; g.fillRect(0, 0, 32, 32); }
    else if (kind === 'bottom') { g.fillStyle = '#1a120c'; g.fillRect(0, 0, 32, 32); }
    else {
      const gr = g.createLinearGradient(0, 0, 0, 32);
      gr.addColorStop(0, '#0c0d12'); gr.addColorStop(0.42, '#3a2a1e'); gr.addColorStop(0.52, '#b4743c'); gr.addColorStop(0.62, '#4a3020'); gr.addColorStop(1, '#140e0a');
      g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
      if (kind === 'px') { g.fillStyle = 'rgba(255,190,120,0.9)'; g.beginPath(); g.arc(16, 15, 4, 0, Math.PI * 2); g.fill(); } // a fire
    }
    return c;
  };
  envCube = new THREE.CubeTexture([face('px'), face('nx'), face('top'), face('bottom'), face('pz'), face('nz')]);
  envCube.colorSpace = THREE.SRGBColorSpace;
  envCube.needsUpdate = true;
  return envCube;
}

export const MaterialLibrary = {
  archetypes: Object.keys(ARCH),

  /**
   * A cached MeshStandardMaterial for an archetype. opts: { color, repeat: [u, v], emissive,
   * emissiveIntensity, side, roughnessScale, metalness }.
   */
  get(name, opts = {}) {
    const key = `${name}|${opts.color ?? ''}|${(opts.repeat || [1, 1]).join('x')}|${opts.emissive ?? ''}|${opts.side ?? ''}|${opts.roughnessScale ?? ''}|${opts.metalness ?? ''}|${opts.vertexColors ? 'vc' : ''}|${opts.transparent ? 't' : ''}`;
    if (matCache.has(key)) return matCache.get(key);
    const set = textureSet(name);
    const P = PRESETS[name];
    const rep = opts.repeat || [1, 1];
    const t = (x) => { if (rep[0] === 1 && rep[1] === 1) return x; const c = x.clone(); c.repeat.set(rep[0], rep[1]); return c; };
    const mat = new THREE.MeshStandardMaterial({
      map: t(set.map), roughnessMap: t(set.roughnessMap), bumpMap: t(set.bumpMap),
      bumpScale: P.bumpScale, color: opts.color ?? P.color,
      metalness: opts.metalness ?? P.metalness, roughness: opts.roughnessScale ?? P.roughness,
      emissive: opts.emissive ?? 0x000000, emissiveIntensity: opts.emissiveIntensity ?? 1,
      side: opts.side ?? THREE.FrontSide,
      vertexColors: !!opts.vertexColors,
      transparent: !!opts.transparent,
    });
    if (name === 'steel' || name === 'bronze') { mat.envMap = caveEnv(); mat.envMapIntensity = 1.1; }
    mat.name = `ml:${name}`;
    matCache.set(key, mat);
    return mat;
  },

  /** The raw texture set (for custom shaders). */
  textures(name) { return textureSet(name); },
};
