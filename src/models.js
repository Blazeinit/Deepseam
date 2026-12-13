// Deepseam — procedural item models. One builder per model key (data/items.js).
// Each returns a Group centred on its origin, ~real-world size (metres), resting
// flat (long axis along X) so it can lie on the ground as a physics prop.

import * as THREE from 'three';
import { makeSwordProp } from './swords.js';

const M = {
  iron: new THREE.MeshStandardMaterial({ color: 0x8a8d92, metalness: 0.85, roughness: 0.32 }),
  rust: new THREE.MeshStandardMaterial({ color: 0x7a4a2c, metalness: 0.55, roughness: 0.7 }),
  steel: new THREE.MeshStandardMaterial({ color: 0xc8ccd2, metalness: 0.95, roughness: 0.18 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xb8904a, metalness: 0.9, roughness: 0.3 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x6a4428, roughness: 0.8 }),
  leather: new THREE.MeshStandardMaterial({ color: 0x4a3020, roughness: 0.75 }),
  grey: new THREE.MeshStandardMaterial({ color: 0x4a4e56, roughness: 0.8 }),
  linen: new THREE.MeshStandardMaterial({ color: 0xded4bc, roughness: 1 }),
  glass: new THREE.MeshStandardMaterial({ color: 0xcfe0dc, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.45 }),
  yellow: new THREE.MeshStandardMaterial({ color: 0xd8d040, emissive: 0x9aa010, emissiveIntensity: 0.9, roughness: 0.2 }),
  sulfur: new THREE.MeshStandardMaterial({ color: 0xe8d040, roughness: 0.9, emissive: 0x302800 }),
  brine: new THREE.MeshStandardMaterial({ color: 0xa8c8c0, roughness: 0.1, transparent: true, opacity: 0.8 }),
  cork: new THREE.MeshStandardMaterial({ color: 0x9a7a52, roughness: 1 }),
  meat: new THREE.MeshStandardMaterial({ color: 0x5e3418, roughness: 0.75 }),
  bone: new THREE.MeshStandardMaterial({ color: 0xe8dcc4, roughness: 0.6 }),
  tin: new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.8, roughness: 0.4 }),
  paper: new THREE.MeshStandardMaterial({ color: 0xc8b890, roughness: 1 }),
};

const mesh = (geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  return m;
};

/** A blade lying along +X: grip at -X, tip at +X. */
function blade({ len = 0.5, width = 0.045, curve = 0, mat = M.steel, guard = M.iron, grip = M.leather, pommel = M.brass }) {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(0, -width / 2);
  shape.quadraticCurveTo(len * 0.6, -width / 2 + curve, len, curve * 1.4);
  shape.lineTo(len * 0.92, width / 2 + curve * 0.9);
  shape.quadraticCurveTo(len * 0.5, width / 2 + curve * 0.6, 0, width / 2);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.004, bevelSegments: 1 });
  geo.translate(0, 0, -0.003);
  g.add(mesh(geo, mat, 0.02, 0, 0, Math.PI / 2, 0, 0));
  g.add(mesh(new THREE.BoxGeometry(0.03, 0.025, 0.14), guard, 0.01, 0, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.13, 8).rotateZ(Math.PI / 2), grip, -0.065, 0, 0));
  g.add(mesh(new THREE.SphereGeometry(0.022, 8, 6), pommel, -0.135, 0, 0));
  return g;
}

