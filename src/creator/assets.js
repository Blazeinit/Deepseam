// Deepseam Character Studio — model loading and rigs (glb-character-creator skill).
//
//   loaders     GLTFLoader + DRACOLoader (decoder served from ./draco/) + MeshoptDecoder
//   discovery   ./models/manifest.json if present, else probe common KayKit / Quaternius names;
//               a probe only counts if the bytes really are glTF (dev servers answer 404s with HTML)
//   GlbRig      SkeletonUtils.clone (never scene.clone), per-mesh cloned materials for tinting,
//               sub-mesh toggles (helmet/hood/cape), bone scale sliders, hand/head sockets,
//               AnimationMixer with 0.2 s crossfades between idle/walk/attack/celebrate
//   FigureRig   fallback when no models are present: Deepseam's sculpted procedural figure with
//               the same interface (tints, gear, bone scales, sockets, procedural clips)
// Nothing here throws on a missing asset: it warns once and falls back.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { buildCharacter } from '../characters/CharacterBuilder.js';
import { buildPerson, holdInSocket } from '../characters/quaternius.js';
import { makeSword } from '../swords.js';
import { makePick, makeShield } from '../items/ItemMeshFactory.js';
import { buildModel } from '../models.js';
import { CHARACTER_CANDIDATES, WEAPON_CANDIDATES, SOCKET_BONES, SCALE_BONES, MESH_GROUPS, CLIPS } from './data.js';

const BASE = './models/';
let loader = null;
function getLoader() {
  if (loader) return loader;
  loader = new GLTFLoader();
  const draco = new DRACOLoader();
  draco.setDecoderPath('./draco/');
  loader.setDRACOLoader(draco);
  loader.setMeshoptDecoder(MeshoptDecoder);
  return loader;
}

/** Does `url` exist and hold glTF (binary magic or JSON with an asset block)? */
async function isGltf(url) {
  try {
    const r = await fetch(url, { method: 'GET', headers: { Range: 'bytes=0-63' } });
    if (!r.ok) return false;
    const type = r.headers.get('content-type') || '';
    if (type.includes('text/html')) return false;
    const buf = new Uint8Array(await r.arrayBuffer());
    if (buf[0] === 0x67 && buf[1] === 0x6c && buf[2] === 0x54 && buf[3] === 0x46) return true; // 'glTF'
    const head = new TextDecoder().decode(buf.slice(0, 64));
    return url.endsWith('.gltf') && head.trim().startsWith('{');
  } catch { return false; }
}

/** Find user-supplied models: manifest first, then name probes. */
export async function discoverModels() {
  const out = { characters: [], weapons: {} };
  try {
    const r = await fetch(BASE + 'manifest.json');
    if (r.ok && !(r.headers.get('content-type') || '').includes('text/html')) {
      const m = await r.json();
      for (const c of m.characters || []) out.characters.push({ id: c.file, name: c.name || c.file.replace(/\.(glb|gltf)$/i, ''), url: BASE + c.file, pack: m.pack || c.pack || 'custom', file: c.file });
      for (const [slot, file] of Object.entries(m.weapons || {})) out.weapons[slot] = { url: BASE + file, file };
      return out;
    }
  } catch { /* no manifest */ }
  const probes = await Promise.all(CHARACTER_CANDIDATES.map(async (f) => ((await isGltf(BASE + f)) ? f : null)));
  const seen = new Set();
  for (const f of probes) {
    if (!f) continue;
    const name = f.split('/').pop().replace(/\.(glb|gltf)$/i, '');
    if (seen.has(name)) continue;
    seen.add(name);
    const pack = /Knight|Barbarian|Mage|Rogue/.test(name) ? 'kaykit' : 'quaternius';
    out.characters.push({ id: f, name: name.replace(/_/g, ' '), url: BASE + f, pack, file: f });
  }
  for (const [slot, list] of Object.entries(WEAPON_CANDIDATES)) {
    for (const f of list) if (await isGltf(BASE + f)) { out.weapons[slot] = { url: BASE + f, file: f }; break; }
  }
  return out;
}

