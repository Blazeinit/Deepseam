// Deepseam — sculpted weapons, shields and hero props (3d-model-sculptor + 3d-sword-modeling).
//
//   makeSword(type)  lenticular faceted blade with a fuller, a beveled crossguard with lathe-turned
//                    quillon terminals, a swelled grip with a helical wire wrap and ferrules, and
//                    a lathe pommel (wheel / teardrop / scent-stopper). Grip-centred, blade +Y,
//                    named parts + sockets exactly as swords.js always provided.
//   makePick()       lathe haft with a leather grip wrap, a forged beveled head (spike + chisel).
//   makeShield()     domed plank round shield, iron rim, lathe boss, two bent bands, rivets.
//   props            barrel, crate, weaponRack, potionShelf: merchant stall dressing.
// Materials come from the MaterialLibrary (steel / bronze / leather / wood) so every item mixes
// specular metal, satin leather and matte wood.

import * as THREE from 'three';
import { MaterialLibrary as ML } from '../graphics/MaterialLibrary.js';
import { SWORD_TYPES, bladeGeometry } from '../swords.js';
import { textureLibrary } from '../ProceduralTextures.js';

const geoCache = new Map();
const cached = (k, make) => { if (!geoCache.has(k)) geoCache.set(k, make()); return geoCache.get(k); };
const lathe = (pts, seg = 14) => { const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y)), seg); g.computeVertexNormals(); return g; };
const mk = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o; };

const M = {
  steel: () => ML.get('steel', { color: 0xe4e8ee, repeat: [1, 3] }),
  rusted: () => { const m = textureLibrary().rustIron.clone(); m.color.setHex(0xc8a088); return m; },
  dark: () => ML.get('steel', { color: 0x6a6e76, repeat: [1, 3] }),
  iron: () => ML.get('steel', { color: 0x9a9ea6, repeat: [2, 2] }),
  brass: () => ML.get('bronze', { repeat: [2, 2] }),
  leather: () => ML.get('leather', { color: 0x4a2e1a, repeat: [3, 3] }),
  wood: () => ML.get('wood', { color: 0x8a6040, repeat: [1, 2] }),
  plank: () => ML.get('wood', { color: 0x9a7048, repeat: [2, 1] }),
};
const matCache = new Map();
const mat = (k) => { if (!matCache.has(k)) matCache.set(k, M[k]()); return matCache.get(k); };

// --- swords ---------------------------------------------------------------------------------
function pommelGeo(kind) {
  if (kind === 'wheel') return lathe([[0.004, -0.012], [0.018, -0.012], [0.026, -0.006], [0.026, 0.006], [0.018, 0.012], [0.004, 0.012]], 16).rotateX(Math.PI / 2);
  if (kind === 'stopper') return lathe([[0.004, -0.04], [0.012, -0.036], [0.02, -0.022], [0.022, -0.008], [0.016, 0.004], [0.012, 0.012]], 14);
  return lathe([[0.002, -0.034], [0.01, -0.03], [0.019, -0.018], [0.02, -0.006], [0.013, 0.006], [0.011, 0.012]], 14); // teardrop
}

