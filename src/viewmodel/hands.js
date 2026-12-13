// Deepseam — articulated first-person hands (fp-hands-viewmodel skill).
//
// Hierarchy (all pivots are THREE.Group, built procedurally):
//   root (wrist) ─ forearm: wrist cap, leather bracer, sleeve reaching off-screen
//        └ wrist (flex) ─ palm (fingerless leather glove)
//                       ├ index / middle / ring / pinky: proximal → middle → distal
//                       ├ thumb: metacarpal → proximal → distal (abducted, opposed)
//                       └ gripSocket (held items inherit every sway and recoil)
//
// Hand space: fingers extend along +Y from the wrist, the back of the hand faces +Z, the
// palm faces −Z. Right hand: thumb on −X. The left hand mirrors X (positions and the
// Y/Z rotations), never by negative scale, so normals stay correct.
//
// Proportions use palm width W = 1: palm length 1.05, thickness 0.3, forearm 2.6,
// finger segments 1 : 0.65 : 0.45. Curl 0 = open, 1 = fist, −0.1 = splayed.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const W = 0.082;                 // palm width (m)
const L = W * 1.05;              // palm length
const T = W * 0.32;              // palm thickness
const FOREARM = W * 2.6;
const SEG = [1, 0.65, 0.45];
const MAX_BEND = [1.5, 1.75, 1.15]; // radians at curl 1 (proximal, middle, distal)

// name, x across the knuckles (right hand), knuckle y offset, proximal length, radius, spread sign
const FINGERS = [
  ['index', -0.36, 0.0, 0.043, 0.0101, 1],
  ['middle', -0.12, 0.005, 0.047, 0.0105, 0.2],
  ['ring', 0.12, 0.0, 0.044, 0.0099, -0.5],
  ['pinky', 0.36, -0.012, 0.034, 0.0088, -1],
];

/** Named poses. Per-finger curl (index, middle, ring, pinky), thumb curl, spread,
 * wrist [pitch (flexion), yaw, radial deviation toward the thumb]. */
export const POSES = {
  idle: { curl: [0.25, 0.35, 0.45, 0.55], thumb: 0.2, spread: 0.05, wrist: [0, 0, 0] },
  grip: { curl: [0.74, 0.77, 0.8, 0.84], thumb: 0.9, spread: 0.0, wrist: [-0.26, 0, 0.55] },
  pinch: { curl: [0.55, 0.3, 0.22, 0.15], thumb: 0.6, spread: 0.12, wrist: [-0.1, 0, 0] },
  cast: { curl: [-0.1, -0.08, -0.06, -0.04], thumb: -0.05, spread: 0.32, wrist: [0.25, 0, 0] },
  claw: { curl: [0.4, 0.42, 0.45, 0.5], thumb: 0.35, spread: 0.2, wrist: [-0.05, 0, 0] },
  fist: { curl: [1, 1, 1, 1], thumb: 0.95, spread: 0, wrist: [-0.1, 0, 0.2] },
};

const _m = new THREE.Matrix4(), _w = new THREE.Matrix4(), _one = new THREE.Vector3(1, 1, 1), _s = new THREE.Vector3();

const geoCache = new Map();
function cached(key, make) {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
}

export function makeHandMaterials() {
  return {
    skin: new THREE.MeshStandardMaterial({ color: 0xa8775a, roughness: 0.7, metalness: 0 }),
    glove: new THREE.MeshStandardMaterial({ color: 0x4b3423, roughness: 0.82 }),
    bracer: new THREE.MeshStandardMaterial({ color: 0x2f2219, roughness: 0.75 }),
    sleeve: new THREE.MeshStandardMaterial({ color: 0x5a4e3e, roughness: 0.95 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xb08a4a, roughness: 0.4, metalness: 0.8 }),
    nail: new THREE.MeshStandardMaterial({ color: 0xc9a58e, roughness: 0.45 }),
  };
}

