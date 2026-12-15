// Deepseam — set dressing for the Flooded Tunnel: rails and an overturned ore
// cart, the failing drainage pump, pipes, hanging chains, tools and a dead
// lantern. Pure decoration plus a few colliders and inspect prompts that tell
// the story of the night shift.

import * as THREE from 'three';
import { pushToSurface, wallMeshes } from './WallSnapper.js';
import { makeBox } from './physics.js';
import { boulderGeometry } from './rock.js';
import { rng } from './noise.js';
import { MAT } from './world.js';

export function buildDressing(world) {
  const r = rng(2024);
  buildRails(world);
  buildCart(world, r);
  buildPump(world);
  buildPipes(world);
  buildChains(world, r);
  buildTools(world);
  buildLantern(world);
}

function solidBox(world, x0, y0, z0, x1, y1, z1) {
  world.physics.addStatic(makeBox(x0, y0, z0, x1, y1, z1));
}

// --- rails: a narrow-gauge track crossing the cavern -------------------------------
function buildRails(world) {
  const g = new THREE.Group();
  const z = -1.9, x0 = -9.6, x1 = 6.4, len = x1 - x0;
  for (const dz of [-0.32, 0.32]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.06, 0.05), MAT.iron);
    rail.position.set((x0 + x1) / 2, 0.11, z + dz);
    rail.castShadow = true;
    g.add(rail);
  }
  for (let x = x0 + 0.3; x < x1; x += 0.65) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.95), MAT.timber);
    s.position.set(x, 0.05, z + (Math.sin(x * 7) * 0.03));
    s.rotation.y = Math.sin(x * 3) * 0.04;
    s.receiveShadow = true;
    g.add(s);
  }
  world.add(g);
}

// --- overturned ore cart spilling sulfur --------------------------------------------
function buildCart(world, r) {
  const cart = new THREE.Group();
  const w = 1.1, h = 0.7, d = 0.8, t = 0.05;
  const plate = (sx, sy, sz, x, y, zz) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), MAT.rust);
    m.position.set(x, y, zz);
    m.castShadow = true;
    cart.add(m);
  };
  plate(w, t, d, 0, -h / 2, 0);               // floor
  plate(w, h, t, 0, 0, -d / 2);               // sides
  plate(w, h, t, 0, 0, d / 2);
  plate(t, h, d, -w / 2, 0, 0);
  plate(t, h, d, w / 2, 0, 0);
  // Rim bands and wheels.
  for (const y of [h / 2, -h / 4]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.05, d + 0.04), MAT.iron);
    band.position.y = y;
    cart.add(band);
  }
  const wheelGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.06, 14);
  for (const x of [-0.33, 0.33]) for (const zz of [-0.44, 0.44]) {
    const wheel = new THREE.Mesh(wheelGeo, MAT.iron);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(x, -h / 2 - 0.12, zz);
    cart.add(wheel);
  }
  // Tipped onto its side, mouth facing the rails.
  cart.rotation.set(0, 0.35, Math.PI / 2 - 0.12);
  cart.position.set(7.6, 0.55, -1.6);
  cart.userData.interact = { kind: 'inspect', label: 'Inspect ore cart', text: 'An ore cart, flipped clean off the rails by the blast wave. It came from the main lift tunnel — the shockwave ran downhill, not up.' };
  world.add(cart);
  solidBox(world, 7.1, 0, -2.25, 8.1, 1.15, -0.95);

  // Spilled sulfur ore.
  const sulfur = new THREE.MeshStandardMaterial({ color: 0xc9b23a, roughness: 0.7, emissive: 0x231d00, emissiveIntensity: 0.3 });
  for (let i = 0; i < 16; i++) {
    const s = new THREE.Mesh(boulderGeometry(0.05 + r() * 0.08, { detail: 0, seed: 700 + i }), i % 4 ? sulfur : MAT.boulderDark);
    s.position.set(6.2 + r() * 1.2, 0.04, -1.9 + (r() - 0.5) * 1.3);
    s.rotation.set(r() * 3, r() * 3, r() * 3);
    world.add(s);
  }
}