export function makeSword(type = 'saber') {
  const p = SWORD_TYPES[type];
  const root = new THREE.Group();
  root.name = `sword_${type}`;
  const gh = p.gripLength / 2;
  const guardY = gh + 0.012;
  const steel = mat(p.steel === 'rusted' ? 'rusted' : 'steel');
  const fit = mat(p.fittings === 'brass' ? 'brass' : 'iron');

  const blade = mk(cached(`${type}:blade`, () => bladeGeometry(p)), steel, 0, guardY + 0.012, 0);
  blade.name = 'blade';
  // Fuller: a dark groove inlaid on both faces.
  const fL = p.bladeLength * p.fullerDepth;
  const fullerGeo = cached(`${type}:fuller2`, () => new THREE.PlaneGeometry(p.bladeWidth * 0.16, fL, 1, 4));
  const fuller = new THREE.Group();
  fuller.name = 'fuller';
  for (const s of [-1, 1]) {
    const f = mk(fullerGeo, mat('dark'), p.curveAmount * 0.1, 0, s * (p.thickness * 0.5 + 0.0004));
    if (s < 0) f.rotation.y = Math.PI;
    fuller.add(f);
  }
  fuller.position.y = guardY + 0.035 + fL / 2;

  // Guard: beveled swept bar with lathe terminals.
  const guardGeo = cached(`${type}:guard2`, () => {
    const s = new THREE.Shape(); const w = p.guardWidth / 2;
    s.moveTo(-w, 0.003); s.quadraticCurveTo(0, -0.014, w, 0.003); s.lineTo(w, 0.018); s.quadraticCurveTo(0, 0.006, -w, 0.018); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.018, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 3, curveSegments: 8 });
    g.translate(0, 0, -0.009); return g;
  });
  const guard = new THREE.Group();
  guard.name = 'guard';
  guard.add(mk(guardGeo, fit));
  const knob = cached('guardKnob', () => lathe([[0.002, -0.012], [0.009, -0.008], [0.011, 0], [0.009, 0.008], [0.002, 0.012]], 10));
  for (const s of [-1, 1]) { const k = mk(knob, fit, s * (p.guardWidth / 2 + 0.006), 0.012, 0); k.rotation.z = Math.PI / 2; guard.add(k); }
  // Langets: small tongues running onto the blade.
  const lang = cached('langet', () => new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-0.007, 0), new THREE.Vector2(0.007, 0), new THREE.Vector2(0.003, 0.03), new THREE.Vector2(-0.003, 0.03)]), { depth: 0.002, bevelEnabled: true, bevelSize: 0.001, bevelThickness: 0.001, bevelSegments: 1 }));
  for (const s of [-1, 1]) { const l = mk(lang, fit, 0, 0.018, s * (p.thickness / 2 + 0.002)); if (s < 0) l.rotation.y = Math.PI; guard.add(l); }
  guard.position.y = gh;

  // Grip: swelled leather core, helical wire wrap, ferrules.
  const grip = new THREE.Group();
  grip.name = 'grip';
  const core = mk(cached(`${type}:grip2`, () => lathe([[0.012, -gh], [0.0145, -gh * 0.6], [0.0158, 0], [0.0145, gh * 0.6], [0.013, gh]], 12)), mat('leather'));
  core.scale.set(1, 1, 0.78);
  grip.add(core);
  const wrap = cached(`${type}:wrap`, () => {
    const pts = [];
    const turns = Math.round(p.gripLength / 0.012);
    for (let i = 0; i <= turns * 10; i++) {
      const t = i / (turns * 10), a = t * turns * Math.PI * 2, y = -gh + 0.008 + t * (p.gripLength - 0.016);
      const r = 0.0152 + Math.sin((t - 0.5) * Math.PI) * -0.001;
      pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r * 0.78));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 10, 0.0014, 4, false);
  });
  grip.add(mk(wrap, p.fittings === 'brass' ? mat('brass') : mat('iron')));
  const ferrule = cached('ferrule', () => new THREE.TorusGeometry(0.0145, 0.003, 5, 14).rotateX(Math.PI / 2).scale(1, 1, 0.8));
  grip.add(mk(ferrule, fit, 0, gh - 0.004, 0), mk(ferrule, fit, 0, -gh + 0.004, 0));

  const pommel = mk(cached(`pommel2:${p.pommel}`, () => pommelGeo(p.pommel)), fit, 0, -gh - 0.016, 0);
  pommel.name = 'pommel';

  const socketBase = new THREE.Object3D(); socketBase.name = 'socket_base'; socketBase.position.y = guardY + 0.03;
  const socketTip = new THREE.Object3D(); socketTip.name = 'socket_tip'; socketTip.position.set(p.curveAmount, guardY + p.bladeLength, 0);
  root.add(blade, fuller, guard, grip, pommel, socketBase, socketTip);
  root.userData.length = p.gripLength + p.bladeLength + 0.04;
  return root;
}

