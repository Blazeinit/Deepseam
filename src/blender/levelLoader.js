// Deepseam — levels authored in Blender (docs/BLENDER.md).
//
// public/levels/levels.json lists .glb files exported by the Blender add-on
// (tools/blender/deepseam_link.py): [{ "file": "yard.glb", "enabled": true }, ...]. Each enabled
// level loads at its authored world coordinates. Objects are read by name prefix (any case; a
// Blender ".001" suffix is ignored) or by custom properties (glTF extras):
//
//   COL_*      (or collider: true)  invisible axis-aligned box collider from the object's bounds
//                                   (carve: false keeps it out of the walk floor's wall mask)
//   WALK_*     (or walk: true)      walkable floor, baked into a WalkField (hidden: true hides it;
//                                   layer: "upper" puts it in its own field to stack floors)
//   CEIL_*     (or ceil: true)      ceiling for the walk floor of the same layer
//   SPAWN_player                    where ?level=<name> starts you (look along the empty's -Z,
//                                   i.e. Blender +Y)
//   ENEMY_<type> (or enemy: type)   crawler | hollow | bandit | crossbow | skeleton | bat
//   ITEM_<id>  (or item: id)        an item from src/data/items.js lying in the world
//   point/spot lights               real game lights through the light pool (registerLight);
//                                   custom props intensity / range / decay / flicker override
//   anything else                   visual, with its glTF PBR materials
//
// ?level=<name> loads that level even if disabled and starts you at its SPAWN_player.
// In `npm run dev` the Vite plugin in vite.config.js watches public/levels/ and this module
// hot-swaps a level in place when Blender re-exports it (no page reload).

import * as THREE from 'three';
import { G } from '../game.js';
import { makeBox } from '../physics.js';
import { registerLight, flicker } from '../lighting.js';
import { ROOMS } from '../rooms/rooms.js';
import { CreatureManager, TYPES } from '../deeps/creatures.js';
import { attackTokens } from '../ai/tokens.js';
import { ITEMS } from '../data/items.js';
import { WalkField } from './walkField.js';

const BASE = import.meta.env.BASE_URL || './';
const DIR = BASE + 'levels/';
const params = new URLSearchParams(location.search);
const FORCED = (params.get('level') || '').replace(/\.glb$/i, '') || null;

/** name -> loaded level (see build()) */
export const levels = new Map();
const loading = new Map(); // name -> load generation (a newer export wins a race)
const taken = new Set();   // "level:ITEM_x" items you picked up: a hot swap doesn't put them back
const freeLights = [];     // pooled lights released by unloaded levels, reused by the next load
let manifest = [];
let pendingSpawn = null;   // { level, spot }: applied the first time you're in play mode
let loader = null;

const baseName = (n) => String(n || '').replace(/\.\d{3}$/, '');
const levelName = (file) => file.replace(/\.glb$/i, '');