export class Hand {
  constructor(side = 'right', mats = makeHandMaterials()) {
    this.side = side;
    this.s = side === 'right' ? 1 : -1;  // mirror sign on X
    this.mats = mats;
    this.root = new THREE.Group();
    this.root.name = `hand_${side}`;
    this.cur = { curl: [0.3, 0.3, 0.3, 0.3], thumb: 0.2, spread: 0.05, wrist: [0, 0, 0] };
    this.target = POSES.idle;
    this.joints = [];  // for the debug axes view
    this._buildForearm();
    this.wrist = new THREE.Group();
    this.wrist.name = 'wristPivot';
    this.wrist.rotation.order = 'YXZ';
    this.root.add(this.wrist);
    this._buildPalm();
    this.fingers = FINGERS.map((f) => this._buildFinger(...f));
    this._buildThumb();
    this.gripSocket = new THREE.Object3D();
    this.gripSocket.name = 'gripSocket';
    this.wrist.add(this.gripSocket);
    this.apply(POSES.grip, true);
    this.fitSocket();
    this.apply(POSES.idle, true);
  }

  _mesh(geo, mat, parent) {
    const m = new THREE.Mesh(geo, mat);
    parent.add(m);
    return m;
  }

  _buildForearm() {
    const M = this.mats;
    // Wrist cap, then a leather bracer with a brass stud, then the rolled linen sleeve.
    this._mesh(cached('wristcap', () => new THREE.SphereGeometry(W * 0.34, 14, 10)), M.skin, this.root).scale.set(1.15, 1, 0.78);
    const bracer = this._mesh(cached('bracer', () => new THREE.CylinderGeometry(W * 0.4, W * 0.46, W * 0.95, 16, 1, true)), M.bracer, this.root);
    bracer.position.y = -W * 0.62;
    bracer.scale.z = 0.8;
    bracer.material.side = THREE.DoubleSide;
    for (const a of [0.35, -0.35]) {
      const stud = this._mesh(cached('stud', () => new THREE.SphereGeometry(W * 0.055, 8, 6)), M.brass, this.root);
      stud.position.set(Math.sin(a) * W * 0.42 * this.s, -W * 0.62, Math.cos(a) * W * 0.36);
    }
    const lace = this._mesh(cached('lace', () => new THREE.TorusGeometry(W * 0.445, W * 0.03, 6, 20)), M.glove, this.root);
    lace.rotation.x = Math.PI / 2; lace.position.y = -W * 0.3; lace.scale.y = 0.8;
    const arm = this._mesh(cached('forearm', () => new THREE.CylinderGeometry(W * 0.44, W * 0.55, FOREARM, 14)), M.skin, this.root);
    arm.position.y = -FOREARM / 2 - W * 0.3;
    arm.scale.z = 0.82;
    const sleeve = this._mesh(cached('sleeve', () => new THREE.CylinderGeometry(W * 0.56, W * 0.62, FOREARM * 1.2, 16)), M.sleeve, this.root);
    sleeve.position.y = -FOREARM * 1.05 - W * 0.3;
    const roll = this._mesh(cached('roll', () => new THREE.TorusGeometry(W * 0.55, W * 0.1, 8, 22)), M.sleeve, this.root);
    roll.rotation.x = Math.PI / 2; roll.position.y = -FOREARM * 0.45 - W * 0.3;
  }

  _buildPalm() {
    const M = this.mats;
    const palm = this._mesh(cached('palm', () => new RoundedBoxGeometry(W, L, T, 3, T * 0.42)), M.glove, this.wrist);
    palm.name = 'palm';
    palm.position.set(0, L / 2, 0);
    // Heel of the thumb (thenar pad), on the thumb side of the palm.
    const pad = this._mesh(cached('thenar', () => new THREE.SphereGeometry(W * 0.27, 12, 8)), M.glove, this.wrist);
    pad.position.set(-W * 0.3 * this.s, L * 0.3, -T * 0.25);
    pad.scale.set(0.9, 1.3, 0.75);
    // Knuckle ridge.
    const ridge = this._mesh(cached('ridge', () => new THREE.CapsuleGeometry(T * 0.36, W * 0.78, 4, 10)), M.glove, this.wrist);
    ridge.rotation.z = Math.PI / 2;
    ridge.position.set(0, L * 0.94, T * 0.06);
  }