// --- pick -------------------------------------------------------------------------------------
export function makePick() {
  const g = new THREE.Group();
  const haft = mk(cached('pickHaft', () => lathe([[0.016, -0.42], [0.021, -0.38], [0.022, 0], [0.024, 0.3], [0.026, 0.36]], 10)), mat('wood'));
  haft.rotation.z = -Math.PI / 2;
  g.add(haft);
  const wrapG = cached('pickWrap', () => lathe([[0.0235, -0.35], [0.025, -0.33], [0.025, -0.17], [0.0235, -0.15]], 10));
  const w = mk(wrapG, mat('leather')); w.rotation.z = -Math.PI / 2; g.add(w);
  const head = cached('pickHead', () => {
    const s = new THREE.Shape();
    s.moveTo(-0.3, -0.004); s.quadraticCurveTo(-0.14, 0.03, -0.02, 0.028); s.lineTo(0.03, 0.03); s.quadraticCurveTo(0.14, 0.032, 0.2, 0.01);
    s.lineTo(0.2, -0.026); s.quadraticCurveTo(0.12, -0.012, 0.03, -0.03); s.lineTo(-0.02, -0.03); s.quadraticCurveTo(-0.14, -0.02, -0.3, -0.004);
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 3, curveSegments: 8 });
    geo.translate(0, 0, -0.015);
    return geo;
  });
  const h = mk(head, mat('iron'), 0.36, 0, 0);
  h.rotation.z = Math.PI / 2;
  g.add(h);
  const collar = mk(cached('pickCollar', () => lathe([[0.03, -0.04], [0.034, -0.03], [0.034, 0.03], [0.03, 0.04]], 10)), mat('dark'), 0.36, 0, 0);
  collar.rotation.z = Math.PI / 2;
  g.add(collar);
  return g;
}

// --- shield -----------------------------------------------------------------------------------
export function makeShield(radius = 0.36) {
  const g = new THREE.Group();
  const face = cached(`shieldFace:${radius}`, () => lathe([[0.002, 0.045], [radius * 0.4, 0.04], [radius * 0.8, 0.022], [radius, 0.0], [radius, -0.012], [0.002, -0.006]], 24).rotateX(Math.PI / 2));
  g.add(mk(face, mat('plank')));
  g.add(mk(cached(`shieldRim:${radius}`, () => new THREE.TorusGeometry(radius, 0.012, 6, 32)), mat('iron'), 0, 0, 0.002));
  g.add(mk(cached('shieldBoss', () => lathe([[0.075, 0], [0.074, 0.012], [0.06, 0.03], [0.035, 0.055], [0.002, 0.062]], 16).rotateX(Math.PI / 2)), mat('iron'), 0, 0, 0.04));
  // Bands: bent straps across the planks, with rivets.
  for (const a of [0.55, -0.55]) {
    const band = mk(cached(`band:${radius}`, () => {
      const pts = [];
      for (let i = 0; i <= 12; i++) { const t = i / 12 * 2 - 1; const x = t * radius * 0.95; pts.push(new THREE.Vector3(x, 0, 0.044 * (1 - Math.abs(t) * 0.8) + 0.004)); }
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 0.012, 4, false).scale(1, 1.6, 0.4);
    }), mat('dark'));
    band.rotation.z = a; g.add(band);
  }
  const rv = new THREE.InstancedMesh(cached('rivet', () => new THREE.SphereGeometry(0.008, 6, 4)), mat('brass'), 16);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; m4.makeTranslation(Math.cos(a) * (radius - 0.03), Math.sin(a) * (radius - 0.03), 0.012); rv.setMatrixAt(i, m4); }
  g.add(rv);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

// --- stall props --------------------------------------------------------------------------------
export function barrel(h = 0.9, r = 0.32) {
  const g = new THREE.Group();
  const staves = cached(`barrel:${h}:${r}`, () => {
    const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push([r * (0.84 + 0.16 * Math.sin(t * Math.PI)), t * h]); }
    const geo = lathe(pts, 18);
    // Stave seams: shrink every other column a hair so the planks read.
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); const k = 1 - 0.012 * (Math.abs(Math.sin(a * 9)) < 0.12 ? 1 : 0); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    geo.computeVertexNormals();
    return geo;
  });
  g.add(mk(staves, mat('wood')));
  for (const t of [0.08, 0.3, 0.7, 0.92]) {
    const rr = r * (0.84 + 0.16 * Math.sin(t * Math.PI)) + 0.004;
    g.add(mk(cached(`hoop:${rr.toFixed(3)}`, () => new THREE.TorusGeometry(rr, 0.008, 4, 24).rotateX(Math.PI / 2).scale(1, 3, 1)), mat('dark'), 0, t * h, 0));
  }
  g.add(mk(cached(`lid:${r}`, () => new THREE.CircleGeometry(r * 0.84, 18).rotateX(-Math.PI / 2)), mat('plank'), 0, h - 0.02, 0));
  return g;
}

