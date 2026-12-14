// Deepseam — physics props: stackable wooden crates and raw cave meat that
// cooks when left in the firepit's sensor zone (recipe data in data/recipes.js).
// Held props follow a mass-scaled spring: heavy crates lag and sag, meat snaps.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Body } from './physics.js';
import { recipeFor } from './data/recipes.js';
import { textureLibrary } from './ProceduralTextures.js';
import { buildModel } from './models.js';
import { ITEMS } from './data/items.js';
import { addHitbox } from './interactables.js';
import { woodTexture } from './textures.js';

export const CRATE_SIZE = 0.8;
export const COOK_TIME = recipeFor('firepit', 'meat', 'raw').duration; // seconds in the fire zone
export const COOKED_MEAT_HEAL = 35;

const RAW_COLOR = new THREE.Color(0x9a4842);
const COOKED_COLOR = new THREE.Color(0x5e3418);

// --- shared geometry / materials ---------------------------------------------
function buildCrateGeometry() {
  const s = CRATE_SIZE, e = 0.07, h = s / 2;
  const frame = [];
  // 12 edge battens around the box.
  for (const y of [-h + e / 2, h - e / 2]) {
    for (const z of [-h + e / 2, h - e / 2]) frame.push(new THREE.BoxGeometry(s + 0.01, e, e).translate(0, y, z));
    for (const x of [-h + e / 2, h - e / 2]) frame.push(new THREE.BoxGeometry(e, e, s + 0.01).translate(x, y, 0));
  }
  for (const x of [-h + e / 2, h - e / 2]) {
    for (const z of [-h + e / 2, h - e / 2]) frame.push(new THREE.BoxGeometry(e, s, e).translate(x, 0, z));
  }
  // Diagonal brace on two faces.
  const diag = Math.hypot(s, s) - 0.12;
  frame.push(new THREE.BoxGeometry(diag, e, 0.03).rotateZ(Math.PI / 4).translate(0, 0, h));
  frame.push(new THREE.BoxGeometry(diag, e, 0.03).rotateZ(-Math.PI / 4).translate(0, 0, -h));
  frame.push(new THREE.BoxGeometry(0.03, e, diag).rotateX(Math.PI / 4).translate(h, 0, 0));
  frame.push(new THREE.BoxGeometry(0.03, e, diag).rotateX(-Math.PI / 4).translate(-h, 0, 0));
  return { body: new THREE.BoxGeometry(s - 0.02, s - 0.02, s - 0.02), frame: mergeGeometries(frame) };
}

const CRATE_GEO = buildCrateGeometry();
const CRATE_MAT = textureLibrary().timber;
const CRATE_FRAME_MAT = textureLibrary().iron; // iron-strapped edges
const MEAT_GEO = new THREE.SphereGeometry(1, 10, 8);
const BONE_GEO = new THREE.CylinderGeometry(0.018, 0.018, 0.2, 6).rotateZ(Math.PI / 2);
const BONE_END_GEO = new THREE.SphereGeometry(0.03, 6, 5);
const BONE_MAT = new THREE.MeshStandardMaterial({ color: 0xe8dcc4, roughness: 0.6 });

function makeSmokeTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,0.8)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let glintTex = null;
/** A four-point star for item glints. */
function starTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.15, 'rgba(255,240,200,0.6)'); grad.addColorStop(1, 'rgba(255,220,160,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  g.fillStyle = 'rgba(255,255,255,0.9)';
  g.fillRect(31, 2, 2, 60); g.fillRect(2, 31, 60, 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class PropManager {
  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;
    this.group = new THREE.Group();   // raycast target for all props
    this.group.name = 'props';
    scene.add(this.group);
    this.props = [];
    this.held = null;
    this.onCooked = null;

    // A small pool of steam puffs for sizzling meat.
    const smokeMat = new THREE.SpriteMaterial({ map: makeSmokeTexture(), color: 0xd8d0c8, transparent: true, depthWrite: false, opacity: 0 });
    this.puffs = [];
    for (let i = 0; i < 24; i++) {
      const s = new THREE.Sprite(smokeMat.clone());
      s.visible = false;
      s.userData.life = 0;
      scene.add(s);
      this.puffs.push(s);
    }
    this._puffTimer = 0;
    this._v = new THREE.Vector3();
  }

  // --- spawning --------------------------------------------------------------
  spawnCrate(x, y, z) {
    const mesh = new THREE.Group();
    const box = new THREE.Mesh(CRATE_GEO.body, CRATE_MAT);
    const frame = new THREE.Mesh(CRATE_GEO.frame, CRATE_FRAME_MAT);
    box.castShadow = frame.castShadow = true;
    box.receiveShadow = frame.receiveShadow = true;
    mesh.add(box, frame);
    const h = CRATE_SIZE / 2;
    const body = new Body({ pos: { x, y: y + h, z }, half: { x: h, y: h, z: h }, mesh, mass: 12, friction: 14, bounce: 0.05, kind: 'crate' });
    body.stiffness = 9; // heavy: drags behind your aim
    return this._add({ type: 'crate', body, mesh, holdDistance: 1.55, throwSpeed: 6 });
  }

  /** Loading a save: this meat was already cooked. */
  cookNow(prop) {
    if (!prop || prop.type !== 'meat') return;
    prop.cook = COOK_TIME; prop.cooked = true;
    prop.mat.color.copy(COOKED_COLOR); prop.mat.roughness = 0.75;
  }

  spawnMeat(x, y, z) {
    const mesh = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: RAW_COLOR.clone(), roughness: 0.55 });
    const lump = new THREE.Mesh(MEAT_GEO, mat);
    lump.scale.set(0.16, 0.075, 0.11);
    lump.castShadow = true;
    const bone = new THREE.Mesh(BONE_GEO, BONE_MAT);
    bone.position.set(0.14, 0.01, 0);
    const knob = new THREE.Mesh(BONE_END_GEO, BONE_MAT);
    knob.position.set(0.24, 0.01, 0);
    mesh.add(lump, bone, knob);
    const body = new Body({ pos: { x, y: y + 0.075, z }, half: { x: 0.16, y: 0.075, z: 0.11 }, mesh, mass: 0.6, friction: 6, bounce: 0.15, kind: 'meat' });
    body.stiffness = 18; // light: snaps to the hand
    return this._add({ type: 'meat', body, mesh, mat, cook: 0, cooked: false, holdDistance: 0.9, throwSpeed: 11 });
  }

  /** Earthenware water jug: throw it at a brazier to douse it. */
  spawnJug(x, y, z) {
    const mesh = new THREE.Group();
    const clay = new THREE.MeshStandardMaterial({ color: 0x8a5a3a, roughness: 0.8 });
    const bodyGeo = new THREE.LatheGeometry([[0.02, 0], [0.12, 0.02], [0.15, 0.12], [0.13, 0.24], [0.06, 0.3], [0.055, 0.36], [0.07, 0.38]].map(([a, b]) => new THREE.Vector2(a, b)), 14);
    const jug = new THREE.Mesh(bodyGeo, clay);
    jug.position.y = -0.19;
    jug.castShadow = true;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.015, 6, 10, Math.PI * 1.3), clay);
    handle.position.set(0.13, 0.0, 0);
    handle.rotation.z = -0.6;
    mesh.add(jug, handle);
    const body = new Body({ pos: { x, y: y + 0.19, z }, half: { x: 0.14, y: 0.19, z: 0.14 }, mesh, mass: 2, friction: 8, bounce: 0.1, kind: 'jug' });
    body.stiffness = 15;
    return this._add({ type: 'jug', body, mesh, holdDistance: 1.0, throwSpeed: 10 });
  }

  /** A physical item lying in the world: E takes it into the pack, Q carries it in hand. */
  spawnItem(id, x, y, z, yaw = 0) {
    const def = ITEMS[id];
    const mesh = new THREE.Group();
    const model = buildModel(def.model);
    model.rotation.y = yaw;
    mesh.add(model);
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const c = box.getCenter(new THREE.Vector3());
    model.position.sub(c); // centre the visual on the body
    const half = { x: Math.max(0.04, size.x / 2), y: Math.max(0.02, size.y / 2), z: Math.max(0.04, size.z / 2) };
    // Generous invisible pickup box: small flat items are otherwise hard to aim at.
    addHitbox(mesh, Math.max(0.3, size.x), Math.max(0.22, size.y), Math.max(0.3, size.z));
    const body = new Body({ pos: { x, y: y + half.y, z }, half, mesh, mass: Math.max(0.2, def.weight), friction: 9, bounce: 0.12, kind: def.kind === 'weapon' ? 'metal' : 'item' });
    body.stiffness = 16;
    // Weapons lying in the world glint now and then, so they can be found in the dark.
    let glint = null;
    if (def.kind === 'weapon') {
      if (!glintTex) glintTex = starTexture();
      glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: glintTex, color: 0xfff0d0, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }));
      glint.scale.setScalar(0.25);
      glint.userData.noRay = true;
      glint.userData.phase = Math.random() * 6;
      mesh.add(glint);
    }
    return this._add({ type: 'item', itemId: id, body, mesh, holdDistance: 0.9, throwSpeed: 9, glint });
  }

  _add(prop) {
    prop.mesh.userData.interact = { kind: 'prop', prop };
    prop.body.spawn = { ...prop.body.pos };
    prop.body.interpolate(1);
    this.group.add(prop.mesh);
    this.physics.addBody(prop.body);
    this.props.push(prop);
    return prop;
  }

  remove(prop) {
    if (this.held === prop) this.held = null;
    this.physics.removeBody(prop.body);
    this.group.remove(prop.mesh);
    const i = this.props.indexOf(prop);
    if (i >= 0) this.props.splice(i, 1);
  }

  // --- holding / throwing -------------------------------------------------------
  /** Returns null on success, or a short reason string the HUD can show. */
  grab(prop, player) {
    if (this.held) return 'Your hands are full.';
    if (player.groundBody === prop.body) return "You're standing on it.";
    // Don't yank the bottom crate out of a stack you're standing on.
    if (player.groundBody && this._supports(prop.body, player.groundBody)) return "That's holding up what you're standing on.";
    this.held = prop;
    prop.body.held = true;
    prop.body.wake();
    this.physics.wakeAround(prop.body.box); // anything stacked on it should now fall
    prop.body.holdTarget = { x: prop.body.pos.x, y: prop.body.pos.y, z: prop.body.pos.z };
    return null;
  }

  drop(velocity = null) {
    const prop = this.held;
    if (!prop) return null;
    prop.body.held = false;
    prop.body.holdTarget = null;
    const v = prop.body.vel;
    if (velocity) { v.x = velocity.x; v.y = velocity.y; v.z = velocity.z; }
    else { v.x *= 0.2; v.y = Math.min(v.y * 0.2, 0); v.z *= 0.2; }
    this.held = null;
    return prop;
  }

  /** Throw along the look vector. `charge` 0..1 (hold the mouse button longer to throw harder). */
  throw(dir, playerVel, charge = 1) {
    const prop = this.held;
    if (!prop) return null;
    const s = prop.throwSpeed * (0.45 + 0.55 * charge);
    prop.body.wake();
    return this.drop({ x: dir.x * s + playerVel.x * 0.5, y: dir.y * s + 1.5, z: dir.z * s + playerVel.z * 0.5 });
  }

  /** Is `body` (directly or indirectly) underneath `top`? */
  _supports(body, top, depth = 0) {
    if (depth > 6 || !top) return false;
    for (const b of this.physics.bodies) {
      if (b === top) continue;
      const restsOn = Math.abs(top.box.min.y - b.box.max.y) < 0.05 &&
        top.box.min.x < b.box.max.x && top.box.max.x > b.box.min.x &&
        top.box.min.z < b.box.max.z && top.box.max.z > b.box.min.z;
      if (restsOn && (b === body || this._supports(body, b, depth + 1))) return true;
    }
    return false;
  }

  /** Keep the held prop floating in front of the camera. */
  updateHold(camera) {
    const prop = this.held;
    if (!prop) return;
    const fwd = camera.getWorldDirection(this._v);
    const d = prop.holdDistance;
    const t = prop.body.holdTarget;
    t.x = camera.position.x + fwd.x * d;
    t.y = camera.position.y + fwd.y * d - 0.15;
    t.z = camera.position.z + fwd.z * d;
    // If it gets wedged behind a wall, let go.
    const p = prop.body.pos;
    if (Math.hypot(t.x - p.x, t.y - p.y, t.z - p.z) > 2.0) this.drop();
  }

  // --- cooking -----------------------------------------------------------------
  /** Inside the firepit's sensor trigger (set by physics enter/exit events). */
  isNearFire(prop) {
    return prop.body.zones.has('firepit');
  }

  /** Distance culling (4x a second): props past `reach` metres from `p` aren't drawn. */
  cull(p, reach) {
    for (const prop of this.props) {
      if (prop.body.held) { prop.mesh.visible = true; continue; }
      const b = prop.body.pos;
      prop.mesh.visible = (b.x - p.x) ** 2 + (b.y - p.y) ** 2 + (b.z - p.z) ** 2 < reach * reach;
    }
  }

  update(dt) {
    this._glintT = (this._glintT || 0) + dt;
    for (const prop of this.props) {
      const g = prop.glint;
      if (!g) continue;
      const k = Math.sin(this._glintT * 1.7 + g.userData.phase);
      const on = prop.body.held ? 0 : Math.max(0, (k - 0.82) / 0.18);
      g.material.opacity = on;
      g.scale.setScalar(0.18 + on * 0.22);
      g.material.rotation = this._glintT * 0.6;
    }
    this._puffTimer -= dt;
    const emit = this._puffTimer <= 0;
    if (emit) this._puffTimer = 0.12;

    for (const prop of this.props) {
      if (prop.type !== 'meat' || prop.cooked || prop.body.held) continue;
      if (!this.isNearFire(prop)) continue;
      prop.cook = Math.min(COOK_TIME, prop.cook + dt);
      prop.mat.color.lerpColors(RAW_COLOR, COOKED_COLOR, prop.cook / COOK_TIME);
      if (emit) this._spawnPuff(prop.body.pos);
      if (prop.cook >= COOK_TIME) {
        prop.cooked = true;
        prop.mat.color.copy(COOKED_COLOR);
        prop.mat.roughness = 0.75;
        if (this.onCooked) this.onCooked(prop);
      }
    }

    for (const s of this.puffs) {
      if (!s.visible) continue;
      s.userData.life -= dt;
      if (s.userData.life <= 0) { s.visible = false; continue; }
      const k = s.userData.life / 1.2;
      s.position.y += dt * 0.5;
      s.position.x += Math.sin(s.userData.life * 6) * dt * 0.05;
      const sc = 0.12 + (1 - k) * 0.35;
      s.scale.set(sc, sc, sc);
      s.material.opacity = 0.45 * k;
    }
  }

  _spawnPuff(pos) {
    const s = this.puffs.find((p) => !p.visible);
    if (!s) return;
    s.visible = true;
    s.userData.life = 1.2;
    s.position.set(pos.x + (Math.random() - 0.5) * 0.15, pos.y + 0.1, pos.z + (Math.random() - 0.5) * 0.15);
  }
}
