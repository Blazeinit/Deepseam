// Deepseam — sculpted creature models (3d-model-sculptor + procedural-3d-models skills).
//
// buildBeetleModel(): the Skitterer / Cave Crawler / Brood Mother body. Same rig contract as the
// old beetle: { root, body, legs } with each leg a hip pivot (userData { side, phase }) that the
// AI swings around Y and lifts around Z; feet rest on y = 0 at scale 1.
//   abdomen   a lathe ellipsoid with segment grooves (tergites), flattened, on a pale underside
//   pronotum  a flared shield over the thorax with a front notch
//   head      a deformed capsule with emissive compound eyes, curved mandible tubes, palps,
//             beaded antennae
//   legs      coxa bead, femur and tibia as tapered tube segments, a hooked tarsal claw
// Glossy chitin (MaterialLibrary 'chitin') against a matte underside and dark legs: three tiers.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MaterialLibrary as ML } from '../graphics/MaterialLibrary.js';

const tube = (pts, r, seg = 8, radial = 5) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, radial, false);

/** Tapered tube: a lathe aligned from a to b. */
function taper(a, b, r0, r1, seg = 6) {
  const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b);
  const len = A.distanceTo(Bv);
  const g = new THREE.LatheGeometry([new THREE.Vector2(0.0005, 0), new THREE.Vector2(r0, 0.002), new THREE.Vector2((r0 + r1) / 2 * 1.08, len * 0.5), new THREE.Vector2(r1, len - 0.002), new THREE.Vector2(0.0005, len)], seg);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), Bv.clone().sub(A).normalize());
  g.applyQuaternion(q).translate(A.x, A.y, A.z);
  return g;
}

const mats = new Map();
function beetleMats(shell) {
  const k = shell;
  if (mats.has(k)) return mats.get(k);
  const m = {
    shell: ML.get('chitin', { color: shell, repeat: [2, 2] }),
    under: ML.get('chitin', { color: 0x8c9a86, repeat: [3, 3], roughnessScale: 1, metalness: 0.05 }),
    leg: ML.get('chitin', { color: 0x1c1712, repeat: [4, 4] }),
    eye: new THREE.MeshStandardMaterial({ color: 0x220a04, emissive: 0xff7a22, emissiveIntensity: 1.6, roughness: 0.2 }),
    pale: ML.get('chitin', { color: 0xb8c0aa, repeat: [2, 2] }),
  };
  mats.set(k, m);
  return m;
}

