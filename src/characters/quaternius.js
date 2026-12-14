// Deepseam — Quaternius CC0 people (Universal Base Characters + Modular Outfits + Universal
// Animation Library), built by tools/models/build.mjs into public/models/quaternius/.
//
// buildPerson(spec) composes one character on ONE skeleton: the base body (head, eyes, brows),
// an outfit, hair and beard are loaded once each (cached), cloned with SkeletonUtils, and every
// part's skinned meshes are re-bound to the base body's bones by name — so a single
// AnimationMixer drives the whole person with the shared clips from anims.glb.
// Materials are cloned per person for tints (skin / hair / outfit dye). Sockets: Object3Ds on
// hand_r / hand_l / Head for weapons, torches and hats. Nothing here throws on a missing file:
// callers get a rejected promise and keep their procedural fallback.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const BASE = './models/quaternius/';
let loader = null;
const cache = new Map();
// Where each file lives. When published as a claude.ai artifact the models are artifact assets
// (served at /_blob/<id>): urls.json maps file names to those addresses. Locally / in dev there is
// no map (or a file is missing from it) and the files load from ./models/quaternius/.
let urlsP = null;
function urls() {
  if (!urlsP) urlsP = fetch(BASE + 'urls.json').then((r) => (r.ok && !(r.headers.get('content-type') || '').includes('text/html') ? r.json() : {})).catch(() => ({}));
  return urlsP;
}
function load(file) {
  if (!loader) { loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder); }
  if (!cache.has(file)) cache.set(file, urls().then((m) => (m[file] ? loader.loadAsync(m[file]).catch(() => loader.loadAsync(BASE + file)) : loader.loadAsync(BASE + file))));
  return cache.get(file);
}

/** Look styles -> files. */
export const HAIR_FILES = { short: 'hair_parted', parted: 'hair_parted', buzzed: 'hair_buzzed', long: 'hair_long', bun: 'hair_buns', buns: 'hair_buns', bald: null };
export const OUTFITS = ['peasant', 'ranger'];

/** Game clip names by role (UAL names). */
export const CLIP = {
  idle: 'Idle_Loop', talk: 'Idle_Talking_Loop', torch: 'Idle_Torch_Loop', lantern: 'Idle_Lantern_Loop', arms: 'Idle_FoldArms_Loop',
  walk: 'Walk_Loop', jog: 'Jog_Fwd_Loop', run: 'Sprint_Loop', crouch: 'Crouch_Idle_Loop', sneak: 'Crouch_Fwd_Loop',
  sit: 'Sitting_Idle_Loop', sitTalk: 'Sitting_Talking_Loop', kneel: 'Fixing_Kneeling', work: 'TreeChopping_Loop', carry: 'Walk_Carry_Loop',
  swordIdle: 'Sword_Idle', attack: 'Sword_Regular_A', attack2: 'Sword_Regular_B', attack3: 'Sword_Regular_C', combo: 'Sword_Regular_Combo', block: 'Sword_Block',
  cast: 'Spell_Simple_Shoot', hit: 'Hit_Chest', hitHead: 'Hit_Head', knock: 'Hit_Knockback', death: 'Death01',
  interact: 'Interact', open: 'Chest_Open', drink: 'Consume', yes: 'Yes', no: 'Idle_No_Loop', celebrate: 'Dance_Loop', roll: 'Roll',
  shamble: 'Zombie_Walk_Fwd_Loop', shambleIdle: 'Zombie_Idle_Loop', claw: 'Zombie_Scratch', getUp: 'LayToIdle',
};
const ONE_SHOT = new Set(['attack', 'attack2', 'attack3', 'combo', 'cast', 'hit', 'hitHead', 'knock', 'death', 'interact', 'open', 'drink', 'yes', 'roll', 'claw', 'getUp']);

let animsP = null;
export function loadClips() {
  if (!animsP) animsP = load('anims.glb').then((g) => {
    const by = new Map();
    for (const c of g.animations) by.set(c.name, c);
    return by;
  });
  return animsP;
}

/** Warm the cache for the files a spec needs (call early, e.g. on the title screen). */
export function preload(spec = {}) {
  const sex = spec.sex === 'female' ? 'female' : 'male';
  const files = [spec.outfit ? `body_${sex}_${spec.outfit}` : `base_${sex}`, spec.outfit ? `outfit_${sex}_${spec.outfit}` : null, HAIR_FILES[spec.hair || 'short']].filter(Boolean);
  return Promise.all([...files.map((f) => load(f + (spec.lod ? '_lod' : '') + '.glb')), loadClips()]);
}

