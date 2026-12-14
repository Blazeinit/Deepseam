// Deepseam — sculpted, PBR-textured characters (3d-model-sculptor + procedural-3d-models skills).
//
// buildCharacter(options) returns the same joint rig every system already animates:
//   { root, pelvis, spine, chest, neck, head, jaw, arms: [{ shoulder, elbow, hand }],
//     legs: [{ hip, knee, ankle }], materials }
// with the joints in the same places as before (poses, lip sync, held props all still fit).
//
// Anatomy is lofted, never boxed: a lathe torso with waist, ribcage, chest and shoulder slope;
// a trapezius yoke; lathe limbs with biceps, calves and wrist narrows that overlap their joints
// (no ball joints showing); a high-resolution sculpted head (brow ridge, nasal bridge, cheek-
// bones, jaw, lips, eye sockets) with vertex-colour flush; two-segment fingers; boots with toe
// caps, heels and soles. Clothing and armour are layered on top by `kit`:
//   commoner, miner, smelter, merchant, alchemist, fence, watch, watchCaptain, husk, warden
// Armour pieces are beveled extrusions bent around the body (pauldron lames, tassets, faulds),
// with raised trim and instanced rivets. Every character mixes >= 3 roughness/metal tiers via
// the MaterialLibrary. Static parts of the same material are merged per joint; a dressed
// character stays well under 8k triangles.

import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { MaterialLibrary as ML } from '../graphics/MaterialLibrary.js';

// --- geometry helpers ------------------------------------------------------------------------

/** Lathe from [radius, y] points (bottom to top), elliptical (z scale), optional partial sweep. */
function lathe(points, { seg = 16, zs = 1, phiStart = 0, phiLength = Math.PI * 2 } = {}) {
  const g = new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(Math.max(0.0008, r), y)), seg, phiStart, phiLength);
  g.scale(1, 1, zs);
  g.computeVertexNormals();
  return g;
}

/** A limb hanging along -Y: profile [[radius, t]] where t 0..1 runs from the joint down. */
function limbGeo(length, profile, { seg = 10, zs = 1 } = {}) {
  const pts = profile.map(([r, t]) => [r, -t * length]).reverse();
  return lathe(pts, { seg, zs });
}

/** Beveled extruded plate (rounded rect), then bent around a vertical cylinder of radius R. */
function bentPlate(w, h, R, { thick = 0.006, round = 0.012, bevel = 0.004, flare = 0 } = {}) {
  // Rounded-rect outline (counter-clockwise) with the long edges subdivided, so the bend is smooth.
  const pts = [];
  const N = 6, x0 = -w / 2, y0 = -h / 2, rr = Math.min(round, w / 3, h / 3);
  const edge = (ax, ay, bx, by, n) => { for (let i = 0; i < n; i++) pts.push(new THREE.Vector2(ax + (bx - ax) * (i / n), ay + (by - ay) * (i / n))); };
  const corner = (cx, cy, a0) => { for (let k = 0; k < 2; k++) { const ang = a0 + (k / 2) * (Math.PI / 2); pts.push(new THREE.Vector2(cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr)); } };
  edge(x0 + rr, y0, x0 + w - rr, y0, N);
  corner(x0 + w - rr, y0 + rr, -Math.PI / 2);
  edge(x0 + w, y0 + rr, x0 + w, y0 + h - rr, 1);
  corner(x0 + w - rr, y0 + h - rr, 0);
  edge(x0 + w - rr, y0 + h, x0 + rr, y0 + h, N);
  corner(x0 + rr, y0 + h - rr, Math.PI / 2);
  edge(x0, y0 + h - rr, x0, y0 + rr, 1);
  corner(x0 + rr, y0 + rr, Math.PI);
  const s = new THREE.Shape(pts);
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 2, steps: 1 });
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const r2 = R + z + flare * Math.max(0, -y / h);
    const ang = x / R;
    p.setXYZ(i, Math.sin(ang) * r2, y, Math.cos(ang) * r2);
  }
  g.computeVertexNormals();
  return g;
}

/** Tube along points. */
function tube(points, radius, { seg = 10, radial = 5, closed = false } = {}) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), seg, radius, radial, closed);
}

/** Deformed (lumpy, squashed) sphere: organic small masses (pouches, buns, knuckles). */
function blob(r, { sx = 1, sy = 1, sz = 1, lump = 0.08, seed = 1, w = 10, h = 7 } = {}) {
  const g = new THREE.SphereGeometry(r, w, h);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 1 + Math.sin(x * 61 + seed) * Math.sin(y * 53 - seed) * Math.sin(z * 47 + seed * 2) * lump;
    p.setXYZ(i, x * sx * k, y * sy * k, z * sz * k);
  }
  g.computeVertexNormals();
  return g;
}

const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; };

/** Merge direct mesh children of `group` that share a material (and attribute layout). */
function mergeByMaterial(group) {
  const buckets = new Map();
  for (const c of [...group.children]) {
    if (!c.isMesh || c.isInstancedMesh || c.userData.keep || c.children.length) continue;
    const key = c.material.uuid + '|' + Object.keys(c.geometry.attributes).sort().join(',') + '|' + (c.geometry.index ? 'i' : 'n');
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(c);
  }
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const geos = list.map((m) => { m.updateMatrix(); return m.geometry.clone().applyMatrix4(m.matrix); });
    const merged = mergeGeometries(geos, false);
    if (!merged) continue;
    const m = mesh(merged, list[0].material);
    for (const old of list) group.remove(old);
    group.add(m);
  }
}

// --- the head --------------------------------------------------------------------------------
function gauss(d2, s) { return Math.exp(-d2 / (2 * s * s)); }

/**
 * Sculpted head (3d-model-sculptor): a dense sphere cage deformed by one displacement function,
 * so features can be placed exactly on the surface afterwards (eyes seat in their sockets,
 * brows follow the ridge). Returns { geo, at(nx, ny, lift) } — at() gives the surface point
 * for a front-facing normalized (nx, ny), pushed `lift` metres out along +Z.
 */
