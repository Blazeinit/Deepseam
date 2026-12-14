// Deepseam — Timber Mine generator (procedural-mine-builder + subterranean-open-world skills).
//
// generateMine({ seed, start, ... }) returns a region spec: galleries laid out from a seeded
// random walk (main gallery, side branches ending in ore rooms, a winze down to a lower level,
// a boss cavern at the bottom, one secret branch behind rubble), and a populate() that dresses
// every gallery with braced timber frames, rails and sleepers along the haulage ways, minecarts,
// hanging lanterns, mineable ore veins, miners' husks and crawlers.
//
// All repeated parts (posts, caps, sleepers, rails) are InstancedMesh: one draw call per kind.

import * as THREE from 'three';
import { G } from '../game.js';
import { rng } from '../noise.js';
import { registerLight, flicker } from '../lighting.js';
import { scatterDecor } from '../deeps/decor.js';
import { CreatureManager } from '../deeps/creatures.js';
import { crackedWall, chest, oreVein, arenaGate, memoryFragment } from '../deeps/features.js';
import { PaleMaw } from '../deeps/bosses.js';
import { textureLibrary } from '../ProceduralTextures.js';
import { mergeStatic } from '../graphics/mergeStatic.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _e = new THREE.Euler();

/** A wandering polyline: from `from` (x, z, floor) along heading `deg`, n steps of `step` m. */
function walk(r, from, deg, n, step, drop, jitter = 0.25) {
  const pts = [from.slice()];
  let [x, z, y] = from, a = (deg * Math.PI) / 180;
  for (let i = 0; i < n; i++) {
    a += (r() - 0.5) * jitter;
    x += Math.cos(a) * step; z += Math.sin(a) * step; y -= drop * step;
    pts.push([Math.round(x * 10) / 10, Math.round(z * 10) / 10, Math.round(y * 100) / 100]);
  }
  return pts;
}

