// Deepseam — the Barrow's dead: a sculpted skeleton (3d-model-sculptor skill).
//
// Same joint rig as CharacterBuilder ({ root, pelvis, spine, chest, neck, head, jaw, arms, legs })
// so the creature AI poses it like any humanoid. Bones are lathe-turned with knobbed epiphyses;
// the ribcage is a fan of curved tubes off a vertebral column; the skull is a deformed sphere with
// sunken orbits (faint cold light inside), a cheekbone arch and a hinged jaw. Aged bone (stone
// archetype tinted ivory) against corroded iron scraps and a leather rag: three material tiers.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MaterialLibrary as ML } from '../graphics/MaterialLibrary.js';

const mk = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; return o; };

/** A long bone hanging along -Y: shaft with knobbed ends. */
function boneGeo(len, r) {
  const pts = [[0.001, 0.02], [r * 1.9, 0.0], [r * 2.1, -len * 0.06], [r * 1.1, -len * 0.16], [r, -len * 0.5], [r * 1.15, -len * 0.84], [r * 2.0, -len * 0.95], [r * 1.7, -len * 1.01], [0.001, -len * 1.03]];
  const g = new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 8);
  g.computeVertexNormals();
  return g;
}

function tube(points, r, seg = 8) { return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), seg, r, 4, false); }

