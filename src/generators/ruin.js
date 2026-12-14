// Deepseam — Ancient Ruin Dungeon generator (dungeon-scene-builder + arx-destructible-environment).
//
// generateRuin({ seed, start, ... }) returns a region spec for a buried barrow: dressed-stone
// rooms (field 'room' shapes: straight walls, barrel vaults) on a 3 x 3 grid stepping down one
// tier per row, joined by corridors (a spanning tree + one loop), clad in ashlar panels and ribs.
// Hazards: pressure-plate spikes in corridors, fire vents in two rooms. A vault behind a locked
// iron grille, a treasure room behind rubble, Hollows on patrol, and the Warden's hall last.

import * as THREE from 'three';
import { G } from '../game.js';
import { rng } from '../noise.js';
import { registerLight, flicker } from '../lighting.js';
import { CreatureManager } from '../deeps/creatures.js';
import { crackedWall, chest, spikeTrap, fireVent, arenaGate, memoryFragment } from '../deeps/features.js';
import { LanternWarden } from '../deeps/bosses.js';
import { Lock, lockedUsable, addHitbox } from '../interactables.js';
import { mergeStatic } from '../graphics/mergeStatic.js';
import { makeBox } from '../physics.js';
import { ashlarTextures } from '../castle/castle.js';
import { deepsMaterialWith } from '../deeps/rockMaterial.js';

// Dressed stone on the Deeps' baked-light triplanar material, so it is lit like the rock.
function ruinMat() { return deepsMaterialWith('ashlar', ashlarTextures(17, [122, 114, 102]), 0.42); }