const gltfCache = new Map();
function loadGltf(url) {
  if (!gltfCache.has(url)) gltfCache.set(url, getLoader().loadAsync(url));
  return gltfCache.get(url);
}

const norm = (s) => String(s || '').toLowerCase().replace(/[\s:_-]/g, '');

// --- procedural fallback items -------------------------------------------------------------------
function proceduralItem(slot) {
  if (slot === 'sword') return makeSword('saber');
  if (slot === 'dagger') return makeSword('shortblade');
  if (slot === 'pick') { const g = new THREE.Group(); const m = makePick(); m.rotation.z = Math.PI / 2; m.position.y = 0.3; g.add(m); return g; }
  if (slot === 'shield') { const g = new THREE.Group(); const s = makeShield(0.3); s.rotation.y = Math.PI / 2; g.add(s); return g; }
  if (slot === 'lantern') { const g = new THREE.Group(); const l = buildModel('lantern'); l.position.y = -0.14; g.add(l); return g; }
  if (slot === 'staff') {
    const g = new THREE.Group();
    const wood = new THREE.MeshStandardMaterial({ color: 0x4a3020, roughness: 0.8 });
    const shaft = new THREE.Mesh(new THREE.LatheGeometry([[0.012, -0.5], [0.016, -0.45], [0.015, 0.6], [0.022, 0.72]].map(([r, y]) => new THREE.Vector2(r, y)), 10), wood);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.035, 0), new THREE.MeshStandardMaterial({ color: 0x5fe6cd, emissive: 0x2fb6a0, emissiveIntensity: 1.5, roughness: 0.2 }));
    gem.position.y = 0.78;
    g.add(shaft, gem);
    return g;
  }
  return null;
}

/** An item for a slot: the user's .glb if found, else a procedural one. */
export async function makeItem(slot, weapons) {
  if (!slot || slot === 'none') return null;
  const w = weapons[slot];
  if (w) {
    try {
      const g = await loadGltf(w.url);
      const obj = g.scene.clone(true);
      obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      obj.userData.glb = w.file;
      return obj;
    } catch (e) { console.warn(`[studio] could not load ${w.url}; using a procedural ${slot}.`, e.message); }
  }
  const p = proceduralItem(slot);
  if (p) { p.traverse((o) => { if (o.isMesh) o.castShadow = true; }); p.userData.procedural = true; }
  return p;
}

// --- shared rig bits -------------------------------------------------------------------------------
const _q = new THREE.Quaternion(), _qh = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0), _dir = new THREE.Vector3();
/** Point a procedural item (long axis +Y) along a root-space direction from inside a socket. */
function aimInSocket(socket, obj, dir, twist = 0) {
  socket.updateWorldMatrix(true, false);
  socket.getWorldQuaternion(_qh);
  _q.setFromUnitVectors(_up, _dir.copy(dir).normalize());
  if (twist) _q.multiply(new THREE.Quaternion().setFromAxisAngle(_up, twist));
  obj.quaternion.copy(_qh.invert().multiply(_q));
}

// --- GlbRig ---------------------------------------------------------------------------------------
export class GlbRig {
  static async load(entry) {
    const gltf = await loadGltf(entry.url);
    return new GlbRig(entry, gltf);
  }

