// Deepseam — Duskhold: the castle carved into the Great Cavern's north cliff.
//
// underground-castle skill, three tiers (plaza floor y = -12):
//   1. Lower Ward & Cistern  curtain wall with a toll gate (portcullis, a guard who wants five
//                            scrip) and a river culvert under it: wade up the river, through
//                            the culvert, into the vaulted cistern where Quill the fence keeps
//                            shop, then up the hatch ladder into the ward. Toll or stealth.
//   2. The Bailey (y -4)     the Cavern Market: Quartermaster and Alchemist stalls with their
//                            wares on display, the hearth and benches, a bedroll to rest.
//   3. Upper Keep (y +6)     up the east stair, through a locked gate (pick it, Unbind it, or buy
//                            the key from Quill). The keep hall holds heirlooms (taking them is
//                            theft) and a lever that opens the floor grate: a ladder shaft
//                            straight back down to the Bailey. One-way shortcut.
//
// Every wall, floor, stair and gate is a box collider; meshes use world-scale UVs on an ashlar
// texture so the coursing lines up across blocks. Lights: braziers through the light pool.

import * as THREE from 'three';
import { pushToSurface } from '../WallSnapper.js';
import { G } from '../game.js';
import { makeBox } from '../physics.js';
import { worldScaleBoxUVs } from '../textures.js';
import { registerLight, flicker } from '../lighting.js';
import { glowTexture } from '../world.js';
import { buildFigure } from '../figure.js';
import { bakeStandingFigure } from '../characters/bakeFigure.js';
import { buildModel } from '../models.js';
import { ITEMS } from '../data/items.js';
import { Lock, usable, lockedUsable, addHitbox } from '../interactables.js';
import { MERCHANTS } from '../economy/merchants.js';
import { makeSword, makeShield, barrel, crate, weaponRack, potionShelf } from '../items/ItemMeshFactory.js';
import { markStolen } from '../economy/trade.js';
import { rng } from '../noise.js';
import { mergeStatic, flatten } from '../graphics/mergeStatic.js';

const P = -12;           // plaza / lower ward floor
const B = -4;            // bailey terrace top
const K = 6;             // keep terrace top

// --- materials ------------------------------------------------------------------------------
export function ashlarTextures(seed = 3, tint = [128, 120, 108]) {
  const W = 512, H = 512;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const b = document.createElement('canvas'); b.width = W; b.height = H;
  const bg = b.getContext('2d');
  const r = rng(seed);
  g.fillStyle = '#3a342e'; g.fillRect(0, 0, W, H);
  bg.fillStyle = '#000'; bg.fillRect(0, 0, W, H);
  const rows = 4;
  const rh = H / rows;
  for (let row = 0; row < rows; row++) {
    let x = row % 2 ? -r() * 120 : 0;
    while (x < W) {
      const w = 110 + r() * 90;
      const v = 0.82 + r() * 0.3;
      const [cr, cg, cb] = tint.map((t) => Math.min(255, Math.round(t * v)));
      g.fillStyle = `rgb(${cr},${cg},${cb})`;
      g.fillRect(x + 3, row * rh + 3, w - 6, rh - 6);
      bg.fillStyle = `rgb(${150 + r() * 60},${150 + r() * 60},${150 + r() * 60})`;
      bg.fillRect(x + 3, row * rh + 3, w - 6, rh - 6);
      // Tooling marks and stains.
      for (let k = 0; k < 40; k++) {
        g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,240,220'},${0.03 + r() * 0.05})`;
        g.fillRect(x + 4 + r() * (w - 10), row * rh + 4 + r() * (rh - 10), 2 + r() * 14, 1 + r() * 3);
      }
      if (x + w > W) { // wrap the overhanging block so the texture tiles
        g.fillStyle = `rgb(${cr},${cg},${cb})`; g.fillRect(x + 3 - W, row * rh + 3, w - 6, rh - 6);
        bg.fillRect(x + 3 - W, row * rh + 3, w - 6, rh - 6);
      }
      x += w;
    }
  }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace;
  const bump = new THREE.CanvasTexture(b);
  for (const t of [map, bump]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; }
  return { map, bump };
}

let MAT = null;
function mats() {
  if (MAT) return MAT;
  const A = ashlarTextures(3, [132, 124, 112]);
  const D = ashlarTextures(9, [96, 90, 84]);
  MAT = {
    // A faint warm emissive (firelight bounce) keeps the castle legible from across the cavern.
    ashlar: new THREE.MeshStandardMaterial({ map: A.map, bumpMap: A.bump, bumpScale: 2.2, roughness: 0.9, emissiveMap: A.map, emissive: 0x7a4a2a, emissiveIntensity: 0.22 }),
    dark: new THREE.MeshStandardMaterial({ map: D.map, bumpMap: D.bump, bumpScale: 2.2, roughness: 0.92, emissiveMap: D.map, emissive: 0x6a4028, emissiveIntensity: 0.2 }),
    flag: new THREE.MeshStandardMaterial({ map: A.map, bumpMap: A.bump, bumpScale: 1, roughness: 0.85, color: 0x9a9088, emissiveMap: A.map, emissive: 0x5a3a24, emissiveIntensity: 0.18 }),
    iron: new THREE.MeshStandardMaterial({ color: 0x2b2a2a, metalness: 0.8, roughness: 0.45 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x5a3a24, roughness: 0.85 }),
    cloth: (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, side: THREE.DoubleSide }),
    coal: new THREE.MeshStandardMaterial({ color: 0x1a0e08, emissive: 0xff5a10, emissiveIntensity: 2.2, roughness: 1 }),
  };
  return MAT;
}

