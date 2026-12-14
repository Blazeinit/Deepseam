// Deepseam — procedural swords (3d-sword-modeling skill).
//
// Convention for every sword: the root Group's origin is the centre of the grip
// (where the hand closes), the blade points along +Y, 1 unit = 1 m.
// Named parts: blade, fuller, guard, grip, pommel; sockets: socket_base, socket_tip.
// The blade is a faceted lenticular cross-section (6 vertices per ring) lofted
// through base -> mid -> taperStart -> tip rings, non-indexed so normals stay
// crisp along the bevels. Geometry and materials are cached per archetype so world
// loot and the equipped view-model share GPU buffers. ~400-700 triangles each.

import * as THREE from 'three';
import { textureLibrary } from './ProceduralTextures.js';
import { makeSword as factorySword } from './items/ItemMeshFactory.js';

export const SWORD_TYPES = {
  // Pitted night-shift shortsword: 0.70 m overall.
  shortblade: { bladeLength: 0.5, bladeWidth: 0.05, thickness: 0.009, taperRatio: 0.55, curveAmount: 0, guardWidth: 0.12, gripLength: 0.12, fullerDepth: 0.4, steel: 'rusted', fittings: 'iron', pommel: 'wheel' },
  // Watch saber: 0.98 m, gently curved, brass fittings.
  // Duskhold longsword: straight, broad, iron fittings.
  longsword: { bladeLength: 0.86, bladeWidth: 0.05, thickness: 0.008, taperRatio: 0.62, curveAmount: 0, guardWidth: 0.2, gripLength: 0.16, fullerDepth: 0.7, steel: 'bright', fittings: 'iron', pommel: 'wheel' },
  saber: { bladeLength: 0.78, bladeWidth: 0.038, thickness: 0.007, taperRatio: 0.7, curveAmount: 0.06, guardWidth: 0.15, gripLength: 0.13, fullerDepth: 0.6, steel: 'bright', fittings: 'brass', pommel: 'teardrop' },
};

const MATS = {
  bright: () => new THREE.MeshStandardMaterial({ color: 0xc9cdd3, metalness: 0.92, roughness: 0.26 }),
  rusted: () => { const m = textureLibrary().rustIron.clone(); m.color.setHex(0xc8a088); return m; }, // pitted
  edge: () => new THREE.MeshStandardMaterial({ color: 0xe6e9ee, metalness: 0.95, roughness: 0.15 }),
  fuller: () => new THREE.MeshStandardMaterial({ color: 0x5a5e66, metalness: 0.9, roughness: 0.35 }),
  brass: () => textureLibrary().brassHammered,
  iron: () => textureLibrary().iron,
  leather: () => new THREE.MeshStandardMaterial({ color: 0x3e2818, metalness: 0, roughness: 0.82 }),
  wire: () => new THREE.MeshStandardMaterial({ color: 0x8a6a3a, metalness: 0.8, roughness: 0.4 }),
};
const matCache = new Map();
const mat = (k) => { if (!matCache.has(k)) matCache.set(k, MATS[k]()); return matCache.get(k); };
const geoCache = new Map();

/** Lofted 6-vertex lenticular blade. Rings: [y, halfWidth, halfThickness, curveOffsetX]. */
export function bladeGeometry(p) {
  const L = p.bladeLength, W = p.bladeWidth / 2, T = p.thickness / 2;
  const curve = (t) => p.curveAmount * t * t;
  const rings = [
    [0, W * 1.05, T, 0],
    [L * 0.45, W, T, curve(0.45)],
    [L * p.taperRatio + (1 - p.taperRatio) * L * 0.5, W * 0.85, T * 0.9, curve(0.75)],
    [L * 0.93, W * 0.35, T * 0.6, curve(0.93)],
    [L, 0.0005, 0.0005, curve(1)],
  ];
  // Cross-section: edgeL, frontL, frontR, edgeR, backR, backL (front/back ridges are flats
  // a quarter-width from the centre line, giving bevelled edges that catch light).
  const ring = ([y, w, t, cx]) => [
    [cx - w, y, 0], [cx - w * 0.28, y, t], [cx + w * 0.28, y, t],
    [cx + w, y, 0], [cx + w * 0.28, y, -t], [cx - w * 0.28, y, -t],
  ];
  const pos = [];
  const quad = (a, b, c, d) => { pos.push(...a, ...b, ...c, ...a, ...c, ...d); };
  for (let r = 0; r < rings.length - 1; r++) {
    const A = ring(rings[r]), B = ring(rings[r + 1]);
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6;
      quad(A[i], A[j], B[j], B[i]);
    }
  }
  // Cap the base.
  const base = ring(rings[0]);
  for (let i = 1; i < 5; i++) pos.push(...base[0], ...base[i + 1], ...base[i]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  // Planar UVs (x across, y along) so hammered/pitted maps sit on the steel.
  const uv = [];
  for (let i = 0; i < pos.length; i += 3) uv.push(pos[i] / (W * 6) + 0.5, pos[i + 1] / (L * 0.5));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals(); // non-indexed: faceted, crisp bevels
  return g;
}

