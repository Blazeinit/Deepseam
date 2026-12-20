// Deepseam — Tallow Quay: the lamp-lit lanes on the east bank below Duskhold's gate.
//
// What the Unity build got right (user review, Dec 2026) translated here: light you can trace to
// a visible source (lantern posts pooling warm light on the stones, lit windows spilling onto the
// lane), a lane that leads the eye, timber-framed houses on stone ground floors, and residents at
// their work. What it got wrong is avoided: no floating glow circles, no mirrored lamp rows, no
// primitive bottle props.
//
// site-3d-game-structures: every house is built in a local frame (front door on local +z), fitted
// to the cave floor by sampling its whole footprint (level floor, plinth down to the lowest
// ground), and given one simple box collider that matches what you see. underground-castle /
// threejs-lighting: real lights stay inside the pooled budget (lighting.js picks the brightest
// six); every other lamp still reads as lit through its emissive lantern and a painted light pool
// on the ground. Static geometry is flattened per material, so the whole town is a few draw calls.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G } from '../game.js';
import { makeBox } from '../physics.js';
import { registerLight, flicker } from '../lighting.js';
import { usable, addHitbox } from '../interactables.js';
import { flatten } from '../graphics/mergeStatic.js';
import { MaterialLibrary as ML } from '../graphics/MaterialLibrary.js';
import { ashlarTextures, person } from '../castle/castle.js';
import { rng } from '../noise.js';

// The lane: gate plaza -> round the pillar -> the first bridge's east end. [z, x] control points.
const LANE = [[-93, 240], [-80, 252], [-66, 262], [-52, 258], [-40, 250]];
export const laneX = (z) => {
  if (z <= LANE[0][0]) return LANE[0][1];
  for (let i = 1; i < LANE.length; i++) {
    const [z1, x1] = LANE[i], [z0, x0] = LANE[i - 1];
    if (z <= z1) { const t = (z - z0) / (z1 - z0); const s = t * t * (3 - 2 * t) * 0.35 + t * 0.65; return x0 + (x1 - x0) * s; }
  }
  return LANE[LANE.length - 1][1];
};
export const TALLOW_QUAY = { box: [238, -26, -95, 282, 12, -38], square: { x: 267, z: -65 } };

let M = null;
function mats() {
  if (M) return M;
  const A = ashlarTextures(17, [118, 110, 100]);
  const windowTex = (lit) => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 80;
    const g = c.getContext('2d');
    if (lit) {
      const grad = g.createRadialGradient(32, 46, 4, 32, 40, 46);
      grad.addColorStop(0, '#ffe2a0'); grad.addColorStop(0.55, '#f0a048'); grad.addColorStop(1, '#7a3a14');
      g.fillStyle = grad;
    } else g.fillStyle = '#161210';
    g.fillRect(0, 0, 64, 80);
    // Leaded panes and a thicker cross mullion.
    g.strokeStyle = lit ? 'rgba(60,30,12,0.75)' : 'rgba(60,50,40,0.6)'; g.lineWidth = 1.5;
    for (let x = 16; x < 64; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 80); g.stroke(); }
    for (let y = 20; y < 80; y += 20) { g.beginPath(); g.moveTo(0, y); g.lineTo(64, y); g.stroke(); }
    g.fillStyle = lit ? '#3a1c0c' : '#2a2018'; g.fillRect(30, 0, 4, 80); g.fillRect(0, 38, 64, 4);
    if (lit) { g.fillStyle = 'rgba(90,40,20,0.45)'; g.fillRect(0, 0, 14, 80); g.fillRect(50, 0, 14, 80); } // curtains
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const lit = windowTex(true), dark = windowTex(false);
  M = {
    stone: new THREE.MeshStandardMaterial({ map: A.map, bumpMap: A.bump, bumpScale: 2, roughness: 0.92, color: 0xa49a8e }),
    plaster: ML.get('linen', { color: 0xb8a888, repeat: [3, 3], roughnessScale: 0.95 }),
    timber: ML.get('wood', { color: 0x3a2416, repeat: [1, 3] }),
    roof: ML.get('wood', { color: 0x2c2522, repeat: [6, 6] }),
    door: ML.get('wood', { color: 0x4a2e1a, repeat: [1, 2] }),
    iron: new THREE.MeshStandardMaterial({ color: 0x24221f, metalness: 0.75, roughness: 0.5 }),
    winLit: new THREE.MeshStandardMaterial({ map: lit, emissiveMap: lit, emissive: 0xffffff, emissiveIntensity: 1.35, roughness: 0.4 }),
    winDark: new THREE.MeshStandardMaterial({ map: dark, roughness: 0.3, metalness: 0.2 }),
    lantern: new THREE.MeshStandardMaterial({ color: 0xffd08a, emissive: 0xffb050, emissiveIntensity: 2.4, roughness: 0.3 }),
  };
  // Flagstones: worn ashlar laid on the cave floor, pulled toward the camera in the depth test
  // instead of lifted (lifting would float it off the slopes).
  const F = ashlarTextures(29, [104, 98, 90]);
  M.paving = new THREE.MeshStandardMaterial({ map: F.map, bumpMap: F.bump, bumpScale: 2.5, roughness: 0.95, color: 0x8c8478, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  return M;
}

// --- small builders ---------------------------------------------------------------------------
function box(g, mat, w, h, d, x, y, z, { rx = 0, ry = 0, rz = 0 } = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz);
  g.add(m); return m;
}

