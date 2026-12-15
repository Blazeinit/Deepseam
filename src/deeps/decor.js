// Deepseam — the Deeps' set dressing: shared geometries for instanced decor (stalactites,
// stalagmites, rubble, glowcaps, crystals), landmark crystal spires, river water and stone
// bridges. Geometries/materials are created once and shared by every InstancedMesh; the
// streamer disposes only instance buffers.

import * as THREE from 'three';
import { deepsRockMaterial } from './rockMaterial.js';
import { vnoise3 } from './field.js';
import { rng } from '../noise.js';
import { makeBox } from '../physics.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _e = new THREE.Euler();

function withRockAttrs(geo, tint = [0.8, 0.77, 0.72]) {
  const n = geo.attributes.position.count;
  const col = new Float32Array(n * 3), baked = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = tint[0]; col[i * 3 + 1] = tint[1]; col[i * 3 + 2] = tint[2]; }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('baked', new THREE.BufferAttribute(baked, 3));
  return geo;
}

function lumpy(geo, amp, seed) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + vnoise3(x * 3 + seed, y * 3, z * 3, seed) * amp;
    p.setXYZ(i, x * k, y, z * k);
  }
  geo.computeVertexNormals();
  return geo;
}

let G_ = null;
/** Shared geometry + materials (lazy). */
export function decorKit() {
  if (G_) return G_;
  const rock = deepsRockMaterial();
  // Tip-down: base at y=0 (attached to the roof), tip at y=-3.2.
  const stalactite = withRockAttrs(lumpy(new THREE.ConeGeometry(0.55, 3.2, 8, 6).rotateX(Math.PI).translate(0, -1.6, 0), 0.25, 3));
  const stalagmite = withRockAttrs(lumpy(new THREE.ConeGeometry(0.7, 2.6, 8, 5).translate(0, 1.3, 0), 0.3, 5));
  const rubble = withRockAttrs(lumpy(new THREE.IcosahedronGeometry(0.45, 1), 0.35, 7));
  const capMat = new THREE.MeshStandardMaterial({ color: 0x2fe0c0, emissive: 0x2af5d5, emissiveIntensity: 2.0, roughness: 0.4 });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0xbfd8cf, roughness: 0.6, emissive: 0x15403a, emissiveIntensity: 0.7 });
  const cap = new THREE.SphereGeometry(0.22, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1).translate(0, 0.42, 0);
  const stem = new THREE.CylinderGeometry(0.035, 0.05, 0.44, 6).translate(0, 0.22, 0);
  const crystalCyan = new THREE.MeshStandardMaterial({ color: 0x7ff3ff, emissive: 0x2bd8ff, emissiveIntensity: 1.6, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.9 });
  const crystalViolet = new THREE.MeshStandardMaterial({ color: 0xd8a8ff, emissive: 0x9a4dff, emissiveIntensity: 1.5, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.9 });
  const crystalAmber = new THREE.MeshStandardMaterial({ color: 0xffd08a, emissive: 0xff8a1a, emissiveIntensity: 1.4, roughness: 0.2, transparent: true, opacity: 0.92 });
  const shard = new THREE.OctahedronGeometry(0.3, 0).scale(0.55, 2.2, 0.55).translate(0, 0.55, 0);
  G_ = { rock, stalactite, stalagmite, rubble, cap, stem, capMat, stemMat, shard, crystalCyan, crystalViolet, crystalAmber };
  return G_;
}

/**
 * Scatter standard cave decor for one stream cell of a region. opts: { stalactites, stalagmites,
 * rubble, glowcaps, crystals, crystalMat } as counts per 64 m cell (scaled by open area).
 */