function cached(key, make) {
  if (!geoCache.has(key)) geoCache.set(key, make());
  return geoCache.get(key);
}

/** Build a sword (grip-centred, blade +Y): the sculpted version lives in items/ItemMeshFactory.js. */
export function makeSword(type = 'saber') { return factorySword(type); }

/** The original lighter-weight sword (kept for reference / low-detail use). */
export function makeSwordSimple(type = 'saber') {
  const p = SWORD_TYPES[type];
  const root = new THREE.Group();
  root.name = `sword_${type}`;
  const gripHalf = p.gripLength / 2;
  const guardY = gripHalf + 0.012;

  const blade = new THREE.Mesh(cached(`${type}:blade`, () => bladeGeometry(p)), mat(p.steel));
  blade.name = 'blade';
  blade.position.y = guardY + 0.012;
  const fuller = new THREE.Mesh(cached(`${type}:fuller`, () => new THREE.BoxGeometry(p.bladeWidth * 0.18, p.bladeLength * p.fullerDepth, p.thickness * 1.02)), mat('fuller'));
  fuller.name = 'fuller';
  fuller.position.set(p.curveAmount * 0.12, guardY + 0.03 + (p.bladeLength * p.fullerDepth) / 2, 0);

  // Guard: a flared bar, slightly swept toward the blade.
  const guardGeo = cached(`${type}:guard`, () => {
    const s = new THREE.Shape();
    const w = p.guardWidth / 2;
    s.moveTo(-w, 0.004); s.quadraticCurveTo(0, -0.012, w, 0.004); s.lineTo(w, 0.02); s.quadraticCurveTo(0, 0.008, -w, 0.02); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1 });
    g.translate(0, 0, -0.011);
    return g;
  });
  const guard = new THREE.Mesh(guardGeo, mat(p.fittings));
  guard.name = 'guard';
  guard.position.y = gripHalf;

  // Grip: oval leather with wire rings.
  const grip = new THREE.Group();
  grip.name = 'grip';
  const gripCore = new THREE.Mesh(cached(`${type}:grip`, () => new THREE.CylinderGeometry(0.0145, 0.016, p.gripLength, 10)), mat('leather'));
  gripCore.scale.set(1, 1, 0.75);
  grip.add(gripCore);
  const ringGeo = cached('gripRing', () => new THREE.TorusGeometry(0.0155, 0.0022, 4, 12).rotateX(Math.PI / 2));
  for (let i = 0; i < 5; i++) {
    const r = new THREE.Mesh(ringGeo, mat('wire'));
    r.position.y = -gripHalf + 0.015 + i * (p.gripLength - 0.03) / 4;
    r.scale.set(1, 1, 0.75);
    grip.add(r);
  }

  const pommelGeo = cached(`pommel:${p.pommel}`, () => (p.pommel === 'wheel'
    ? new THREE.CylinderGeometry(0.024, 0.024, 0.016, 12).rotateX(Math.PI / 2)
    : new THREE.SphereGeometry(0.02, 10, 8).scale(1, 1.35, 1)));
  const pommel = new THREE.Mesh(pommelGeo, mat(p.fittings));
  pommel.name = 'pommel';
  pommel.position.y = -gripHalf - 0.016;

  const socketBase = new THREE.Object3D();
  socketBase.name = 'socket_base';
  socketBase.position.y = guardY + 0.03;
  const socketTip = new THREE.Object3D();
  socketTip.name = 'socket_tip';
  socketTip.position.set(p.curveAmount, guardY + p.bladeLength, 0);

  root.add(blade, fuller, guard, grip, pommel, socketBase, socketTip);
  root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  root.userData.length = p.gripLength + p.bladeLength + 0.04;
  return root;
}

/** Same sword lying flat on the ground (long axis along X), for world loot and icons. */
export function makeSwordProp(type) {
  const g = new THREE.Group();
  const s = makeSword(type);
  s.rotation.z = -Math.PI / 2;      // +Y blade -> +X
  s.rotation.y = 0.0;
  s.rotation.x = Math.PI / 2;       // flat side down
  g.add(s);
  return g;
}