export function generateRuin({ id = 'barrow', seed = 23, start, seam, bounds, title, sub }) {
  const r = rng(seed);
  const shapes = [seam];
  const SP = 34;
  const origin = { x: start[0] - SP, z: start[1] + 18 };
  const rooms = [];
  for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) {
    const last = row === 2 && col === 1;
    const hx = last ? 13 : 5 + r() * 3, hz = last ? 12 : 5 + r() * 3;
    rooms.push({
      row, col, hx, hz,
      x: origin.x + col * SP + (r() - 0.5) * 4,
      z: origin.z + row * SP + hz + (r() - 0.5) * 3,
      floor: start[2] - 1.5 - row * 3.2 - (r() * 0.6),
      height: last ? 7 : 4.2, boss: last,
    });
  }
  rooms.forEach((rm, i) => shapes.push({ kind: 'room', id: `room${i}`, x: rm.x, z: rm.z, hx: rm.hx, hz: rm.hz, floor: rm.floor, height: rm.height, vault: rm.boss ? 4 : 2.2, seed: 80 + i }));
  // Corridors: entry -> top middle; a spanning tree over the grid; one extra loop.
  const corr = [];
  const link = (a, b, w = 2.6) => {
    const A = rooms[a], B = rooms[b];
    const mid = A.row === B.row ? [(A.x + B.x) / 2, (A.z + B.z) / 2 + (r() - 0.5) * 3] : [(A.x + B.x) / 2 + (r() - 0.5) * 3, (A.z + B.z) / 2];
    corr.push({ a, b, pts: [[A.x, A.z, A.floor], [mid[0], mid[1], (A.floor + B.floor) / 2], [B.x, B.z, B.floor]], w });
  };
  link(1, 0); link(1, 2); link(0, 3); link(2, 5); link(3, 4); link(4, 7); link(5, 8); link(3, 6); link(1, 4);
  corr.forEach((c, i) => shapes.push({ kind: 'tunnel', id: `corr${i}`, seed: 90 + i, h: 3.4, w: c.w, rough: 0.15, pts: c.pts }));
  // Entry from the SE Stair into the top-middle room.
  shapes.push({ kind: 'tunnel', id: 'entry', seed: 99, h: 3.6, w: 3.2, rough: 0.3, pts: [[start[0], start[1], start[2]], [rooms[1].x, rooms[1].z - rooms[1].hz + 1, rooms[1].floor]] });
  // Secret treasure room off room 6 (west), behind rubble.
  const r6 = rooms[6];
  const tre = { x: r6.x - r6.hx - 12, z: r6.z, floor: r6.floor + 0.2 };
  shapes.push({ kind: 'tunnel', id: 'secret', seed: 98, h: 3, w: 2.4, rough: 0.3, pts: [[r6.x - r6.hx + 1, r6.z, r6.floor], [tre.x + 3, tre.z, tre.floor]] });
  shapes.push({ kind: 'room', id: 'treasury', x: tre.x, z: tre.z, hx: 4, hz: 4, floor: tre.floor, height: 3.6, vault: 1.6, seed: 97 });
  const boss = rooms[7];

  const braziers = rooms.map((rm) => ({ x: rm.x, y: rm.floor + 2.5, z: rm.z, color: [1, 0.55, 0.25], intensity: rm.boss ? 0.4 : 1.1, range: 18 }));
  return {
    id, seed, bounds, cell: 0.5, voxel: 0.8, crag: 0.18,
    tint: [0.72, 0.68, 0.62], moss: 0.15, bakedAmbient: [0.08, 0.075, 0.07],
    shapes,
    bakedLights: [...braziers, { x: boss.x, y: boss.floor + 4, z: boss.z, color: [0.4, 0.7, 1.0], intensity: 0.6, range: 28 }],
    zones: [
      { id: 'warden_hall', title: "The Warden's Hall", sub: 'The First Diggers left a keeper', box: [boss.x - boss.hx - 2, boss.floor - 4, boss.z - boss.hz - 2, boss.x + boss.hx + 2, boss.floor + 14, boss.z + boss.hz + 2], fog: 0x07090c, density: 0.035, ambient: 0.4, drone: 40, checkpoint: { x: rooms[4].x, y: rooms[4].floor, z: rooms[4].z, yaw: Math.PI } },
      { id, title, sub, flag: 'barrowReached', box: [bounds[0], -70, bounds[1], bounds[2], 0, bounds[3]], fog: 0x08080a, density: 0.05, ambient: 0.42, drone: 72, checkpoint: { x: rooms[1].x, y: rooms[1].floor, z: rooms[1].z, yaw: Math.PI } },
    ],
    populate(region) {
      const f = region.field;
      const M = ruinMat();
      const panel = (x0, y0, z0, x1, y1, z1, collide = false) => {
        const g = region.bakeGeometry(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
        const m = new THREE.Mesh(g, M);
        m.receiveShadow = true;
        region.content.add(m);
        if (collide) G.physics.addStatic(makeBox(x0, y0, z0, x1, y1, z1));
        return m;
      };
      // Ashlar cladding along each room wall, with gaps where a corridor meets it.
      for (const rm of [...rooms, { ...tre, hx: 4, hz: 4, height: 3.6 }]) {
        const H = rm.height + 0.6;
        for (const side of ['n', 's', 'e', 'w']) {
          const along = side === 'n' || side === 's' ? 'x' : 'z';
          const L = along === 'x' ? rm.hx : rm.hz;
          for (let t = -L; t < L - 0.01; t += 2) {
            const a = t, b = Math.min(L, t + 2);
            const mx = along === 'x' ? rm.x + (a + b) / 2 : rm.x + (side === 'e' ? rm.hx + 0.6 : -rm.hx - 0.6);
            const mz = along === 'z' ? rm.z + (a + b) / 2 : rm.z + (side === 's' ? rm.hz + 0.6 : -rm.hz - 0.6);
            if (f.sdfAt(mx, mz) < -0.4) continue; // a corridor opens here
            if (along === 'x') { const zz = side === 's' ? rm.z + rm.hz - 0.05 : rm.z - rm.hz + 0.05; panel(rm.x + a, rm.floor - 0.2, zz - 0.15, rm.x + b, rm.floor + H, zz + 0.15); }
            else { const xx = side === 'e' ? rm.x + rm.hx - 0.05 : rm.x - rm.hx + 0.05; panel(xx - 0.15, rm.floor - 0.2, rm.z + a, xx + 0.15, rm.floor + H, rm.z + b); }
          }
        }
        // Vault ribs and corner pilasters.
        const ribs = Math.floor((rm.hz * 2) / 4);
        for (let i = 0; i <= ribs; i++) {
          const z = rm.z - rm.hz + (i * rm.hz * 2) / Math.max(1, ribs);
          const rib = new THREE.Mesh(region.bakeGeometry(new THREE.TorusGeometry(rm.hx, 0.25, 6, 18, Math.PI).scale(1, 0.55, 1).translate(rm.x, rm.floor + rm.height - 0.3, z)), M);
          region.content.add(rib);
        }
        for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) panel(rm.x + sx * rm.hx - 0.5, rm.floor - 0.1, rm.z + sz * rm.hz - 0.5, rm.x + sx * rm.hx + 0.5, rm.floor + rm.height + 0.6, rm.z + sz * rm.hz + 0.5);
        // Flagstone floor (visual).
        const fl = new THREE.Mesh(region.bakeGeometry(new THREE.BoxGeometry(rm.hx * 2, 0.06, rm.hz * 2).translate(rm.x, rm.floor + 0.02, rm.z)), M);
        fl.userData.noRay = true;
        region.content.add(fl);
      }
      // Braziers in each room (pooled lights).
      const fires = [];
      rooms.forEach((rm, i) => {
        if (rm.boss) return;
        const x = rm.x + rm.hx - 1.4, z = rm.z - rm.hz + 1.4;
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.22, 0.3, 8), new THREE.MeshStandardMaterial({ color: 0x2b2a28, metalness: 0.7, roughness: 0.5 }));
        bowl.position.set(x, rm.floor + 0.95, z);
        const coals = new THREE.Mesh(new THREE.CircleGeometry(0.32, 8).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1a0e08, emissive: 0xff5a10, emissiveIntensity: 2 }));
        coals.position.set(x, rm.floor + 1.08, z);
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.8, 6), bowl.material); leg.position.set(x, rm.floor + 0.4, z);
        region.content.add(bowl, coals, leg);
        const l = new THREE.PointLight(0xff8a3a, 16, 15, 1.6);
        l.position.set(x, rm.floor + 1.8, z);
        registerLight(l, 0.6);
        fires.push({ l, seed: i * 2.3 });
      });
      region.updaters.push(() => { const t = performance.now() / 1000; for (const q of fires) q.l.intensity = 16 * flicker(t * 1.2, q.seed, 0.25); });

      // Hazards.
      corr.forEach((c, i) => { if (i % 3 === 1) spikeTrap(region, { x: c.pts[1][0], z: c.pts[1][1], size: 2.2 }); });
      fireVent(region, { x: rooms[3].x - 2, z: rooms[3].z, period: 4.2 });
      fireVent(region, { x: rooms[3].x + 2, z: rooms[3].z + 1.5, period: 4.2, offset: 2.1 });
      fireVent(region, { x: rooms[5].x, z: rooms[5].z, period: 3.6 });

      // The vault: room 8 is barred by an iron grille (lock 2) where its corridor enters.
      const c58 = corr.find((c) => c.a === 5 && c.b === 8);
      const gp = c58.pts[2], gq = c58.pts[1];
      const gx = gp[0] + (gq[0] - gp[0]) * 0.55, gz = gp[1] + (gq[1] - gp[1]) * 0.55, gy = f.floorAt(gx, gz);
      const grille = new THREE.Group();
      const iron = new THREE.MeshStandardMaterial({ color: 0x2b2a2a, metalness: 0.8, roughness: 0.45 });
      for (let i = 0; i <= 5; i++) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.07, 3.2, 0.07), iron); v.position.set(-1.4 + i * 0.56, 1.6, 0); grille.add(v); }
      for (let j = 0; j < 3; j++) { const h = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.06, 0.06), iron); h.position.set(0, 0.6 + j * 1.1, 0); grille.add(h); }
      grille.position.set(gx, gy, gz);
      grille.rotation.y = Math.atan2(gq[0] - gp[0], gq[1] - gp[1]) + Math.PI / 2;
      addHitbox(grille, 3, 3.2, 0.4, 0, 1.6, 0);
      region.content.add(grille);
      const gbox = G.physics.addStatic(makeBox(gx - 1.6, gy, gz - 1.6, gx + 1.6, gy + 3.2, gz + 1.6));
      const wkey = `${region.id}:vault_grille`;
      const W = (G.quest.state.world = G.quest.state.world || {});
      const openVault = () => { W[wkey] = 'open'; if (G.physics.statics.includes(gbox)) G.physics.removeStatic(gbox); grille.position.y = gy + 3.0; };
      const lock = new Lock({ name: 'Vault grille', level: 2, pos: new THREE.Vector3(gx, gy + 1.2, gz), onOpen: openVault });
      lockedUsable(grille, lock);
      if (W[wkey] === 'open') { lock.open = true; openVault(); }
      chest(region, 'vault_chest', { x: rooms[8].x, z: rooms[8].z, items: [['watch_saber', 1], ['leather_cuirass', 1], ['healing_draught', 2]], scrip: 70 });
      chest(region, 'room0_chest', { x: rooms[0].x - 2, z: rooms[0].z + 1, items: [['stamina_brew', 2], ['linen_bandage', 2]], scrip: 12 });
      // The treasury, behind rubble.
      crackedWall(region, 'treasury_wall', { x: r6.x - r6.hx - 2.5, z: r6.z, w: 3, h: 3.2, yaw: Math.PI / 2 });
      chest(region, 'treasury_chest', { x: tre.x, z: tre.z, items: [['iron_longsword', 1], ['focus_tonic', 2]], scrip: 90 });

      // Hollows.
      const cm = new CreatureManager(region);
      region.creatures = cm;
      // The Barrow's own dead: skeletons in every room (a second one in the larger halls).
      [0, 2, 3, 4, 5, 6, 8].forEach((i, k) => {
        cm.spawn('skeleton', rooms[i].x + 1.5, rooms[i].z - 1, `skel${k}`);
        if (rooms[i].hx * rooms[i].hz > 45) cm.spawn('skeleton', rooms[i].x - 2, rooms[i].z + 1.5, `skelb${k}`);
      });
      cm.spawn('crawler', rooms[4].x - 2, rooms[4].z + 2, 'crawler0');

      // The Warden's hall.
      const c47 = corr.find((c) => c.a === 4 && c.b === 7);
      const n = c47.pts[2], m = c47.pts[1];
      const ex = boss.x + (m[0] - n[0]) * 0.0, ez = boss.z - boss.hz - 1.5;
      const gate = arenaGate(region, { x: ex, z: ez, w: 4, h: 4.4, yaw: 0 });
      const placeFragment = () => memoryFragment(region, 'memory_lantern', { x: boss.x - 3, z: boss.z + boss.hz - 2, note: 'memory_lantern' });
      const warden = new LanternWarden(region, 'lantern_warden', {
        x: boss.x, z: boss.z + 3, arena: { x: boss.x, z: boss.z, r: Math.min(boss.hx, boss.hz) - 1 }, gate,
        reward: { items: [['warden_lantern', 1], ['healing_draught', 2]], scrip: 120, onDefeat: placeFragment },
      });
      if (warden.state === 'defeated') placeFragment();
      region.boss = warden;
      mergeStatic(region.content);
      void ex;
    },
  };
}
