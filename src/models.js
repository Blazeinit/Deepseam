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

// --- the debt-labour tally card (front printed, back scrawled) ------------------------------
let tallyName = 'Ash';
export function setTallyName(name) { tallyName = name; }
function cardFace(draw) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 320;
  const x = c.getContext('2d');
  // Damp pasteboard: base, mottling, a water tide-mark, soft corners of grime.
  x.fillStyle = '#d9c9a0'; x.fillRect(0, 0, 512, 320);
  for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${90 + Math.random() * 40},${70 + Math.random() * 30},40,${Math.random() * 0.06})`; x.fillRect(Math.random() * 512, Math.random() * 320, 3 + Math.random() * 6, 2 + Math.random() * 4); }
  x.strokeStyle = 'rgba(110,80,40,0.35)'; x.lineWidth = 6;
  x.beginPath(); x.moveTo(0, 250); x.bezierCurveTo(140, 220, 260, 300, 512, 240); x.stroke();
  const g = x.createRadialGradient(256, 160, 120, 256, 160, 330); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(60,40,15,0.45)');
  x.fillStyle = g; x.fillRect(0, 0, 512, 320);
  draw(x);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function tallyFront(x) {
  x.fillStyle = '#3a2614'; x.textAlign = 'center';
  x.font = 'bold 22px Georgia, serif'; x.fillText('CROWN TRADE GUILD · DEEPSEAM WORKS', 256, 44);
  x.font = 'italic 18px Georgia, serif'; x.fillText('Debt-Labour Tally', 256, 70);
  x.fillRect(40, 84, 432, 2);
  x.textAlign = 'left'; x.font = '18px Georgia, serif';
  const rows = [['Nº', '0417'], ['Name', tallyName], ['Shift', 'Night · Lower Cisterns'], ['Crew', '4 (Hollis, foreman)'], ['Owed', '214 scrip']];
  rows.forEach(([k, v], i) => { x.fillStyle = '#5a4028'; x.fillText(k, 56, 118 + i * 34); x.fillStyle = '#1e140b'; x.font = 'italic 21px Georgia, serif'; x.fillText(v, 150, 118 + i * 34); x.font = '18px Georgia, serif'; });
  // Punched shifts and a thumbprint signature.
  for (let i = 0; i < 9; i++) { x.fillStyle = '#2a1c10'; x.beginPath(); x.arc(330 + (i % 3) * 34, 130 + Math.floor(i / 3) * 34, 7, 0, Math.PI * 2); x.fill(); }
  x.strokeStyle = 'rgba(120,40,30,0.55)'; x.lineWidth = 1.5;
  for (let r = 4; r < 26; r += 3) { x.beginPath(); x.ellipse(420, 270, r, r * 1.25, 0.3, 0.3, Math.PI * 2.1); x.stroke(); }
}
function tallyBack(x) {
  x.save(); x.translate(256, 160); x.rotate(-0.06);
  x.fillStyle = 'rgba(25,22,30,0.85)'; x.textAlign = 'center';
  x.font = 'bold 30px "Courier New", monospace'; x.fillText('CREW 4 → CULVERT 3', 0, -40);
  x.font = 'bold 24px "Courier New", monospace'; x.fillText('NIGHT OF THE 14th', 0, 0);
  x.fillText('KEEP THEM THERE.', 0, 40);
  x.font = 'italic bold 28px Georgia, serif'; x.fillText('— R.G.', 120, 92);
  x.restore();
}

export const MODELS = {
  tallycard() {
    const g = new THREE.Group();
    const edge = new THREE.MeshStandardMaterial({ color: 0xbfae86, roughness: 1 });
    const front = new THREE.MeshStandardMaterial({ map: cardFace(tallyFront), roughness: 0.95 });
    const back = new THREE.MeshStandardMaterial({ map: cardFace(tallyBack), roughness: 0.95 });
    // Box faces: +x, -x, +y, -y, +z, -z. Stand it up so the front faces +Z.
    const card = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.0025), [edge, edge, edge, edge, front, back]);
    card.castShadow = true;
    g.add(card);
    return g;
  },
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
  longsword: () => makeSwordProp('longsword'),
  potion_red: () => potion(0xb02020),
  potion_blue: () => potion(0x2a6ad8),
  potion_green: () => potion(0x5a9a2a),
  glowcap() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.07, 6), new THREE.MeshStandardMaterial({ color: 0xbfd8cf, roughness: 0.6 }), 0, 0.035, 0));
    g.add(mesh(new THREE.SphereGeometry(0.045, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.55, 1), new THREE.MeshStandardMaterial({ color: 0x2fe0c0, emissive: 0x2af5d5, emissiveIntensity: 1.6 }), 0, 0.068, 0));
    return g;
  },
  shard() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.OctahedronGeometry(0.05, 0).scale(0.6, 1.8, 0.6), new THREE.MeshStandardMaterial({ color: 0x7ff3ff, emissive: 0x2bd8ff, emissiveIntensity: 1.2, roughness: 0.15, transparent: true, opacity: 0.9 })));
    return g;
  },
  ore: () => oreChunk(0x7a4030, 0x9a5a3a),
  ore_silver: () => oreChunk(0x50545a, 0xdfe6ee),
  ring() {
    const g = new THREE.Group();
    const gold = new THREE.MeshStandardMaterial({ color: 0xd8a83a, metalness: 1, roughness: 0.22 });
    g.add(mesh(new THREE.TorusGeometry(0.022, 0.006, 8, 18), gold, 0, 0, 0, Math.PI / 2, 0, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.008, 10), gold, 0, 0.004, 0.024, Math.PI / 2, 0, 0));
    return g;
  },
  candlestick() {
    const g = new THREE.Group();
    const silver = new THREE.MeshStandardMaterial({ color: 0xd6dbe2, metalness: 1, roughness: 0.2 });
    const prof = [[0.05, 0], [0.05, 0.01], [0.015, 0.03], [0.012, 0.18], [0.03, 0.2], [0.03, 0.215]].map(([a, b]) => new THREE.Vector2(a, b));
    g.add(mesh(new THREE.LatheGeometry(prof, 14), silver, 0, -0.1, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.06, 8), new THREE.MeshStandardMaterial({ color: 0xeee6d0, roughness: 0.8 }), 0, 0.14, 0));
    return g;
  },
  chitin() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.SphereGeometry(0.16, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2.4).scale(1.2, 0.5, 0.9), new THREE.MeshStandardMaterial({ color: 0x2a3a22, roughness: 0.3, metalness: 0.4 })));
    return g;
  },
  tooth() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.ConeGeometry(0.04, 0.32, 10).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe8e4d6, roughness: 0.3, transparent: true, opacity: 0.85 })));
    return g;
  },
  lantern() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.16, 6), new THREE.MeshStandardMaterial({ color: 0x9ad8ff, emissive: 0x58b8ff, emissiveIntensity: 2, transparent: true, opacity: 0.7 })));
    g.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 6), M.iron, 0, 0.09, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 6), M.iron, 0, -0.09, 0));
    g.add(mesh(new THREE.TorusGeometry(0.04, 0.006, 6, 12, Math.PI), M.iron, 0, 0.11, 0));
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

function potion(color) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.SphereGeometry(0.06, 14, 10), M.glass));
  g.add(mesh(new THREE.SphereGeometry(0.052, 12, 8), new THREE.MeshStandardMaterial({ color, roughness: 0.1, emissive: color, emissiveIntensity: 0.35 }), 0, -0.006, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.017, 0.02, 0.07, 8), M.glass, 0, 0.08, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.025, 8), M.cork, 0, 0.12, 0));
  return g;
}

function oreChunk(base, vein) {
  const g = new THREE.Group();
  const geo = new THREE.IcosahedronGeometry(0.08, 0);
  g.add(mesh(geo, new THREE.MeshStandardMaterial({ color: base, roughness: 0.9, flatShading: true })));
  g.add(mesh(new THREE.BoxGeometry(0.1, 0.015, 0.03), new THREE.MeshStandardMaterial({ color: vein, metalness: 0.8, roughness: 0.3 }), 0, 0.02, 0.03, 0.3, 0.2, 0));
  return g;
}

export function buildModel(key) {
  const b = MODELS[key];
  if (!b) {
    const g = new THREE.Group();
    g.add(mesh(new THREE.BoxGeometry(0.15, 0.1, 0.15), M.grey));
    return g;
  }
  return b();
}