  constructor(entry, gltf) {
    this.kind = 'glb';
    this.entry = entry;
    this.root = new THREE.Group();
    const model = SkeletonUtils.clone(gltf.scene);              // skeleton-safe clone
    this.model = model;
    this.meshes = [];
    this.bones = [];
    model.traverse((o) => {
      if (o.isMesh || o.isSkinnedMesh) {
        o.castShadow = true; o.receiveShadow = true;
        // Per-character materials so tints never leak to other instances.
        o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
        for (const m of [].concat(o.material)) { if (m.map) m.map.colorSpace = THREE.SRGBColorSpace; m.userData.baseColor = m.color.clone(); }
        o.frustumCulled = false;
        this.meshes.push(o);
      }
      if (o.isBone) { this.bones.push(o); o.userData.baseScale = o.scale.clone(); }
    });
    // Normalise to ~1.8 m with the feet on the pedestal.
    const box = new THREE.Box3().setFromObject(model);
    const h = Math.max(0.01, box.max.y - box.min.y);
    const s = 1.8 / h;
    model.scale.setScalar(s);
    model.position.y = -box.min.y * s;
    this.root.add(model);
    this.sockets = {};
    for (const [slot, names] of Object.entries(SOCKET_BONES)) {
      const want = names.map(norm);
      let found = null;
      model.traverse((o) => { if (!found && (o.isBone || o.type === 'Object3D') && want.includes(norm(o.name))) found = o; });
      if (!found) model.traverse((o) => { if (!found && o.isBone && want.some((w) => norm(o.name).endsWith(w))) found = o; });
      this.sockets[slot] = found;
    }
    // Animation clips, matched by name.
    this.mixer = new THREE.AnimationMixer(model);
    this.actions = {};
    for (const [key, re] of Object.entries(CLIPS)) {
      const clip = gltf.animations.find((c) => re.test(c.name) && (key !== 'idle' || !/combat|block/i.test(c.name))) || gltf.animations.find((c) => re.test(c.name));
      if (clip) this.actions[key] = this.mixer.clipAction(clip);
    }
    this.current = null;
    this.morphs = [];
    for (const m of this.meshes) if (m.morphTargetDictionary) for (const [name, idx] of Object.entries(m.morphTargetDictionary)) this.morphs.push({ mesh: m, name, idx });
    this.held = {};
    this.play('idle');
  }

  /** Which sub-mesh groups this model has (drives the gear toggles). */
  gearAvailable() {
    const has = (re) => this.meshes.some((m) => re.test(m.name) || re.test(m.parent && m.parent.name));
    return { helmet: has(MESH_GROUPS.helmet), hood: has(MESH_GROUPS.hood), cape: has(MESH_GROUPS.cape) };
  }

  setGear(gear) {
    for (const m of this.meshes) {
      const n = m.name + ' ' + (m.parent ? m.parent.name : '');
      if (MESH_GROUPS.helmet.test(n)) m.visible = !!gear.helmet;
      else if (MESH_GROUPS.hood.test(n)) m.visible = !!gear.hood;
      else if (MESH_GROUPS.cape.test(n)) m.visible = !!gear.cape;
    }
  }

  setTints({ skin, hair, outfit }) {
    const c = new THREE.Color();
    for (const m of this.meshes) {
      const n = m.name + ' ' + (m.parent ? m.parent.name : '');
      const tint = MESH_GROUPS.hair.test(n) ? hair : MESH_GROUPS.skin.test(n) ? skin : outfit;
      for (const mat of [].concat(m.material)) {
        c.set(tint);
        // Untextured materials take the colour outright; textured atlases get a dye (white -> tint)
        // that multiplies the texture without crushing its detail.
        if (mat.map) mat.color.setRGB(1, 1, 1).lerp(c, 0.65); else mat.color.copy(c);
      }
    }
  }

  /** Height / build as bone scale multipliers (0.9 – 1.15). */
  setBody(height, build) {
    this.body = { height, build };
    for (const b of this.bones) {
      const base = b.userData.baseScale;
      if (SCALE_BONES.spine.test(b.name)) b.scale.set(base.x * build, base.y * (1 + (height - 1) * 0.6), base.z * build);
      else if (SCALE_BONES.legs.test(b.name)) b.scale.set(base.x * (1 + (build - 1) * 0.6), base.y * height, base.z * (1 + (build - 1) * 0.6));
      else if (SCALE_BONES.arms.test(b.name)) b.scale.set(base.x * (1 + (build - 1) * 0.8), base.y, base.z * (1 + (build - 1) * 0.8));
    }
  }