const _c = new THREE.Color();

/**
 * spec: { sex: 'male'|'female', outfit: 'peasant'|'ranger'|null, hair: 'short'|'long'|'bun'|'buzzed'|'bald',
 *         beard: bool, hood: bool, tints: { skin, hair, outfit } (hex strings or numbers), lod: bool }
 */
export async function buildPerson(spec = {}) {
  const sex = spec.sex === 'female' ? 'female' : 'male';
  const sfx = spec.lod ? '_lod' : '';
  // With an outfit, the body is the trimmed one (no skin under cloth, so nothing clips through).
  const parts = [spec.outfit ? `body_${sex}_${spec.outfit}` : `base_${sex}`];
  if (spec.outfit) parts.push(`outfit_${sex}_${spec.outfit}`);
  const hairFile = HAIR_FILES[spec.hair || (sex === 'female' ? 'long' : 'short')];
  if (hairFile) parts.push(sex === 'female' && hairFile === 'hair_buzzed' ? 'hair_buzzed_f' : hairFile);
  if (spec.beard && sex === 'male') parts.push('hair_beard');
  const [gltfs, clips] = await Promise.all([Promise.all(parts.map((p) => load(p + sfx + '.glb'))), loadClips()]);
  return new Person({ ...spec, _parts: parts }, gltfs, clips);
}

export class Person {
  constructor(spec, gltfs, clips) {
    this.spec = spec;
    this.root = new THREE.Group();
    this.root.name = 'quaternius-person';
    const base = SkeletonUtils.clone(gltfs[0].scene);
    this.base = base;
    this.root.add(base);
    // Bones of the base body, by name.
    const bones = new Map();
    base.traverse((o) => { if (o.isBone) bones.set(o.name, o); });
    this.bones = bones;
    this.meshes = [];
    const collect = (o, part) => { if (o.isMesh) { o.userData.part = part; this.meshes.push(o); } };
    base.traverse((o) => collect(o, 'base'));
    // Re-bind every other part's skinned meshes onto the base skeleton.
    for (let i = 1; i < gltfs.length; i++) {
      const part = SkeletonUtils.clone(gltfs[i].scene);
      part.updateMatrixWorld(true);
      const meshes = [];
      part.traverse((o) => { if (o.isSkinnedMesh) meshes.push(o); else if (o.isMesh) meshes.push(o); });
      for (const m of meshes) {
        if (m.isSkinnedMesh) {
          const mapped = m.skeleton.bones.map((b) => bones.get(b.name) || b);
          const sk = new THREE.Skeleton(mapped, m.skeleton.boneInverses.map((x) => x.clone()));
          base.add(m);
          m.bind(sk, m.bindMatrix);
        } else base.add(m);
        collect(m, i === 1 && this.spec.outfit ? 'outfit' : 'hair');
        m.userData.file = (spec._parts || [])[i] || '';
      }
    }
    // Per-person materials (tintable), shadows, no culling surprises when animated.
    for (const m of this.meshes) {
      m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
      m.material = Array.isArray(m.material) ? m.material.map((x) => x.clone()) : m.material.clone();
      for (const mat of [].concat(m.material)) { if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace; mat.userData.base = mat.color.clone(); }
    }
    this.setHood(!!spec.hood);
    if (spec.tints) this.setTints(spec.tints);
    if (spec.eyes != null) this.setEyeGlow(spec.eyes);
    // Sockets.
    const sock = (bone, name, x, y, z) => { const b = bones.get(bone); if (!b) return null; const o = new THREE.Object3D(); o.name = name; o.position.set(x, y, z); b.add(o); return o; };
    this.sockets = { hand_R: sock('hand_r', 'socket_hand_R', 0, 0, 0), hand_L: sock('hand_l', 'socket_hand_L', 0, 0, 0), head: sock('Head', 'socket_head', 0, 0.12, 0) };
    // Animation.
    this.mixer = new THREE.AnimationMixer(base);
    this.clips = clips;
    this.actions = new Map();
    this.current = null; this.currentName = null;
    this._onFinish = (e) => { if (e.action === this.current && this._after) { const n = this._after; this._after = null; this.play(n); } };
    this.mixer.addEventListener('finished', this._onFinish);
    this.play(spec.anim || 'idle', 0);
  }

  /** Which material group a material belongs to. */
  _group(mat, mesh) {
    const n = (mat.name || '').toLowerCase();
    if (n.includes('hair')) return 'hair';
    if (n.includes('eyes')) return 'eyes';
    if (n.includes('superhero') || n.includes('regular')) return 'skin';
    return mesh.userData.part === 'outfit' ? 'outfit' : 'skin';
  }