/** A gable end: an isosceles triangle wall, `span` wide and `rise` tall, `t` thick (extends -z). */
function gable(g, mat, span, rise, t, x, y, z) {
  const s = new THREE.Shape(); s.moveTo(-span / 2, 0); s.lineTo(span / 2, 0); s.lineTo(0, rise); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false });
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z - t); g.add(m); return m;
}

/** Half-timbering on one wall face: posts, rails and a brace in each end bay. */
function framing(g, mat, len, h, place) {
  const n = Math.max(2, Math.round(len / 1.3) + 1);
  for (let i = 0; i < n; i++) place(box(g, mat, 0.14, h, 0.07, -len / 2 + (i / (n - 1)) * len, h / 2, 0));
  place(box(g, mat, len + 0.1, 0.16, 0.08, 0, 0.08, 0));
  place(box(g, mat, len + 0.1, 0.16, 0.08, 0, h - 0.08, 0));
  const bay = len / (n - 1), diag = Math.hypot(bay, h * 0.8), ang = Math.atan2(h * 0.8, bay);
  place(box(g, mat, diag, 0.12, 0.07, -len / 2 + bay / 2, h / 2, 0, { rz: ang }));
  place(box(g, mat, diag, 0.12, 0.07, len / 2 - bay / 2, h / 2, 0, { rz: -ang }));
}

/** A window: timber frame, sill, leaded pane (lit or dark), shutters on dark ones. */
function windowAt(g, m, x, y, z, lit, r) {
  box(g, m.timber, 0.92, 1.12, 0.1, x, y, z + 0.01);
  box(g, lit ? m.winLit : m.winDark, 0.74, 0.94, 0.02, x, y, z + 0.065);
  box(g, m.timber, 1.04, 0.08, 0.2, x, y - 0.6, z + 0.08); // sill
  if (!lit && r() < 0.7) { // half-closed shutters
    box(g, m.door, 0.4, 0.98, 0.04, x - 0.6, y, z + 0.12, { ry: -0.5 });
    box(g, m.door, 0.4, 0.98, 0.04, x + 0.6, y, z + 0.12, { ry: 0.5 });
  }
}

// --- houses -----------------------------------------------------------------------------------
/**
 * One house in a local frame: front wall on z = 0, footprint x [-w/2, w/2], z [-d, 0].
 * o: { w, d, floors: 1 | 2, ridge: 'z' (gable to the lane) | 'x', lit: [ground, upper], seed }
 * Returns { g (static meshes), door (interactive mesh), height }.
 */