export function scatterDecor(region, x0, z0, size, opts = {}) {
  const K = decorKit();
  const f = region.field;
  const r = rng((Math.floor(x0) * 73856093) ^ (Math.floor(z0) * 19349663) ^ (region.spec.seed || 1));
  const sets = {
    stalactite: [], stalagmite: [], rubble: [], glow: [], crystal: [],
  };
  const tries = opts.tries ?? 700;
  const avoid = opts.avoid || region.spec.decorAvoid || [];
  // The rock mesh is extracted on a grid, so on slopes it can sit below the field's height at a
  // single point: root each piece at the lowest floor (or highest ceiling) under its footprint.
  const floorUnder = (x, z, rad) => { const c = f.floorAt(x, z); return Math.max(c - 0.6, Math.min(c, f.floorAt(x + rad, z), f.floorAt(x - rad, z), f.floorAt(x, z + rad), f.floorAt(x, z - rad))); };
  const ceilOver = (x, z, rad) => { const c = f.ceilAt(x, z); return Math.min(c + 1, Math.max(c, f.ceilAt(x + rad, z), f.ceilAt(x - rad, z), f.ceilAt(x, z + rad), f.ceilAt(x, z - rad))); }; // clamped: never buried out of sight
  const blocked = (x, z) => avoid.some(([ax, az, ar]) => (x - ax) ** 2 + (z - az) ** 2 < ar * ar);
  for (let i = 0; i < tries; i++) {
    const x = x0 + r() * size, z = z0 + r() * size;
    if (!f.contains(x, z)) continue;
    const sd = f.sdfAt(x, z);
    if (sd > -0.6) continue;
    if (blocked(x, z)) continue;
    const fl = f.floorAt(x, z), cl = f.ceilAt(x, z), h = cl - fl;
    const roll = r();
    if (roll < (opts.stalactites ?? 0.3) && h > 5) {
      const s = 0.6 + r() * (h > 14 ? 2.6 : 1.2);
      _p.set(x, ceilOver(x, z, 0.55 * s) + 0.4, z); _e.set((r() - 0.5) * 0.15, r() * 6, (r() - 0.5) * 0.15); _q.setFromEuler(_e);
      _s.set(s * (0.7 + r() * 0.5), s, s * (0.7 + r() * 0.5));
      sets.stalactite.push(new THREE.Matrix4().compose(_p, _q, _s));
    } else if (roll < (opts.stalactites ?? 0.3) + (opts.stalagmites ?? 0.08) && sd < -3 && h > 4) {
      const s = 0.35 + r() * r() * 1.2;
      _p.set(x, fl - 0.25, z); _e.set((r() - 0.5) * 0.12, r() * 6, (r() - 0.5) * 0.12); _q.setFromEuler(_e);
      _s.set(s * (1 + r() * 0.6), s * (0.5 + r() * 0.6), s * (1 + r() * 0.6));
      sets.stalagmite.push(new THREE.Matrix4().compose(_p, _q, _s));
    } else if (roll < 0.62 && sd > -3.5) {
      // Rubble and boulders against the walls.
      const s = 0.4 + r() * (r() < 0.15 ? 2.2 : 0.8);
      _p.set(x, fl + s * 0.15, z); _e.set(r() * 3, r() * 6, r() * 3); _q.setFromEuler(_e);
      _s.set(s, s * (0.6 + r() * 0.4), s);
      sets.rubble.push(new THREE.Matrix4().compose(_p, _q, _s));
    } else if (roll < 0.62 + (opts.glowcaps ?? 0.12) && sd > -4) {
      const n = 3 + Math.floor(r() * 6);
      for (let j = 0; j < n; j++) {
        const gx = x + (r() - 0.5) * 1.3, gz = z + (r() - 0.5) * 1.3;
        const s = 0.6 + r() * 1.1;
        _p.set(gx, floorUnder(gx, gz, 0.15) - 0.12, gz); _e.set((r() - 0.5) * 0.4, r() * 6, (r() - 0.5) * 0.4); _q.setFromEuler(_e);
        _s.set(s, s, s);
        sets.glow.push(new THREE.Matrix4().compose(_p, _q, _s));
      }
    } else if (roll < 0.62 + (opts.glowcaps ?? 0.12) + (opts.crystals ?? 0) && sd > -5) {
      const n = 3 + Math.floor(r() * 5);
      for (let j = 0; j < n; j++) {
        const s = 0.5 + r() * 1.4;
        const cx = x + (r() - 0.5) * 0.8, cz = z + (r() - 0.5) * 0.8;
        _p.set(cx, floorUnder(cx, cz, 0.25 * s) - 0.15, cz);
        _e.set((r() - 0.5) * 0.9, r() * 6, (r() - 0.5) * 0.9); _q.setFromEuler(_e);
        _s.set(s, s, s);
        sets.crystal.push(new THREE.Matrix4().compose(_p, _q, _s));
      }
    }
  }
  return [
    { geo: K.stalactite, mat: K.rock, matrices: sets.stalactite },
    { geo: K.stalagmite, mat: K.rock, matrices: sets.stalagmite },
    { geo: K.rubble, mat: K.rock, matrices: sets.rubble },
    { geo: K.stem, mat: K.stemMat, matrices: sets.glow },
    { geo: K.cap, mat: K.capMat, matrices: sets.glow },
    { geo: K.shard, mat: opts.crystalMat || K.crystalCyan, matrices: sets.crystal },
  ];
}