export function crate(s = 0.6) {
  const g = new THREE.Group();
  const plank = cached(`plank:${s}`, () => {
    const sh = new THREE.Shape(); const w = s / 2, ph = s / 6 - 0.006;
    sh.moveTo(-w, -ph / 2); sh.lineTo(w, -ph / 2); sh.lineTo(w, ph / 2); sh.lineTo(-w, ph / 2); sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.018, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 });
    return geo;
  });
  const P = mat('plank');
  for (let face = 0; face < 4; face++) {
    for (let i = 0; i < 6; i++) {
      const m = mk(plank, P);
      const y = -s / 2 + s / 12 + i * (s / 6);
      const a = face * Math.PI / 2;
      m.position.set(Math.sin(a) * (s / 2 - 0.011), y + s / 2, Math.cos(a) * (s / 2 - 0.011));
      m.rotation.y = a;
      g.add(m);
    }
  }
  for (const y of [0.01, s - 0.01]) {
    const lid = mk(cached(`crateLid:${s}`, () => new THREE.BoxGeometry(s - 0.02, 0.02, s - 0.02)), P, 0, y, 0);
    g.add(lid);
  }
  // Corner battens.
  for (let c = 0; c < 4; c++) {
    const a = c * Math.PI / 2 + Math.PI / 4;
    g.add(mk(cached(`batten:${s}`, () => new THREE.BoxGeometry(0.05, s, 0.05)), mat('wood'), Math.sin(a) * s * 0.69, s / 2, Math.cos(a) * s * 0.69));
  }
  return g;
}

/** A wall rack: two posts and two rails, weapons leaning in it (array of Object3D). */
export function weaponRack(items = []) {
  const g = new THREE.Group();
  const W = mat('wood');
  for (const x of [-0.7, 0.7]) g.add(mk(cached('rackPost', () => lathe([[0.03, 0], [0.032, 0.05], [0.028, 1.1], [0.034, 1.16], [0.002, 1.2]], 8)), W, x, 0, 0));
  for (const y of [0.25, 0.95]) { const r = mk(cached('rackRail', () => lathe([[0.022, -0.72], [0.022, 0.72]], 8)), W, 0, y, 0); r.rotation.z = Math.PI / 2; g.add(r); }
  items.forEach((it, i) => { it.position.set(-0.5 + i * (1 / Math.max(1, items.length - 1)), 0.6, 0.05); it.rotation.set(0, 0, 0.12 * (i % 2 ? 1 : -1)); g.add(it); });
  return g;
}

/** Tiered shelf with potion bottles (colours). */
export function potionShelf(colors = [0xb02020, 0x2a6ad8, 0x5a9a2a, 0xd8a83a]) {
  const g = new THREE.Group();
  const W = mat('plank');
  for (const y of [0.0, 0.45, 0.9]) g.add(mk(cached('shelfBoard', () => new THREE.BoxGeometry(1.2, 0.04, 0.3)), W, 0, y + 0.02, 0));
  for (const x of [-0.58, 0.58]) g.add(mk(cached('shelfSide', () => new THREE.BoxGeometry(0.04, 1.0, 0.3)), W, x, 0.5, 0));
  const glass = new THREE.MeshStandardMaterial({ color: 0xd8e8e4, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.4 });
  const bottle = cached('bottle', () => lathe([[0.002, 0], [0.045, 0.004], [0.05, 0.06], [0.035, 0.11], [0.014, 0.13], [0.014, 0.17], [0.017, 0.18]], 12));
  const liquid = cached('liquid', () => lathe([[0.002, 0.004], [0.042, 0.008], [0.046, 0.06], [0.03, 0.095]], 12));
  let n = 0;
  for (const y of [0.04, 0.49, 0.94]) for (let i = 0; i < 5; i++) {
    const c = colors[n++ % colors.length];
    const x = -0.45 + i * 0.22;
    g.add(mk(bottle, glass, x, y, 0));
    g.add(mk(liquid, ML.get('linen', { color: c, emissive: c, emissiveIntensity: 0.25, roughnessScale: 0.2 }), x, y, 0));
  }
  return g;
}