function buildHouse(o, extraDown) {
  const m = mats(), r = rng(o.seed || 1);
  const g = new THREE.Group();
  const { w, d } = o, two = o.floors === 2;
  const h0 = two ? 2.9 : 0.95;            // stone storey (or stone plinth course)
  const h1 = two ? 2.6 : 2.25;            // plaster/timber storey
  const jet = two ? 0.4 : 0;              // upper storey jetties out over the lane
  // Stone: down into the ground (plinth meets the lowest floor under the footprint).
  box(g, m.stone, w, h0 + extraDown, d, 0, (h0 - extraDown) / 2, -d / 2);
  // Plaster storey (jettied forward on two-storey houses) with its timber frame on all four faces.
  const zf = jet, zb = -d, D = zf - zb, y1 = h0;
  box(g, m.plaster, w + (two ? 0.3 : 0), h1, D, 0, y1 + h1 / 2, (zf + zb) / 2);
  const W = w + (two ? 0.3 : 0);
  const front = (mesh) => { mesh.position.y += y1; mesh.position.z += zf + 0.04; };
  const back = (mesh) => { mesh.position.y += y1; mesh.position.z += zb - 0.04; mesh.rotation.y += Math.PI; mesh.position.x *= -1; };
  framing(g, m.timber, W, h1, front);
  framing(g, m.timber, W, h1, back);
  for (const sx of [-1, 1]) framing(g, m.timber, D, h1, (mesh) => {
    const lx = mesh.position.x; mesh.position.x = sx * (W / 2 + 0.04); mesh.position.z = (zf + zb) / 2 - sx * lx;
    mesh.position.y += y1; mesh.rotation.y += sx * Math.PI / 2;
  });
  if (two) box(g, m.timber, W + 0.1, 0.22, 0.24, 0, h0 + 0.02, zf - 0.08); // jetty bressumer
  // Roof.
  const top = y1 + h1, a = 0.7, eave = 0.35;
  if (o.ridge === 'x') {
    const span = D + eave * 2, s = span / 2, rise = s * Math.tan(a), L = s / Math.cos(a) + 0.12;
    for (const sz of [-1, 1]) box(g, m.roof, W + 0.7, 0.14, L, 0, top + rise / 2, (zf + zb) / 2 + sz * s / 2, { rx: sz * a });
    for (const sx of [-1, 1]) { const gb = gable(g, m.plaster, D, (D / 2) * Math.tan(a), 0.15, 0, 0, 0); gb.rotation.y = sx * Math.PI / 2; gb.position.set(sx * (W / 2 - 0.08), top, (zf + zb) / 2); }
  } else {
    const span = W + eave * 2, s = span / 2, rise = s * Math.tan(a), L = s / Math.cos(a) + 0.12;
    for (const sx of [-1, 1]) box(g, m.roof, L, 0.14, D + 0.7, sx * s / 2, top + rise / 2, (zf + zb) / 2, { rz: -sx * a });
    gable(g, m.plaster, W, (W / 2) * Math.tan(a), 0.15, 0, top, zf + 0.15);
    gable(g, m.plaster, W, (W / 2) * Math.tan(a), 0.15, 0, top, zb + 0.15);
    // A timber king post on the street gable.
    box(g, m.timber, 0.14, (W / 2) * Math.tan(a), 0.07, 0, top + (W / 4) * Math.tan(a), zf + 0.05);
  }
  // Chimney with a soot-dark cap.
  box(g, m.stone, 0.6, 2.4, 0.6, (o.chimney ?? 1) * (W / 2 - 0.6), top + 0.9, zb + 0.8);
  box(g, m.iron, 0.7, 0.1, 0.7, (o.chimney ?? 1) * (W / 2 - 0.6), top + 2.12, zb + 0.8);
  // Door (ground floor, front) with frame and step; windows on the front and one side.
  const dx = o.doorX ?? 0;
  box(g, m.timber, 1.24, 2.34, 0.14, dx, 1.17, 0.02);
  box(g, m.stone, 1.4, 0.2, 0.5, dx, 0.1, 0.25);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.1, 0.08), m.door);
  door.position.set(dx, 1.05, 0.06);
  const lit = o.lit || [true, false];
  const nw = Math.max(1, Math.floor((w - 1.2) / 1.7));
  for (let i = 0; i < nw; i++) {
    const wx = -w / 2 + (i + 0.5) * (w / nw);
    if (Math.abs(wx - dx) > 1.15) windowAt(g, m, wx, two ? 1.6 : y1 + 1.15, 0, lit[0] && r() < 0.85, r);
    if (two) windowAt(g, m, wx, y1 + 1.3, zf + 0.04, lit[1] && r() < 0.8, r);
  }
  return { g, door, height: top + (W / 2) * Math.tan(a) + 0.4, doorX: dx, lit };
}

