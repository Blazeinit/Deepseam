// Deepseam — interactive features of the Deeps (arx-destructible-environment, tactile-interactions,
// procedural-mine-builder skills). Each records its state in quest.state.world['region:key'] so
// a broken wall stays broken and an emptied chest stays empty across saves.
//
//   crackedWall   a secret: a rubble plug sealing a passage. A power attack, a torch bash or a
//                 Shove brings it down. Faint draught-moths and a hairline glow hint at it.
//   chest         loot once: items + scrip.
//   oreVein       hold E to mine (any weapon or a pick): iron or silver ore, a few times.
//   harvest       pick glowcaps / break crystal shards.
//   spikeTrap     a pressure plate; spikes punch up a beat after you step on it (jump or run).
//   fireVent      a cracked gas vent that roars on a cycle.
//   arenaGate     a slab that drops behind you when a boss fight starts and lifts when it ends.

import * as THREE from 'three';
import { G } from '../game.js';
import { makeBox } from '../physics.js';
import { usable, addHitbox } from '../interactables.js';
import { decorKit, withRockAttrs } from './decor.js';
import { vnoise3 } from './field.js';
import { registerLight } from '../lighting.js';
import { buildModel } from '../models.js';
import { ITEMS } from '../data/items.js';
import { MaterialLibrary as ML } from '../graphics/MaterialLibrary.js';

const _v = new THREE.Vector3();
const world = () => (G.quest.state.world = G.quest.state.world || {});

/** A rubble wall sealing a secret passage. Plane of the wall: centred at (x, y, z), facing yaw. */
export function crackedWall(region, key, { x, z, y = null, w = 3.2, h = 3.4, yaw = 0, hint = true }) {
  const id = `${region.id}:${key}`;
  const fy = y ?? region.field.floorAt(x, z);
  if (world()[id] === 'broken') return null;
  const K = decorKit();
  const g = new THREE.Group();
  // A jumble of boulders packed into the opening.
  const rocks = [];
  for (let i = 0; i < 16; i++) {
    const s = 0.45 + ((i * 37) % 10) / 18;
    const geo = K.rubble;
    const m = new THREE.Mesh(geo, K.rock);
    m.position.set(((i % 4) - 1.5) * (w / 4) + Math.sin(i * 7) * 0.15, 0.4 + Math.floor(i / 4) * (h / 4.4) + Math.cos(i * 3) * 0.1, Math.sin(i * 13) * 0.2);
    m.scale.setScalar(s * 1.5);
    m.rotation.set(i, i * 2, i * 3);
    g.add(m);
    rocks.push(m);
  }
  if (hint) {
    // A hairline of light through the cracks: something is behind this.
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.6, 0.05), new THREE.MeshBasicMaterial({ color: 0x9ff0ff, transparent: true, opacity: 0.55 }));
    glow.position.set(0, h * 0.55, 0.35); glow.rotation.z = 0.3;
    glow.userData.noRay = true;
    g.add(glow);
  }
  g.position.set(x, fy, z);
  g.rotation.y = yaw;
  region.content.add(g);
  const hx = Math.abs(Math.cos(yaw)) * w / 2 + Math.abs(Math.sin(yaw)) * 0.6;
  const hz = Math.abs(Math.sin(yaw)) * w / 2 + Math.abs(Math.cos(yaw)) * 0.6;
  const box = G.physics.addStatic(makeBox(x - hx, fy - 0.5, z - hz, x + hx, fy + h, z + hz));
  const wall = {
    pos: new THREE.Vector3(x, fy + 1.2, z),
    hp: 3,
    broken: false,
    break() {
      if (this.broken) return;
      this.broken = true;
      world()[id] = 'broken';
      G.physics.removeStatic(box);
      G.audio.rumble(0.35); G.audio.thud(this.pos);
      if (G.combat && G.combat.fx) G.combat.fx.burst(this.pos, 'dust', 30);
      // Tumble the rocks outward, then clear them.
      let t = 0;
      const vel = rocks.map(() => [(Math.random() - 0.5) * 3, Math.random() * 2, 1 + Math.random() * 2.5]);
      region.updaters.push((dt) => {
        if (t > 2.5) return;
        t += dt;
        rocks.forEach((m, i) => { vel[i][1] -= 9 * dt; m.position.x += vel[i][0] * dt; m.position.y = Math.max(0.2, m.position.y + vel[i][1] * dt); m.position.z += vel[i][2] * dt; m.rotation.x += dt * 3; });
        if (t > 2.5) g.visible = false;
      });
      G.toast('The rubble gives way. A hidden passage!', 'item', 3200);
      G.quest.addXP && G.quest.addXP('blade', 1, { silent: true });
    },
    shoveAt(origin, fwd) {
      if (this.broken) return;
      _v.copy(this.pos).sub(origin);
      if (_v.length() < 7 && _v.normalize().dot(fwd) > 0.8) this.break();
    },
  };
  // Melee: heavy hits and bashes crack it (light swings just chip).
  wall.target = G.combat.addTarget({
    name: 'Cracked rubble', friendly: false, blood: 'dust',
    alive: () => !wall.broken && region.active,
    box: (out) => { out.min.x = x - hx; out.max.x = x + hx; out.min.y = fy; out.max.y = fy + h; out.min.z = z - hz; out.max.z = z + hz; },
    aware: () => false,
    onHit: (hh) => { wall.hp -= hh.heavy || hh.bash ? 2 : 0.5; if (wall.hp <= 0) wall.break(); else G.audio.stoneClank(wall.pos); return {}; },
  });
  G.restorers.push(() => { if (world()[id] === 'broken' && !wall.broken) { wall.broken = true; G.physics.removeStatic(box); g.visible = false; } });
  G.crackedWalls = G.crackedWalls || [];
  G.crackedWalls.push(wall);
  usable(rocks[5], { prompt: () => (wall.broken ? null : { text: 'Loose rubble', sub: 'A draught blows through the cracks. Hit it hard — or Shove it.' }), use: () => {} });
  return wall;
}

