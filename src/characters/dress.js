// Deepseam — dress a procedural NPC figure in a Quaternius CC0 person.
//
// The procedural figure (CharacterBuilder) stays as the invisible logic skeleton: its root keeps
// position / rotation, hitboxes, colliders, routines and save logic exactly as before. Once the
// person loads, the figure's own body meshes are hidden and the person is parented under the
// figure root, playing a clip chosen by the owner (dressed.role = 'idle' | 'walk' | 'attack' ...).
// Props the owner wants in the new hands are moved to the person's hand sockets.
// If the models can't load, nothing changes: the procedural figure keeps doing its job.
//
// One shared updater (updateDressed) advances every visible dressed person near the camera.

import * as THREE from 'three';
import { buildPerson, holdInSocket } from './quaternius.js';

const dressed = new Set();
const _p = new THREE.Vector3(), _c = new THREE.Vector3();
let warned = false;

/** Spec presets from the old procedural kits. */
export function specFromKit(look = {}, seed = 0) {
  const female = !!look.female;
  const kit = look.kit || (look.cap ? 'miner' : 'commoner');
  const ranger = /watch|fence|bandit|warden|alchemist/.test(kit);
  const hex = (n, d) => (n == null ? d : '#' + (n >>> 0).toString(16).padStart(6, '0'));
  const hairs = female ? ['long', 'bun', 'long'] : ['short', 'buzzed', 'short', 'bald'];
  return {
    sex: female ? 'female' : 'male',
    outfit: ranger ? 'ranger' : 'peasant',
    hood: /fence|bandit/.test(kit),
    hair: look.hairStyle || hairs[seed % hairs.length],
    beard: !female && !!look.beard,
    lod: true,
    tints: { skin: hex(look.skin, '#c9a080'), hair: hex(look.hair, '#3b2d22'), outfit: hex(look.shirt, '#ffffff') },
  };
}

/**
 * Dress `fig` (from buildFigure) in a person. opts:
 *   role       starting clip role ('idle', 'sit', 'talk', ...)
 *   hold       [{ obj, hand: 'R'|'L', dir: Vector3, twist }]   props to move into the new hands
 *   keep       meshes under fig.root to leave visible (seats, canteens, hitboxes...)
 *   yOffset    lift the person (e.g. to sit on a seat of a given height)
 * Returns a handle: { person|null, role, look (neck yaw to add), ready }
 */
export function dress(fig, spec, opts = {}) {
  const h = { fig, person: null, role: opts.role || 'idle', look: 0, ready: false, anchor: fig.root, playing: null };
  const bodyMeshes = new Set(fig.bodyMeshes || []);
  buildPerson(spec).then((person) => {
    // Hide the procedural body (and props riding on its joints unless kept or moved).
    const keep = new Set(opts.keep || []);
    for (const hl of opts.hold || []) keep.add(hl.obj);
    fig.root.traverse((o) => {
      if (!o.isMesh || keep.has(o) || o.material.colorWrite === false) return;
      // Children added straight onto the root (seats, props) stay; the body and joint-riders go.
      const onRoot = o.parent === fig.root && !bodyMeshes.has(o);
      if (!onRoot) o.visible = false;
    });
    if (opts.yOffset) person.root.position.y = opts.yOffset;
    fig.root.add(person.root);
    person.play(h.role, 0);
    person.update(0.5);
    person.root.updateMatrixWorld(true);
    for (const hl of opts.hold || []) holdInSocket(hl.hand === 'L' ? person.sockets.hand_L : person.sockets.hand_R, hl.obj, hl.dir || new THREE.Vector3(0.05, -0.55, 1), hl.twist || 0);
    person.root.traverse((o) => { if (o.isMesh) { o.castShadow = !!opts.shadows; o.receiveShadow = true; } });
    h.person = person; h.ready = true; h.playing = h.role;
    dressed.add(h);
  }).catch((e) => {
    if (!warned) { warned = true; console.warn('[dress] character models unavailable; NPCs keep their procedural bodies.', e && e.message); }
  });
  return h;
}

/** Change what a dressed NPC is doing (cheap: only crossfades when the role changes). */
export function setRole(h, role, fade = 0.25) {
  if (!h) return;
  h.role = role;
  if (h.person && h.playing !== role) { h.person.play(role, fade); h.playing = role; }
}

/** Advance every dressed person that is visible and within `range` of the camera. */
export function updateDressed(dt, camera, range = 45) {
  camera.getWorldPosition(_c);
  for (const h of dressed) {
    const p = h.person;
    if (!p || !h.anchor.visible) continue;
    let o = h.anchor, vis = true;
    while (o) { if (!o.visible) { vis = false; break; } o = o.parent; }
    if (!vis) continue;
    h.anchor.getWorldPosition(_p);
    if (_p.distanceToSquared(_c) > range * range) continue;
    p.update(dt);
    // Head / neck turn layered on top of the clip (owners set h.look in radians).
    if (h.look) {
      const neck = p.bones.get('neck_01'), head = p.bones.get('Head');
      if (neck) neck.rotateY(h.look * 0.45);
      if (head) head.rotateY(h.look * 0.55);
    }
  }
}

export function dressedCount() { return dressed.size; }