export function buildBeetleModel({ shell = 0x24302a } = {}) {
  const M = beetleMats(shell);
  const root = new THREE.Group();
  root.name = 'beetle';
  const body = new THREE.Group();
  root.add(body);

  // --- abdomen: grooved lathe ellipsoid, lying along -Z ----------------------------------------
  const prof = [];
  const L = 0.42;
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    let r = Math.sin(Math.PI * Math.pow(t, 0.85)) * 0.19;
    const groove = Math.abs(Math.sin(t * Math.PI * 5));
    r *= 0.95 + 0.05 * groove;
    prof.push(new THREE.Vector2(Math.max(0.002, r), t * L));
  }
  const abd = new THREE.LatheGeometry(prof, 18);
  abd.rotateX(-Math.PI / 2).translate(0, 0, 0.12).scale(0.95, 0.58, 1);
  // Flatten the underside so it sits low, and give it a faint keel.
  const p = abd.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < 0) p.setY(i, y * 0.55); else p.setY(i, y + Math.max(0, 0.02 - Math.abs(p.getX(i)) * 0.2)); }
  abd.computeVertexNormals();
  const abdomen = new THREE.Mesh(abd, M.shell);
  abdomen.position.set(0, 0.17, 0.0);
  body.add(abdomen);
  const belly = new THREE.Mesh(new THREE.LatheGeometry(prof.map((v) => new THREE.Vector2(v.x * 0.9, v.y)), 14, Math.PI * 0.6, Math.PI * 0.8).rotateX(-Math.PI / 2).translate(0, 0, 0.12).scale(0.95, 0.32, 1), M.under);
  belly.position.set(0, 0.16, 0);
  body.add(belly);
  // Elytra seam down the back.
  body.add(new THREE.Mesh(tube([[0, 0.29, 0.08], [0, 0.295, -0.08], [0, 0.26, -0.27]], 0.006, 8, 4), M.leg));

  // --- thorax shield (pronotum) with a notch, and the head ----------------------------------------
  const shield = new THREE.SphereGeometry(0.12, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.5);
  { const q = shield.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i); q.setXYZ(i, x * 1.25, y * 0.55, z * 0.85 - (z > 0.08 && Math.abs(x) < 0.04 ? 0.02 : 0)); } shield.computeVertexNormals(); }
  const pron = new THREE.Mesh(shield, M.shell);
  pron.position.set(0, 0.15, 0.17);
  body.add(pron);
  const headGeo = new THREE.SphereGeometry(0.07, 12, 8);
  { const q = headGeo.attributes.position; for (let i = 0; i < q.count; i++) q.setXYZ(i, q.getX(i) * 1.05, q.getY(i) * 0.75, q.getZ(i) * 1.1); headGeo.computeVertexNormals(); }
  const head = new THREE.Mesh(headGeo, M.shell);
  head.position.set(0, 0.13, 0.3);
  body.add(head);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6, 0, Math.PI), M.eye);
    eye.position.set(s * 0.055, 0.15, 0.32); eye.rotation.y = s * Math.PI / 2;
    body.add(eye);
    // Mandibles: curved tubes hooking inward; palps; beaded antennae.
    body.add(new THREE.Mesh(tube([[s * 0.03, 0.1, 0.35], [s * 0.05, 0.09, 0.4], [s * 0.02, 0.085, 0.45]], 0.008, 6, 5), M.pale));
    body.add(new THREE.Mesh(tube([[s * 0.025, 0.09, 0.34], [s * 0.04, 0.06, 0.38], [s * 0.03, 0.04, 0.4]], 0.004, 5, 4), M.leg));
    const ant = [[s * 0.035, 0.17, 0.35], [s * 0.08, 0.24, 0.42], [s * 0.13, 0.27, 0.52], [s * 0.15, 0.25, 0.6]];
    body.add(new THREE.Mesh(tube(ant, 0.0035, 10, 4), M.leg));
    for (let b = 1; b < 4; b++) { const bead = new THREE.Mesh(new THREE.SphereGeometry(0.006, 5, 4), M.leg); bead.position.set(...ant[b]); body.add(bead); }
  }

  // --- legs: hip pivots (swing on Y, lift on Z), femur + tibia + claw ---------------------------------
  const legs = [];
  for (let i = 0; i < 6; i++) {
    const side = i < 3 ? -1 : 1, row = i % 3;
    const hip = new THREE.Group();
    const hz = 0.18 - row * 0.13;
    hip.position.set(side * 0.1, 0.14, hz);
    const fan = (row - 1) * 0.35;                 // front legs reach forward, back legs back
    const kx = side * 0.13, ky = 0.07, kz = Math.sin(fan) * 0.06;
    const fx = side * 0.27, fy = -0.14, fz = Math.sin(fan) * 0.2;
    const geos = [
      taper([0, 0, 0], [kx, ky, kz], 0.018, 0.013, 6),
      taper([kx, ky, kz], [fx, fy + 0.02, fz], 0.012, 0.006, 6),
      tube([[fx, fy + 0.02, fz], [fx + side * 0.02, fy, fz + 0.01], [fx + side * 0.03, fy + 0.008, fz + 0.025]], 0.004, 4, 4),
    ];
    const knee = new THREE.SphereGeometry(0.014, 6, 5).translate(kx, ky, kz);
    const coxa = new THREE.SphereGeometry(0.022, 7, 5);
    const leg = new THREE.Mesh(mergeGeometries([...geos.map((g) => { g.deleteAttribute('uv'); return g; }), (knee.deleteAttribute('uv'), knee), (coxa.deleteAttribute('uv'), coxa)].map((g) => g.index ? g.toNonIndexed() : g), false), M.leg);
    hip.add(leg);
    hip.userData = { side, phase: (row % 2 === 0 ? 0 : Math.PI) + (side > 0 ? Math.PI : 0) };
    body.add(hip);
    legs.push(hip);
  }
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { root, body, legs };
}