export const MODELS = {
  // Swords come from the parametric sword factory (swords.js); flat on the ground here.
  shortblade: () => makeSwordProp('shortblade'),
  saber: () => makeSwordProp('saber'),
  pick() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.8, 8).rotateZ(Math.PI / 2), M.wood, 0, 0, 0));
    const head = new THREE.Group();
    head.position.x = 0.36;
    for (const s of [-1, 1]) head.add(mesh(new THREE.ConeGeometry(0.03, 0.28, 6), M.iron, 0, 0, s * 0.13, s * Math.PI / 2, 0, 0));
    head.add(mesh(new THREE.BoxGeometry(0.07, 0.06, 0.07), M.iron));
    g.add(head);
    return g;
  },
  gloves() {
    const g = new THREE.Group();
    for (const s of [-1, 1]) {
      g.add(mesh(new THREE.BoxGeometry(0.17, 0.04, 0.1), M.leather, 0, 0, s * 0.07));
      for (let f = 0; f < 4; f++) g.add(mesh(new THREE.CapsuleGeometry(0.011, 0.05, 3, 6).rotateZ(Math.PI / 2), M.leather, 0.115, 0, s * 0.07 + (f - 1.5) * 0.022));
      g.add(mesh(new THREE.BoxGeometry(0.03, 0.045, 0.11), new THREE.MeshStandardMaterial({ color: 0x1a1410, roughness: 1 }), 0.09, 0.002, s * 0.07));
    }
    return g;
  },
  jerkin() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.BoxGeometry(0.5, 0.06, 0.42), M.grey));
    for (const s of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(0.16, 0.05, 0.15), M.grey, 0.18, 0.005, s * 0.26));
    g.add(mesh(new THREE.BoxGeometry(0.5, 0.065, 0.04), M.leather, 0, 0.003, 0));
    for (let i = 0; i < 4; i++) g.add(mesh(new THREE.SphereGeometry(0.012, 6, 4), M.brass, -0.18 + i * 0.12, 0.04, 0.03));
    return g;
  },
  meat() {
    const g = new THREE.Group();
    const lump = mesh(new THREE.SphereGeometry(1, 10, 8), M.meat);
    lump.scale.set(0.16, 0.075, 0.11);
    g.add(lump, mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.2, 6).rotateZ(Math.PI / 2), M.bone, 0.14, 0.01, 0));
    return g;
  },
  ration() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.09, 16), M.tin, 0, 0, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.071, 0.071, 0.05, 16), new THREE.MeshStandardMaterial({ color: 0x7a2a1a, roughness: 0.8 }), 0, 0, 0));
    return g;
  },
  bandage() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 14).rotateX(Math.PI / 2), M.linen));
    g.add(mesh(new THREE.BoxGeometry(0.1, 0.004, 0.07), M.linen, 0.07, -0.045, 0));
    return g;
  },
  water() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.2, 12).rotateZ(Math.PI / 2), M.glass));
    g.add(mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.15, 12).rotateZ(Math.PI / 2), M.brine, -0.01, 0, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.05, 8).rotateZ(Math.PI / 2), M.cork, 0.12, 0, 0));
    return g;
  },
  lockpick() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.14, 5).rotateZ(Math.PI / 2), M.rust, 0.04, 0, 0));
    g.add(mesh(new THREE.TorusGeometry(0.02, 0.005, 5, 10), M.rust, -0.045, 0, 0, Math.PI / 2, 0, 0));
    g.add(mesh(new THREE.BoxGeometry(0.012, 0.003, 0.012), M.rust, 0.11, 0, 0.006));
    return g;
  },
  ledger() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.BoxGeometry(0.3, 0.06, 0.22), new THREE.MeshStandardMaterial({ color: 0x3a2412, roughness: 0.6 })));
    g.add(mesh(new THREE.BoxGeometry(0.285, 0.05, 0.205), M.paper, 0.01, 0, 0));
    g.add(mesh(new THREE.BoxGeometry(0.02, 0.062, 0.222), M.brass, -0.12, 0, 0));
    return g;
  },
  vitriol() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.SphereGeometry(0.07, 14, 10), M.glass, 0, 0, 0));
    g.add(mesh(new THREE.SphereGeometry(0.06, 12, 8), M.yellow, 0, -0.005, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.08, 8).rotateZ(Math.PI / 2), M.glass, 0.09, 0, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 8).rotateZ(Math.PI / 2), M.cork, 0.14, 0, 0));
    return g;
  },
  sulfur() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 12), new THREE.MeshStandardMaterial({ color: 0x8a6a3a, roughness: 0.9 })));
    g.add(mesh(new THREE.SphereGeometry(0.058, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), M.sulfur, 0, 0.04, 0));
    return g;
  },
  brine() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.18, 12), M.glass));
    g.add(mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.14, 12), M.brine, 0, -0.015, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.025, 12), M.cork, 0, 0.1, 0));
    return g;
  },
  key() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.TorusGeometry(0.03, 0.008, 6, 14), M.iron, -0.07, 0, 0, Math.PI / 2, 0, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.13, 6).rotateZ(Math.PI / 2), M.iron, 0.02, 0, 0));
    g.add(mesh(new THREE.BoxGeometry(0.02, 0.008, 0.035), M.iron, 0.075, 0, 0.012));
    return g;
  },
};

export function buildModel(key) {
  const b = MODELS[key];
  if (!b) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.BoxGeometry(0.15, 0.1, 0.15), M.grey));
    return g;
  }
  return b();
}
