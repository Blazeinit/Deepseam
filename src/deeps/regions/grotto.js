// Deepseam — the Glowcap Grotto: a bioluminescent cave system south-west of the Great Cavern.
//
// Glow Hall (glowcaps to pick, crawlers) -> Crystal Pool (shards, a still pool) and, down the
// south passage, the Antechamber -> the Brood Nest (boss: the Brood Mother). A draught through a
// rubble plug in the Glow Hall's west wall leads to a secret grotto with a chest.
// Cold cyan light throughout (the colour Bram's cyan spires point you toward).

import * as THREE from 'three';
import { G } from '../../game.js';
import { WORLD_SEED, SW_CRAWL } from '../links.js';
import { scatterDecor, decorKit, riverWaterMaterial } from '../decor.js';
import { registerLight } from '../../lighting.js';
import { CreatureManager } from '../creatures.js';
import { crackedWall, chest, harvest, arenaGate, memoryFragment } from '../features.js';
import { BroodMother } from '../bosses.js';

const NEST = { x: 110, z: 312, r: 15 };
const TEAL = [0.15, 0.75, 0.65];

export const GROTTO = {
  id: 'glowcap_grotto',
  seed: WORLD_SEED,
  bounds: [20, 150, 200, 340],
  cell: 0.5,
  voxel: 0.9,
  crag: 0.6,
  tint: [0.6, 0.68, 0.66],
  moss: 0.7,
  bakedAmbient: [0.04, 0.08, 0.08],
  shapes: [
    SW_CRAWL,
    { kind: 'cave', id: 'glow_hall', x: 88, z: 200, rx: 26, rz: 19, rot: 0.2, floor: -13.6, height: 15, bowl: 0.8, bumps: 0.5, seed: 31 },
    { kind: 'tunnel', id: 'to_pool', seed: 32, h: 3.8, w: 3.4, pts: [[108, 206, -13.8], [124, 214, -14.6], [140, 216, -15.4]] },
    { kind: 'cave', id: 'crystal_pool', x: 156, z: 224, rx: 18, rz: 14, rot: -0.3, floor: -15.6, height: 12, bowl: 1.8, bumps: 0.3, seed: 33 },
    { kind: 'tunnel', id: 'south', seed: 34, h: 3.4, w: 3.0, pts: [[86, 216, -13.8], [80, 236, -15], [86, 254, -16.4], [96, 270, -17.8], [100, 280, -18.3]] },
    { kind: 'cave', id: 'antechamber', x: 100, z: 284, rx: 9, rz: 7, floor: -18.5, height: 7, bowl: 0.3, seed: 35 },
    { kind: 'tunnel', id: 'neck', seed: 36, h: 4.2, w: 3.0, pts: [[101, 289, -18.6], [107, 299, -19]] },
    { kind: 'cave', id: 'brood_nest', x: NEST.x, z: NEST.z, rx: 19, rz: 16, rot: 0.4, floor: -19.2, height: 15, bowl: 1.2, bumps: 0.4, seed: 37 },
    // The secret: behind rubble in the Glow Hall's west wall.
    { kind: 'tunnel', id: 'secret_crawl', seed: 38, h: 3.0, w: 2.4, pts: [[66, 196, -13.4], [52, 188, -13.1], [42, 178, -12.8]] },
    { kind: 'cave', id: 'secret_grotto', x: 36, z: 170, rx: 8, rz: 7, floor: -12.6, height: 6, bowl: 0.3, seed: 39 },
  ],
  pillars: [[94, 196, 1.6], [150, 228, 1.2]],
  decor(region, x0, z0, size) {
    return scatterDecor(region, x0, z0, size, { tries: 650, stalactites: 0.32, stalagmites: 0.05, glowcaps: 0.28, crystals: 0.06 });
  },
  bakedLights: [
    { x: 88, y: -11, z: 200, color: TEAL, intensity: 0.9, range: 30 },
    { x: 156, y: -13, z: 224, color: [0.3, 0.8, 1.0], intensity: 1.0, range: 26 },
    { x: 110, y: -16, z: 312, color: [0.55, 0.8, 0.25], intensity: 0.7, range: 26 },
    { x: 36, y: -11, z: 170, color: TEAL, intensity: 0.6, range: 12 },
    { x: 86, y: -12, z: 240, color: TEAL, intensity: 0.35, range: 14 },
  ],
  zones: [
    { id: 'brood_nest', title: 'The Brood Nest', sub: 'Something big breathes in here', box: [88, -28, 294, 134, -8, 334], fog: 0x0b1208, density: 0.04, ambient: 0.5, drone: 52, checkpoint: { x: 100, y: -18.5, z: 284, yaw: Math.PI } },
    { id: 'glowcap_grotto', title: 'The Glowcap Grotto', sub: 'Where the light grows on the walls', flag: 'grottoReached', box: [20, -30, 150, 200, 6, 340], fog: 0x06100f, density: 0.03, ambient: 0.55, drone: 96, checkpoint: { x: 92, y: -13.5, z: 176, yaw: Math.PI } },
  ],

  populate(region) {
    const cm = new CreatureManager(region);
    region.creatures = cm;
    // Crawlers in the Glow Hall and the Crystal Pool; two guarding the antechamber.
    [[80, 196], [98, 206], [90, 190], [150, 222], [160, 230], [97, 283], [104, 286]].forEach(([x, z], i) => cm.spawn('crawler', x, z, `crawler${i}`));
    [[86, 204], [92, 196], [154, 226]].forEach(([x, z], i) => cm.spawn('bat', x, z, `bat${i}`));
    // Harvest.
    [[76, 206], [100, 192], [84, 212], [70, 198]].forEach(([x, z], i) => harvest(region, `cap${i}`, { x, z, item: 'glowcap', n: 2 + (i % 2) }));
    [[150, 216], [166, 230], [160, 214]].forEach(([x, z], i) => harvest(region, `shard${i}`, { x, z, item: 'crystal_shard', n: 1 + (i % 2) }));
    // The still pool.
    const pool = new THREE.Mesh(new THREE.CircleGeometry(9, 28).rotateX(-Math.PI / 2), riverWaterMaterial());
    pool.position.set(156, -16.2, 224); pool.userData.noRay = true;
    region.content.add(pool);
    // Pooled lights: glow in the hall, the pool, the nest.
    for (const [x, y, z, c, i, r] of [[88, -10, 200, 0x40e8d0, 22, 28], [156, -12, 224, 0x50c8ff, 20, 24], [110, -14, 312, 0x9adf40, 16, 24]]) {
      const l = new THREE.PointLight(c, i, r, 1.4); l.position.set(x, y, z); registerLight(l, 0.4);
    }
    // The secret grotto.
    crackedWall(region, 'secret_wall', { x: 60, z: 192.4, w: 3.4, h: 3.4, yaw: Math.atan2(-14, -8) });
    chest(region, 'secret_chest', { x: 34, z: 168, yaw: 0.6, items: [['healing_draught', 2], ['focus_tonic', 1], ['crystal_shard', 2]], scrip: 25 });
    // The Brood Nest: gate across the neck, egg-sac decor, the boss.
    const gate = arenaGate(region, { x: 104, z: 294, w: 4.2, h: 4.6, yaw: Math.atan2(6, 10) });
    const K = decorKit();
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7, r = 9 + (i % 3) * 3;
      const egg = new THREE.Mesh(new THREE.SphereGeometry(0.5 + (i % 3) * 0.2, 10, 8), new THREE.MeshStandardMaterial({ color: 0x9fbf6a, emissive: 0x2a4a10, emissiveIntensity: 0.9, transparent: true, opacity: 0.85, roughness: 0.3 }));
      const x = NEST.x + Math.cos(a) * r, z = NEST.z + Math.sin(a) * r;
      egg.position.set(x, region.field.floorAt(x, z) + 0.3, z); egg.scale.y = 1.3;
      region.content.add(egg);
    }
    void K;
    const placeFragment = () => memoryFragment(region, 'memory_lift', { x: NEST.x + 2, z: NEST.z - 3, note: 'memory_lift' });
    const boss = new BroodMother(region, 'brood_mother', {
      x: NEST.x, z: NEST.z + 4, arena: NEST, gate, creatures: cm,
      reward: { items: [['brood_chitin', 1], ['healing_draught', 2]], scrip: 60, onDefeat: placeFragment },
    });
    if (boss.state === 'defeated') placeFragment();
    region.boss = boss;
  },
};