export function generateMine({ id = 'hollowdeep', seed = 11, start, seam, bounds, title, sub }) {
  const r = rng(seed);
  const shapes = [seam];
  const galleries = [];   // { pts, w, rails }
  const rooms = [];       // ore rooms { x, z, floor, r }
  // Upper haulage way: east and slowly down.
  const main = walk(r, start, 0, 9, 16, 0.07, 0.35);
  galleries.push({ pts: main, w: 3.6, rails: true });
  // Side branches to ore rooms (north, south, north).
  [[2, -90], [5, 90], [7, -80]].forEach(([at, deg], i) => {
    const p = main[at];
    const br = walk(r, p, deg + (r() - 0.5) * 20, 2, 13, 0.02, 0.4);
    galleries.push({ pts: br, w: 3.0, rails: false });
    const end = br[br.length - 1];
    const room = { x: end[0] + Math.cos((deg * Math.PI) / 180) * 6, z: end[1] + Math.sin((deg * Math.PI) / 180) * 6, floor: end[2] - 0.3, r: 8 + r() * 2 };
    rooms.push(room);
    shapes.push({ kind: 'cave', id: `ore_room${i}`, x: room.x, z: room.z, rx: room.r, rz: room.r * 0.85, floor: room.floor, height: 6, bowl: 0.4, bumps: 0.3, rough: 0.25, seed: 50 + i });
  });
  // The winze: down and round to the lower level, which runs back west to the boss cavern.
  const end = main[main.length - 1];
  const winze = [end, [end[0] + 12, end[1] + 14, end[2] - 2], [end[0] + 14, end[1] + 38, end[2] - 7], [end[0] - 2, end[1] + 58, end[2] - 12], [end[0] - 26, end[1] + 68, end[2] - 16]];
  galleries.push({ pts: winze, w: 3.2, rails: false });
  const lower = walk(r, winze[winze.length - 1], 180, 3, 14, 0.03, 0.3);
  galleries.push({ pts: lower, w: 3.6, rails: true });
  const last = lower[lower.length - 1];
  const arena = { x: last[0] - 22, z: last[1] + 4, r: 17, floor: last[2] - 1.5 };
  const neck = [[last[0], last[1], last[2], 3.6], [last[0] - 6, last[1] + 1, last[2] - 0.8, 3.2]];
  galleries.push({ pts: neck, w: 3.2, rails: false });
  shapes.push({ kind: 'cave', id: 'maw_gallery', x: arena.x, z: arena.z, rx: 20, rz: 17, floor: arena.floor, height: 16, bowl: 1, bumps: 0.6, rough: 0.2, seed: 60 });
  // The secret: a branch off the lower gallery, sealed with rubble, to a silver room.
  const l1 = lower[1];
  const secret = [[l1[0], l1[1], l1[2]], [l1[0] + 3, l1[1] + 12, l1[2] + 0.4], [l1[0] + 6, l1[1] + 20, l1[2] + 0.6]];
  galleries.push({ pts: secret, w: 2.6, rails: false, secret: true });
  const silverRoom = { x: l1[0] + 8, z: l1[1] + 27, floor: l1[2] + 0.5, r: 6.5 };
  shapes.push({ kind: 'cave', id: 'silver_room', x: silverRoom.x, z: silverRoom.z, rx: 6.5, rz: 6, floor: silverRoom.floor, height: 5, bowl: 0.2, seed: 61 });
  galleries.forEach((g, i) => shapes.push({ kind: 'tunnel', id: `gallery${i}`, seed: 40 + i, h: 3.4, w: g.w, rough: 0.55, pts: g.pts }));

  const lanternLights = [];
  galleries.forEach((g) => { for (let i = 1; i < g.pts.length; i += 2) lanternLights.push({ x: g.pts[i][0], y: g.pts[i][2] + 2.6, z: g.pts[i][1], color: [1, 0.62, 0.28], intensity: 0.8, range: 14 }); });

  return {
    id, seed, bounds, cell: 0.5, voxel: 0.9, crag: 0.45,
    tint: [0.7, 0.62, 0.55], moss: 0.1, bakedAmbient: [0.035, 0.03, 0.025],
    shapes,
    decor(region, x0, z0, size) { return scatterDecor(region, x0, z0, size, { tries: 500, stalactites: 0.12, stalagmites: 0.02, glowcaps: 0.03 }); },
    bakedLights: [...lanternLights, { x: arena.x, y: arena.floor + 6, z: arena.z, color: [0.7, 0.65, 0.6], intensity: 0.5, range: 30 }],
    zones: [
      { id: 'maw_gallery', title: "The Maw's Gallery", sub: 'The miners dug too deep here', box: [arena.x - 24, arena.floor - 8, arena.z - 22, arena.x + 24, arena.floor + 20, arena.z + 22], fog: 0x0c0a08, density: 0.04, ambient: 0.4, drone: 46, checkpoint: { x: last[0] + 4, y: last[2], z: last[1], yaw: Math.PI / 2 } },
      { id, title, sub, flag: 'hollowdeepReached', box: [bounds[0], -70, bounds[1], bounds[2], 0, bounds[3]], fog: 0x0a0806, density: 0.05, ambient: 0.45, drone: 110, checkpoint: { x: start[0] + 2, y: start[2], z: start[1], yaw: -Math.PI / 2 } },
    ],
    populate(region) {
      const f = region.field;
      const L = textureLibrary();
      const timber = L.timber, iron = L.iron;
      // --- instanced timber frames, sleepers, rails --------------------------------------
      const posts = [], caps = [], sleepers = [], rails = [];
      for (const g of galleries) {
        if (g.secret) continue;
        for (let i = 0; i < g.pts.length - 1; i++) {
          const a = g.pts[i], b = g.pts[i + 1];
          const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
          const ux = dx / len, uz = dz / len, nx = -uz, nz = ux;
          const yaw = Math.atan2(dx, dz);
          for (let d = 1.5; d < len; d += 3.5) {
            const x = a[0] + ux * d, z = a[1] + uz * d;
            const fl = f.floorAt(x, z), cl = Math.min(f.ceilAt(x, z), fl + 3.3);
            const h = Math.max(2.4, cl - fl - 0.15);
            const half = g.w / 2 - 0.35;
            for (const side of [-1, 1]) {
              _p.set(x + nx * half * side, fl + h / 2 - 0.05, z + nz * half * side);
              _e.set((r() - 0.5) * 0.05, yaw, (r() - 0.5) * 0.06); _q.setFromEuler(_e); _s.set(0.22, h, 0.22);
              posts.push(_m.compose(_p, _q, _s).clone());
            }
            _p.set(x, fl + h, z); _e.set(0, yaw + Math.PI / 2, 0); _q.setFromEuler(_e); _s.set(g.w - 0.4, 0.24, 0.26);
            caps.push(_m.compose(_p, _q, _s).clone());
          }
          if (g.rails) {
            for (let d = 0.4; d < len; d += 0.9) {
              const x = a[0] + ux * d, z = a[1] + uz * d;
              _p.set(x, f.floorAt(x, z) + 0.05, z); _e.set(0, yaw + Math.PI / 2, 0); _q.setFromEuler(_e); _s.set(1.5, 0.08, 0.22);
              sleepers.push(_m.compose(_p, _q, _s).clone());
            }
            for (const side of [-0.5, 0.5]) {
              const mx = (a[0] + b[0]) / 2 + nx * side, mz = (a[1] + b[1]) / 2 + nz * side;
              const ya = f.floorAt(a[0], a[1]), yb = f.floorAt(b[0], b[1]);
              _p.set(mx, (ya + yb) / 2 + 0.13, mz);
              _e.set(-Math.atan2(yb - ya, len), yaw, 0, 'YXZ'); _q.setFromEuler(_e); _s.set(0.07, 0.08, len);
              rails.push(_m.compose(_p, _q, _s).clone());
            }
          }
        }
      }
      const unit = new THREE.BoxGeometry(1, 1, 1);
      for (const [list, mat] of [[posts, timber], [caps, timber], [sleepers, timber], [rails, iron]]) {
        if (!list.length) continue;
        const im = new THREE.InstancedMesh(unit, mat, list.length);
        list.forEach((m, i) => im.setMatrixAt(i, m));
        im.computeBoundingSphere();
        im.userData.noRay = true;
        region.content.add(im);
      }
      // --- hanging lanterns (pooled lights) ----------------------------------------------
      const lampMat = new THREE.MeshStandardMaterial({ color: 0xffc070, emissive: 0xff9a40, emissiveIntensity: 2.2 });
      const lamps = [];
      lanternLights.forEach((Lb, i) => {
        if (i % 2) return;
        const fl = f.floorAt(Lb.x, Lb.z);
        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.22, 6), lampMat);
        lamp.position.set(Lb.x, fl + 2.5, Lb.z);
        region.content.add(lamp);
        const l = new THREE.PointLight(0xffa050, 12, 13, 1.6);
        l.position.set(Lb.x, fl + 2.4, Lb.z);
        registerLight(l, 0.5);
        lamps.push({ l, seed: i * 1.7 });
      });
      region.updaters.push(() => { const t = performance.now() / 1000; for (const x of lamps) x.l.intensity = 12 * flicker(t, x.seed, 0.18); });
      // --- minecarts --------------------------------------------------------------------
      const cartMat = textureLibrary().rustIron;
      const oreMat = new THREE.MeshStandardMaterial({ color: 0x7a4030, roughness: 0.9, flatShading: true });
      [[main[3], true], [main[6], false], [lower[2], true]].forEach(([p, ore]) => {
        const g = new THREE.Group();
        const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 1.6), cartMat); body.position.y = 0.6; g.add(body);
        for (const [wx, wz] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 10).rotateZ(Math.PI / 2), cartMat); w.position.set(wx, 0.2, wz); g.add(w); }
        if (ore) for (let i = 0; i < 6; i++) { const o = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 0), oreMat); o.position.set((i % 3 - 1) * 0.3, 1.0, (Math.floor(i / 3) - 0.5) * 0.5); g.add(o); }
        g.position.set(p[0], f.floorAt(p[0], p[1]) + 0.05, p[1]);
        g.rotation.y = 0.05;
        region.content.add(g);
      });
      // --- ore veins on the ore-room walls --------------------------------------------------
      rooms.forEach((room, ri) => {
        for (let k = 0; k < 3; k++) {
          const a = ri * 1.3 + k * 2.1;
          let x = room.x, z = room.z;
          for (let d = 0; d < room.r + 4; d += 0.25) { const tx = room.x + Math.cos(a) * d, tz = room.z + Math.sin(a) * d; if (f.sdfAt(tx, tz) > -0.4) break; x = tx; z = tz; }
          oreVein(region, `vein${ri}_${k}`, { x, y: f.floorAt(x, z) + 1.2, z, nx: -Math.cos(a), nz: -Math.sin(a), kind: k === 2 && ri === 1 ? 'silver_ore' : 'iron_ore' });
        }
      });
      for (let k = 0; k < 3; k++) {
        const a = 0.5 + k * 1.9;
        let x = silverRoom.x, z = silverRoom.z;
        for (let d = 0; d < 10; d += 0.25) { const tx = silverRoom.x + Math.cos(a) * d, tz = silverRoom.z + Math.sin(a) * d; if (f.sdfAt(tx, tz) > -0.4) break; x = tx; z = tz; }
        oreVein(region, `silver${k}`, { x, y: f.floorAt(x, z) + 1.2, z, nx: -Math.cos(a), nz: -Math.sin(a), kind: 'silver_ore', uses: 2 });
      }
      // --- the secret, chests, creatures, the boss -----------------------------------------
      const s0 = secret[0], s1 = secret[1];
      crackedWall(region, 'secret_wall', { x: s0[0] + (s1[0] - s0[0]) * 0.35, z: s0[1] + (s1[1] - s0[1]) * 0.35, w: 3, h: 3.3, yaw: Math.atan2(s1[0] - s0[0], s1[1] - s0[1]) });
      chest(region, 'silver_chest', { x: silverRoom.x + 1.5, z: silverRoom.z + 1, items: [['silver_ore', 2], ['healing_draught', 1]], scrip: 40 });
      chest(region, 'foreman_chest', { x: rooms[0].x + 2, z: rooms[0].z, items: [['miners_pick', 1], ['tin_ration', 2]], scrip: 15 });
      const cm = new CreatureManager(region);
      region.creatures = cm;
      [main[2], main[4], main[7], rooms[1], lower[1], lower[2]].forEach((p, i) => {
        const x = p.x ?? p[0], z = p.z ?? p[1];
        cm.spawn(i % 3 === 2 ? 'crawler' : 'hollow', x + 1, z + 0.5, `husk${i}`);
      });
      // Squatters: bandits holed up in the third ore room, a crossbowman covering the branch.
      const sq = rooms[2];
      [[sq.x + 2, sq.z, 'bandit'], [sq.x - 2, sq.z + 2, 'bandit'], [sq.x, sq.z - 3, 'crossbow']].forEach(([x, z, t], i) => cm.spawn(t, x, z, `squatter${i}`));
      chest(region, 'squatter_stash', { x: sq.x - 3, z: sq.z - 1, items: [['tin_ration', 2], ['clean_water', 1]], scrip: 30 });
      const gate = arenaGate(region, { x: neck[1][0], z: neck[1][1], w: 4, h: 4.4, yaw: Math.PI / 2 });
      const placeFragment = () => memoryFragment(region, 'memory_order', { x: arena.x + 3, z: arena.z - 2, note: 'memory_order' });
      const boss = new PaleMaw(region, 'pale_maw', {
        x: arena.x, z: arena.z, arena: { x: arena.x, z: arena.z, r: 14 }, gate,
        reward: { items: [['maw_tooth', 1], ['healing_draught', 2]], scrip: 80, onDefeat: placeFragment },
      });
      if (boss.state === 'defeated') placeFragment();
      region.boss = boss;
      mergeStatic(region.content);
      void G;
    },
  };
}