/** A chest with loot: [[itemId, n], ...] and scrip. */
export function chest(region, key, { x, z, yaw = 0, items = [], scrip = 0, locked = null }) {
  const id = `${region.id}:${key}`;
  const fy = region.field.floorAt(x, z);
  const g = new THREE.Group();
  const wood = ML.get('wood', { color: 0x6a4a30, repeat: [2, 1] });
  const iron = ML.get('steel', { color: 0x6a6e74, repeat: [2, 2] });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.5, 0.6), wood); base.position.y = 0.25; g.add(base);
  const lid = new THREE.Group(); lid.position.set(0, 0.5, -0.3); g.add(lid);
  const lidM = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.0, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), wood);
  lidM.position.z = 0.3; lid.add(lidM);
  for (const sx of [-0.35, 0.35]) { const band = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.52, 0.62), iron); band.position.set(sx, 0.25, 0); g.add(band); }
  // Corner brackets and a keyhole plate (hero-prop trim).
  for (const [cx, cz] of [[-0.5, -0.3], [0.5, -0.3], [-0.5, 0.3], [0.5, 0.3]]) { const br = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.5, 0.07), iron); br.position.set(cx * 0.98, 0.25, cz * 0.98); g.add(br); }
  const plateShape = new THREE.Shape(); plateShape.moveTo(-0.06, -0.07); plateShape.lineTo(0.06, -0.07); plateShape.lineTo(0.06, 0.05); plateShape.quadraticCurveTo(0, 0.1, -0.06, 0.05); plateShape.closePath();
  const kh = new THREE.Path(); kh.absarc(0, 0.01, 0.014, 0, Math.PI * 2); plateShape.holes.push(kh);
  const plate = new THREE.Mesh(new THREE.ExtrudeGeometry(plateShape, { depth: 0.01, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2 }), ML.get('bronze', { repeat: [1, 1] }));
  plate.position.set(0, 0.4, 0.305); g.add(plate);
  g.position.set(x, fy, z); g.rotation.y = yaw;
  region.content.add(g);
  const open = () => { lid.rotation.x = -1.6; };
  G.restorers.push(() => { lid.rotation.x = world()[id] === 'opened' ? -1.6 : 0; });
  if (world()[id] === 'opened') { open(); return g; }
  usable(g, {
    prompt: () => (world()[id] === 'opened' ? null : { text: '[E] Open the chest', sub: '' }),
    use: () => {
      if (world()[id] === 'opened') return;
      world()[id] = 'opened';
      open();
      G.audio.door && G.audio.door(g.position, 'lid');
      const got = [];
      for (const [it, n] of items) { G.quest.giveItem(it, n); got.push(`${ITEMS[it].name}${n > 1 ? ' ×' + n : ''}`); }
      if (scrip) { G.quest.state.scrip = (G.quest.state.scrip || 0) + scrip; got.push(`${scrip} scrip`); }
      G.toast(`In the chest: ${got.join(', ') || 'dust'}.`, 'item', 3600);
    },
  });
  return g;
}