  /** Put an item in a socket (rightHand / leftHand / head). Procedural items are aimed sensibly. */
  equip(slot, obj) {
    if (this.held[slot]) { this.held[slot].removeFromParent(); this.held[slot] = null; }
    const sock = this.sockets[slot];
    if (!obj) return;
    if (!sock) { console.warn(`[studio] ${this.entry.name} has no ${slot} bone; item not attached.`); return; }
    // Undo the model's normalising scale so items keep their real size.
    const s = 1 / this.model.scale.x;
    obj.scale.multiplyScalar(s);
    sock.add(obj);
    if (obj.userData.procedural) obj.quaternion.identity();
    this.held[slot] = obj;
  }

  play(name) {
    const next = this.actions[name] || this.actions.idle;
    if (!next || next === this.current) return !!next;
    next.reset();
    next.setLoop(name === 'attack' || name === 'celebrate' ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    next.clampWhenFinished = true;
    next.play();
    if (this.current) this.current.crossFadeTo(next, 0.2, false);
    this.current = next;
    this.currentName = name;
    if (name === 'attack' || name === 'celebrate') {
      const back = () => { this.mixer.removeEventListener('finished', back); this.play('idle'); };
      this.mixer.addEventListener('finished', back);
    }
    return true;
  }

  update(dt) { this.mixer.update(dt); }
  dispose() { this.root.traverse((o) => { if (o.isMesh) { for (const m of [].concat(o.material)) m.dispose(); } }); }
}

// --- FigureRig (procedural fallback) ----------------------------------------------------------------
const POSES = {
  idle: (t) => ({ spineX: Math.sin(t * 1.7) * 0.015, chestX: Math.sin(t * 1.7) * 0.02, armRX: -0.12, armRZ: -0.1, elbowR: -0.5, armLX: -0.05, armLZ: 0.1, elbowL: -0.2, hipL: 0, hipR: 0, kneeL: 0.04, kneeR: 0.04, bob: 0, headY: Math.sin(t * 0.3) * 0.12 }),
  walk: (t) => { const s = Math.sin(t * 6); return { spineX: 0.06, chestX: 0.02, armRX: -s * 0.45, armRZ: -0.08, elbowR: -0.4, armLX: s * 0.45, armLZ: 0.08, elbowL: -0.3, hipL: s * 0.5, hipR: -s * 0.5, kneeL: Math.max(0, -s) * 0.8, kneeR: Math.max(0, s) * 0.8, bob: Math.abs(Math.cos(t * 6)) * 0.03, headY: 0 }; },
  attack: (t) => { const k = Math.min(1, t / 0.9); const wind = k < 0.4 ? k / 0.4 : 1 - (k - 0.4) / 0.6; const strike = k < 0.4 ? 0 : Math.sin(((k - 0.4) / 0.6) * Math.PI); return { spineX: 0.1 * strike, chestX: 0, armRX: -0.3 - wind * 1.9 + strike * 1.2, armRZ: -0.3 * wind, elbowR: -1.2 * wind - 0.2, armLX: -0.3, armLZ: 0.2, elbowL: -0.6, hipL: 0.25, hipR: -0.2, kneeL: 0.2, kneeR: 0.1, bob: 0, headY: 0 }; },
  celebrate: (t) => { const k = Math.min(1, t / 0.5); const pump = Math.sin(t * 7) * 0.15; return { spineX: -0.08 * k, chestX: -0.05 * k, armRX: -2.7 * k + pump, armRZ: -0.25, elbowR: -0.2, armLX: -2.6 * k - pump, armLZ: 0.25, elbowL: -0.2, hipL: 0, hipR: 0, kneeL: 0.05, kneeR: 0.05, bob: Math.abs(Math.sin(t * 7)) * 0.04 * k, headY: 0 }; },
};
const POSE_KEYS = Object.keys(POSES.idle(0));

export class FigureRig {
  constructor(opts) {
    this.kind = 'figure';
    this.opts = opts;
    this.root = new THREE.Group();
    this.held = {};
    this.heldSlots = {};
    this.t = 0; this.blend = 1; this.from = 'idle'; this.anim = 'idle'; this.animT = 0;
    this.entry = { name: opts.female ? 'Deepseam figure (female)' : 'Deepseam figure (male)', file: null, pack: 'deepseam-procedural' };
    this._build();
  }