// --- builders -------------------------------------------------------------------------------
class Builder {
  constructor(group, physics) { this.group = group; this.physics = physics; this.boxes = []; }

  /** Masonry block: collider + world-scale-UV mesh. */
  block(x0, y0, z0, x1, y1, z1, mat = mats().ashlar, { collide = true, tile = 2.4 } = {}) {
    if (collide) this.boxes.push(this.physics.addStatic(makeBox(x0, y0, z0, x1, y1, z1)));
    const geo = worldScaleBoxUVs(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), x1 - x0, y1 - y0, z1 - z0, tile)
      .translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    m.userData.wall = true;
    this.group.add(m);
    return m;
  }

  /** Merlons along a wall top running along x (z0..z1 thick) or z. */
  merlons(x0, x1, z0, z1, y, alongX = true) {
    const len = alongX ? x1 - x0 : z1 - z0;
    const n = Math.floor(len / 1.6);
    for (let i = 0; i < n; i++) {
      const a = (alongX ? x0 : z0) + i * 1.6 + 0.4;
      if (alongX) this.block(a, y, z0, a + 0.8, y + 0.9, z1, mats().ashlar, { collide: i % 2 === 0 });
      else this.block(x0, y, a, x1, y + 0.9, a + 0.8, mats().ashlar, { collide: i % 2 === 0 });
    }
  }

  /** Straight stair: steps rising from (y0 at start) to y1 along +x/-x/+z/-z. */
  stair({ x0, x1, z0, z1, y0, y1, dir }) {
    const rise = y1 - y0;
    const n = Math.ceil(rise / 0.3);
    const h = rise / n;
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n;
      const yt = y0 + h * (i + 1);
      let a, b, c, d;
      if (dir === '-z') { a = x0; b = x1; c = z1 - (z1 - z0) * t1; d = z1 - (z1 - z0) * t0; }
      else if (dir === '+z') { a = x0; b = x1; c = z0 + (z1 - z0) * t0; d = z0 + (z1 - z0) * t1; }
      else if (dir === '-x') { a = x1 - (x1 - x0) * t1; b = x1 - (x1 - x0) * t0; c = z0; d = z1; }
      else { a = x0 + (x1 - x0) * t0; b = x0 + (x1 - x0) * t1; c = z0; d = z1; }
      this.block(a, y0 - 0.2, c, b, yt, d, mats().flag, { tile: 1.6 });
    }
  }

  tower(x, z, r, y0, h) {
    const M = mats();
    const geo = new THREE.CylinderGeometry(r, r * 1.06, h, 20, 1, false);
    // Cylindrical UVs scaled to metres so the coursing matches the walls.
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (Math.PI * 2 * r) / 2.4, uv.getY(i) * h / 2.4);
    const m = new THREE.Mesh(geo, M.ashlar);
    m.position.set(x, y0 + h / 2, z);
    m.userData.wall = true;
    this.group.add(m);
    const s = r * 0.86;
    this.boxes.push(this.physics.addStatic(makeBox(x - s, y0, z - s, x + s, y0 + h, z + s)));
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const mm = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1, 0.7), M.ashlar);
      mm.position.set(x + Math.cos(a) * (r - 0.3), y0 + h + 0.5, z + Math.sin(a) * (r - 0.3));
      mm.rotation.y = -a;
      this.group.add(mm);
    }
    return m;
  }
}

let flameTex = null;
/** Iron brazier with live coals and a pooled light. */
function brazier(group, x, y, z, { light = 24, range = 20 } = {}) {
  const M = mats();
  const g = new THREE.Group();
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.26, 0.32, 10, 1, true), M.iron);
  bowl.position.y = 1.0; g.add(bowl);
  const coals = new THREE.Mesh(new THREE.CircleGeometry(0.4, 10).rotateX(-Math.PI / 2), M.coal);
  coals.position.y = 1.08; g.add(coals);
  for (let i = 0; i < 3; i++) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.0, 5), M.iron);
    const a = (i / 3) * Math.PI * 2;
    leg.position.set(Math.cos(a) * 0.24, 0.5, Math.sin(a) * 0.24);
    leg.rotation.set(Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2);
    g.add(leg);
  }
  if (!flameTex) flameTex = glowTexture([[0, 'rgba(255,240,200,1)'], [0.3, 'rgba(255,150,50,0.7)'], [1, 'rgba(0,0,0,0)']]);
  const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  flame.position.y = 1.45; flame.scale.set(0.9, 1.3, 1);
  flame.userData.noRay = true;
  g.add(flame);
  g.position.set(x, y, z);
  group.add(g);
  const l = new THREE.PointLight(0xff8a3a, light, range, 1.6);
  l.position.set(x, y + 1.6, z);
  registerLight(l, 0.8);
  const seed = x * 0.37 + z * 0.11;
  return { g, update: (t) => { const f = flicker(t * 1.3, seed, 0.25); l.intensity = light * f; flame.scale.set(0.85 * (0.9 + 0.1 * f), 1.25 * (0.85 + 0.2 * f), 1); } };
}