/** A glinting ore vein in a wall: hold E to mine. */
export function oreVein(region, key, { x, y, z, nx, nz, kind = 'iron_ore', uses = 3 }) {
  const id = `${region.id}:${key}`;
  const left = () => uses - (world()[id] || 0);
  const g = new THREE.Group();
  const col = kind === 'silver_ore' ? 0xdfe6ee : 0xb8663a;
  const mat = new THREE.MeshStandardMaterial({ color: col, metalness: 0.85, roughness: 0.3, emissive: col, emissiveIntensity: 0.12 });
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.12 + (i % 3) * 0.05, 0), mat);
    m.position.set((Math.sin(i * 2.3)) * 0.5, Math.cos(i * 1.7) * 0.4, 0);
    m.rotation.set(i, i * 2, 0);
    g.add(m);
  }
  g.position.set(x, y, z);
  g.lookAt(x + nx, y, z + nz);
  addHitbox(g, 1.3, 1.1, 0.6);
  region.content.add(g);
  if (left() <= 0) g.visible = false;
  G.restorers.push(() => { g.visible = left() > 0; });
  usable(g, {
    hold: () => (left() > 0 ? 1.6 : 0),
    prompt: () => (left() <= 0 ? null : { text: `[Hold E] Mine the ${kind === 'silver_ore' ? 'silver' : 'iron'} vein`, sub: `${left()} left · heavy work` }),
    use: () => {
      if (left() <= 0) return;
      world()[id] = (world()[id] || 0) + 1;
      G.quest.giveItem(kind, 1);
      G.audio.stoneClank(g.position);
      G.toast(`+1 ${ITEMS[kind].name}`, 'item', 1600);
      if (left() <= 0) g.visible = false;
    },
  });
  return g;
}

/** Harvestable glowcap clump or crystal outcrop (gives `item` once). */
export function harvest(region, key, { x, z, item = 'glowcap', n = 2 }) {
  const id = `${region.id}:${key}`;
  if (world()[id]) return null;
  const fy = region.field.floorAt(x, z);
  const g = new THREE.Group();
  const K = decorKit();
  if (item === 'glowcap') {
    for (let i = 0; i < 5; i++) {
      const s = 0.8 + (i % 3) * 0.3;
      const stem = new THREE.Mesh(K.stem, K.stemMat); const cap = new THREE.Mesh(K.cap, K.capMat);
      for (const m of [stem, cap]) { m.position.set(Math.sin(i * 2.4) * 0.3, 0, Math.cos(i * 2.4) * 0.3); m.scale.setScalar(s); g.add(m); }
    }
  } else {
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(K.shard, K.crystalCyan);
      m.position.set(Math.sin(i * 2.4) * 0.25, 0, Math.cos(i * 2.4) * 0.25); m.rotation.set(Math.sin(i) * 0.6, i, Math.cos(i) * 0.6); m.scale.setScalar(0.8 + (i % 3) * 0.4);
      g.add(m);
    }
  }
  g.position.set(x, fy, z);
  addHitbox(g, 0.9, 0.8, 0.9, 0, 0.4, 0);
  region.content.add(g);
  G.restorers.push(() => { g.visible = !world()[id]; });
  usable(g, {
    prompt: () => (world()[id] ? null : { text: `[E] ${item === 'glowcap' ? 'Pick the glowcaps' : 'Break off crystal shards'}`, sub: ITEMS[item].desc }),
    use: () => {
      if (world()[id]) return;
      world()[id] = 1;
      G.quest.giveItem(item, n);
      G.audio.pickup ? G.audio.pickup() : G.audio.grab();
      G.toast(`+${n} ${ITEMS[item].name}`, 'item', 1600);
      g.visible = false;
    },
  });
  return g;
}

/** Pressure-plate spikes. */
export function spikeTrap(region, { x, z, size = 2 }) {
  const fy = region.field.floorAt(x, z);
  const g = new THREE.Group();
  const plate = new THREE.Mesh(new THREE.BoxGeometry(size, 0.06, size), new THREE.MeshStandardMaterial({ color: 0x4a443c, roughness: 0.8 }));
  plate.position.y = 0.03; g.add(plate);
  const spikes = new THREE.Group(); g.add(spikes);
  const smat = new THREE.MeshStandardMaterial({ color: 0x5a5650, metalness: 0.7, roughness: 0.4 });
  for (let i = 0; i < 16; i++) {
    const s = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.7, 5), smat);
    s.position.set(((i % 4) - 1.5) * (size / 4.2), -0.4, (Math.floor(i / 4) - 1.5) * (size / 4.2));
    spikes.add(s);
  }
  g.position.set(x, fy, z);
  region.content.add(g);
  let state = 'armed', t = 0;
  region.updaters.push((dt, you) => {
    const on = Math.abs(you.x - x) < size / 2 && Math.abs(you.z - z) < size / 2 && Math.abs(you.y - fy) < 0.4;
    if (state === 'armed' && on) { state = 'click'; t = 0.35; G.audio.pickTick && G.audio.pickTick(); plate.position.y = 0.0; }
    else if (state === 'click') { t -= dt; if (t <= 0) { state = 'up'; t = 1.2; G.audio.clang(g.position, 0.6); if (on) G.hurtPlayer({ amount: 18, source: 'spikes', unarmored: false }); } }
    else if (state === 'up') { t -= dt; if (t <= 0) { state = 'reset'; t = 2.5; } }
    else if (state === 'reset') { t -= dt; if (t <= 0) { state = 'armed'; plate.position.y = 0.03; } }
    const target = state === 'up' ? 0.32 : -0.4;
    spikes.position.y += (target - spikes.position.y) * Math.min(1, dt * (state === 'up' ? 30 : 4));
  });
  return g;
}