// --- light: lantern posts and painted pools ---------------------------------------------------
let poolTex = null;
function poolTexture() {
  if (poolTex) return poolTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)'); grad.addColorStop(0.35, 'rgba(255,255,255,0.55)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  poolTex = new THREE.CanvasTexture(c);
  return poolTex;
}

/** Collects light-pool decals (draped on the floor) into one additive mesh. */
class LightPools {
  constructor(field) { this.field = field; this.geos = []; }
  add(x, z, radius, color, strength = 1) {
    const geo = new THREE.PlaneGeometry(radius * 2, radius * 2, 10, 10).rotateX(-Math.PI / 2);
    const p = geo.attributes.position, col = new Float32Array(p.count * 3);
    const c = new THREE.Color(color).multiplyScalar(strength);
    for (let i = 0; i < p.count; i++) {
      const wx = x + p.getX(i), wz = z + p.getZ(i);
      p.setXYZ(i, wx, this.field.floorAt(wx, wz) + 0.05, wz);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.geos.push(geo);
  }
  build() {
    if (!this.geos.length) return null;
    const mat = new THREE.MeshBasicMaterial({ map: poolTexture(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: true });
    const m = new THREE.Mesh(mergeGeometries(this.geos, false), mat);
    m.userData.noRay = true; m.renderOrder = 2;
    return m;
  }
}

function lampPost(stat, x, y, z, yaw) {
  const m = mats();
  const g = new THREE.Group();
  box(g, m.stone, 0.42, 0.3, 0.42, 0, 0.15, 0);
  box(g, m.iron, 0.09, 2.75, 0.09, 0, 1.6, 0);
  box(g, m.iron, 0.06, 0.06, 0.5, 0, 2.86, 0.22); // arm
  // Lantern: four corner rods round an emissive glass box, a pyramid cap and a ring.
  box(g, m.lantern, 0.2, 0.3, 0.2, 0, 2.55, 0.44);
  for (const [cx, cz] of [[-0.11, -0.11], [0.11, -0.11], [-0.11, 0.11], [0.11, 0.11]]) box(g, m.iron, 0.025, 0.34, 0.025, cx, 2.55, 0.44 + cz);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.16, 4).rotateY(Math.PI / 4), m.iron);
  cap.position.set(0, 2.79, 0.44); g.add(cap);
  box(g, m.iron, 0.26, 0.04, 0.26, 0, 2.39, 0.44);
  g.position.set(x, y, z); g.rotation.y = yaw;
  stat.add(g);
  g.updateMatrixWorld(true);
  const lp = new THREE.Vector3(0, 2.55, 0.44).applyMatrix4(g.matrixWorld);
  const l = new THREE.PointLight(0xffaa58, 7, 11, 1.7);
  l.position.copy(lp);
  registerLight(l, 0.7);
  G.lightAnchors && G.lightAnchors.push({ pos: lp.clone(), lit: () => true }); // moths find it
  return { l, base: 7, seed: x * 0.31 + z * 0.17, x: lp.x, z: lp.z };
}

// --- the quay ---------------------------------------------------------------------------------
const HOUSES = [
  // side: +1 east of the lane (front faces west), -1 west of the lane (front faces east)
  { z: -86, side: 1, w: 6, d: 6, floors: 2, ridge: 'z', lit: [true, true], seed: 3, knock: 'A cough, then a woman: "Lamp oil is at the quartermaster\'s, not here."' },
  { z: -78, side: -1, w: 5.5, d: 5.5, floors: 1, ridge: 'x', lit: [true, false], seed: 5, knock: 'Nobody answers. Behind the door, someone is counting coins out loud and losing their place.' },
  { z: -77.5, side: 1, w: 5, d: 5, floors: 1, ridge: 'z', lit: [false, false], seed: 7, chimney: -1, knock: 'The door is barred from inside. Chalked on it: GONE UP THE LIFT. BACK NEXT SHIFT.' },
  { z: -70.5, side: -1, w: 5, d: 6, floors: 2, ridge: 'z', lit: [false, true], seed: 9, knock: 'A child\'s voice: "Mam says we don\'t open for the Deeps folk." A shushing.' },
  { z: -53.5, side: 1, w: 5.5, d: 5.5, floors: 2, ridge: 'x', lit: [true, true], seed: 11, chimney: -1, knock: 'Snoring, deep and even. A miner off the long shift.' },
  { z: -48, side: -1, w: 5, d: 5, floors: 1, ridge: 'z', lit: [true, false], seed: 13, knock: 'An old man through the door: "If it\'s about the bridge stones, tell the Keep, not me."' },
  { z: -45.5, side: 1, w: 5, d: 5, floors: 1, ridge: 'x', lit: [false, false], seed: 15, knock: 'Empty. Through a crack in the shutter: a cold hearth and a cot with no blanket.' },
];