/** A landmark crystal spire: a cluster of big glowing shards. Returns the group. */
export function crystalSpire(x, y, z, { height = 14, mat = null, seed = 1 } = {}) {
  const K = decorKit();
  const g = new THREE.Group();
  const r = rng(seed);
  const n = 7 + Math.floor(r() * 5);
  for (let i = 0; i < n; i++) {
    const main = i === 0;
    const h = main ? height : height * (0.25 + r() * 0.5);
    const geo = new THREE.OctahedronGeometry(1, 0).scale(h * 0.09, h * 0.5, h * 0.09).translate(0, h * 0.45, 0);
    const m = new THREE.Mesh(geo, mat || K.crystalCyan);
    const a = r() * Math.PI * 2, d = main ? 0 : 0.6 + r() * height * 0.12;
    m.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
    m.rotation.set(main ? 0 : (r() - 0.5) * 0.9, r() * 6, main ? 0 : (r() - 0.5) * 0.9);
    m.userData.noRay = true;
    g.add(m);
  }
  g.position.set(x, y - 0.4, z);
  return g;
}

/** Slow-flowing dark water: a plane with a scrolling ripple shader (cheap, no reflections). */
let waterMat = null;
export function riverWaterMaterial() {
  if (waterMat) return waterMat;
  waterMat = new THREE.MeshStandardMaterial({ color: 0x0b2a30, roughness: 0.12, metalness: 0.2, transparent: true, opacity: 0.82, emissive: 0x05282c, emissiveIntensity: 0.8 });
  waterMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = waterMat.userData.uTime = { value: 0 };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying vec3 vWP;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          float t = uTime;
          float a = sin(vWP.x * 0.9 + t * 1.3 + sin(vWP.z * 0.4 + t * 0.7) * 2.0);
          float b = sin(vWP.z * 1.3 - t * 1.9 + sin(vWP.x * 0.5) * 1.5);
          normal = normalize(normal + vec3(a * 0.06, 0.0, b * 0.06));
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float glint = pow(max(0.0, sin(vWP.x * 2.1 + uTime * 2.0) * sin(vWP.z * 1.7 - uTime * 1.4)), 12.0);
        totalEmissiveRadiance += vec3(0.2, 0.6, 0.65) * glint * 0.6;`);
  };
  waterMat.customProgramCacheKey = () => 'deeps-water-1';
  return waterMat;
}

/**
 * An arched stone bridge from (ax, ay, az) to (bx, by, bz), deck `w` wide. Adds deck colliders
 * (stepped so the controller walks it) and parapets. Returns { group, boxes }.
 */
export function stoneBridge(physics, a, b, { w = 3.2, seed = 4, mat = null, floorAt = null } = {}) {
  const K = decorKit();
  const stone = mat || K.rock;
  const g = new THREE.Group();
  const dx = b[0] - a[0], dz = b[2] - a[2];
  const len = Math.hypot(dx, dz);
  const yaw = Math.atan2(dx, dz);
  const boxes = [], decks = [];
  const SEG = Math.max(6, Math.round(len / 1.2));
  const r = rng(seed);
  const deckGeo = withRockAttrs(new THREE.BoxGeometry(w, 0.5, len / SEG + 0.05));
  const capGeo = withRockAttrs(new THREE.BoxGeometry(0.4, 0.7, len / SEG + 0.04));
  // Deck heights: a gentle arch (rises up to 1.2 m at mid-span), never below the ground under a
  // stone (the banks undulate: a stone sunk into a rising bank is a wall), and never more than a
  // comfortable step above its neighbour (player STEP_HEIGHT is 0.35; creatures need less).
  const ux = dx / len, uz = dz / len, seg = len / SEG;
  const E = floorAt ? 6 : 0; // landing stones past each end, where the bank falls away
  const groundUnder = (t) => {
    if (!floorAt) return -Infinity;
    const x = a[0] + dx * t, z = a[2] + dz * t;
    let gmax = -Infinity;
    for (const sa of [-0.5, 0, 0.5]) for (const sw of [-0.5, 0, 0.5]) {
      gmax = Math.max(gmax, floorAt(x + ux * sa * seg + uz * sw * w, z + uz * sa * seg - ux * sw * w));
    }
    return gmax;
  };
  const stones = [];
  for (let i = -E; i < SEG + E; i++) {
    const t = (i + 0.5) / SEG;
    const gnd = groundUnder(t);
    const arch = i >= 0 && i < SEG ? a[1] + (b[1] - a[1]) * t + Math.sin(t * Math.PI) * Math.min(1.6, len * 0.05) : -Infinity;
    stones.push({ i, t, gnd, y: Math.max(arch, gnd + 0.05) });
  }
  const MAX_RISE = 0.25;
  for (let pass = 0; pass < 3; pass++) {
    for (let k = 1; k < stones.length; k++) stones[k].y = Math.max(stones[k].y, stones[k - 1].y - MAX_RISE);
    for (let k = stones.length - 2; k >= 0; k--) stones[k].y = Math.max(stones[k].y, stones[k + 1].y - MAX_RISE);
  }
  // Keep the span, plus landing stones outward only while they still stand proud of the ground.
  const keep = stones.filter((st) => st.i >= 0 && st.i < SEG);
  for (const dir of [-1, 1]) {
    const out = dir < 0 ? stones.filter((st) => st.i < 0).reverse() : stones.filter((st) => st.i >= SEG);
    for (const st of out) { if (st.y - st.gnd < 0.08) break; keep.push(st); }
  }
  for (const st of keep) {
    const t = st.t;
    const y = st.y;
    const x = a[0] + dx * t, z = a[2] + dz * t;
    const deck = new THREE.Mesh(deckGeo, stone);
    deck.position.set(x, y - 0.25, z); deck.rotation.y = yaw;
    deck.receiveShadow = true;
    g.add(deck);
    for (const side of [-1, 1]) {
      if (r() < 0.12) continue; // a few broken parapet stones
      const cap = new THREE.Mesh(capGeo, stone);
      cap.position.set(x + Math.cos(yaw) * side * (w / 2 - 0.2), y + 0.35, z - Math.sin(yaw) * side * (w / 2 - 0.2));
      cap.rotation.y = yaw;
      g.add(cap);
    }
    // Collider: an axis-aligned slab under this deck segment (bridges run roughly along x or z).
    const hx = Math.abs(Math.sin(yaw)) * (len / SEG) / 2 + Math.abs(Math.cos(yaw)) * w / 2;
    const hz = Math.abs(Math.cos(yaw)) * (len / SEG) / 2 + Math.abs(Math.sin(yaw)) * w / 2;
    const deckBox = physics.addStatic(makeBox(x - hx, y - 0.6, z - hz, x + hx, y, z + hz));
    boxes.push(deckBox); decks.push(deckBox);
    // Parapet colliders keep you on the deck.
    for (const side of [-1, 1]) {
      const px = x + Math.cos(yaw) * side * (w / 2), pz = z - Math.sin(yaw) * side * (w / 2);
      boxes.push(physics.addStatic(makeBox(px - 0.18, y, pz - 0.18, px + 0.18, y + 0.75, pz + 0.18)));
    }
  }
  // Arch ribs underneath.
  const ribGeo = withRockAttrs(new THREE.TorusGeometry(len / 2, 0.5, 6, 24, Math.PI).scale(1, 0.32, 1));
  const rib = new THREE.Mesh(ribGeo, stone);
  rib.position.set((a[0] + b[0]) / 2, Math.min(a[1], b[1]) - 0.9, (a[2] + b[2]) / 2);
  rib.rotation.y = yaw + Math.PI / 2;
  g.add(rib);
  // Walkable ends (deck top at the outermost stones), for route tests and AI.
  keep.sort((p, q) => p.t - q.t);
  const end = (st) => [a[0] + dx * st.t, st.y, a[2] + dz * st.t];
  return { group: g, boxes, decks, ends: [end(keep[0]), end(keep[keep.length - 1])] };
}

export { withRockAttrs };