/** A gas vent that roars on a cycle (period, offset seconds). */
export function fireVent(region, { x, z, period = 4.5, offset = 0 }) {
  const fy = region.field.floorAt(x, z);
  const L = new THREE.PointLight(0xff6a20, 0, 9, 1.6);
  L.position.set(x, fy + 1.2, z);
  registerLight(L, 0.6);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.45, 2.6, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xff8a30, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  flame.position.set(x, fy + 1.3, z);
  flame.userData.noRay = true;
  const crack = new THREE.Mesh(new THREE.CircleGeometry(0.45, 8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x3a1206 }));
  crack.position.set(x, fy + 0.03, z);
  region.content.add(flame, crack);
  let t = offset, hurtT = 0;
  region.updaters.push((dt, you) => {
    t = (t + dt) % period;
    const on = t < period * 0.38;
    const k = on ? Math.min(1, t * 6) : 0;
    flame.visible = k > 0.05;
    flame.scale.set(0.8 + Math.random() * 0.2, k, 0.8 + Math.random() * 0.2);
    L.intensity = k * 24;
    if (on && t < 0.05) G.audio.ignite(flame.position);
    hurtT -= dt;
    if (on && hurtT <= 0 && Math.hypot(you.x - x, you.z - z) < 0.9 && you.y < fy + 2.4) { hurtT = 0.5; G.hurtPlayer({ amount: 9, source: 'fire', unarmored: false }); }
  });
}

/** A stone slab that drops across an arena entrance. */
export function arenaGate(region, { x, z, w = 4, h = 4.4, yaw = 0 }) {
  const fy = region.field.floorAt(x, z);
  const K = decorKit();
  const slab = new THREE.Mesh(withRockAttrs(new THREE.BoxGeometry(w, h, 0.8)), K.rock);
  slab.position.set(x, fy + h / 2 + h, z);
  slab.rotation.y = yaw;
  region.content.add(slab);
  const hx = Math.abs(Math.cos(yaw)) * w / 2 + Math.abs(Math.sin(yaw)) * 0.4;
  const hz = Math.abs(Math.sin(yaw)) * w / 2 + Math.abs(Math.cos(yaw)) * 0.4;
  let box = null, target = fy + h / 2 + h;
  region.updaters.push((dt) => { slab.position.y += (target - slab.position.y) * Math.min(1, dt * 5); });
  return {
    close() { if (box) return; box = G.physics.addStatic(makeBox(x - hx, fy, z - hz, x + hx, fy + h, z + hz)); target = fy + h / 2; G.audio.rumble(0.6); G.player.shake = Math.max(G.player.shake, 0.4); },
    open() { if (!box) return; G.physics.removeStatic(box); box = null; target = fy + h / 2 + h; G.audio.rumble(0.3); },
  };
}

/** A readable memory fragment lying on the floor (opens its note). */
export function memoryFragment(region, key, { x, z, note }) {
  const id = `${region.id}:${key}`;
  const fy = region.field.floorAt(x, z);
  const m = buildModel('tallycard');
  m.position.set(x, fy + 0.03, z);
  m.rotation.set(-Math.PI / 2, 0, 0.6);
  m.scale.setScalar(1.2);
  const L = new THREE.PointLight(0x9fd8ff, 3, 4, 2); L.position.set(x, fy + 0.5, z); registerLight(L, 0.2);
  region.content.add(m);
  usable(m, {
    prompt: () => ({ text: '[E] Read the scrap', sub: world()[id] ? 'Read' : 'Something about it is familiar' }),
    use: () => { world()[id] = 1; if (G.openNote) G.openNote(note); },
  });
  return m;
}

export { vnoise3 };