function skullGeo(r) {
  const g = new THREE.SphereGeometry(r, 18, 14);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const nx = x / r, ny = y / r, nz = z / r;
    x *= 0.82; y *= 1.05;
    if (nz < -0.2) z *= 1.12;                                   // full cranium at the back
    if (ny < -0.1) { x *= 1 - 0.25 * (-ny); z *= nz > 0 ? 0.92 : 0.8; } // narrow maxilla
    if (nz > 0.5) {
      for (const s of [-1, 1]) {                                 // deep orbits
        const d = Math.hypot(nx - s * 0.34, ny - 0.02);
        if (d < 0.3) z -= r * 0.28 * (1 - d / 0.3);
      }
      if (Math.abs(nx) < 0.12 && ny < -0.05 && ny > -0.35) z -= r * 0.18; // nasal cavity
    }
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

export function buildSkeleton({ armour = false, seed = 1 } = {}) {
  const bone = ML.get('stone', { color: 0xd8ccb0, repeat: [2, 2] });
  const dark = ML.get('stone', { color: 0x6a604e, repeat: [2, 2] });
  const iron = ML.get('steel', { color: 0x7a6a5a, repeat: [2, 2] });
  const rag = ML.get('leather', { color: 0x3a2a1e, repeat: [3, 3], side: THREE.DoubleSide });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x8fd0ff });
  const root = new THREE.Group();
  root.name = 'skeleton';

  const pelvis = new THREE.Group(); pelvis.position.y = 0.92; root.add(pelvis);
  // Pelvic girdle: two flared wings and a sacrum.
  const wing = new THREE.LatheGeometry([[0.001, -0.06], [0.07, -0.04], [0.1, 0.02], [0.09, 0.06], [0.001, 0.07]].map(([a, b]) => new THREE.Vector2(a, b)), 10, 0, Math.PI);
  for (const s of [-1, 1]) { const w = mk(wing, bone, s * 0.05, 0.02, 0); w.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2; w.scale.set(1, 1, 0.5); pelvis.add(w); }
  pelvis.add(mk(tube([[0, 0.06, -0.04], [0, -0.02, -0.06], [0, -0.07, -0.03]], 0.022, 6), bone));

  const legs = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(side * 0.085, -0.06, 0); pelvis.add(hip);
    hip.add(mk(boneGeo(0.43, 0.016), bone));
    const knee = new THREE.Group(); knee.position.y = -0.43; knee.rotation.x = 0.1; hip.add(knee);
    knee.add(mk(boneGeo(0.4, 0.014), bone));
    knee.add(mk(boneGeo(0.38, 0.008), dark, 0.025, -0.01, 0));              // fibula
    const ankle = new THREE.Group(); ankle.position.y = -0.38; knee.add(ankle);
    // Foot: tarsal knot and five splayed metatarsals.
    const foot = [new THREE.SphereGeometry(0.03, 6, 5).scale(1, 0.7, 1.4).translate(0, -0.08, 0.0)];
    for (let t = 0; t < 5; t++) foot.push(tube([[(t - 2) * 0.012, -0.09, 0.02], [(t - 2) * 0.016, -0.11, 0.08], [(t - 2) * 0.018, -0.115, 0.12]], 0.005, 4).toNonIndexed());
    ankle.add(mk(mergeGeometries(foot.map((g) => { g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; })), bone));
    legs.push({ hip, knee, ankle });
  }

  const spine = new THREE.Group(); spine.position.y = 0.06; pelvis.add(spine);
  // Vertebral column: a stack of little lathe vertebrae.
  const vert = new THREE.LatheGeometry([[0.001, -0.012], [0.018, -0.01], [0.022, 0], [0.018, 0.01], [0.001, 0.012]].map(([a, b]) => new THREE.Vector2(a, b)), 6);
  const verts = [];
  for (let i = 0; i < 14; i++) verts.push(vert.clone().translate(0, i * 0.038, -0.03 - Math.sin(i / 13 * Math.PI) * 0.025));
  spine.add(mk(mergeGeometries(verts), bone));
  const chest = new THREE.Group(); chest.position.y = 0.46; spine.add(chest);
  // Ribcage: curved tube pairs from the spine round to the sternum, shrinking downward.
  const ribs = [];
  for (let i = 0; i < 7; i++) {
    const y = -0.04 - i * 0.045, w = 0.12 + Math.sin((i + 1) / 8 * Math.PI) * 0.05, d = 0.1 - i * 0.004;
    for (const s of [-1, 1]) ribs.push(tube([[0, y + 0.01, -0.05], [s * w * 0.8, y + 0.01, -0.02], [s * w, y - 0.02, 0.04], [s * w * 0.55, y - 0.04, d], [s * 0.015, y - 0.03, d + 0.01]], 0.007, 8));
  }
  ribs.push(tube([[0, -0.02, 0.11], [0, -0.2, 0.1], [0, -0.3, 0.07]], 0.012, 5));             // sternum
  for (const s of [-1, 1]) ribs.push(tube([[s * 0.02, 0.04, 0.06], [s * 0.1, 0.05, 0.03], [s * 0.18, 0.02, -0.01]], 0.009, 5)); // clavicles
  chest.add(mk(mergeGeometries(ribs), bone));

  const neck = new THREE.Group(); neck.position.y = 0.07; chest.add(neck);
  neck.add(mk(mergeGeometries([0, 1, 2].map((i) => vert.clone().translate(0, 0.02 + i * 0.03, -0.01))), bone));
  const head = new THREE.Group(); head.position.y = 0.15; neck.add(head);
  head.add(mk(skullGeo(0.1), bone));
  for (const s of [-1, 1]) {
    head.add(mk(new THREE.SphereGeometry(0.012, 6, 5), eyeMat, s * 0.032, 0.004, 0.06));
    head.add(mk(tube([[s * 0.06, -0.025, 0.03], [s * 0.075, -0.03, -0.01], [s * 0.07, -0.02, -0.04]], 0.008, 4), bone)); // zygomatic arch
  }
  const jaw = new THREE.Group(); jaw.position.set(0, -0.05, 0.0); head.add(jaw);
  jaw.add(mk(tube([[-0.055, 0.01, -0.02], [-0.05, -0.03, 0.03], [0, -0.045, 0.075], [0.05, -0.03, 0.03], [0.055, 0.01, -0.02]], 0.011, 10), bone));
  // Teeth.
  const teeth = [];
  for (let t = 0; t < 8; t++) { const a = -0.6 + t * 0.17; teeth.push(new THREE.BoxGeometry(0.008, 0.014, 0.006).translate(Math.sin(a) * 0.045, -0.03, 0.04 + Math.cos(a) * 0.035)); }
  jaw.add(mk(mergeGeometries(teeth), bone));
  if (armour) {
    // A rusted iron cap and a rag of leather still tied round the hips.
    head.add(mk(new THREE.LatheGeometry([[0.108, 0.02], [0.11, 0.05], [0.09, 0.1], [0.05, 0.125], [0.001, 0.13]].map(([a, b]) => new THREE.Vector2(a, b)), 14), iron));
    const r = new THREE.LatheGeometry([[0.13, 0.03], [0.15, -0.12], [0.17, -0.28]].map(([a, b]) => new THREE.Vector2(a, b)), 12, 0.4, Math.PI * 1.4);
    pelvis.add(mk(r, rag));
  }

  const arms = [];
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group(); shoulder.position.set(side * 0.18, 0, 0); shoulder.rotation.z = side * 0.1; chest.add(shoulder);
    shoulder.add(mk(boneGeo(0.29, 0.012), bone));
    const elbow = new THREE.Group(); elbow.position.y = -0.29; elbow.rotation.x = -0.2; shoulder.add(elbow);
    elbow.add(mk(boneGeo(0.26, 0.009), bone, -0.008, 0, 0));
    elbow.add(mk(boneGeo(0.26, 0.008), dark, 0.012, 0, 0));
    const wrist = new THREE.Group(); wrist.position.y = -0.26; elbow.add(wrist);
    const fingers = [];
    for (let f = 0; f < 5; f++) fingers.push(tube([[(f - 2) * 0.009, 0, 0], [(f - 2) * 0.012, -0.05, 0.005], [(f - 2) * 0.012, -0.085, 0.02]], 0.004, 4));
    wrist.add(mk(mergeGeometries(fingers), bone));
    arms.push({ shoulder, elbow, hand: wrist });
  }
  void seed;
  return { root, pelvis, spine, chest, neck, head, jaw, arms, legs, materials: { bone } };
}