function sculptHead(r, { gaunt = 0, brow = 0, nose = 0, jaw = 0, beardShadow = false, female = false, hi = false, morphs = false } = {}) {
  const fem = female ? 1 : 0;
  const P = { gaunt, brow, nose, jaw };
  const deform = (nx, ny, nz, out, q = P) => {
    const { gaunt, brow, nose, jaw } = q;
    let x = nx * r, y = ny * r, z = nz * r;
    // Skull: taller than wide, fuller at the back, the jaw tapering to the chin.
    x *= female ? 0.76 : 0.8; y *= 1.16; z *= 0.96;
    if (ny < 0) x *= 1 - (female ? 0.3 : 0.22) * Math.pow(-ny, 1.3);
    if (nz < -0.2) z *= 1.08;
    if (ny < -0.25 && nz > 0) z *= 1 - 0.1 * (-ny);
    if (ny < 0) y *= 1 - 0.14 * Math.min(1, -ny * 1.4);   // shorter lower face: brow-to-nose ~ nose-to-chin
    const front = Math.max(0, nz), ax = Math.abs(nx);
    // Brow ridge, with a soft dip at the glabella; forehead slopes back above it.
    z += r * 0.085 * (1 + 0.7 * brow) * front * gauss((ny - 0.21) ** 2, 0.05) * (1 - 0.35 * gauss(nx * nx, 0.03)) * (1 - 0.45 * fem);
    z -= r * 0.03 * front * gauss((ny - 0.6) ** 2, 0.15);
    for (const sx of [-1, 1]) {
      // Eye sockets: deep, a little wider than tall.
      z -= r * 0.15 * front * gauss((nx - sx * 0.31) ** 2 + 1.7 * (ny - 0.07) ** 2, 0.1);
      // Cheekbones: lower and wider; hollow beneath when gaunt.
      const cb = gauss((nx - sx * 0.46) ** 2 + (ny + 0.1) ** 2, 0.12);
      z += r * (0.055 - gaunt * 0.045) * front * cb; x += sx * r * 0.03 * cb;
      if (gaunt) z -= r * 0.08 * gaunt * front * gauss((nx - sx * 0.42) ** 2 + (ny + 0.32) ** 2, 0.12);
      // Jaw angle (masseter) — squarer on men.
      x += sx * r * (0.045 - 0.025 * fem + 0.04 * jaw) * gauss((nx - sx * 0.62) ** 2 + (ny + 0.48) ** 2, 0.12);
      // Laugh lines from the nostrils to the mouth corners.
      const t = ny + 0.2 + (ax - 0.2) * 0.5;
      z -= r * 0.018 * front * gauss((ax - 0.23 - (ny + 0.2) * -0.15) ** 2 + 0.2 * t * t, 0.012) * gauss((ny + 0.27) ** 2, 0.08);
    }
    // Nose: a narrow bridge between the eyes, a rounded tip, nostril wings, the philtrum below.
    z += r * 0.15 * (1 + 0.45 * nose) * front * gauss(nx * nx, 0.04) * gauss((ny + 0.02) ** 2, 0.11);
    z += r * 0.27 * (1 + 0.5 * nose) * front * gauss(nx * nx * 1.3 + (ny + 0.16) ** 2, 0.055);
    z += r * 0.075 * (1 + 0.6 * nose) * front * gauss((ax - 0.11) ** 2 + (ny + 0.19) ** 2, 0.04);
    z -= r * 0.035 * front * gauss(nx * nx + (ny + 0.235) ** 2, 0.025);
    // Lips: upper lip with a bow, a fuller lower lip, the mouth line and its corners.
    z += r * (0.055 + 0.02 * fem) * front * gauss(nx * nx * 0.5 + (ny + 0.305) ** 2, 0.03) * (1 + 0.25 * gauss((ax - 0.05) ** 2, 0.01));
    z += r * (0.06 + 0.025 * fem) * front * gauss(nx * nx * 0.6 + (ny + 0.405) ** 2, 0.032);
    z -= r * 0.05 * front * gauss(nx * nx * 0.35 + (ny + 0.355) ** 2, 0.014);
    z -= r * 0.03 * front * gauss((ax - 0.21) ** 2 + (ny + 0.355) ** 2, 0.025);
    // Chin and the groove above it.
    z += r * (0.085 - 0.02 * fem + 0.035 * jaw) * front * gauss(nx * nx * 1.2 + (ny + 0.63) ** 2, 0.08);
    z -= r * 0.02 * front * gauss(nx * nx * 0.5 + (ny + 0.5) ** 2, 0.03);
    out.set(x, y, z);
    return out;
  };
  let g = new THREE.SphereGeometry(r, hi ? 56 : 30, hi ? 46 : 24);
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  g = mergeVertices(g);
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  const v = new THREE.Vector3();
  // character-creator skill: with morphs, the base is neutral and each slider is a relative
  // morph target (gaunt, brow, nose, jaw) driven by morphTargetInfluences — no rebuild per tick.
  const ZERO = { gaunt: 0, brow: 0, nose: 0, jaw: 0 };
  const unit = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { unit[i * 3] = p.getX(i) / r; unit[i * 3 + 1] = p.getY(i) / r; unit[i * 3 + 2] = p.getZ(i) / r; }
  const base = morphs ? ZERO : P;
  for (let i = 0; i < p.count; i++) {
    const nx = unit[i * 3], ny = unit[i * 3 + 1], nz = unit[i * 3 + 2];
    deform(nx, ny, nz, v, base);
    p.setXYZ(i, v.x, v.y, v.z);
    const front = Math.max(0, nz), ax = Math.abs(nx);
    // Vertex colour (multiplies the skin texture): flushed cheeks, nose and ears, shadowed
    // sockets, lips, and stubble shadow along the jaw.
    let cr = 1, cg = 1, cb2 = 1;
    for (const sx of [-1, 1]) {
      const f = gauss((nx - sx * 0.45) ** 2 + (ny + 0.15) ** 2, 0.14) * front;
      cr += 0.04 * f; cg -= 0.08 * f; cb2 -= 0.07 * f;
      const sock = gauss((nx - sx * 0.31) ** 2 + 1.7 * (ny - 0.06) ** 2, 0.09) * front;
      cr -= 0.16 * sock; cg -= 0.18 * sock; cb2 -= 0.13 * sock;
    }
    const nose = gauss(nx * nx + (ny + 0.16) ** 2, 0.07) * front;
    cr += 0.05 * nose; cg -= 0.06 * nose; cb2 -= 0.04 * nose;
    const lips = Math.max(gauss(nx * nx * 0.55 + (ny + 0.305) ** 2, 0.022), gauss(nx * nx * 0.6 + (ny + 0.405) ** 2, 0.026)) * front * (ax < 0.24 ? 1 : 0.3);
    cr -= (0.06 - 0.04 * fem) * lips; cg -= (0.28 + 0.06 * fem) * lips; cb2 -= (0.22 + 0.02 * fem) * lips;
    const slit = gauss(nx * nx * 0.35 + (ny + 0.355) ** 2, 0.008) * front;
    cr -= 0.35 * slit; cg -= 0.4 * slit; cb2 -= 0.35 * slit;
    if (beardShadow && ny < -0.18 && nz > -0.3) { const k = Math.min(1, (-ny - 0.18) * 2.2) * (1 - lips); cr -= 0.2 * k; cg -= 0.18 * k; cb2 -= 0.12 * k; }
    col[i * 3] = cr; col[i * 3 + 1] = cg; col[i * 3 + 2] = cb2;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const names = ['gaunt', 'brow', 'nose', 'jaw'];
  if (morphs) {
    g.morphAttributes.position = [];
    g.morphAttributes.normal = [];
    const tmp = new THREE.BufferGeometry();
    tmp.setIndex(g.index);
    for (const name of names) {
      const q = { ...ZERO, [name]: 1 };
      const pos = new Float32Array(p.count * 3), d = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        deform(unit[i * 3], unit[i * 3 + 1], unit[i * 3 + 2], v, q);
        pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z;
        d[i * 3] = v.x - p.getX(i); d[i * 3 + 1] = v.y - p.getY(i); d[i * 3 + 2] = v.z - p.getZ(i);
      }
      tmp.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      tmp.computeVertexNormals();
      const tn = tmp.attributes.normal.array, bn = g.attributes.normal.array, dn = new Float32Array(p.count * 3);
      for (let k = 0; k < dn.length; k++) dn[k] = tn[k] - bn[k];
      const pa = new THREE.BufferAttribute(d, 3); pa.name = name;
      g.morphAttributes.position.push(pa);
      g.morphAttributes.normal.push(new THREE.BufferAttribute(dn, 3));
    }
    g.morphTargetsRelative = true;
    tmp.dispose();
  }
  const at = (nx, ny, lift = 0, q = morphs ? ZERO : P) => {
    const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    const out = deform(nx, ny, nz, new THREE.Vector3(), q);
    out.z += lift;
    return out;
  };
  return { geo: g, at, names, P };
}