export function buildTallowQuay(region) {
  const f = region.field;
  const content = region.content;
  const m = mats();
  const stat = new THREE.Group();          // flattened into a few draw calls at the end
  const pools = new LightPools(f);
  const lamps = [];
  const fl = (x, z) => f.floorAt(x, z);

  // Paving: a ribbon down the lane, draped on the floor, plus the square.
  {
    const pos = [], uv = [], idx = [];
    const W = 4.6; let v = 0, row = 0;
    for (let z = -94; z <= -39; z += 0.5, row++) {
      const x = laneX(z), dxdz = (laneX(z + 0.25) - laneX(z - 0.25)) / 0.5, n = Math.hypot(1, dxdz);
      const nx = 1 / n, nz = -dxdz / n; // perpendicular to the lane direction
      for (const s of [-1, 1]) { const px = x + nx * s * W / 2, pz = z + nz * s * W / 2; pos.push(px, fl(px, pz) + 0.02, pz); uv.push((s + 1) * W / 2 / 1.6, v); }
      if (row) { const b = row * 2; idx.push(b - 2, b, b - 1, b - 1, b, b + 1); }
      v += 0.5 / 1.6;
    }
    const lane = new THREE.BufferGeometry();
    lane.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    lane.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    lane.setIndex(idx); lane.computeVertexNormals();
    const sq = new THREE.PlaneGeometry(10, 13, 20, 26).rotateX(-Math.PI / 2);
    const sp = sq.attributes.position;
    for (let i = 0; i < sp.count; i++) { const x = TALLOW_QUAY.square.x - 1 + sp.getX(i), z = TALLOW_QUAY.square.z + sp.getZ(i); sp.setXYZ(i, x, fl(x, z) + 0.02, z); }
    const suv = sq.attributes.uv; for (let i = 0; i < suv.count; i++) suv.setXY(i, suv.getX(i) * 10 / 1.6, suv.getY(i) * 13 / 1.6);
    sq.computeVertexNormals();
    for (const geo of [lane, sq]) { const mesh = new THREE.Mesh(geo, m.paving); mesh.receiveShadow = true; mesh.userData.noRay = true; content.add(mesh); }
  }

  // Houses.
  for (const h of HOUSES) {
    const lx = laneX(h.z);
    const yaw = h.side > 0 ? -Math.PI / 2 : Math.PI / 2;
    const fx = lx + h.side * 2.7;            // front wall line
    const x0 = h.side > 0 ? fx : fx - h.d, x1 = h.side > 0 ? fx + h.d : fx;
    const z0 = h.z - h.w / 2, z1 = h.z + h.w / 2;
    let hi = -Infinity, lo = Infinity;
    for (let i = 0; i <= 2; i++) for (let k = 0; k <= 2; k++) { const y = fl(x0 + (x1 - x0) * i / 2, z0 + (z1 - z0) * k / 2); hi = Math.max(hi, y); lo = Math.min(lo, y); }
    const base = hi + 0.12;
    const house = buildHouse(h, base - lo + 0.5);
    house.g.position.set(fx, base, h.z); house.g.rotation.y = yaw;
    stat.add(house.g);
    G.physics.addStatic(makeBox(x0, lo - 0.5, z0, x1, base + house.height, z1));
    // The door: knock for a line of town life.
    house.door.position.applyEuler(new THREE.Euler(0, yaw, 0)).add(house.g.position);
    house.door.rotation.y = yaw;
    content.add(house.door);
    addHitbox(house.door, 1.1, 2.1, 0.4);
    usable(house.door, { prompt: () => ({ text: '[E] Knock', sub: 'A house on Tallow Quay' }), use: () => { G.audio.knock ? G.audio.knock() : G.audio.grab(); G.toast(h.knock, '', 4200); } });
    // Lit ground-floor windows spill onto the lane.
    if (house.lit[0]) pools.add(fx - h.side * 1.4, h.z, 1.8, 0xffa860, 0.2);
  }

  // The Guttered Wick: the tavern facing the square.
  {
    const sx = TALLOW_QUAY.square.x + 4.2, sz = TALLOW_QUAY.square.z;
    const t = { w: 9, d: 7, floors: 2, ridge: 'z', lit: [true, true], seed: 21, doorX: -1.6 };
    let hi = -Infinity, lo = Infinity;
    for (let i = 0; i <= 2; i++) for (let k = 0; k <= 2; k++) { const y = fl(sx + t.d * i / 2, sz - t.w / 2 + t.w * k / 2); hi = Math.max(hi, y); lo = Math.min(lo, y); }
    const base = hi + 0.12;
    const tav = buildHouse(t, base - lo + 0.5);
    tav.g.position.set(sx, base, sz); tav.g.rotation.y = -Math.PI / 2;
    stat.add(tav.g);
    G.physics.addStatic(makeBox(sx, lo - 0.5, sz - t.w / 2, sx + t.d, base + tav.height, sz + t.w / 2));
    tav.door.position.applyEuler(new THREE.Euler(0, -Math.PI / 2, 0)).add(tav.g.position);
    tav.door.rotation.y = -Math.PI / 2;
    content.add(tav.door);
    addHitbox(tav.door, 1.1, 2.1, 0.4);
    usable(tav.door, { prompt: () => ({ text: '[E] Try the door', sub: 'The Guttered Wick' }), use: () => G.toast('Locked for the shift change. Through the boards: laughter, a fiddle tuning, someone arguing about the price of salt.', '', 5200) });
    // Hanging sign on an iron bracket, painted with a guttering candle.
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const g2 = c.getContext('2d');
    g2.fillStyle = '#3a2414'; g2.fillRect(0, 0, 256, 128);
    g2.strokeStyle = '#c8a060'; g2.lineWidth = 6; g2.strokeRect(6, 6, 244, 116);
    g2.fillStyle = '#e8d2a0'; g2.fillRect(118, 52, 20, 50); g2.beginPath(); g2.ellipse(128, 42, 7, 14, 0.3, 0, Math.PI * 2); g2.fillStyle = '#ffb040'; g2.fill();
    g2.font = 'bold 22px Georgia, serif'; g2.fillStyle = '#e8d2a0'; g2.textAlign = 'center';
    g2.fillText('THE GUTTERED', 64, 74); g2.fillText('WICK', 196, 74);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const signX = sx - 0.9, signZ = sz + 1.6;
    box(stat, m.iron, 1.2, 0.06, 0.06, signX + 0.45, base + 3.3, signZ);
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.55, 1.1), [m.timber, m.timber, m.timber, m.timber, m.timber, m.timber]);
    const face = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 });
    board.material = [face, face, m.timber, m.timber, m.timber, m.timber];
    board.position.set(signX, base + 2.9, signZ);
    content.add(board);
    pools.add(sx - 2.2, sz - 1.6, 2.6, 0xffa050, 0.24);
    lamps.push(lampPost(stat, sx - 1.2, fl(sx - 1.2, sz - 3.4), sz - 3.4, -Math.PI / 2));
  }

  // The well in the square.
  {
    const wx = TALLOW_QUAY.square.x - 1.5, wz = TALLOW_QUAY.square.z + 3.5, wy = fl(wx, wz);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.85, 14, 1, true), m.stone); ring.position.set(wx, wy + 0.42, wz); stat.add(ring);
    const water = new THREE.Mesh(new THREE.CircleGeometry(0.8, 14).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x0a1416, roughness: 0.1, metalness: 0.4 }));
    water.position.set(wx, wy + 0.25, wz); stat.add(water);
    for (const s of [-1, 1]) box(stat, m.timber, 0.12, 1.9, 0.12, wx + s * 0.9, wy + 0.95, wz);
    box(stat, m.timber, 2.1, 0.12, 0.12, wx, wy + 1.9, wz);
    box(stat, m.roof, 2.3, 0.08, 1.2, wx, wy + 2.15, wz - 0.32, { rx: 0.5 });
    box(stat, m.roof, 2.3, 0.08, 1.2, wx, wy + 2.15, wz + 0.32, { rx: -0.5 });
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.22, 10), m.door); bucket.position.set(wx + 0.3, wy + 1.15, wz); stat.add(bucket);
    G.physics.addStatic(makeBox(wx - 0.95, wy, wz - 0.95, wx + 0.95, wy + 1.0, wz + 0.95));
    const hit = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.0, 1.9), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    hit.position.set(wx, wy + 0.5, wz); content.add(hit);
    usable(hit, { prompt: () => ({ text: '[E] Look down the well', sub: 'Tallow Quay' }), use: () => G.toast('Black water a long way down, and a cold breath of air coming up. The rope is new; the stones are not.', '', 4200) });
  }

  // Lantern posts: staggered sides and spacing (no mirrored rows), each pooling light on the stones.
  const r = rng(41);
  let side = 1;
  for (let z = -90; z <= -41; z += 8.5 + r() * 3) {
    const x = laneX(z) + side * (2.55 + r() * 0.3);
    lamps.push(lampPost(stat, x, fl(x, z), z, side > 0 ? -Math.PI / 2 : Math.PI / 2));
    side = -side;
  }
  for (const L of lamps) { pools.add(L.x, L.z, 3.4, 0xffa458, 0.42); G.physics.addStatic(makeBox(L.x - 0.2, fl(L.x, L.z), L.z - 0.2, L.x + 0.2, fl(L.x, L.z) + 2.6, L.z + 0.2)); }

  // Residents at their work (person() breathes and turns its head to you).
  const folk = [
    person(content, laneX(-91) + 1.5, fl(laneX(-91) + 1.5, -91), -91, Math.PI * 0.9, { kit: 'watch', shirt: 0x3a3e46, vest: 0x22252a, trousers: 0x2a2b30, cap: false, beard: true, bulk: 1.1 }),
    person(content, TALLOW_QUAY.square.x - 3.2, fl(TALLOW_QUAY.square.x - 3.2, TALLOW_QUAY.square.z + 3.6), TALLOW_QUAY.square.z + 3.6, Math.PI * 0.5, { kit: 'commoner', female: true, shirt: 0x6a5a44, vest: 0x3a2e22, trousers: 0x3a3028, hair: 0x4a3226, beard: false, bulk: 0.95 }),
    person(content, TALLOW_QUAY.square.x + 1.2, fl(TALLOW_QUAY.square.x + 1.2, TALLOW_QUAY.square.z - 4.5), TALLOW_QUAY.square.z - 4.5, -Math.PI * 0.35, { kit: 'miner', cap: true, shirt: 0x4a4038, trousers: 0x2e2a26, beard: true, bulk: 1.05 }),
  ];
  const lines = [
    'Watchman: "Quay\'s quiet. Keep your blade sheathed between the lamps and it\'ll stay that way."',
    'Woman at the well: "Water\'s tasted of iron since they shored the north seam. Nobody up the Keep cares."',
    'Miner: "Long shift. If you\'re headed over the river, mind the bank — it\'s steeper than it looks."',
  ];
  folk.forEach((p, i) => usable(p.root, { prompt: () => ({ text: '[E] Talk', sub: ['Quay watchman', 'At the well', 'Off-shift miner'][i] }), use: () => G.toast(lines[i], '', 5200) }));

  // Flatten everything static into a few draw calls; pools as one additive mesh.
  const flat = flatten(stat);
  flat.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; o.userData.noRay = true; } });
  content.add(flat);
  const poolMesh = pools.build();
  if (poolMesh) content.add(poolMesh);

  const t0 = performance.now();
  region.updaters.push(() => {
    const t = (performance.now() - t0) / 1000;
    for (const L of lamps) L.l.intensity = L.base * flicker(t * 0.9, L.seed, 0.12);
    const you = G.player.feet;
    for (const p of folk) { const d2 = (p.root.position.x - you.x) ** 2 + (p.root.position.z - you.z) ** 2; p.root.visible = d2 < 45 * 45; if (p.root.visible) p.update(t, you); }
  });
  return { lamps: lamps.length, houses: HOUSES.length + 1 };
}