  _segment(parent, len, r, withNail) {
    const pivot = new THREE.Group();
    pivot.rotation.order = 'ZXY';     // spread (Z) then curl (X) in the spread frame
    parent.add(pivot);
    const geo = cached(`seg:${len.toFixed(4)}:${r.toFixed(4)}`, () => {
      const g = new THREE.CapsuleGeometry(r, Math.max(0.001, len - r * 0.6), 4, 10);
      g.translate(0, len / 2, 0);
      return g;
    });
    const m = this._mesh(geo, this.mats.skin, pivot);
    m.scale.z = 0.92;
    if (withNail) {
      const nail = this._mesh(cached(`nail:${r.toFixed(4)}`, () => new THREE.SphereGeometry(r * 0.78, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2)), this.mats.nail, pivot);
      nail.position.set(0, len * 0.62, r * 0.5);
      nail.rotation.x = Math.PI / 2;
      nail.scale.set(1, 1.5, 0.28);
    }
    this.joints.push(pivot);
    const tip = new THREE.Group();
    tip.position.y = len;
    pivot.add(tip);
    return { pivot, tip, len };
  }

  _buildFinger(name, x, dy, len, r, spreadSign) {
    const base = new THREE.Group();
    base.position.set(x * W * this.s, L + dy, T * 0.06);
    this.wrist.add(base);
    const segs = [];
    let parent = base;
    for (let i = 0; i < 3; i++) {
      const sg = this._segment(parent, len * SEG[i], r * (1 - i * 0.08), i === 2);
      segs.push(sg);
      parent = sg.tip;
    }
    return { name, segs, spreadSign };
  }

  _buildThumb() {
    // Metacarpal rooted in the heel of the palm, abducted ~40° and rotated ~40° to oppose.
    this.thumbBase = new THREE.Group();
    this.thumbBase.position.set(-W * 0.38 * this.s, L * 0.2, -T * 0.2);
    this.thumbBase.rotation.order = 'ZXY';
    this.wrist.add(this.thumbBase);
    this.thumbTwist = new THREE.Group();
    this.thumbTwist.rotation.y = -1.25 * this.s;
    this.thumbBase.add(this.thumbTwist);
    const lens = [0.036, 0.03, 0.024], rads = [0.0135, 0.0122, 0.0112];
    this.thumb = [];
    let parent = this.thumbTwist;
    for (let i = 0; i < 3; i++) {
      const sg = this._segment(parent, lens[i], rads[i], i === 2);
      this.thumb.push(sg);
      parent = sg.tip;
    }
  }