/** Hair / beard shells: a sphere cap deformed to the skull with tufty, irregular edges. */
function hairShell(r, { thetaStart = 0, thetaLength = Math.PI * 0.52, phiStart = 0, phiLength = Math.PI * 2, tuft = 0.12, seed = 3, sx = 0.88, sy = 1.12, sz = 1.04, long = 0, hi = false } = {}) {
  let g = new THREE.SphereGeometry(r, hi ? 28 : 16, hi ? 14 : 8, phiStart, phiLength, thetaStart, thetaLength);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = Math.sin(x * 140 + seed) * Math.sin(y * 120 - seed) * Math.sin(z * 130 + seed * 3);
    const k = 1 + n * tuft * 0.4;
    x *= sx * k; y *= sy * k; z *= sz * k;
    if (long && y < 0) { y -= long * Math.pow(-y / r, 1.4) * 2.2; z -= long * 0.3 * Math.max(0, -y / r); }
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

// --- kits: who wears what ----------------------------------------------------------------------
const KITS = {
  commoner: { shirt: 'linen', sleeves: 'rolled', jerkin: null, belt: true, pouches: 1, tunic: false },
  miner: { shirt: 'linen', sleeves: 'rolled', jerkin: 'leather', belt: true, pouches: 2, headgear: 'cap' },
  smelter: { shirt: 'linen', sleeves: 'rolled', apron: true, belt: true, pouches: 1, hair: 'bun', bracers: true },
  merchant: { shirt: 'linen', sleeves: 'long', jerkin: 'leather', apron: true, belt: true, pouches: 2 },
  alchemist: { shirt: 'linen', sleeves: 'long', tunic: true, belt: true, pouches: 3, headgear: 'hood', cloak: 0x2a3446 },
  fence: { shirt: 'wool', sleeves: 'long', jerkin: 'leather', belt: true, pouches: 2, headgear: 'hood', cloak: 0x23281f },
  watch: { shirt: 'wool', sleeves: 'long', cuirass: 'steel', pauldrons: 1, tassets: true, belt: true, pouches: 1, headgear: 'helm', bracers: true },
  watchCaptain: { shirt: 'wool', sleeves: 'long', cuirass: 'steel', pauldrons: 3, tassets: true, belt: true, pouches: 2, cloak: 0x2a3550, bracers: true },
  bandit: { shirt: 'wool', sleeves: 'long', jerkin: 'leather', belt: true, pouches: 2, headgear: 'hood', bracers: true, mask: true },
  husk: { shirt: 'linen', sleeves: 'ragged', jerkin: null, belt: true, pouches: 0, tunic: true, ragged: true },
  warden: { shirt: 'wool', sleeves: 'long', cuirass: 'steel', pauldrons: 3, tassets: true, belt: true, pouches: 0, headgear: 'greathelm', bracers: true, greaves: true, cloak: 0x1c1f2a },
};

/**
 * Build a character.
 * o: { kit, skin, hair, hairStyle, beard, cap, capColor, shirt, vest, trousers, boots, height, bulk,
 *      female, gaunt, eyes (emissive colour), cloak (colour) }
 * Legacy options (shirt/vest/... colours, cap, beard) from figure.js still work.
 */
export function buildCharacter(o = {}) {
  const c = {
    skin: 0xb07f62, shirt: 0x6b5a44, vest: 0x4a3322, trousers: 0x3b3a33, boots: 0x2a1d14,
    hair: 0x3b2d22, beard: true, cap: true, capColor: 0x3a2c1f, height: 1, bulk: 1, ...o,
  };
  const kitName = c.kit || (c.cap ? 'miner' : 'commoner');
  const K = { ...KITS[kitName], ...(c.kitOverrides || {}) };
  if (c.cloak !== undefined) K.cloak = c.cloak;
  const H = c.height, B = c.bulk;

  // Materials: >= 3 tiers (matte cloth, satin leather/skin, specular metal).
  const skin = ML.get('skin', { color: c.skin });
  const skinVC = ML.get('skin', { color: c.skin, vertexColors: true });
  const handMat = c.gloves || (KITS[c.kit || '']?.cuirass ? ML.get('leather', { color: 0x2a1e16, repeat: [3, 3] }) : null);
  const shirt = ML.get(K.shirt === 'wool' ? 'wool' : 'linen', { color: c.shirt, repeat: [3, 3] });
  const trousers = ML.get('wool', { color: c.trousers, repeat: [3, 3] });
  const leather = ML.get('leather', { color: c.vest, repeat: [5, 5] });
  const bootLeather = ML.get('leather', { color: c.boots, repeat: [5, 5] });
  const beltLeather = ML.get('leather', { color: 0x3a2414, repeat: [4, 1] });
  const hairMat = ML.get('wool', { color: c.hair, repeat: [6, 6], roughnessScale: 1 });
  const steel = ML.get('steel', { color: c.metalTint ?? 0xd8dce2, repeat: [2, 2] });
  const brass = ML.get('bronze', { repeat: [2, 2] });
  // Pauldrons / bracers follow the cuirass: steel, or boiled leather for a leather cuirass.
  const armourMat = K.cuirass === 'leather' ? ML.get('leather', { color: c.vest, repeat: [4, 4] }) : steel;
  const cloth2 = K.cloak ? ML.get('wool', { color: K.cloak, repeat: [3, 3], side: THREE.DoubleSide }) : null;

  const root = new THREE.Group();
  root.name = `character:${kitName}`;

  // --- pelvis & legs -----------------------------------------------------------------------
  const pelvis = new THREE.Group();
  pelvis.position.y = 0.92 * H;
  root.add(pelvis);
  pelvis.add(mesh(lathe([[0.1 * B, -0.15], [0.15 * B, -0.1], [0.168 * B, -0.03], [0.162 * B, 0.04], [0.14 * B, 0.09]], { zs: 0.72 }), trousers));

  const legs = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.09 * B, -0.06, 0);
    pelvis.add(hip);
    // Thigh: full at the top, tapering to the knee; overlaps the knee joint.
    hip.add(mesh(limbGeo(0.43 * H, [[0.088 * B, -0.04], [0.094 * B, 0.12], [0.084 * B, 0.45], [0.066 * B, 0.85], [0.058 * B, 1.06]], { zs: 0.92 }), trousers));
    const knee = new THREE.Group();
    knee.position.y = -0.43 * H;
    knee.rotation.x = 0.08;           // athletic rest bend
    hip.add(knee);
    // Shin with a calf swell behind (a second, offset lathe).
    knee.add(mesh(limbGeo(0.41 * H, [[0.058 * B, -0.02], [0.06 * B, 0.15], [0.05 * B, 0.6], [0.042 * B, 0.95], [0.04 * B, 1]]), trousers));
    const calf = mesh(limbGeo(0.2 * H, [[0.02 * B, 0], [0.052 * B, 0.35], [0.03 * B, 1]], { seg: 10 }), trousers);
    calf.position.set(0, -0.06, -0.018);
    knee.add(calf);
    if (K.greaves) {
      const gv = mesh(bentPlate(0.12, 0.24 * H, 0.06, { thick: 0.004 }), steel, 0, -0.2 * H, 0.004);
      knee.add(gv);
    }
    const ankle = new THREE.Group();
    ankle.position.y = -0.38 * H;
    knee.add(ankle);
    // Boot: shaft with a folded cuff, foot with a toe cap, beveled sole and heel.
    ankle.add(mesh(lathe([[0.045, -0.06], [0.052, 0.02], [0.056, 0.1], [0.064, 0.14], [0.066, 0.165], [0.058, 0.17]], { seg: 10 }), bootLeather));
    const foot = mesh(blob(0.06, { sx: 1.0, sy: 0.55, sz: 1.9, lump: 0.03, seed: side + 3 }), bootLeather, 0, -0.085, 0.05);
    ankle.add(foot);
    const toe = mesh(blob(0.046, { sx: 1.05, sy: 0.6, sz: 1.0, lump: 0.02 }), bootLeather, 0, -0.095, 0.12);
    ankle.add(toe);
    const soleShape = new THREE.Shape();
    soleShape.moveTo(-0.045, -0.06); soleShape.quadraticCurveTo(-0.055, 0.06, -0.045, 0.13);
    soleShape.quadraticCurveTo(0, 0.19, 0.045, 0.13); soleShape.quadraticCurveTo(0.055, 0.06, 0.045, -0.06);
    soleShape.quadraticCurveTo(0, -0.085, -0.045, -0.06);
    const sole = new THREE.ExtrudeGeometry(soleShape, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1, curveSegments: 4 });
    sole.rotateX(Math.PI / 2);
    ankle.add(mesh(sole, beltLeather, 0, -0.112, 0.0));
    const heel = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-0.04, -0.07), new THREE.Vector2(0.04, -0.07), new THREE.Vector2(0.038, -0.02), new THREE.Vector2(-0.038, -0.02)]), { depth: 0.022, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2 });
    heel.rotateX(Math.PI / 2);
    ankle.add(mesh(heel, beltLeather, 0, -0.124, 0.0));
    // Tasset (thigh plate) rides with the leg so it never clips the thigh.
    if (K.tassets) {
      for (let l = 0; l < 2; l++) {
        const t = mesh(bentPlate(0.15 * B, 0.1, 0.1 * B, { thick: 0.004, flare: 0.02 }), armourMat, 0, -0.05 - l * 0.075, 0.01);
        t.rotation.y = side * -0.35;
        hip.add(t);
      }
    } else if (K.tunic || K.ragged) {
      const flap = mesh(bentPlate(0.16 * B, 0.28 * H, 0.105 * B, { thick: 0.003, round: 0.02, bevel: 0.002, flare: 0.04 }), shirt, 0, -0.12, 0.005);
      flap.rotation.y = side * -0.3;
      hip.add(flap);
    }
    mergeByMaterial(ankle); mergeByMaterial(knee);
    legs.push({ hip, knee, ankle });
  }

  // --- torso -------------------------------------------------------------------------------
  const spine = new THREE.Group();
  spine.position.y = 0.06;
  pelvis.add(spine);
  // Anatomical profile: waist, belly, ribcage, chest, shoulder slope, neck base.
  const torsoPts = [[0.132, -0.05], [0.138, 0.03], [0.148, 0.13], [0.163, 0.25], [0.178, 0.35], [0.182, 0.41], [0.168, 0.47], [0.12, 0.52], [0.068, 0.555], [0.058, 0.58]]
    .map(([r, y]) => [r * B, y * H]);
  const torsoGeo = lathe(torsoPts, { seg: 16, zs: 0.64 });
  { // chest forward, back flat, shoulder blades
    const p = torsoGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i) / H, z = p.getZ(i);
      if (z > 0) p.setZ(i, z + 0.016 * B * gauss((y - 0.37) ** 2, 0.06) * (c.female ? 1.8 : 1));
      else p.setZ(i, z * 0.93 - 0.008 * gauss((Math.abs(x) - 0.08) ** 2 + (y - 0.4) ** 2, 0.05));
    }
    torsoGeo.computeVertexNormals();
  }
  spine.add(mesh(torsoGeo, shirt));
  // Trapezius yoke: the slope from the neck to the shoulder points.
  const trap = mesh(blob(0.1, { sx: 1.35 * B, sy: 0.45, sz: 0.7, lump: 0.02, w: 12, h: 8 }), shirt, 0, 0.475 * H, -0.015);
  spine.add(trap);

  // Over-garments.
  if (K.jerkin) {
    // Open-front leather jerkin with a stand collar and lacing.
    spine.add(mesh(lathe(torsoPts.slice(0, 7).map(([r, y]) => [r * 1.06, y]), { seg: 18, zs: 0.68, phiStart: 0.42, phiLength: Math.PI * 2 - 0.84 }), ML.get('leather', { color: c.vest, repeat: [5, 5], side: THREE.DoubleSide })));
    spine.add(mesh(lathe([[0.075, 0.5 * H], [0.08, 0.54 * H], [0.07, 0.57 * H]], { seg: 16, zs: 0.9, phiStart: 0.5, phiLength: Math.PI * 2 - 1 }), leather));
    for (let i = 0; i < 4; i++) spine.add(mesh(tube([[-0.04, 0.16 + i * 0.07, 0.112 * B], [0, 0.19 + i * 0.07, 0.118 * B], [0.04, 0.16 + i * 0.07, 0.112 * B]], 0.003, { seg: 6, radial: 4 }), beltLeather));
  }
  if (K.cuirass) {
    // Breastplate shell, waist and neck trim, a fauld lame, and rivets along the trim.
    const plate = K.cuirass === 'steel' ? steel : K.cuirass === 'leather' ? ML.get('leather', { color: c.vest, repeat: [4, 4] }) : brass;
    const shell = torsoPts.slice(1, 8).map(([r, y]) => [r * 1.09, y]);
    spine.add(mesh(lathe(shell, { seg: 18, zs: 0.7 }), plate));
    const trim = (y, r) => spine.add(mesh(new THREE.TorusGeometry(r, 0.008, 6, 28).rotateX(Math.PI / 2).scale(1, 1, 0.7), brass, 0, y, 0));
    trim(0.04 * H, 0.152 * B); trim(0.49 * H, 0.15 * B);
    spine.add(mesh(lathe([[0.16 * B, -0.07 * H], [0.152 * B, 0.03 * H]], { seg: 22, zs: 0.72 }), plate));
    // Central ridge (tapul).
    spine.add(mesh(tube([[0, 0.06 * H, 0.112 * B], [0, 0.25 * H, 0.13 * B], [0, 0.42 * H, 0.13 * B]], 0.006, { seg: 8, radial: 5 }), plate));
    const rivet = new THREE.OctahedronGeometry(0.006, 0);
    const rv = new THREE.InstancedMesh(rivet, brass, 20);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const top = i % 2;
      const R = top ? 0.152 * B : 0.154 * B;
      m4.makeTranslation(Math.sin(a) * R, top ? 0.49 * H : 0.04 * H, Math.cos(a) * R * 0.7 + 0.006);
      rv.setMatrixAt(i, m4);
    }
    rv.castShadow = true;
    spine.add(rv);
  }
  if (K.apron) {
    // Leather apron: a long bent panel hung from the chest, flaring at the hem.
    const ap = mesh(bentPlate(0.32 * B, 0.68 * H, 0.2 * B, { thick: 0.004, round: 0.03, bevel: 0.002, flare: 0.03 }), ML.get('leather', { color: 0x4a3524, repeat: [5, 7] }), 0, 0.12 * H, 0.0);
    spine.add(ap);
    spine.add(mesh(tube([[-0.07, 0.45 * H, 0.1], [0, 0.56 * H, 0.03], [0.07, 0.45 * H, 0.1]], 0.005, { seg: 10, radial: 4 }), beltLeather));
  }
  if (K.tunic || K.ragged) {
    // Back skirt of the tunic (front flaps ride on the hips).
    const back = mesh(bentPlate(0.3 * B, 0.3 * H, 0.15 * B, { thick: 0.003, round: 0.02, bevel: 0.002, flare: 0.05 }), shirt, 0, -0.14, 0);
    back.rotation.y = Math.PI;
    pelvis.add(back);
  }
  if (K.belt) {
    // Belt band (beveled profile lathe), a cast buckle frame, pouches with flaps.
    spine.add(mesh(lathe([[0.146 * B, -0.005], [0.152 * B, 0.004], [0.152 * B, 0.036], [0.146 * B, 0.045]], { seg: 16, zs: 0.72 }), beltLeather));
    const bs = new THREE.Shape(); bs.moveTo(-0.028, -0.022); bs.lineTo(0.028, -0.022); bs.lineTo(0.028, 0.022); bs.lineTo(-0.028, 0.022); bs.closePath();
    const hole = new THREE.Path(); hole.moveTo(-0.016, -0.012); hole.lineTo(0.016, -0.012); hole.lineTo(0.016, 0.012); hole.lineTo(-0.016, 0.012); hole.closePath();
    bs.holes.push(hole);
    spine.add(mesh(new THREE.ExtrudeGeometry(bs, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2 }), brass, 0, 0.02, 0.108 * B));
    for (let i = 0; i < (K.pouches || 0); i++) {
      const a = 0.9 + i * 0.6, R = 0.155 * B;
      const pouch = mesh(blob(0.04, { sx: 1, sy: 1.15, sz: 0.6, lump: 0.05, seed: i * 3 + 1 }), leather, Math.sin(a) * R, -0.03, Math.cos(a) * R * 0.72);
      pouch.rotation.y = a;
      spine.add(pouch);
      const flap = mesh(bentPlate(0.07, 0.04, 0.06, { thick: 0.002, bevel: 0.0015 }), beltLeather, Math.sin(a) * (R + 0.012), 0.005, Math.cos(a) * (R + 0.012) * 0.72);
      flap.rotation.y = a;
      spine.add(flap);
    }
  }

  const chest = new THREE.Group();
  chest.position.y = 0.46 * H;
  spine.add(chest);
  if (K.cloak) {
    // Cloak: vertex-weighted drape hung from the shoulders, folds growing toward the hem.
    const W = 0.56 * B, L = 1.05 * H;
    const g = new THREE.PlaneGeometry(W, L, 8, 12);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i);
      const t = (L / 2 - y) / L;                    // 0 at the collar, 1 at the hem
      const z = -0.1 * B - t * t * 0.16 - Math.sin(x * 26 + t * 3) * 0.018 * t - (1 - t) * (x * x) * 2.2;
      x *= 1 + t * 0.45;
      p.setXYZ(i, x, y - L / 2 + 0.07, z);
    }
    g.computeVertexNormals();
    chest.add(mesh(g, cloth2));
    chest.add(mesh(tube([[-0.16 * B, 0.07, -0.02], [0, 0.11, 0.09], [0.16 * B, 0.07, -0.02]], 0.012, { seg: 10, radial: 6 }), cloth2));
    chest.add(mesh(lathe([[0.012, -0.006], [0.02, 0], [0.012, 0.006]], { seg: 10 }).rotateX(Math.PI / 2), brass, 0, 0.1, 0.095));
  }

  // --- neck & head ---------------------------------------------------------------------------
  const neck = new THREE.Group();
  neck.position.y = 0.07 * H;
  chest.add(neck);
  neck.add(mesh(lathe([[0.058, -0.05], [0.05, 0.0], [0.047, 0.05], [0.05, 0.1]], { seg: 14, zs: 0.95 }), skin));
  const head = new THREE.Group();
  head.position.y = 0.15;
  neck.add(head);
  const headR = 0.112;
  const face = c.face || {};
  const sculpt = sculptHead(headR, { gaunt: c.gaunt || (K.ragged ? 0.9 : 0), brow: face.brow || 0, nose: face.nose || 0, jaw: face.jaw || 0, beardShadow: !!c.beard, female: !!c.female, hi: !!c.hiRes, morphs: !!c.morphs });
  const headMesh = mesh(sculpt.geo, skinVC);
  headMesh.userData.keep = true; // never merged (morph targets)
  head.add(headMesh);
  const faceRig = { head: headMesh, brows: [], browDz: 0 };
  if (c.morphs) {
    // Brows ride the brow-ridge morph: how far the ridge moves at the brow line per unit.
    const a = sculpt.at(0.3, 0.21, 0, { gaunt: 0, brow: 0, nose: 0, jaw: 0 }), b = sculpt.at(0.3, 0.21, 0, { gaunt: 0, brow: 1, nose: 0, jaw: 0 });
    faceRig.browDz = b.z - a.z;
  }
  // Ears: a C-shaped rim (partial torus) with a lobe.
  for (const side of [-1, 1]) {
    const ear = mesh(new THREE.TorusGeometry(0.02, 0.007, 6, 12, Math.PI * 1.4), skin, side * headR * 0.82, 0.0, -0.01);
    ear.rotation.set(0, side * Math.PI / 2, Math.PI * 0.8);
    head.add(ear);
    head.add(mesh(blob(0.008, { sy: 1.3 }), skin, side * headR * 0.83, -0.022, -0.005));
  }
  // Eyes, seated in the sockets: a wet eyeball barely proud of the socket, an iris with a pupil,
  // upper and lower lids in skin, a lash line, and brows laid along the brow ridge.
  const white = ML.get('skin', { color: 0xe6ddd0, roughnessScale: 0.3 });
  const irisMat = c.eyes ? new THREE.MeshBasicMaterial({ color: c.eyes }) : new THREE.MeshStandardMaterial({ color: c.irisColor ?? 0x4a3420, roughness: 0.2 });
  const pupilMat = c.eyes ? irisMat : new THREE.MeshBasicMaterial({ color: 0x050403 });
  const lashMat = new THREE.MeshStandardMaterial({ color: 0x140e0a, roughness: 0.9 });
  const ER = 0.0115;
  const lidGeoU = new THREE.SphereGeometry(ER * 1.08, 14, 6, 0, Math.PI * 2, 0, Math.PI * 0.34);
  const lidGeoL = new THREE.SphereGeometry(ER * 1.06, 14, 4, 0, Math.PI * 2, Math.PI * 0.76, Math.PI * 0.16);
  for (const side of [-1, 1]) {
    const e = sculpt.at(side * 0.31, 0.075, (c.hiRes ? 0.0055 : 0.0105) - ER); // ball front 5.5 mm proud (more on the coarser NPC cage)
    head.add(mesh(new THREE.SphereGeometry(ER, c.hiRes ? 16 : 10, c.hiRes ? 12 : 7), white, e.x, e.y, e.z));
    const ir = mesh(new THREE.CircleGeometry(ER * 0.5, 16), irisMat, e.x, e.y - 0.0005, e.z + ER * 0.97);
    head.add(ir);
    head.add(mesh(new THREE.CircleGeometry(ER * 0.22, 10), pupilMat, e.x, e.y - 0.0005, e.z + ER * 0.985));
    const up = mesh(lidGeoU, skin, e.x, e.y, e.z); up.rotation.x = 0.32; head.add(up);
    const lo = mesh(lidGeoL, skin, e.x, e.y, e.z); lo.rotation.x = -0.2; head.add(lo);
    // Lash line along the upper lid edge.
    const lash = [];
    for (let k = 0; k <= 6; k++) { const a = -1.25 + (k / 6) * 2.5; lash.push([e.x + Math.sin(a) * ER * 1.02, e.y + Math.cos(a) * ER * 0.42 + 0.0035, e.z + Math.cos(a) * ER * 0.88]); }
    head.add(mesh(tube(lash, c.female ? 0.0012 : 0.0008, { seg: 8, radial: 3 }), lashMat));
    // Brow: thicker at the inner end, following the ridge.
    const bw = c.female ? 0.0016 : 0.0023;
    const bp = [[0.13, 0.185], [0.24, 0.21], [0.36, 0.21], [0.47, 0.18]].map(([nx, ny]) => { const q = sculpt.at(side * nx, ny, 0.0015); return [q.x, q.y, q.z]; });
    const browGroup = new THREE.Group();
    browGroup.add(mesh(tube(bp, bw, { seg: 10, radial: 4 }), hairMat));
    browGroup.add(mesh(tube(bp.slice(0, 2), bw * 1.35, { seg: 4, radial: 4 }), hairMat));
    head.add(browGroup);
    faceRig.brows.push(browGroup);
  }
  // Jaw (moves for speech) carries the lower lip and the beard.
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.045, 0.02);
  head.add(jaw);
  {
    // Lower lip rides the jaw (lip sync): a soft lens just over the sculpted lip.
    const lc = new THREE.Color(c.skin).multiply(new THREE.Color(c.female ? 0xe0a8a0 : 0xd8aca4));
    const pts = [-0.2, -0.1, 0, 0.1, 0.2].map((nx) => { const q = sculpt.at(nx, -0.405 - Math.abs(nx) * 0.15, 0.0005); return [q.x, q.y - jaw.position.y, q.z - jaw.position.z]; });
    jaw.add(mesh(tube(pts, c.female ? 0.0032 : 0.0026, { seg: 10, radial: 6 }), ML.get('skin', { color: lc.getHex() })));
  }
  if (c.beard) {
    const beard = mesh(hairShell(headR * 1.0, { thetaStart: Math.PI * 0.66, thetaLength: Math.PI * 0.3, phiStart: Math.PI / 2 - 1.2, phiLength: 2.4, tuft: 0.35, seed: 5, sx: 0.84, sy: 1.2, sz: 1.06, long: K.ragged ? 0.03 : 0.015 }), hairMat, 0, 0.045, -0.012);
    jaw.add(beard);
    head.add(mesh(tube([[-0.03, -0.036, headR * 0.9], [-0.012, -0.03, headR * 0.98], [0.012, -0.03, headR * 0.98], [0.03, -0.036, headR * 0.9]], 0.0055, { seg: 8, radial: 5 }), hairMat));
  }
  // A cloth scarf pulled over the lower face (bandits).
  if (K.mask) {
    const scarf = mesh(hairShell(headR * 1.08, { thetaStart: Math.PI * 0.55, thetaLength: Math.PI * 0.35, phiStart: Math.PI / 2 - 1.5, phiLength: 3.0, tuft: 0.05, seed: 7, sx: 0.88, sy: 1.15, sz: 1.06 }), cloth2 || ML.get('wool', { color: c.scarf ?? 0x4a2a22, repeat: [3, 3], side: THREE.DoubleSide }), 0, 0.01, 0);
    head.add(scarf);
  }
  // Hair (unless the headgear covers it).
  const style = c.hairStyle || K.hair || (c.female ? 'long' : 'short');
  if (style !== 'bald' && K.headgear !== 'greathelm') {
    // Two shells (3d-model-sculptor): a crown cap that stops at a real hairline, and a back/side
    // drape with an open face window (front = +Z = phi PI/2), so hair never masks the face.
    const long = style === 'long';
    const crown = mesh(hairShell(headR * 1.05, { thetaLength: Math.PI * 0.37, tuft: 0.14, seed: 9, hi: !!c.hiRes }), hairMat, 0, 0.012, -0.008);
    crown.rotation.x = -0.16;
    head.add(crown);
    const win = long ? 1.05 : 0.95;
    const drape = mesh(hairShell(headR * 1.04, {
      thetaStart: Math.PI * 0.2, thetaLength: Math.PI * (long ? 0.56 : 0.36), phiStart: Math.PI / 2 + win, phiLength: Math.PI * 2 - win * 2,
      tuft: 0.16, seed: 11, long: long ? 0.13 : 0, hi: !!c.hiRes,
    }), hairMat, 0, 0.012, -0.014);
    drape.rotation.x = -0.12;
    head.add(drape);
    if (style === 'bun') head.add(mesh(blob(0.045, { lump: 0.15, seed: 4 }), hairMat, 0, 0.07, -0.11));
  }
  // Headgear.
  if (K.headgear === 'cap' || (c.cap && !K.headgear)) {
    const capMat = ML.get('wool', { color: c.capColor, repeat: [3, 3] });
    head.add(mesh(lathe([[headR * 0.98, 0.05], [headR * 1.0, 0.075], [headR * 0.92, 0.12], [headR * 0.65, 0.15], [0.002, 0.158]], { seg: 16, zs: 1.08 }), capMat));
    const brim = mesh(bentPlate(0.12, 0.05, headR * 1.02, { thick: 0.004 }), capMat, 0, 0.055, 0);
    brim.rotation.x = -1.35;
    head.add(brim);
    head.add(mesh(lathe([[0.012, -0.015], [0.016, 0], [0.012, 0.02], [0.006, 0.026]], { seg: 10 }), brass, 0, 0.1, headR * 0.98));
  } else if (K.headgear === 'hood') {
    const hood = mesh(hairShell(headR * 1.28, { thetaLength: Math.PI * 0.72, phiStart: Math.PI * 0.85, phiLength: Math.PI * 1.3, tuft: 0.04, seed: 2, sx: 0.95, sy: 1.05, sz: 1.08 }), cloth2 || ML.get('wool', { color: 0x3a3a34, repeat: [3, 3], side: THREE.DoubleSide }), 0, 0.02, -0.02);
    hood.material.side = THREE.DoubleSide;
    head.add(hood);
  } else if (K.headgear === 'helm' || K.headgear === 'greathelm') {
    const great = K.headgear === 'greathelm';
    const pts = great
      ? [[headR * 1.12, -0.13], [headR * 1.16, -0.02], [headR * 1.14, 0.06], [headR * 0.95, 0.12], [headR * 0.55, 0.155], [0.004, 0.165]]
      : [[headR * 1.1, 0.0], [headR * 1.12, 0.05], [headR * 0.95, 0.11], [headR * 0.55, 0.145], [0.004, 0.155]];
    head.add(mesh(lathe(pts, { seg: 22, zs: 1.08 }), steel));
    head.add(mesh(new THREE.TorusGeometry(headR * 1.12, 0.007, 6, 28).rotateX(Math.PI / 2).scale(1, 1, 1.08), brass, 0, great ? -0.02 : 0.003, 0));
    if (great) {
      // Eye slit (dark, faintly lit) and breaths.
      head.add(mesh(bentPlate(0.13, 0.012, headR * 1.17, { thick: 0.002, round: 0.004, bevel: 0.001 }), new THREE.MeshBasicMaterial({ color: c.eyes || 0x0a0a0a }), 0, 0.02, 0));
      for (let i = 0; i < 5; i++) head.add(mesh(new THREE.CircleGeometry(0.004, 6), new THREE.MeshBasicMaterial({ color: 0x050505 }), 0.02 + (i % 3) * 0.01, -0.06 - Math.floor(i / 3) * 0.012, headR * 1.165));
    } else {
      // Nasal guard.
      const ns = new THREE.Shape(); ns.moveTo(-0.008, 0); ns.lineTo(0.008, 0); ns.lineTo(0.006, -0.06); ns.lineTo(-0.006, -0.06); ns.closePath();
      head.add(mesh(new THREE.ExtrudeGeometry(ns, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2 }), steel, 0, 0.05, headR * 1.13));
    }
  }

  // --- arms ---------------------------------------------------------------------------------
  const arms = [];
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.19 * B, 0.0, 0);
    chest.add(shoulder);
    // Upper arm: deltoid cap and bicep in one lathe, overlapping the shoulder and the elbow.
    const sleeveMat = K.sleeves === 'rolled' ? shirt : shirt;
    shoulder.add(mesh(limbGeo(0.29 * H, [[0.004, -0.24], [0.036 * B, -0.21], [0.054 * B, -0.15], [0.065 * B, -0.07], [0.068 * B, 0.04], [0.062 * B, 0.3], [0.05 * B, 0.82], [0.047 * B, 1.06]], { zs: 0.92 }), sleeveMat));
    shoulder.rotation.z = side * 0.08; // arms hang just clear of the body
    if (K.pauldrons) {
      // Layered lames: each a beveled plate bent around the shoulder, overlapping downward.
      for (let l = 0; l < K.pauldrons; l++) {
        const pl = mesh(bentPlate(0.16 * B - l * 0.015, 0.07, 0.075 * B + l * 0.006, { thick: 0.005, flare: 0.02 }), armourMat, 0, 0.02 - l * 0.045, 0);
        pl.rotation.set(0, side * Math.PI / 2, side * -0.25);
        shoulder.add(pl);
      }
      const cap = mesh(lathe([[0.085 * B, -0.01], [0.08 * B, 0.03], [0.05 * B, 0.06], [0.002, 0.07]], { seg: 16 }), armourMat, 0, 0.0, 0);
      shoulder.add(cap);
    }
    const elbow = new THREE.Group();
    elbow.position.y = -0.29 * H;
    elbow.rotation.x = -0.14;      // relaxed elbow
    shoulder.add(elbow);
    const bare = K.sleeves === 'rolled' || K.sleeves === 'ragged';
    if (bare) elbow.add(mesh(new THREE.TorusGeometry(0.05 * B, 0.014, 6, 16).rotateX(Math.PI / 2), shirt, 0, -0.02, 0));
    elbow.add(mesh(limbGeo(0.26 * H, [[0.046 * B, -0.03], [0.05 * B, 0.18], [0.042 * B, 0.55], [0.032 * B, 0.92], [0.03 * B, 1.02]], { zs: 0.88 }), bare ? skin : shirt));
    if (K.bracers) {
      elbow.add(mesh(lathe([[0.034 * B, -0.24 * H], [0.04 * B, -0.17 * H], [0.047 * B, -0.08 * H]], { seg: 14, zs: 0.9 }), K.cuirass ? armourMat : leather));
    }
    const wrist = new THREE.Group();
    wrist.position.y = -0.26 * H;
    elbow.add(wrist);
    // Hand: shaped palm, two-segment fingers on knuckle pivots, a thumb.
    const palm = blob(0.034, { sx: 1.25, sy: 1.45, sz: 0.58, lump: 0.02, seed: side + 5 });
    const hm = handMat || skin;
    wrist.add(mesh(palm, hm, 0, -0.045, 0.004));
    for (let f = 0; f < 4; f++) {
      const knuckle = new THREE.Group();
      knuckle.position.set((f - 1.5) * 0.017, -0.088 + Math.abs(f - 1.5) * 0.004, 0.006);
      knuckle.rotation.x = 0.35;
      wrist.add(knuckle);
      const len = 0.03 - Math.abs(f - 1.2) * 0.003;
      knuckle.add(mesh(limbGeo(len, [[0.0085, 0], [0.008, 0.5], [0.0072, 1.05]], { seg: 4 }), hm));
      const mid = new THREE.Group();
      mid.position.y = -len;
      mid.rotation.x = 0.45;
      knuckle.add(mid);
      mid.add(mesh(limbGeo(len * 0.85, [[0.0072, 0], [0.0062, 0.8], [0.004, 1]], { seg: 4 }), hm));
    }
    const thumb = new THREE.Group();
    thumb.position.set(side * -0.032, -0.04, 0.018);
    thumb.rotation.set(0.5, 0, side * 0.75);
    wrist.add(thumb);
    thumb.add(mesh(limbGeo(0.03, [[0.011, 0], [0.009, 0.6], [0.0075, 1]], { seg: 4 }), hm));
    const tt = new THREE.Group(); tt.position.y = -0.03; tt.rotation.x = 0.3; thumb.add(tt);
    tt.add(mesh(limbGeo(0.024, [[0.0075, 0], [0.006, 0.8], [0.004, 1]], { seg: 4 }), hm));
    mergeByMaterial(elbow); mergeByMaterial(shoulder);
    arms.push({ shoulder, elbow, hand: wrist });
  }

  mergeByMaterial(spine); mergeByMaterial(chest); mergeByMaterial(head); mergeByMaterial(pelvis);
  root.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  // character-creator skill: standard bone names and named attachment sockets.
  pelvis.name = 'pelvis'; spine.name = 'spine'; chest.name = 'chest'; neck.name = 'neck'; head.name = 'head';
  arms.forEach((a, i) => { const s = i === 0 ? 'R' : 'L'; a.shoulder.name = `upperArm_${s}`; a.elbow.name = `forearm_${s}`; a.hand.name = `hand_${s}`; });
  legs.forEach((l, i) => { const s = i === 0 ? 'R' : 'L'; l.hip.name = `thigh_${s}`; l.knee.name = `shin_${s}`; l.ankle.name = `foot_${s}`; });
  const socket = (name, parent, x, y, z) => { const o = new THREE.Object3D(); o.name = name; o.position.set(x, y, z); parent.add(o); return o; };
  const sockets = {
    hand_R: socket('socket_hand_R', arms[0].hand, 0, -0.085, 0.015),   // arms[0] is the figure's right (it faces +Z)
    hand_L: socket('socket_hand_L', arms[1].hand, 0, -0.08, 0.01),
    head: socket('socket_head', head, 0, 0.14, 0),
    back: socket('socket_back', chest, 0, 0.0, -0.16 * B),
    chest: socket('socket_chest', chest, 0, 0.0, 0.14 * B),
  };
  return { root, pelvis, spine, chest, neck, head, jaw, arms, legs, sockets, faceRig, materials: { skin, skinVC, shirt, trousers, hair: hairMat, leather, boots: bootLeather } };
}

/** Sit the figure down on a seat of the given height (figure origin = floor). */
export function poseSeated(fig, seatHeight = 0.42) {
  fig.pelvis.position.y = seatHeight + 0.06;
  fig.spine.rotation.x = 0.12;
  fig.neck.rotation.x = 0.1;
  for (const leg of fig.legs) {
    leg.hip.rotation.x = -Math.PI / 2 + 0.08;
    leg.knee.rotation.x = Math.PI / 2 - 0.05;
  }
  for (const [i, arm] of fig.arms.entries()) {
    const side = i === 0 ? -1 : 1;
    arm.shoulder.rotation.set(-0.55, 0, side * 0.1);
    arm.elbow.rotation.set(-0.9, 0, 0);
  }
}

/** Triangle count of a built character (budget check: < 8000). */
export function triangleCount(root) {
  let n = 0;
  root.traverse((m) => {
    if (!m.isMesh) return;
    const g = m.geometry;
    const tris = (g.index ? g.index.count : g.attributes.position.count) / 3;
    n += m.isInstancedMesh ? tris * m.count : tris;
  });
  return Math.round(n);
}