function banner(group, x, y, z, rotY, color, sigil = '#d8b070') {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = color; g.fillRect(0, 0, 128, 256);
  g.strokeStyle = sigil; g.lineWidth = 6; g.strokeRect(8, 8, 112, 230);
  // Hound-and-tower: a tower block with a crescent over it.
  g.fillStyle = sigil; g.fillRect(44, 100, 40, 80); g.fillRect(38, 92, 52, 12);
  for (let i = 0; i < 4; i++) g.fillRect(38 + i * 14, 82, 8, 10);
  g.beginPath(); g.arc(64, 56, 20, Math.PI * 0.15, Math.PI * 0.85, true); g.lineWidth = 7; g.stroke();
  g.beginPath(); g.moveTo(0, 256); g.lineTo(64, 220); g.lineTo(128, 256); g.fillStyle = '#000'; g.globalCompositeOperation = 'destination-out'; g.fill();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.8, 1, 6), new THREE.MeshStandardMaterial({ map: tex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.95 }));
  const p = m.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getY(i) + 1.4) * 2.2) * 0.04);
  m.geometry.computeVertexNormals();
  m.position.set(x, y, z); m.rotation.y = rotY;
  m.userData.noRay = true;
  group.add(m);
  // Hang it against the masonry behind it (its back is local -Z), cloth just clear of the stone.
  const walls = []; group.updateMatrixWorld(true);
  group.traverse((o) => { if (o.isMesh && o.userData.wall) walls.push(o); });
  const back = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
  m.position.addScaledVector(back, -0.5); // start in front, in case it was set inside the wall
  if (pushToSurface(m, back, walls, { back: 0.05, embed: -0.01, far: 2 }) == null) m.position.addScaledVector(back, 0.5);
  return m;
}

/** A standing townsperson / merchant with breathing and a head that follows you. */
export function person(group, x, y, z, yaw, look) {
  const fig = buildFigure(look);
  fig.root.position.set(x, y, z);
  fig.root.rotation.y = yaw;
  fig.root.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  fig.arms[0].shoulder.rotation.set(0.1, 0, -0.12);
  fig.arms[1].shoulder.rotation.set(0.1, 0, 0.12);
  bakeStandingFigure(fig); // ~60 draw calls -> ~10; the head still turns to follow you
  const hit = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.75, 0.7), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  hit.position.y = 0.88;
  fig.root.add(hit);
  group.add(fig.root);
  const ph = Math.random() * 10;
  return {
    fig, root: fig.root,
    update(t, you) {
      fig.chest.scale.set(1 + Math.sin(t * 1.5 + ph) * 0.012, 1 + Math.sin(t * 1.5 + ph) * 0.01, 1);
      const dx = you.x - fig.root.position.x, dz = you.z - fig.root.position.z;
      let tgt = 0;
      if (dx * dx + dz * dz < 36) { tgt = Math.atan2(dx, dz) - fig.root.rotation.y; tgt = Math.atan2(Math.sin(tgt), Math.cos(tgt)); tgt = Math.max(-1.1, Math.min(1.1, tgt)); }
      fig.neck.rotation.y += (tgt - fig.neck.rotation.y) * 0.08;
    },
  };
}

/** Stock on display: the merchant's wares as little models on the counter. */
function displayWares(group, merchantId, x, y, z, along = 'x') {
  const ids = Object.keys(MERCHANTS[merchantId].stock).slice(0, 6);
  ids.forEach((id, i) => {
    const m = buildModel(ITEMS[id] ? ITEMS[id].model : id);
    const off = (i - (ids.length - 1) / 2) * 0.42;
    m.position.set(x + (along === 'x' ? off : 0), y + 0.06, z + (along === 'z' ? off : 0));
    m.rotation.y = 0.4 + i;
    m.scale.setScalar(1.6);
    m.traverse((o) => { o.userData.noRay = true; });
    group.add(m);
  });
}