  /**
   * Put the grip socket at the centre of the closed fist's hole: fit a circle (least
   * squares, in the curl plane) through the middle finger's segment centres and the palm's
   * mid-plane, so the held axis runs through the ring of fingers whatever the proportions.
   */
  fitSocket() {
    this.root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(this.wrist.matrixWorld).invert();
    const p = new THREE.Vector3();
    const pts = [[L * 0.72, 0], [L * 0.5, 0]];
    for (const f of [this.fingers[1], this.fingers[2]]) {
      for (const sg of f.segs) {
        p.set(0, sg.len * 0.5, 0).applyMatrix4(sg.pivot.matrixWorld).applyMatrix4(inv);
        pts.push([p.y, p.z]);
      }
    }
    // Kasa fit: y² + z² + a·y + b·z + c = 0
    const A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], B = [0, 0, 0];
    for (const [y, z] of pts) {
      const row = [y, z, 1], rhs = -(y * y + z * z);
      for (let i = 0; i < 3; i++) { B[i] += row[i] * rhs; for (let j = 0; j < 3; j++) A[i][j] += row[i] * row[j]; }
    }
    const det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    const D = det(A);
    const sol = [0, 1, 2].map((k) => det(A.map((r, i) => r.map((v, j) => (j === k ? B[i] : v)))) / D);
    const cy = -sol[0] / 2, cz = -sol[1] / 2;
    this.gripRadius = Math.sqrt(Math.max(0, cy * cy + cz * cz - sol[2])) - 0.0105;
    const acc = new THREE.Vector3(0, cy, cz);
    acc.x = -W * 0.06 * this.s;
    this.gripSocket.position.copy(acc);
    // Socket basis in hand space: +Y along the fist hole leaving past the thumb and index
    // (the held object's axis), +Z back along the forearm, +X out of the back of the hand.
    const s = this.s;
    const bx = new THREE.Vector3(0, 0, s), by = new THREE.Vector3(-s, 0, 0), bz = new THREE.Vector3(0, -1, 0);
    this.gripSocket.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(bx, by, bz));
  }

  /**
   * Hang this hand so its grip socket coincides with `holder`'s origin (the held object's
   * frame). Weapons keep their grip at the origin, so the fist lands on the hilt. While
   * mounted, update() keeps it aligned as the wrist flexes.
   */
  mountTo(holder) {
    holder.add(this.root);
    this.mounted = true;
    this._remount();
  }

  unmount(parent) {
    parent.add(this.root);
    this.mounted = false;
    this.root.position.set(0, 0, 0);
    this.root.quaternion.identity();
  }

  _remount() {
    _m.compose(this.gripSocket.position, this.gripSocket.quaternion, _one);
    _w.makeRotationFromEuler(this.wrist.rotation);
    _m.premultiply(_w).invert();
    _m.decompose(this.root.position, this.root.quaternion, _s);
  }

  setPose(name) { this.target = POSES[name] || POSES.idle; this.poseName = name; }

  /** Damp toward the target pose (exponential, frame-rate independent). */
  update(dt, lambda = 14) {
    const t = this.target, c = this.cur;
    const k = 1 - Math.exp(-lambda * dt);
    for (let i = 0; i < 4; i++) c.curl[i] += (t.curl[i] - c.curl[i]) * k;
    c.thumb += (t.thumb - c.thumb) * k;
    c.spread += (t.spread - c.spread) * k;
    c.wrist[0] += (t.wrist[0] - c.wrist[0]) * k;
    c.wrist[1] += (t.wrist[1] - c.wrist[1]) * k;
    c.wrist[2] += (t.wrist[2] - c.wrist[2]) * k;
    this.apply(c);
    if (this.mounted) this._remount();
  }

  apply(p, snap = false) {
    if (snap) {
      this.cur = { curl: [...p.curl], thumb: p.thumb, spread: p.spread, wrist: [...p.wrist] };
      p = this.cur;
    }
    for (let i = 0; i < 4; i++) {
      const f = this.fingers[i], c = p.curl[i];
      for (let j = 0; j < 3; j++) f.segs[j].pivot.rotation.x = -c * MAX_BEND[j];
      f.segs[0].pivot.rotation.z = p.spread * f.spreadSign * this.s * (1 - Math.max(0, c) * 0.7);
    }
    const tc = p.thumb;
    this.thumbBase.rotation.z = (0.7 - 0.55 * tc) * this.s;    // abduction, closing toward the index
    this.thumbBase.rotation.x = -0.4 - 0.5 * tc;               // toward the palm side
    this.thumb[0].pivot.rotation.x = -0.15 * tc;
    this.thumb[1].pivot.rotation.x = -0.75 * tc;
    this.thumb[2].pivot.rotation.x = -0.85 * tc;
    this.wrist.rotation.x = p.wrist[0];
    this.wrist.rotation.y = p.wrist[1] * this.s;
    this.wrist.rotation.z = -p.wrist[2] * this.s;
  }

  /** Toggle little axes at every joint (window.DEBUG_HANDS). */
  showAxes(on) {
    if (on && !this._axes) {
      this._axes = [];
      for (const j of [...this.joints, this.gripSocket, this.wrist]) {
        const a = new THREE.AxesHelper(0.02);
        a.material.depthTest = false; a.renderOrder = 12;
        j.add(a); this._axes.push(a);
      }
    }
    if (this._axes) for (const a of this._axes) a.visible = on;
  }
}