// --- the failing drainage pump, leaking into the flood ------------------------------
function buildPump(world) {
  const pump = new THREE.Group();
  pump.position.set(9.0, 0, 7.6);
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 1.5, 18), MAT.rust);
  tank.position.y = 0.75;
  tank.castShadow = true;
  pump.add(tank);
  for (const y of [0.15, 0.75, 1.35]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.03, 6, 24), MAT.iron);
    band.rotation.x = Math.PI / 2;
    band.position.y = y;
    pump.add(band);
  }
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.55, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), MAT.rust);
  dome.position.y = 1.5;
  pump.add(dome);
  // Flywheel with spokes, turning fitfully.
  const fly = new THREE.Group();
  fly.position.set(-0.75, 1.0, 0);
  fly.rotation.y = Math.PI / 2;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.05, 8, 28), MAT.iron);
  fly.add(rim);
  for (let i = 0; i < 6; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.95, 0.04), MAT.iron);
    spoke.rotation.z = (i / 6) * Math.PI;
    fly.add(spoke);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.15, 10), MAT.iron);
  hub.rotation.x = Math.PI / 2;
  fly.add(hub);
  pump.add(fly);
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.5, 8), MAT.iron);
  axle.rotation.z = Math.PI / 2;
  axle.position.set(-0.5, 1.0, 0);
  pump.add(axle);
  // Leak: a thin glossy stream from a split seam into the water.
  const leakMat = new THREE.MeshStandardMaterial({ color: 0x9fc4d4, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.55 });
  const leak = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.03, 1.1, 8, 1, true), leakMat);
  leak.position.set(-0.45, 0.6, -0.35);
  pump.add(leak);
  const splash = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.16, 16), new THREE.MeshBasicMaterial({ color: 0xbfe0ee, transparent: true, opacity: 0.4, depthWrite: false }));
  splash.rotation.x = -Math.PI / 2;
  splash.position.set(-0.45, 0.07, -0.35);
  pump.add(splash);

  pump.userData.interact = { kind: 'inspect', label: 'Inspect drainage pump', text: 'The lower drainage pump. Its flywheel stutters and catches; a split seam sprays water back into the flood it is meant to clear. It will not last the week.' };
  pump.userData.update = (dt, t) => {
    // A labouring pump: lurches forward, stalls, lurches again.
    const surge = Math.max(0, Math.sin(t * 1.3)) ** 3;
    fly.rotation.z -= dt * (0.4 + surge * 4.5);
    leak.scale.y = 0.9 + 0.15 * Math.sin(t * 17);
    const k = (t * 1.6) % 1;
    splash.scale.setScalar(0.6 + k * 1.4);
    splash.material.opacity = 0.45 * (1 - k);
  };
  world.animated.push(pump);
  world.add(pump);
  solidBox(world, 8.35, 0, 6.95, 10, 2.1, 8.25);
}

// --- pipes running up the east wall and along the south wall --------------------------
function buildPipes(world) {
  const pipeMat = MAT.rust;
  const run = (from, to, radius = 0.09) => {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
    const len = a.distanceTo(b);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 10), pipeMat);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    m.castShadow = true;
    world.add(m);
    // Flanges every couple of metres.
    const n = Math.floor(len / 2.2);
    for (let i = 1; i <= n; i++) {
      const f = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.5, radius * 1.5, 0.06, 10), MAT.iron);
      f.position.copy(a).lerp(b, i / (n + 1));
      f.quaternion.copy(m.quaternion);
      world.add(f);
    }
  };
  run([9.4, 1.4, 8.3], [9.4, 5.6, 8.3]);
  run([9.4, 5.6, 8.3], [-9.4, 5.6, 8.65], 0.1);
  run([-9.4, 5.6, 8.65], [-9.4, 7.6, 8.65], 0.1); // up into the ceiling rock
  // Stays from the pipes back to the rock (the walls recede unevenly behind them).
  const walls = wallMeshes(world.group);
  const stay = (x, y, z, dx, dz) => {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), MAT.iron);
    s.position.set(x, y, z); world.add(s);
    const moved = pushToSurface(s, new THREE.Vector3(dx, 0, dz), walls, { back: 0.025, embed: 0.03, far: 2 });
    if (moved == null) { world.group.remove(s); return; }
    const len = moved + 0.05; // stretch from the pipe to the wall
    s.scale.set(dx ? len / 0.05 : 1, 1, dz ? len / 0.05 : 1);
    s.position.x -= dx * moved / 2; s.position.z -= dz * moved / 2;
  };
  for (const y of [2.2, 3.8, 5.2]) stay(9.4, y, 8.3, 1, 0);      // east riser
  for (const y of [6.2, 7.0]) stay(-9.4, y, 8.65, 0, 1);         // west riser
  // Wall brackets.
  for (let x = -8; x < 9; x += 3) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.3, 0.4), MAT.iron);
    b.position.set(x, 5.6, 8.8);
    world.add(b);
  }
}