// --- the castle -------------------------------------------------------------------------------
export function buildCastle(region) {
  const group = new THREE.Group();
  group.name = 'duskhold';
  region.content.add(group);
  const b = new Builder(group, G.physics);
  const M = mats();
  const updaters = [];
  const q = G.quest;

  // ===== 1. Lower Ward ===========================================================================
  // Curtain wall (z -99..-97) with the river culvert (x 214.5..220.5) and the gate (x 231.5..236.5).
  b.block(184, P, -99, 207, P + 9, -97);
  b.block(207, -22.5, -99, 214.5, P + 9, -97, M.dark);
  b.block(220.5, -22.5, -99, 228, P + 9, -97, M.dark);
  b.block(214.5, -17.5, -99, 220.5, P + 9, -97, M.dark);        // culvert lintel
  b.block(228, P, -99, 231.5, P + 9, -97);
  b.block(231.5, P + 5, -99, 236.5, P + 9, -97);                 // gate lintel
  b.block(236.5, P, -99, 246, P + 9, -97);
  b.merlons(184, 246, -97.7, -97, P + 9, true);
  // Culvert grille stubs (decor: bent bars, the way through is open).
  for (let i = 0; i < 4; i++) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2 + (i % 2) * 0.9, 6), M.iron);
    bar.position.set(215.4 + i * 1.6, -18.6 - (i % 2) * 0.45, -97.2); bar.rotation.z = (i - 1.5) * 0.12;
    group.add(bar);
  }
  // Towers.
  b.tower(184, -98, 3.6, P, 15);
  b.tower(246, -98, 3.6, P, 15);
  // Gatehouse buttresses.
  b.block(229.6, P, -100.5, 231.5, P + 10.5, -95.8);
  b.block(236.5, P, -100.5, 238.4, P + 10.5, -95.8);
  b.merlons(229.6, 238.4, -96.5, -95.8, P + 10.5, true);
  // Side walls of the ward (west and east), up to the bailey terrace.
  b.block(182, P, -114, 184, P + 9, -97);
  b.block(246, P, -114, 248, P + 9, -97);
  banner(group, 226.5, P + 6.5, -96.9, 0, '#5a1e1e');
  banner(group, 241.5, P + 6.5, -96.9, 0, '#5a1e1e');
  banner(group, 197, P + 6.5, -96.9, 0, '#5a1e1e');

  // Portcullis: closed until you pay the toll (or come in some other way and open it from inside).
  const port = new THREE.Group();
  for (let i = 0; i <= 6; i++) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.09, 5, 0.09), M.iron); v.position.set(-2.4 + i * 0.8, 2.5, 0); port.add(v); }
  for (let j = 0; j < 6; j++) { const h = new THREE.Mesh(new THREE.BoxGeometry(5, 0.07, 0.07), M.iron); h.position.set(0, 0.4 + j * 0.85, 0); port.add(h); }
  port.position.set(234, P, -98);
  addHitbox(port, 5, 5, 0.4, 0, 2.5, 0);
  group.add(port);
  const portBox = G.physics.addStatic(makeBox(231.5, P, -98.3, 236.5, P + 5, -97.7));
  let portLift = 0;
  const openPortcullis = (silent = false) => {
    if (!q.flag('tollPaid')) q.setFlag('tollPaid', true);
    if (G.physics.statics.includes(portBox)) G.physics.removeStatic(portBox);
    if (!silent) { G.audio.gateCreak(port.position); G.audio.winch && G.audio.winch(); }
    portLift = silent ? 1 : Math.max(portLift, 0.001);
  };
  updaters.push((dt) => { if (portLift > 0 && portLift < 1) portLift = Math.min(1, portLift + dt * 0.35); port.position.y = P + portLift * 4.4; });

  // The toll guard (outside the gate) and the inside winch.
  const guard = person(group, 238.6, P, -94.6, Math.PI * 0.85, { kit: 'watch', shirt: 0x3a3e46, vest: 0x22252a, trousers: 0x2a2b30, cap: false, beard: false, bulk: 1.12 });
  usable(guard.root, {
    prompt: () => q.flag('tollPaid') ? { text: 'Duskhold Watch', sub: '"Mind yourself in the Bailey."' } : { text: '[E] Pay the gate toll (5 scrip)', sub: `"Five scrip to enter Duskhold. No exceptions." · You have ${q.state.scrip || 0}` },
    use: () => {
      if (q.flag('tollPaid')) return;
      if ((q.state.scrip || 0) < 5) { G.toast('"Five scrip. Come back when you have it — or don\'t come back."', 'warn', 3200); if (G.voice) G.voice.say('tollguard', 'Five scrip to enter Duskhold. No exceptions.', { dist: 2 }); return; }
      q.state.scrip -= 5;
      G.toast('You pay the toll. The guard bangs the bars twice; the portcullis grinds up.', 'item', 3500);
      if (G.voice) G.voice.say('tollguard', 'Mind yourself in the Bailey.', { dist: 2 });
      openPortcullis();
    },
  });
  // Inside lever: opens the portcullis from the ward (if you came up through the cistern).
  const winch = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.5, 10).rotateZ(Math.PI / 2), M.wood);
  winch.position.set(238.9, P + 1.0, -101.2);
  group.add(winch);
  // Its frame: two timber uprights carrying the drum's axle, and a crank.
  for (const sx of [-0.32, 0.32]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.12, 0.16), M.wood);
    post.position.set(238.9 + sx, P + 0.56, -101.2); group.add(post);
  }
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6).rotateZ(Math.PI / 2), M.iron);
  axle.position.set(238.9, P + 1.0, -101.2); group.add(axle);
  const crank = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.05), M.iron);
  crank.position.set(238.9 + 0.47, P + 0.86, -101.2); group.add(crank);
  usable(winch, {
    prompt: () => (q.flag('tollPaid') ? null : { text: '[E] Wind the portcullis winch', sub: 'Open the gate from inside' }),
    use: () => { if (!q.flag('tollPaid')) { G.toast('You lean on the winch. The portcullis rises.', 'item'); openPortcullis(); } },
  });

  // The cistern: a deck over the river basin (x 206..224, z -114..-100) with a hatch at (220, -111).
  b.block(206, P - 0.5, -114, 219, P, -99, M.flag);
  b.block(221, P - 0.5, -114, 224, P, -99, M.flag);
  b.block(219, P - 0.5, -109.8, 221, P, -99, M.flag);
  b.block(219, P - 0.5, -114, 221, P, -112.2, M.flag);
  for (const x of [209.5, 215, 222.6]) for (const z of [-103, -108.5]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 10, 10), M.dark);
    col.position.set(x, P - 5.5, z);
    group.add(col);
    b.boxes.push(G.physics.addStatic(makeBox(x - 0.5, P - 10.5, z - 0.5, x + 0.5, P - 0.5, z + 0.5)));
  }
  // The fence's ledge and the hatch ladder.
  b.block(217.5, -21.6, -114, 224, -19.35, -108.2, M.dark);
  G.world.addLadder(220, -19.35, -111.85, P + 0.05, 'north');
  // Hatch rim (decor).
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.08, 6, 4), M.wood);
  rim.rotation.set(Math.PI / 2, 0, Math.PI / 4); rim.position.set(220, P + 0.02, -111); group.add(rim);

  // Quill, the Cistern Fence: crates, a hooded lantern, his back to the wall.
  const fence = person(group, 222.8, -19.35, -112.4, -Math.PI * 0.6, { kit: 'fence', shirt: 0x2e3a2c, vest: 0x1d241b, trousers: 0x262620, cap: false, beard: true, bulk: 0.92 });
  for (const [x, z, s] of [[223.2, -109.2, 0.8], [222.2, -109.4, 0.6], [218.6, -113.2, 0.7]]) b.block(x - s / 2, -19.35, z - s / 2, x + s / 2, -19.35 + s, z + s / 2, M.wood, { tile: 1 });
  const fenceLamp = new THREE.PointLight(0xffb060, 8, 9, 1.8);
  fenceLamp.position.set(221.5, -18, -110.5);
  registerLight(fenceLamp, 0.4);
  displayWares(group, 'fence', 223.2, -18.55, -109.2, 'z');

  // ===== 2. The Bailey (Cavern Market) ========================================================
  b.block(186, P, -128, 244, B, -114, M.dark);                      // terrace fill
  b.block(184, P, -128, 186, B + 1.1, -114);                          // west parapet end
  // Front parapet with crenels (z -114.6..-114), leaving the two stair heads open.
  b.block(191, B, -114.6, 240, B + 1.0, -114);
  // West stair: lower ward -> bailey, climbing north along x 187.5..190.5.
  b.stair({ x0: 187.2, x1: 190.6, z0: -114, z1: -100.5, y0: P, y1: B, dir: '-z' });
  b.block(190.6, P, -114, 191.2, B + 1, -100.5, M.ashlar);           // stair wall
  // East stair: bailey -> keep, x 240.5..243.5, z -114.5 -> -128.
  b.stair({ x0: 240.4, x1: 243.6, z0: -128, z1: -114.2, y0: B, y1: K, dir: '-z' });
  b.block(239.8, B, -128, 240.4, K + 1, -114.2, M.ashlar);
  b.block(243.6, B, -128, 244.4, K + 1, -114.2, M.ashlar);

  // Stalls.
  const stall = (x, z, cloth) => {
    b.block(x - 1.6, B, z - 0.5, x + 1.6, B + 0.95, z + 0.5, M.wood, { tile: 1 });
    for (const sx of [-1.55, 1.55]) for (const sz of [-1.6, 0.5]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6), M.wood);
      pole.position.set(x + sx, B + 1.3, z + sz); group.add(pole);
    }
    const awn = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.4, 6, 1), M.cloth(cloth));
    const ap = awn.geometry.attributes.position;
    for (let i = 0; i < ap.count; i++) ap.setZ(i, Math.sin((ap.getX(i) + 1.7) * 1.85) * 0.12);
    awn.rotation.x = -Math.PI / 2 + 0.25; awn.position.set(x, B + 2.55, z - 0.55);
    awn.userData.noRay = true;
    group.add(awn);
  };
  stall(197, -118.5, 0x6a2a20);
  stall(209, -118.5, 0x2a4a6a);
  displayWares(group, 'quartermaster', 197, B + 0.95, -118.5);
  displayWares(group, 'alchemist', 209, B + 0.95, -118.5);
  // Diegetic stock: a weapon rack and shield behind the Quartermaster, barrels and crates;
  // the Alchemist's tiered shelf of draughts.
  const swords = ['iron_longsword', 'saber', 'shortblade'].map((t) => { const sw = makeSword(t === 'iron_longsword' ? 'longsword' : t); sw.rotation.x = -0.1; return sw; });
  const rack = weaponRack(swords);
  rack.position.set(197, B, -121.6);
  group.add(flatten(rack));
  const shield = makeShield(0.36);
  // Stood on its rim on the boards, leaning back against the rack.
  shield.position.set(194.4, B + 0.36, -121.4); shield.rotation.set(-0.22, 0.3, 0);
  group.add(flatten(shield));
  for (const [x, z, k] of [[193.6, -117.6, 'b'], [200.6, -118.2, 'c'], [201.2, -117.4, 'c'], [205.4, -117.6, 'b'], [212.6, -118, 'c']]) {
    const o = k === 'b' ? barrel() : crate(0.55);
    o.position.set(x, B, z); o.rotation.y = x * 0.7;
    group.add(flatten(o));
  }
  const shelf = potionShelf();
  shelf.position.set(209, B, -121.8);
  group.add(flatten(shelf));
  for (const [x, z] of [[220.4, -109.8], [219.6, -113.4]]) { const c = crate(0.6); c.position.set(x, -19.35, z); group.add(flatten(c)); }
  const qm = person(group, 197, B, -120.2, 0, { kit: 'merchant', female: true, shirt: 0x5a4632, vest: 0x3a2a1c, trousers: 0x2e2a24, cap: false, hair: 0x6a6056, beard: false, bulk: 1.05 });
  const al = person(group, 209, B, -120.2, 0, { kit: 'alchemist', female: true, shirt: 0x34404e, vest: 0x1e2a34, trousers: 0x2a2a30, cap: false, hair: 0x2a1a12, beard: false, bulk: 0.9 });
  const fenceP = fence;
  const tradeWith = (obj, id) => usable(obj, {
    prompt: () => ({ text: `[E] Trade with ${MERCHANTS[id].name}`, sub: `${MERCHANTS[id].title} · ${MERCHANTS[id].blurb}` }),
    use: () => G.openTrade && G.openTrade(id),
  });
  tradeWith(qm.root, 'quartermaster');
  tradeWith(al.root, 'alchemist');
  tradeWith(fenceP.root, 'fence');

  // Hearth, benches, townsfolk, stash chest, bedroll.
  const hearth = brazier(group, 225, B, -121.5, { light: 30, range: 24 });
  b.block(222, B, -124, 228, B + 0.45, -123.4, M.wood, { tile: 1 });
  b.block(222, B, -119.6, 228, B + 0.45, -119, M.wood, { tile: 1 });
  const folk = [
    person(group, 223.4, B, -123.7, 0.2, { kit: 'miner', shirt: 0x6a5a44, vest: 0x40342a, beard: true, cap: true }),
    person(group, 226.8, B, -119.3, Math.PI + 0.3, { kit: 'commoner', female: true, shirt: 0x5a3a3a, vest: 0x2e2020, beard: false, cap: false, hair: 0x4a3020 }),
  ];
  const bed = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.16, 2.0), M.cloth(0x5a4a3a));
  bed.position.set(237.5, B + 0.08, -125.5); group.add(bed);
  usable(bed, { id: 'duskhold_bed', prompt: () => ({ text: '[E] Rest by the hearth', sub: 'The Bailey is safe. Heal, and gather your thoughts.' }), use: () => G.rest && G.rest() });
  const chest = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.6, 0.6), M.wood);
  chest.position.set(232, B + 0.3, -126.8); group.add(chest);
  usable(chest, { prompt: () => ({ text: 'Your stash chest', sub: 'Rented from the Quartermaster. (Storage is not built yet.)' }), use: () => {} });

  // Braziers along the bailey front and the ward.
  const fires = [hearth, brazier(group, 192.5, B, -115.6), brazier(group, 238.5, B, -115.6), brazier(group, 228.4, P, -100.3), brazier(group, 240.2, P, -95), brazier(group, 186.6, P, -101.5)];
  banner(group, 200, B - 3, -113.9, 0, '#2a3a5a');
  banner(group, 230, B - 3, -113.9, 0, '#2a3a5a');

  // ===== 3. The Upper Keep ===================================================================
  // Keep terrace with a shaft + passage for the shortcut ladder (x 234.2..235.8).
  b.block(196, P, -147, 234.2, K, -128, M.dark);
  b.block(235.8, P, -147, 246, K, -128, M.dark);
  b.block(234.2, P, -147, 235.8, K, -131.6, M.dark);
  b.block(234.2, P, -131.6, 235.8, B, -128, M.dark);
  b.block(234.2, B + 2.5, -130, 235.8, K, -128, M.dark);
  G.world.addLadder(235, B, -131.35, K + 0.05, 'north');
  // The shortcut door at bailey level (barred from the bailey side: you can see the ladder).
  for (let i = 0; i < 4; i++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.5, 0.05), M.iron); bar.position.set(234.45 + i * 0.36, B + 1.25, -127.95); group.add(bar); }
  const shortcutBars = G.physics.addStatic(makeBox(234.2, B, -128.1, 235.8, B + 2.5, -127.8));
  // Keep-side floor grate over the shaft (closed until the lever).
  const grate = new THREE.Group();
  for (let i = 0; i < 5; i++) { const g1 = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 0.06), M.iron); g1.position.set(0, 0, -0.7 + i * 0.35); grate.add(g1); }
  grate.position.set(235, K + 0.03, -130.8); group.add(grate);
  const grateBox = G.physics.addStatic(makeBox(234.2, K - 0.1, -131.6, 235.8, K + 0.05, -130));
  const openShortcut = (silent = false) => {
    q.setFlag('keepShortcutOpen', true);
    if (G.physics.statics.includes(grateBox)) G.physics.removeStatic(grateBox);
    if (G.physics.statics.includes(shortcutBars)) G.physics.removeStatic(shortcutBars);
    grate.visible = false;
    group.children.filter((o) => o.isMesh && Math.abs(o.position.z + 127.95) < 0.01).forEach((o) => { o.visible = false; });
    if (!silent) { G.audio.gateCreak(grate.position); G.toast('Below, iron scrapes: the grate over the shaft and the bars at its foot swing open. A way straight down to the Bailey.', 'item', 4500); }
  };

  // Keep gate at the top of the east stair: locked.
  const kgate = new THREE.Group();
  for (let i = 0; i <= 4; i++) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.2, 0.08), M.iron); v.position.set(-1.5 + i * 0.75, 1.6, 0); kgate.add(v); }
  for (let j = 0; j < 3; j++) { const h = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.07, 0.07), M.iron); h.position.set(0, 0.5 + j * 1.2, 0); kgate.add(h); }
  kgate.position.set(242, K, -127.7);
  addHitbox(kgate, 3.2, 3.2, 0.4, 0, 1.6, 0);
  group.add(kgate);
  const kgateBox = G.physics.addStatic(makeBox(240.4, K, -127.9, 243.6, K + 3.4, -127.5));
  const openKeepGate = (silent = false) => {
    q.setFlag('keepGateOpen', true);
    if (G.physics.statics.includes(kgateBox)) G.physics.removeStatic(kgateBox);
    kgate.rotation.y = -1.4; kgate.position.x = 240.6;
    if (!silent) G.audio.door && G.audio.door(kgate.position, 'gate');
  };
  const keepLock = new Lock({ name: 'Keep gate', level: 3, pos: kgate.position.clone().setY(K + 1.2), onOpen: () => openKeepGate() });
  lockedUsable(kgate, keepLock);
  const keyCheck = kgate.userData.interact;
  const basePrompt = keyCheck.prompt, baseUse = keyCheck.use;
  keyCheck.prompt = () => (!keepLock.open && q.hasItem('keep_key') ? { text: '[E] Unlock with the Keep Gate Key', sub: 'Keep gate' } : basePrompt());
  keyCheck.use = () => { if (!keepLock.open && q.hasItem('keep_key')) { keepLock._open('key'); return; } baseUse(); };

  // Keep hall: walls with a south door, roof, and inside the throne, heirlooms and the lever.
  b.block(202, K, -143, 232, K + 9, -142);                         // north
  b.block(202, K, -142, 203, K + 9, -131);                         // west
  b.block(231, K, -142, 232, K + 9, -131);                         // east
  b.block(202, K, -131, 215, K + 9, -130);                         // south, west of the door
  b.block(219, K, -131, 232, K + 9, -130);                         // south, east of the door
  b.block(215, K + 4.5, -131, 219, K + 9, -130);                   // over the door
  b.block(201.5, K + 9, -143.5, 232.5, K + 10, -129.5, M.dark);   // roof
  b.merlons(201.5, 232.5, -130.2, -129.5, K + 10, true);
  b.tower(202, -143, 2.8, K, 13);
  b.tower(232, -143, 2.8, K, 13);
  banner(group, 213.2, K + 6.5, -129.4, 0, '#5a1e1e');
  banner(group, 220.8, K + 6.5, -129.4, 0, '#5a1e1e');
  const keepFire = brazier(group, 217, K, -135.5, { light: 14, range: 13 });
  fires.push(keepFire, brazier(group, 213, K, -128.8), brazier(group, 221, K, -128.8));
  // Throne and dais.
  b.block(212, K, -142, 222, K + 0.4, -139, M.flag);
  const throne = new THREE.Group();
  // Solid base down to the dais (seat top stays at 0.9, back top at 2.8).
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 1.0), M.dark); seat.position.y = 0.45; throne.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.8, 0.3), M.dark); back.position.set(0, 1.4, -0.45); throne.add(back);
  throne.position.set(217, K + 0.4, -141); group.add(throne);
  // Heirlooms on a long table: taking them marks them stolen.
  b.block(205, K, -138, 209, K + 0.9, -133, M.wood, { tile: 1 });
  const loot = [['noble_signet', 206, -136.8], ['silver_candlestick', 207.6, -134.6], ['silver_candlestick', 206.2, -134.2]];
  loot.forEach(([id, x, z], li) => {
    if (q.flag(`keepLoot${li}`)) return;
    const m = buildModel(id === 'noble_signet' ? 'ring' : 'candlestick');
    m.scale.setScalar(1.6);
    m.position.set(x, K + 0.95, z);
    // A ring is mostly hole: give the small loot a solid pick box so aiming at it works.
    m.updateMatrixWorld(true);
    const lb = new THREE.Box3().setFromObject(m), ls = lb.getSize(new THREE.Vector3()), lc = lb.getCenter(new THREE.Vector3());
    addHitbox(m, Math.max(0.16, ls.x) / 1.6, Math.max(0.12, ls.y) / 1.6, Math.max(0.16, ls.z) / 1.6, (lc.x - x) / 1.6, (lc.y - m.position.y) / 1.6, (lc.z - z) / 1.6);
    group.add(m);
    usable(m, {
      prompt: () => ({ text: `[E] Steal ${ITEMS[id].name}`, sub: 'This belongs to the Keep. Honest merchants will know.' }),
      use: () => {
        q.giveItem(id, 1); markStolen(id, 1); q.setFlag(`keepLoot${li}`, true);
        group.remove(m); G.audio.pickup && G.audio.pickup();
        G.toast(`You pocket the ${ITEMS[id].name}. (Stolen)`, 'warn', 2600);
      },
    });
  });
  // The lever (east wall inside).
  const lever = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.3), M.iron); lever.add(plate);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 6), M.iron); arm.position.set(-0.2, 0.15, 0); arm.rotation.z = 0.7; lever.add(arm);
  lever.position.set(230.9, K + 1.3, -134); group.add(lever);
  addHitbox(lever, 0.5, 0.8, 0.5, -0.15, 0, 0);
  usable(lever, {
    prompt: () => (q.flag('keepShortcutOpen') ? { text: 'The lever is down', sub: 'The shaft to the Bailey is open' } : { text: '[E] Pull the lever', sub: 'An iron rod runs from it down into the floor' }),
    use: () => { if (q.flag('keepShortcutOpen')) return; arm.rotation.z = -0.7; openShortcut(); },
  });

  // ===== restore + tick ============================================================================
  G.restorers.push(() => {
    if (q.flag('tollPaid')) openPortcullis(true);
    if (q.flag('keepGateOpen')) { keepLock.open = true; openKeepGate(true); }
    if (q.flag('keepShortcutOpen')) { arm.rotation.z = -0.7; openShortcut(true); }
  });
  mergeStatic(group);
  const people = [guard, qm, al, fenceP, ...folk];
  // threejs-performance: bake the static sub-assemblies (brazier stands, crates, racks, the throne,
  // shelves...) into the castle's per-material meshes. Anything that moves, toggles or answers E
  // stays separate: the portcullis, grates, keep gate, lever, people, usable/hitbox objects; flame
  // sprites and lights are lifted out first so their updaters keep working.
  {
    const live = new Set([port, grate, kgate, lever, ...people.map((p) => p.root)]);
    const bake = new THREE.Group(); group.add(bake);
    for (const c of [...group.children]) {
      if (!c.isGroup || c === bake || live.has(c)) continue;
      let interactive = false; c.traverse((o) => { if (o.userData.interact || o.userData.hitbox) interactive = true; });
      if (interactive) continue;
      const lift = []; c.traverse((o) => { if (o.isSprite || o.isLight || o.isPoints) lift.push(o); });
      for (const o of lift) group.attach(o);
      bake.attach(c);
    }
    const flat = flatten(bake);
    group.remove(bake);
    flat.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
    group.add(flat);
  }
  region.updaters.push((dt) => {
    const t = performance.now() / 1000;
    const you = G.player.feet;
    for (const u of updaters) u(dt);
    for (const f of fires) f.update(t);
    for (const p of people) { const d2 = (p.root.position.x - you.x) ** 2 + (p.root.position.z - you.z) ** 2; p.root.visible = d2 < 45 * 45; if (p.root.visible) p.update(t, you); }
  });
  return { group, boxes: b.boxes };
}
