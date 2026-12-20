// Deepseam — the Great Cavern ("the Hollow Sea"): the heart of the Deeps.
//
// subterranean-open-world: a ~330 m multi-tier cavern you navigate by sight. Landmarks:
//   * the castle carved into the north cliff (warm firelight; castle/castle.js)
//   * the underground river running out of the castle cistern, south to a sinkhole pool
//   * crystal spires, colour-coded: cyan (west, toward the Grotto), violet (east, toward the
//     Hollowdeep), amber (by the mine gallery), smaller ones marking the two southern branches
// Tiers: the West Terrace where you arrive (cliffs, one ramp down), the river floor, the East
// Terrace (cliffs, one ramp up). Four S-bend branches lead off (links.js).

import * as THREE from 'three';
import { G } from '../../game.js';
import { registerLight, flicker } from '../../lighting.js';
import { WORLD_SEED, EAST_CRACK, EAST_GALLERY, SW_CRAWL, SE_STAIR } from '../links.js';
import { scatterDecor, crystalSpire, decorKit, riverWaterMaterial, stoneBridge } from '../decor.js';
import { buildCastle } from '../../castle/castle.js';
import { buildTallowQuay, TALLOW_QUAY } from '../../town/tallowQuay.js';
import { CreatureManager } from '../creatures.js';
import { chest, crackedWall } from '../features.js';
import { MaterialLibrary as ML } from '../../graphics/MaterialLibrary.js';

const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** River centreline x for a given z (flows south from the castle cistern). */
export const riverX = (z) => 215 + 20 * Math.sin((z + 100) * 0.022) + 6 * Math.sin(z * 0.061);
export const RIVER = { surface: -19.6, bed: -21.2, z0: -101, z1: 112 };
export const CASTLE = { x: 215, z: -118, plaza: -12 };

const SPIRES = [
  { x: 138, z: 74, h: 19, col: 'cyan', seed: 1 },
  { x: 302, z: 12, h: 23, col: 'violet', seed: 2 },
  { x: 352, z: 52, h: 14, col: 'amber', seed: 3 },
  { x: 112, z: 98, h: 11, col: 'cyan', seed: 4 },
  { x: 282, z: 96, h: 12, col: 'violet', seed: 5 },
];
const COLORS = { cyan: [0.25, 0.85, 1.0], violet: [0.62, 0.35, 1.0], amber: [1.0, 0.6, 0.2] };
const HEX = { cyan: 0x40d8ff, violet: 0x9c5cff, amber: 0xff9a3a };

function floorMod(x, z, f) {
  if (x < 66 || x > 394) return f;
  // West Terrace: a cliff at x~112, walkable ramp near z -11.
  const wW = 3 + 18 * (1 - smooth(6, 13, Math.abs(z + 11)));
  f += 5.5 * (1 - smooth(112 - wW / 2, 112 + wW / 2, x));
  // East Terrace: a cliff at x~318, ramp near z 38.
  const eW = 3 + 18 * (1 - smooth(6, 13, Math.abs(z - 38)));
  f += 3.5 * smooth(318 - eW / 2, 318 + eW / 2, x);
  // Castle plaza: levelled flagstones in front of the north cliff.
  const plaza = smooth(255, 245, x) * smooth(172, 182, x) * smooth(-86, -96, z);
  f = f + (CASTLE.plaza - f) * plaza;
  // The river channel.
  const d = Math.abs(x - riverX(z));
  const inRiver = smooth(9, 5.5, d) * smooth(RIVER.z0 - 6, RIVER.z0 + 4, z) * (1 - smooth(RIVER.z1 - 2, RIVER.z1 + 6, z));
  f = f + (RIVER.bed - f) * inRiver;
  // The cistern basin under Duskhold's lower ward (the river's source; the castle decks over it).
  const cis = smooth(205, 207, x) * smooth(225, 223, x) * smooth(-115, -113, z) * smooth(-97, -100, z);
  f = f + (RIVER.bed - f) * cis;
  // The sinkhole pool where the river ends.
  const pd = Math.hypot(x - riverX(RIVER.z1), z - RIVER.z1 - 4);
  f = f + (-24 - f) * smooth(13, 6, pd);
  return f;
}