  setTints({ skin, hair, outfit } = {}) {
    for (const m of this.meshes) for (const mat of [].concat(m.material)) {
      const g = this._group(mat, m);
      const t = g === 'skin' ? skin : g === 'hair' ? hair : g === 'outfit' ? outfit : null;
      if (t == null) continue;
      _c.set(t);
      // Textured: dye (white -> tint) keeps the painted detail; hair takes the colour more fully.
      mat.color.setRGB(1, 1, 1).lerp(_c, g === 'hair' ? 0.9 : g === 'skin' ? 0.75 : 0.55);
    }
  }

  /** Height / build as bone scale multipliers (glb-character-creator §2): spine, arms, legs. */
  setBody(height = 1, build = 1) {
    this.body = { height, build };
    const B = this.bones, sc = (n, x, y, z) => { const b = B.get(n); if (b) b.scale.set(x, y, z); };
    const w = 1 + (build - 1) * 0.9, h = 1 + (height - 1);
    sc('spine_01', w, 1 + (height - 1) * 0.5, w);
    sc('spine_03', 1 + (build - 1) * 0.5, 1, 1 + (build - 1) * 0.5);
    sc('Head', 1 / w, 1 / (1 + (height - 1) * 0.5), 1 / w);                    // keep the head its own size
    for (const s2 of ['l', 'r']) { sc(`thigh_${s2}`, 1 + (build - 1) * 0.6, h, 1 + (build - 1) * 0.6); sc(`upperarm_${s2}`, 1 + (build - 1) * 0.7, 1, 1 + (build - 1) * 0.7); }
  }

  /** Glowing eyes (Glowtouched heritage). */
  setEyeGlow(color) {
    for (const m of this.meshes) for (const mat of [].concat(m.material)) if (/eyes/i.test(mat.name)) {
      if (color != null) { mat.emissive = new THREE.Color(color); mat.emissiveIntensity = 1.6; mat.emissiveMap = mat.map; } else mat.emissiveIntensity = 0;
    }
  }

  setHood(on) {
    for (const m of this.meshes) {
      if (/hood/i.test(m.name)) m.visible = on;
      // Long hair and buns would poke through the hood: tucked away while it's up.
      else if (/hair_(long|buns)/.test(m.userData.file || '')) m.visible = !on;
    }
  }
  hasHood() { return this.meshes.some((m) => /hood/i.test(m.name)); }

  /** Play a role ('idle', 'walk', 'attack', ...) or a raw clip name; one-shots return to `then`. */
  play(role, fade = 0.2, then = null) {
    const name = CLIP[role] || role;
    const clip = this.clips.get(name);
    if (!clip) return false;
    let a = this.actions.get(name);
    if (!a) { a = this.mixer.clipAction(clip); this.actions.set(name, a); }
    if (a === this.current && a.isRunning()) return true;
    const once = ONE_SHOT.has(role) || /Death|Hit|Attack|Regular_[ABC]$|Shoot|Open|Consume|Interact|Scratch|LayToIdle|Roll|Yes$/.test(name);
    a.reset();
    a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    a.clampWhenFinished = once;
    a.enabled = true;
    a.play();
    if (this.current && this.current !== a && fade > 0) this.current.crossFadeTo(a, fade, false);
    else if (this.current && this.current !== a) this.current.stop();
    this.current = a; this.currentName = role;
    this._after = once ? (then || (role === 'death' ? null : 'idle')) : null;
    return true;
  }

  update(dt) { this.mixer.update(dt); }

  dispose() {
    this.mixer.stopAllAction();
    this.mixer.removeEventListener('finished', this._onFinish);
    for (const m of this.meshes) for (const mat of [].concat(m.material)) mat.dispose();
  }
}

/** Aim a held prop (long axis +Y, grip at origin) inside a socket along a root-space direction. */
const _q = new THREE.Quaternion(), _qh = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3(), _qt = new THREE.Quaternion();
export function holdInSocket(socket, obj, dir, twist = 0) {
  socket.updateWorldMatrix(true, false);
  socket.getWorldQuaternion(_qh);
  _q.setFromUnitVectors(_up, _d.copy(dir).normalize());
  if (twist) _q.multiply(_qt.setFromAxisAngle(_up, twist));
  obj.quaternion.copy(_qh.invert().multiply(_q));
  socket.add(obj);
}