/** GLTFLoader, imported on first use: a game with no levels never downloads it. */
async function gltfLoader() {
  if (!loader) {
    loader = (async () => {
      const [{ GLTFLoader }, { DRACOLoader }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/loaders/DRACOLoader.js')]);
      const l = new GLTFLoader();
      const draco = new DRACOLoader();
      draco.setDecoderPath(BASE + 'draco/'); // only fetched if a file is Draco-compressed
      l.setDRACOLoader(draco);
      return l;
    })();
  }
  return loader;
}

// --- manifest ------------------------------------------------------------------------------------
async function readManifest() {
  try {
    const res = await fetch(DIR + 'levels.json?t=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) return [];
    const j = await res.json();
    const list = Array.isArray(j) ? j : (j.levels || []);
    return list.filter((e) => e && typeof e.file === 'string');
  } catch {
    return [];
  }
}

/** Which levels should be loaded: every enabled manifest entry, plus ?level=<name>. */
function wanted() {
  const out = new Map();
  for (const e of manifest) if (e.enabled !== false) out.set(levelName(e.file), e.file);
  if (FORCED && !out.has(FORCED)) {
    const e = manifest.find((m) => levelName(m.file) === FORCED);
    out.set(FORCED, e ? e.file : FORCED + '.glb');
  }
  return out;
}

async function sync() {
  manifest = await readManifest();
  const want = wanted();
  for (const name of [...levels.keys()]) if (!want.has(name)) unloadLevel(name);
  await Promise.all([...want].filter(([name]) => !levels.has(name)).map(([name, file]) => loadLevel(name, file)));
}

// --- load / unload -------------------------------------------------------------------------------
/** Load (or reload in place) one level. Resolves to the level, or null if it failed / was superseded. */
export async function loadLevel(name, file = name + '.glb') {
  const gen = (loading.get(name) || 0) + 1;
  loading.set(name, gen);
  let gltf;
  try {
    gltf = await (await gltfLoader()).loadAsync(DIR + file + '?t=' + Date.now());
  } catch (e) {
    if (loading.get(name) === gen) console.warn(`[levels] could not load ${file}: ${e && e.message ? e.message : e}`);
    return null;
  }
  if (loading.get(name) !== gen) return null; // a newer export arrived meanwhile
  const old = levels.get(name);
  if (old) unloadLevel(name);     // swap in the same tick: never a frame without a floor
  const L = build(name, file, gltf.scene);
  levels.set(name, L);
  if (FORCED === name && !old && L.spawn) pendingSpawn = { level: name, spot: L.spawn };
  if (G.levels && G.levels.onLoad) G.levels.onLoad(L, !!old);
  return L;
}

const _box = new THREE.Box3(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _fwd = new THREE.Vector3();

function roleOf(o) {
  const ex = o.userData || {};
  const raw = baseName(ex.name || o.name);
  const up = raw.toUpperCase();
  if (o.isLight) return ['light', raw];
  if (ex.collider || up.startsWith('COL_') || up === 'COL') return ['col', raw];
  if (ex.walk || up.startsWith('WALK_') || up === 'WALK') return ['walk', raw];
  if (ex.ceil || up.startsWith('CEIL_') || up === 'CEIL') return ['ceil', raw];
  if (up === 'SPAWN_PLAYER' || up === 'SPAWN') return ['spawn', raw];
  if (ex.enemy || up.startsWith('ENEMY_')) return ['enemy', raw];
  if (ex.item || up.startsWith('ITEM_')) return ['item', raw];
  return ['visual', raw];
}

/** The meshes a glTF node owns: itself, or its primitives (child meshes that aren't nodes). */
function meshesOf(node) {
  if (node.isMesh) return [node];
  return node.children.filter((c) => c.isMesh && c.userData.name === undefined);
}

function yawOf(o) {
  o.matrixWorld.decompose(_v, _q, _s);
  _fwd.set(0, 0, -1).applyQuaternion(_q);
  return Math.atan2(-_fwd.x, -_fwd.z);
}

function acquireLight() {
  const l = freeLights.pop();
  if (l) return l;
  const n = new THREE.PointLight(0xffffff, 0, 12, 1.6);
  registerLight(n, 0.5); // pooled: detached from the scene, drawn by the nearest pool slot
  return n;
}

function build(name, file, root) {
  root.name = 'level:' + name;
  root.updateMatrixWorld(true);
  const L = {
    name, file, group: root, statics: [], fields: [], regions: [], managers: [], lights: [], flickers: [],
    items: [], spawn: null, zone: null, updater: null, bounds: new THREE.Box3(), warnings: [],
    disposables: new Set(), counts: { visual: 0, col: 0, walk: 0, ceil: 0, enemy: 0, item: 0, light: 0 },
  };
  const warn = (msg) => { L.warnings.push(msg); console.warn(`[levels] ${name}: ${msg}`); };
  const walk = new Map(), ceil = new Map(), cols = [], enemies = [], items = [], lights = [];

  root.traverse((o) => {
    if (o === root) return;
    if (o.isMesh) {
      L.bounds.expandByObject(o);
      // Everything the glTF brought: freed when the level unloads (creatures added later are not).
      L.disposables.add(o.geometry);
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        L.disposables.add(m);
        for (const k in m) if (m[k] && m[k].isTexture) L.disposables.add(m[k]);
      }
    }
    if (o.userData.name === undefined && !o.isLight) return; // a primitive of a node: handled with it
    const [role, raw] = roleOf(o);
    const ex = o.userData;
    const layer = String(ex.layer || 'main');
    if (role === 'col') {
      for (const m of meshesOf(o)) {
        _box.setFromObject(m);
        if (_box.isEmpty()) continue;
        const b = makeBox(_box.min.x, _box.min.y, _box.min.z, _box.max.x, _box.max.y, _box.max.z, 'level');
        cols.push({ box: b, carve: ex.carve !== false });
        m.visible = false;
      }
      L.counts.col++;
    } else if (role === 'walk' || role === 'ceil') {
      const map = role === 'walk' ? walk : ceil;
      if (!map.has(layer)) map.set(layer, []);
      for (const m of meshesOf(o)) {
        map.get(layer).push(m);
        if (ex.hidden) m.visible = false;
        m.receiveShadow = true;
      }
      L.counts[role]++;
    } else if (role === 'spawn') {
      o.getWorldPosition(_v);
      L.spawn = { x: _v.x, y: _v.y, z: _v.z, yaw: yawOf(o) };
    } else if (role === 'enemy') {
      const type = String(ex.enemy || raw.slice(6)).toLowerCase();
      o.getWorldPosition(_v);
      if (!TYPES[type]) warn(`unknown enemy type "${type}" on ${raw} (use ${Object.keys(TYPES).join(', ')})`);
      else enemies.push({ type, key: raw, x: _v.x, y: _v.y, z: _v.z });
    } else if (role === 'item') {
      let id = String(ex.item || raw.slice(5));
      if (!ITEMS[id]) id = id.toLowerCase();
      o.getWorldPosition(_v);
      if (!ITEMS[id]) warn(`unknown item id "${id}" on ${raw}`);
      else items.push({ id, key: raw, x: _v.x, y: _v.y, z: _v.z, yaw: yawOf(o) });
    } else if (role === 'light') {
      lights.push(o);
    } else if (o.isMesh || meshesOf(o).length) {
      for (const m of meshesOf(o)) { m.receiveShadow = true; m.castShadow = false; }
      L.counts.visual++;
    }
  });

  // Walk floors: one WalkField per layer; walls (tall COL boxes) carve out of every layer.
  const blockers = cols.filter((c) => c.carve).map((c) => c.box);
  for (const [layer, meshes] of walk) {
    let f;
    try { f = new WalkField(meshes, { ceilMeshes: ceil.get(layer) || [], blockers }); } catch (e) { warn(`walk layer "${layer}": ${e.message}`); continue; }
    f.layer = layer; f.level = name;
    L.fields.push(f);
    G.physics.addTerrain(f);
  }
  for (const c of cols) { L.statics.push(c.box); G.physics.addStatic(c.box); }

  // Lights: never added raw (that recompiles every shader) - copy each into a pooled light.
  for (const o of lights) {
    o.getWorldPosition(_v);
    const ex = o.userData;
    if (!o.isPointLight && !o.isSpotLight) { warn(`${o.type} "${o.name}" ignored (use point lights)`); o.removeFromParent(); continue; }
    const l = acquireLight();
    l.position.copy(_v);
    l.color.copy(o.color);
    // Blender exports watts as candela (W / 4pi * 683); a game lamp is ~12 at 100 W.
    const watts = o.intensity * 4 * Math.PI / 683;
    l.intensity = ex.intensity !== undefined ? +ex.intensity : Math.min(60, watts * 0.12);
    l.distance = ex.range !== undefined ? +ex.range : (o.distance > 0 ? o.distance : 12);
    l.decay = ex.decay !== undefined ? +ex.decay : 1.6;
    L.lights.push(l);
    if (ex.flicker) L.flickers.push({ l, base: l.intensity, seed: L.lights.length * 7.3, depth: typeof ex.flicker === 'number' ? ex.flicker : 0.25 });
    L.counts.light++;
    o.removeFromParent();
  }

  // Creatures walk a WalkField like a cave field: one region (and CreatureManager) per layer used.
  const regionFor = (f) => {
    let r = L.regions.find((q) => q.field === f);
    if (r) return r;
    const content = new THREE.Group(); content.name = 'creatures:' + f.layer;
    root.add(content);
    r = { id: 'level:' + name + (f.layer === 'main' ? '' : ':' + f.layer), field: f, content, updaters: [], onDeactivate: [], active: true };
    const before = G.restorers.length;
    const mgr = new CreatureManager(r);
    r.creatures = mgr;
    L.managers.push({ mgr, restorers: G.restorers.slice(before) });
    L.regions.push(r);
    return r;
  };
  for (const e of enemies) {
    let best = null, bestD = Infinity;
    for (const f of L.fields) {
      if (!f.walkable(e.x, e.z)) continue;
      const d = Math.abs(f.floorAt(e.x, e.z) - e.y);
      if (d < bestD) { bestD = d; best = f; }
    }
    if (!best) { warn(`${e.key} is not over a WALK floor`); continue; }
    const c = regionFor(best).creatures.spawn(e.type, e.x, e.z, e.key);
    if (c) L.counts.enemy++;
  }

  for (const it of items) {
    if (taken.has(name + ':' + it.key)) continue;
    const prop = G.props.spawnItem(it.id, it.x, it.y, it.z, it.yaw);
    L.items.push({ key: it.key, prop });
    L.counts.item++;
  }

  // An atmosphere zone over the level (fog, ambient, title card, checkpoint), like the Deeps' zones.
  const sx = root.userData || {};
  const b = L.bounds.isEmpty() ? new THREE.Box3().setFromCenterAndSize(_v.set(0, 0, 0), _s.set(1, 1, 1)) : L.bounds;
  const f0 = L.fields[0];
  const check = L.spawn || (f0 ? { x: (b.min.x + b.max.x) / 2, y: f0.floorAt((b.min.x + b.max.x) / 2, (b.min.z + b.max.z) / 2), z: (b.min.z + b.max.z) / 2, yaw: 0 } : null);
  L.zone = {
    id: 'level:' + name, title: sx.title || null, sub: sx.subtitle || '', deeps: true, level: name,
    box: [b.min.x - 2, b.min.y - 6, b.min.z - 2, b.max.x + 2, b.max.y + 12, b.max.z + 2],
    fog: sx.fog !== undefined ? (typeof sx.fog === 'string' ? parseInt(sx.fog.replace('#', ''), 16) : +sx.fog) : 0x0b0a09,
    density: sx.fog_density !== undefined ? +sx.fog_density : 0.03,
    ambient: sx.ambient !== undefined ? +sx.ambient : 0.6,
    drone: sx.drone !== undefined ? +sx.drone : 110,
    checkpoint: check || { x: 0, y: 0, z: 0, yaw: 0 },
  };
  // Right after Bram's cave (ROOMS[0] stays the default atmosphere and checkpoint), ahead of the
  // big Deeps zones, so a level built inside one of them still wins.
  ROOMS.splice(1, 0, L.zone);

  // One ticker per level: creature AI (only near the level), lamp flicker, the ?level spawn.
  const near = 70, bb = b;
  let t = 0;
  L.updater = (dt) => {
    t += dt;
    const p = G.player.feet;
    const isNear = p.x > bb.min.x - near && p.x < bb.max.x + near && p.z > bb.min.z - near && p.z < bb.max.z + near;
    for (let i = 0; i < L.regions.length; i++) {
      const r = L.regions[i];
      if (isNear !== r.active) {
        r.active = isNear;
        if (!isNear) for (const fn of r.onDeactivate) fn();
      }
      if (r.active) for (const u of r.updaters) u(dt, p);
    }
    for (let i = 0; i < L.flickers.length; i++) { const k = L.flickers[i]; k.l.intensity = k.base * flicker(t, k.seed, k.depth); }
  };
  G.updaters.push(L.updater);

  G.scene.add(root);
  return L;
}

/** Remove a level and everything it registered: scene, colliders, terrain, creatures, items, lights, zone. */
export function unloadLevel(name) {
  const L = levels.get(name);
  if (!L) return false;
  levels.delete(name);
  G.scene.remove(L.group);
  for (const s of L.statics) G.physics.removeStatic(s);
  for (const f of L.fields) {
    f.active = false;
    const i = G.physics.terrains.indexOf(f);
    if (i >= 0) G.physics.terrains.splice(i, 1);
  }
  for (const r of L.regions) { r.active = false; for (const fn of r.onDeactivate) fn(); }
  for (const { mgr, restorers } of L.managers) {
    for (const c of mgr.list) {
      attackTokens.release(c);
      const ti = G.combat ? G.combat.targets.indexOf(c.target) : -1;
      if (ti >= 0) G.combat.targets.splice(ti, 1);
    }
    const mi = (G.creatureManagers || []).indexOf(mgr);
    if (mi >= 0) G.creatureManagers.splice(mi, 1);
    for (const fn of restorers) { const ri = G.restorers.indexOf(fn); if (ri >= 0) G.restorers.splice(ri, 1); }
  }
  for (const it of L.items) {
    if (G.props.props.includes(it.prop)) G.props.remove(it.prop);
    else taken.add(name + ':' + it.key);
  }
  for (const l of L.lights) { l.intensity = 0; freeLights.push(l); }
  const zi = ROOMS.indexOf(L.zone);
  if (zi >= 0) ROOMS.splice(zi, 1);
  if (G.rooms && G.rooms.current === L.zone) G.rooms.current = null;
  const ui = G.updaters.indexOf(L.updater);
  if (ui >= 0) G.updaters.splice(ui, 1);
  for (const d of L.disposables) d.dispose();
  return true;
}

// --- startup -------------------------------------------------------------------------------------
/** Called once from main.js after the world exists. */
export function initLevels() {
  const api = {
    levels, loadLevel, unloadLevel, sync, onLoad: null, swaps: 0,
    get manifest() { return manifest; },
    ready: null,
  };
  G.levels = api;
  // ?level=<name>: once loaded, start there (in dev, straight into play; otherwise when play begins).
  G.updaters.push((dt) => {
    void dt;
    if (!pendingSpawn || !levels.has(pendingSpawn.level)) return;
    if (import.meta.env.DEV && G.mode() === 'title' && window.deepseam && window.deepseam.play) window.deepseam.play();
    if (G.mode() !== 'play') return;
    G.player.spawn(pendingSpawn.spot);
    pendingSpawn = null;
  });
  api.ready = sync();
  if (import.meta.env.DEV) {
    const area = params.get('export');
    if (area) api.ready.then(() => setTimeout(() => import('./exportArea.js').then((m) => m.exportGLB(area)), 1500));
  }
  if (import.meta.hot) {
    // vite.config.js (deepseam-levels plugin): a file in public/levels/ changed on disk.
    import.meta.hot.on('deepseam:levels', async ({ file }) => {
      if (/levels\.json$/i.test(file)) { await sync(); return; }
      if (!/\.glb$/i.test(file)) return;
      const name = levelName(file.split('/').pop());
      if (!levels.has(name) && !wanted().has(name)) return;
      const L = await loadLevel(name, file.split('/').pop());
      if (L) { api.swaps++; G.toast && G.toast(`Level "${name}" reloaded from Blender`, 'item', 1800); }
    });
  }
  return api;
}