export const GREAT_CAVERN = {
  id: 'great_cavern',
  seed: WORLD_SEED,
  bounds: [10.6, -150, 396, 150],
  cell: 1.0,
  voxel: 1.25,
  meshChunk: 64,
  crag: 1.1,
  tint: [0.74, 0.72, 0.74],
  moss: 0.35,
  bakedAmbient: [0.1, 0.115, 0.15],
  shapes: [
    EAST_CRACK, EAST_GALLERY, SW_CRAWL, SE_STAIR,
    { kind: 'cave', id: 'hollow_sea', x: 222, z: -8, rx: 152, rz: 124, rot: 0.04, floor: -12, height: 58, bowl: 2.5, bumps: 1.3, rough: 0.16, seed: 21 },
    // A side bay off the west terrace (good secret-cave territory) and the castle alcove.
    { kind: 'cave', id: 'west_bay', x: 92, z: -62, rx: 26, rz: 18, rot: 0.5, floor: -6.5, height: 16, bowl: 0.6, bumps: 0.5, seed: 22 },
    { kind: 'cave', id: 'castle_alcove', x: 215, z: -120, rx: 52, rz: 26, floor: -12, height: 46, bowl: 0, bumps: 0.2, rough: 0.12, seed: 23 },
  ],
  pillars: [[150, 40, 6.5], [262, 66, 7.5], [170, -52, 5], [334, -28, 6], [252, -58, 4.2], [128, -30, 3.6]],
  floorMod,
  decorAvoid: [[CASTLE.x, CASTLE.z + 8, 48], [258, -66, 32]], // castle; Tallow Quay's lanes
  decor(region, x0, z0, size) {
    // Crystals cluster around the spires; glowcaps by the western bay and the river.
    let crystals = 0, mat = null;
    for (const s of SPIRES) if (Math.hypot(x0 + size / 2 - s.x, z0 + size / 2 - s.z) < 60) { crystals = 0.08; mat = decorKit()[s.col === 'cyan' ? 'crystalCyan' : s.col === 'violet' ? 'crystalViolet' : 'crystalAmber']; }
    return scatterDecor(region, x0, z0, size, { tries: 900, stalactites: 0.34, stalagmites: 0.02, glowcaps: 0.08, crystals, crystalMat: mat });
  },
  shadeExtra(x, y, z, nx, ny, nz, out) {
    // Damp, darker stone and a teal sheen along the river; soot over the castle.
    const d = Math.abs(x - riverX(z));
    if (d < 14 && y < -15) { const k = 1 - d / 14; out[0] *= 1 - k * 0.25; out[1] *= 1 - k * 0.1; out[2] *= 1 - k * 0.05; out[4] += k * 0.02; out[5] += k * 0.03; }
  },
  bakedLights: [
    ...SPIRES.map((s) => ({ x: s.x, y: -10 + s.h * 0.5, z: s.z, color: COLORS[s.col], intensity: 1.3, range: 60 + s.h * 1.5 })),
    // Castle firelight washing the north cliff (braziers are real pooled lights too).
    { x: 215, y: -2, z: -104, color: [1.0, 0.55, 0.25], intensity: 1.0, range: 75 },
    { x: 215, y: 14, z: -110, color: [1.0, 0.5, 0.2], intensity: 0.3, range: 45 },
    // Faint river glow.
    ...[-60, -10, 40, 90].map((z) => ({ x: riverX(z), y: -19, z, color: [0.15, 0.5, 0.55], intensity: 0.6, range: 34 })),
  ],
  zones: [
    { id: 'east_crack', title: null, box: [11.2, -14, -14, 68, 6, 16], fog: 0x040404, density: 0.075, ambient: 0.32, drone: 150, checkpoint: { x: 14, y: -0.2, z: -0.6, yaw: -Math.PI / 2 } },
    { id: 'duskhold', title: 'Duskhold', sub: 'The castle in the cliff · Lower Ward, Bailey, Keep', flag: 'duskholdReached',
      box: [180, -24, -148, 250, 20, -95], fog: 0x120d0a, density: 0.016, ambient: 0.75, drone: 88,
      checkpoint: { x: 225, y: -4, z: -117, yaw: Math.PI } },
    { id: 'tallow_quay', title: 'Tallow Quay', sub: 'The lamp-lit lanes below Duskhold', flag: 'tallowQuayReached',
      box: [238, -26, -94, 282, 12, -38], fog: 0x140f0c, density: 0.012, ambient: 0.6, drone: 80,
      checkpoint: { x: 262, y: -12, z: -66, yaw: Math.PI / 2 } },
    { id: 'great_cavern', title: 'The Great Cavern', sub: 'The Hollow Sea · the heart of the Deeps', flag: 'greatCavernReached',
      box: [60, -40, -150, 396, 60, 150], fog: 0x18222c, density: 0.0088, ambient: 0.7, drone: 64,
      checkpoint: { x: 72, y: -6.5, z: -2, yaw: -Math.PI / 2 } },
  ],

  populate(region) {
    const f = region.field;
    const content = region.content;
    // Crystal spires: landmark meshes + a pooled light each (the pool picks the 6 nearest).
    for (const s of SPIRES) {
      const y = f.floorAt(s.x, s.z);
      const K = decorKit();
      const spire = crystalSpire(s.x, y, s.z, { height: s.h, seed: s.seed, mat: K[s.col === 'cyan' ? 'crystalCyan' : s.col === 'violet' ? 'crystalViolet' : 'crystalAmber'] });
      content.add(spire);
      const l = new THREE.PointLight(HEX[s.col], 40, 40 + s.h, 1.3);
      l.position.set(s.x, y + s.h * 0.55, s.z);
      registerLight(l, 0.5);
      const seed = s.seed * 3.7;
      region.updaters.push(() => { l.intensity = 40 * (0.85 + 0.15 * Math.sin(performance.now() / 900 + seed)); });
    }
    // The river: a ribbon of water following the channel, and the sinkhole pool.
    const segs = 90, half = 9;
    const pos = [], idx = [];
    for (let i = 0; i <= segs; i++) {
      const z = RIVER.z0 + (RIVER.z1 + 4 - RIVER.z0) * (i / segs);
      const x = riverX(z);
      pos.push(x - half, RIVER.surface, z, x + half, RIVER.surface, z);
      if (i < segs) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    rg.setIndex(idx);
    rg.computeVertexNormals();
    const water = riverWaterMaterial();
    const river = new THREE.Mesh(rg, water);
    river.userData.noRay = true;
    content.add(river);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(13, 40).rotateX(-Math.PI / 2), water);
    pool.position.set(riverX(RIVER.z1), RIVER.surface, RIVER.z1 + 4);
    pool.userData.noRay = true;
    content.add(pool);
    const cistern = new THREE.Mesh(new THREE.PlaneGeometry(19, 16).rotateX(-Math.PI / 2), water);
    cistern.position.set(215, RIVER.surface, -106.5);
    cistern.userData.noRay = true;
    content.add(cistern);
    region.updaters.push((dt) => { if (water.userData.uTime) water.userData.uTime.value += dt; });

    // Duskhold, carved into the north cliff.
    region.castle = buildCastle(region);
    region.town = buildTallowQuay(region);

    // --- The bandit camp in the West Bay: tents, a cookfire, a strongbox; they rob the river road.
    const cm = new CreatureManager(region);
    region.creatures = cm;
    const CX = 90, CZ = -60;
    const fy = f.floorAt(CX, CZ);
    const cloth = ML.get('wool', { color: 0x5a4a36, repeat: [3, 3], side: THREE.DoubleSide });
    const pole = ML.get('wood', { color: 0x6a4a30 });
    for (const [tx, tz, ry] of [[CX - 6, CZ - 5, 0.4], [CX + 5, CZ - 7, -0.5], [CX - 8, CZ + 4, 1.3]]) {
      const tent = new THREE.Group();
      // A-frame canvas: ridge along z at 1.8 m, skirts pegged out at +-1.3 m, a little sag.
      const tg = new THREE.BufferGeometry();
      const v = [], uv = [], idx = [];
      const NZ = 4, NS = 3;
      for (const sd of [-1, 1]) {
        const base = v.length / 3;
        for (let j = 0; j <= NS; j++) for (let i = 0; i <= NZ; i++) {
          const zz = -1.3 + 2.6 * (i / NZ), t = j / NS;
          v.push(sd * 1.3 * t, 1.8 * (1 - t) - Math.sin(t * Math.PI) * 0.12, zz); uv.push(i / NZ, t);
        }
        for (let j = 0; j < NS; j++) for (let i = 0; i < NZ; i++) { const a0 = base + j * (NZ + 1) + i; idx.push(a0, a0 + 1, a0 + NZ + 1, a0 + 1, a0 + NZ + 2, a0 + NZ + 1); }
      }
      tg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); tg.setIndex(idx); tg.computeVertexNormals();
      tent.add(new THREE.Mesh(tg, cloth));
      for (const pz of [-1.25, 1.25]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.8, 6), pole); p.position.set(0, 0.9, pz); tent.add(p); }
      const ridge = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.7, 6).rotateX(Math.PI / 2), pole); ridge.position.y = 1.75; tent.add(ridge);
      tent.position.set(tx, f.floorAt(tx, tz), tz); tent.rotation.y = ry;
      content.add(tent);
    }
    // Cookfire: ring of stones, charred logs, coals, a flame and a pooled light.
    const fire = new THREE.Group();
    const stone = ML.get('stone', { color: 0x8a8070 }), char = new THREE.MeshStandardMaterial({ color: 0x1a0e08, emissive: 0xff4a10, emissiveIntensity: 1.6, roughness: 1 });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; const st = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), stone); st.position.set(Math.cos(a) * 0.55, 0.08, Math.sin(a) * 0.55); st.scale.y = 0.7; fire.add(st); }
    for (let i = 0; i < 3; i++) { const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.8, 6).rotateZ(Math.PI / 2), char); lg.rotation.y = i * 1.05; lg.position.y = 0.1 + i * 0.04; fire.add(lg); }
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.9, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    flame.position.y = 0.55; flame.userData.noRay = true; fire.add(flame);
    fire.position.set(CX, fy, CZ); content.add(fire);
    const fl = new THREE.PointLight(0xff8a3a, 20, 16, 1.6); fl.position.set(CX, fy + 1.2, CZ); registerLight(fl, 0.8);
    region.updaters.push(() => { const t = performance.now() / 1000; const k = flicker(t * 1.4, 3.1, 0.3); fl.intensity = 20 * k; flame.scale.set(0.9 + 0.1 * k, 0.8 + 0.3 * k, 0.9 + 0.1 * k); });
    chest(region, 'bandit_strongbox', { x: CX + 7, z: CZ - 3, yaw: -1.2, items: [['silver_candlestick', 1], ['healing_draught', 1], ['iron_lockpick', 1]], scrip: 55 });
    [[CX + 2, CZ + 2, 'bandit'], [CX - 3, CZ - 2, 'bandit'], [CX + 4, CZ - 4, 'bandit'], [CX - 6, CZ + 8, 'crossbow'], [CX + 9, CZ - 10, 'crossbow']].forEach(([x, z, t], i) => cm.spawn(t, x, z, `bandit${i}`));
    // Bats roost round the spires.
    [[136, 70], [142, 78], [132, 76], [300, 18], [306, 8]].forEach(([x, z], i) => cm.spawn('bat', x, z, `bat${i}`));
    // A crawler nest down on the river bank.
    [[198, 40], [202, 46]].forEach(([x, z], i) => cm.spawn('crawler', x, z, `bank${i}`));

    // Stone bridges over the river.
    region.bridges = [];
    for (const z of [-38, 28, 76]) {
      const xc = riverX(z);
      const ax = xc - 12, bx = xc + 12;
      const a = [ax, f.floorAt(ax, z) + 0.05, z], b = [bx, f.floorAt(bx, z) + 0.05, z];
      const br = stoneBridge(G.physics, a, b, { w: 3.4, seed: Math.abs(z), floorAt: (x, zz) => f.floorAt(x, zz) });
      content.add(br.group);
      region.bridges.push(br);
    }
    // Creatures walk the field, not physics: give them the decks as ground (creatures.js _ground).
    region.walkBoxes = region.bridges.flatMap((b) => b.decks);
    region.walkLinks = region.bridges.map((b) => b.ends); // crossings a blocked chaser routes through

    // Wading: the river slows you and muffles your steps.
    region.updaters.push(() => {
      const p = G.player.feet;
      const inWater = p.y < RIVER.surface - 0.15 && ((Math.abs(p.x - riverX(p.z)) < 9.5 && p.z > RIVER.z0 && p.z < RIVER.z1 + 16) || (p.x > 205 && p.x < 225 && p.z > -115 && p.z < -97));
      G.player.wading = inWater;
    });
  },
};