// --- chains hanging from the crossbeams ---------------------------------------------
function buildChains(world, r) {
  const linkGeo = new THREE.TorusGeometry(0.045, 0.012, 6, 12);
  for (const [x, z, n] of [[-6, -4.0, 14], [5.5, -4.0, 9], [-1.5, 4.4, 18], [7.5, 4.4, 11]]) {
    const chain = new THREE.Group();
    chain.position.set(x, 6.38, z);
    for (let i = 0; i < n; i++) {
      const link = new THREE.Mesh(linkGeo, MAT.iron);
      link.position.y = -i * 0.075;
      link.rotation.y = (i % 2) * Math.PI / 2;
      link.rotation.x = Math.PI / 2;
      chain.add(link);
    }
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.016, 6, 12, Math.PI * 1.4), MAT.iron);
    hook.position.y = -n * 0.075 - 0.05;
    chain.add(hook);
    const phase = r() * 6;
    chain.userData.update = (dt, t) => { chain.rotation.z = Math.sin(t * 0.7 + phase) * 0.03; };
    world.animated.push(chain);
    world.add(chain);
  }
}

// --- tools: pickaxe and shovel left where they fell ----------------------------------------
function buildTools(world) {
  const handleMat = MAT.timber;
  // Pickaxe leaning against Support Pillar 2.
  const pick = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.95, 8), handleMat);
  pick.add(shaft);
  const headGeo = new THREE.CylinderGeometry(0.025, 0.004, 0.32, 6);
  for (const s of [-1, 1]) {
    const blade = new THREE.Mesh(headGeo, MAT.iron);
    blade.rotation.z = s * Math.PI / 2 + s * 0.15;
    blade.position.set(s * 0.15, 0.45, 0);
    pick.add(blade);
  }
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 0.06), MAT.iron);
  collar.position.y = 0.45;
  pick.add(collar);
  pick.position.set(-3.45, 0.46, -0.05);
  pick.rotation.set(0.05, 0.6, -0.28);
  // (The pick is now a real item: see rooms/loot.js.)
  void pick;
  // Shovel by the culvert.
  const shovel = new THREE.Group();
  const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 1.0, 8), handleMat);
  shovel.add(sh);
  const grip = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 12), handleMat);
  grip.position.y = 0.53;
  shovel.add(grip);
  const spade = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.02), MAT.rust);
  spade.position.y = -0.62;
  shovel.add(spade);
  shovel.position.set(-5.3, 0.1, 8.4);
  shovel.rotation.set(Math.PI / 2 - 0.05, 0, 0.9);
  world.add(shovel);
}

// --- a dead miner's lantern hanging on the east post ---------------------------------------
function buildLantern(world) {
  const lantern = new THREE.Group();
  // Hung on a nail driven into the east post's face (post x[9.58,9.9], z[4.24,4.56]).
  lantern.position.set(9.47, 2.4, 4.4);
  const nail = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 5), MAT.iron);
  nail.rotation.z = Math.PI / 2; nail.position.set(0.09, 0.25, 0);
  lantern.add(nail);
  const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.24, 8, 1, true), new THREE.MeshStandardMaterial({ color: 0x2a2a28, metalness: 0.6, roughness: 0.5, wireframe: true }));
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.08, 0.2, 10), new THREE.MeshStandardMaterial({ color: 0x5a4a30, transparent: true, opacity: 0.35, roughness: 0.1 }));
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.08, 10), MAT.iron);
  cap.position.y = 0.16;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.008, 6, 10), MAT.iron);
  ring.position.y = 0.23;
  lantern.add(cage, glass, cap, ring);
  lantern.userData.interact = { kind: 'inspect', label: 'Inspect lantern', text: "A watch-issue lantern, glass cracked, oil long burned out. The brass tag reads: 'PROPERTY OF THE DEEPSEAM WATCH — UPPER POST'. What was the watch doing down here the night before?" };
  world.add(lantern);
}