  _build() {
    const o = this.opts;
    if (this.fig) { this.root.remove(this.fig.root); this.fig.root.traverse((m) => { if (m.isMesh) m.geometry.dispose(); }); }
    const gear = o.gear || {};
    const kitOverrides = {};
    if (gear.helmet) kitOverrides.headgear = 'helm';
    else if (gear.hood) kitOverrides.headgear = 'hood';
    if (gear.cape) kitOverrides.cloak = 0x2a2f3a;
    const fig = buildCharacter({ kit: 'commoner', cap: false, female: !!o.female, hiRes: true, beard: !o.female, skin: 0xffffff, hair: 0xffffff, shirt: 0xffffff, kitOverrides, cloak: gear.cape ? 0x2a2f3a : undefined });
    this.fig = fig;
    // Per-character material clones, grouped for tinting (glb-character-creator: clone before tint).
    const M = fig.materials, groups = { skin: new Set([M.skin, M.skinVC]), hair: new Set([M.hair]), outfit: new Set([M.shirt]) };
    this.tintMats = { skin: [], hair: [], outfit: [] };
    const cloned = new Map();
    fig.root.traverse((m) => {
      if (!m.isMesh) return;
      m.castShadow = true;
      const key = [...Object.entries(groups)].find(([, set]) => set.has(m.material));
      if (!key) return;
      if (!cloned.has(m.material)) { const c = m.material.clone(); cloned.set(m.material, c); this.tintMats[key[0]].push(c); }
      m.material = cloned.get(m.material);
    });
    this.root.add(fig.root);
    this.sockets = { rightHand: fig.sockets.hand_R, leftHand: fig.sockets.hand_L, head: fig.sockets.head };
    // Re-seat anything held across a rebuild.
    for (const [slot, obj] of Object.entries(this.held)) if (obj) this._seat(slot, obj);
    if (this.tints) this.setTints(this.tints);
    if (this.body) this.setBody(this.body.height, this.body.build);
  }

  gearAvailable() { return { helmet: true, hood: true, cape: true }; }

  setGear(gear) {
    const g = this.opts.gear || {};
    if (!!g.helmet === !!gear.helmet && !!g.hood === !!gear.hood && !!g.cape === !!gear.cape) return;
    this.opts.gear = { ...gear };
    this._build();
  }

  setTints(t) {
    this.tints = t;
    for (const [k, mats] of Object.entries(this.tintMats)) for (const m of mats) m.color.set(t[k]);
  }

  /** Bone scale multipliers on the joint groups (spine, arms, legs). */
  setBody(height, build) {
    this.body = { height, build };
    const f = this.fig;
    f.spine.scale.set(build, 1 + (height - 1) * 0.6, build);
    f.head.scale.set(1 / build, 1 / (1 + (height - 1) * 0.6), 1 / build);
    for (const a of f.arms) a.shoulder.scale.set(1 + (build - 1) * 0.8, 1, 1 + (build - 1) * 0.8);
    for (const l of f.legs) l.hip.scale.set(1 + (build - 1) * 0.6, height, 1 + (build - 1) * 0.6);
  }

  _seat(slot, obj) {
    const sock = this.sockets[slot];
    sock.add(obj);
    this.fig.root.updateMatrixWorld(true);
    if (!obj.userData.procedural) return;
    const kind = this.heldSlots[slot];
    if (slot === 'rightHand') aimInSocket(sock, obj, kind === 'staff' ? new THREE.Vector3(0, 1, 0.15) : new THREE.Vector3(0.05, -0.55, 1), Math.PI / 2);
    else if (slot === 'leftHand') aimInSocket(sock, obj, kind === 'shield' ? new THREE.Vector3(0.3, -1, 0.4) : new THREE.Vector3(0, -1, 0.05));
  }

  equip(slot, obj, kind) {
    if (this.held[slot]) { this.held[slot].removeFromParent(); this.held[slot] = null; }
    if (!obj) return;
    this.held[slot] = obj; this.heldSlots[slot] = kind;
    this._seat(slot, obj);
  }

  play(name) {
    if (!POSES[name]) return false;
    this.from = this.anim; this.anim = name; this.animT = 0; this.blend = 0;
    return true;
  }

  update(dt) {
    this.t += dt; this.animT += dt;
    this.blend = Math.min(1, this.blend + dt / 0.2);                    // 0.2 s crossfade
    if ((this.anim === 'attack' && this.animT > 1.0) || (this.anim === 'celebrate' && this.animT > 2.2)) this.play('idle');
    const a = POSES[this.from](this.t), b = POSES[this.anim](this.anim === 'idle' || this.anim === 'walk' ? this.t : this.animT);
    const p = {};
    for (const k of POSE_KEYS) p[k] = a[k] + (b[k] - a[k]) * this.blend;
    const f = this.fig, [R, L] = f.arms;
    f.spine.rotation.x = p.spineX; f.chest.rotation.x = p.chestX; f.head.rotation.y = p.headY;
    R.shoulder.rotation.set(p.armRX, 0, p.armRZ); R.elbow.rotation.x = p.elbowR;
    L.shoulder.rotation.set(p.armLX, 0, p.armLZ); L.elbow.rotation.x = p.elbowL;
    f.legs[0].hip.rotation.x = -p.hipR; f.legs[1].hip.rotation.x = -p.hipL;
    f.legs[0].knee.rotation.x = p.kneeR; f.legs[1].knee.rotation.x = p.kneeL;
    f.root.position.y = p.bob;
  }

  dispose() { for (const mats of Object.values(this.tintMats)) for (const m of mats) m.dispose(); }
}

// --- PersonRig: the shipped Quaternius CC0 people (characters/quaternius.js) -----------------------
const P_ANIM = { idle: 'idle', walk: 'walk', attack: 'combo', celebrate: 'celebrate' };
export class PersonRig {
  static async create(q, opts) {
    const person = await buildPerson({ ...q, hair: opts.hair, beard: opts.beard, hood: !!(opts.gear && opts.gear.hood), tints: opts.tints });
    return new PersonRig(q, person, opts);
  }
  constructor(q, person, opts) {
    this.kind = 'glb';
    this.q = q;
    this.person = person;
    this.root = person.root;
    this.held = {}; this.heldKind = {};
    this.morphs = [];
    this.entry = { name: `${q.outfit === 'ranger' ? 'Ranger' : 'Labourer'} (${q.sex})`, file: `quaternius/${q.sex}_${q.outfit}`, pack: 'quaternius' };
    this.sockets = { rightHand: person.sockets.hand_R, leftHand: person.sockets.hand_L, head: person.sockets.head };
    person.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  }
  gearAvailable() { return { helmet: false, hood: this.person.hasHood(), cape: false }; }
  setGear(g) { this.person.setHood(!!g.hood); }
  setTints(t) { this.person.setTints(t); }
  setBody(h, b) { this.body = { height: h, build: b }; this.person.setBody(h, b); }
  equip(slot, obj, kind) {
    if (this.held[slot]) { this.held[slot].removeFromParent(); this.held[slot] = null; }
    if (!obj) return;
    this.held[slot] = obj; this.heldKind[slot] = kind;
    // Seat it from the idle pose so the grip matches the clips.
    this.person.play('idle', 0); this.person.update(0.5); this.root.updateMatrixWorld(true);
    const s = this.sockets[slot];
    if (slot === 'rightHand') holdInSocket(s, obj, kind === 'staff' ? new THREE.Vector3(0, 1, 0.15) : new THREE.Vector3(0.05, -0.55, 1), Math.PI / 2);
    else holdInSocket(s, obj, kind === 'shield' ? new THREE.Vector3(0.3, -1, 0.4) : new THREE.Vector3(0, -1, 0.05));
    if (this.anim) this.person.play(P_ANIM[this.anim] || this.anim, 0);
  }
  play(name) { this.anim = name; return this.person.play(P_ANIM[name] || name, 0.2); }
  update(dt) { this.person.update(dt); }
  dispose() { this.person.dispose(); }
}
