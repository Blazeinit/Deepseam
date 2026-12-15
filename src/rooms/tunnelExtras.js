// Deepseam — Flooded Tunnel, Session 2 additions:
//   * the old timber barricade blocking the corridor north (burn it with Spark)
//   * the lower floodgate: a locked control box and a valve that slows the flood
//   * the side drains the Skitterers crawl out of

import * as THREE from 'three';
import { pushToSurface, wallMeshes } from '../WallSnapper.js';
import { G } from '../game.js';
import { MAT, LEDGE_HEIGHT } from '../world.js';
import { makeBox } from '../physics.js';
import { makeFlammable } from '../fire.js';
import { usable, Lock, lockedUsable, addHitbox } from '../interactables.js';
import { rng } from '../noise.js';

export function buildTunnelExtras() {
  buildBarricade();
  buildFloodgate();
  buildDrains();
  buildBedroll();
}

/** Bram's spare bedroll by the fire: rest here to recover and to level up. */
function buildBedroll() {
  const g = new THREE.Group();
  g.position.set(6.3, 0, 0.9);
  g.rotation.y = 0.35;
  const wool = new THREE.MeshStandardMaterial({ color: 0x5a3f2e, roughness: 1 });
  const stripe = new THREE.MeshStandardMaterial({ color: 0x8a6a3a, roughness: 1 });
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.07, 1.75), wool);
  blanket.position.y = 0.035;
  const fold = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.05, 0.5), stripe);
  fold.position.set(0, 0.085, 0.45);
  fold.rotation.x = -0.05;
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.7, 12).rotateZ(Math.PI / 2), wool);
  roll.position.set(0, 0.11, -0.78);
  for (const m of [blanket, fold, roll]) { m.receiveShadow = true; m.castShadow = true; g.add(m); }
  addHitbox(g, 0.9, 0.35, 1.9, 0, 0.15, 0);
  usable(g, { id: 'bedroll', prompt: () => ({ text: '[E] Rest on the bedroll', sub: 'Heal and gather your thoughts. Ten minutes pass; the water does not wait.' }), use: () => G.rest() });
  G.world.group.add(g);
}

function buildBarricade() {
  const world = G.world;
  const r = rng(31);
  const z = -14;
  const g = new THREE.Group();
  // Two posts, then planks nailed across at angles.
  for (const x of [-7.35, -5.65]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.4, 0.2), MAT.timber);
    post.position.set(x, LEDGE_HEIGHT + 1.2, z);
    g.add(post);
  }
  for (let i = 0; i < 7; i++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.22, 0.06), MAT.timber);
    plank.position.set(-6.5, LEDGE_HEIGHT + 0.3 + i * 0.32, z + 0.12 + (i % 2) * 0.05);
    plank.rotation.z = (r() - 0.5) * 0.35;
    plank.castShadow = true;
    g.add(plank);
  }
  // A painted warning, half flaked away.
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const x = c.getContext('2d');
  x.fillStyle = 'rgba(200,40,30,0.75)';
  x.font = 'bold 34px serif';
  x.fillText('NO PASSAGE', 18, 44);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.3), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
  sign.position.set(-6.5, LEDGE_HEIGHT + 1.6, z + 0.2);
  g.add(sign);
  world.add(g);
  const collider = G.physics.addStatic(makeBox(-7.5, LEDGE_HEIGHT, z - 0.15, -5.5, LEDGE_HEIGHT + 2.4, z + 0.2));

  const flam = makeFlammable({
    pos: new THREE.Vector3(-6.5, LEDGE_HEIGHT + 0.9, z), radius: 1.1, burnTime: 4.5, meshes: [g], collider, size: 1.2,
    onBurned: () => {
      G.quest.setFlag('shaftBarricadeBurned', true);
      G.toast('The barricade collapses into embers. The corridor north is open.', 'item', 4000);
    },
  });
  usable(g, {
    prompt: () => (flam.burning || flam.burned ? null : { text: 'Old timber barricade', sub: 'Dry as kindling. A Spark rune (draw a triangle) would take it.' }),
    use: () => G.toast('The timbers are nailed fast. Fire would do it.', '', 2500),
  });
}

function buildFloodgate() {
  const world = G.world;
  // On the east wall, beside the pump: an iron control box over a valve wheel.
  const pos = new THREE.Vector3(9.55, 1.25, 2.6);
  const box = new THREE.Group();
  box.position.copy(pos);
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.8, 0.7), MAT.iron);
  box.add(body);
  const door = new THREE.Group();
  door.position.set(-0.16, 0, -0.35);
  const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.74, 0.66), MAT.rust);
  doorMesh.position.z = 0.33;
  door.add(doorMesh);
  const hasp = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 6, 10), MAT.iron);
  hasp.position.set(-0.03, 0, 0.6);
  door.add(hasp);
  box.add(door);
  // The valve wheel inside.
  const wheel = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 6, 18), new THREE.MeshStandardMaterial({ color: 0xa33a22, roughness: 0.6, metalness: 0.5 }));
  wheel.add(rim);
  for (let i = 0; i < 3; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.38, 0.02), MAT.iron);
    spoke.rotation.z = (i / 3) * Math.PI;
    wheel.add(spoke);
  }
  wheel.rotation.y = Math.PI / 2;
  wheel.position.set(-0.08, 0, 0);
  box.add(wheel);
  // Label plate.
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.08, 0.36), new THREE.MeshStandardMaterial({ color: 0x8a7a50, metalness: 0.8, roughness: 0.4 }));
  plate.position.set(-0.17, 0.5, 0);
  box.add(plate);
  world.add(box);
  // Bolt it flat to the sculpted east wall (the rock recedes behind the nominal x = 10).
  pushToSurface(box, new THREE.Vector3(1, 0, 0), wallMeshes(world.group), { back: 0.15, embed: 0.01, far: 2 });
  pos.copy(box.position);
  G.physics.addStatic(makeBox(9.3, 0.8, 2.2, 10, 1.7, 3.0));

  let turning = 0;
  const lock = new Lock({
    name: 'Floodgate control box', level: 1, pos,
    onOpen: () => {
      door.rotation.y = -1.7;
      G.toast('The box swings open: a red valve wheel marked LOWER FLOODGATE.', 'item', 3500);
    },
  });
  lockedUsable(box, lock, {
    prompt: () => (G.quest.flag('floodgateOpened') ? { text: 'Lower floodgate', sub: 'Open. The water has somewhere else to go now.' } : { text: '[Hold E] Turn the floodgate valve', sub: 'Divert the seep-water into the old sump.' }),
    hold: () => (G.quest.flag('floodgateOpened') ? 0 : 2.2),
    use: () => {
      if (G.quest.flag('floodgateOpened')) return;
      G.quest.setFlag('floodgateOpened', true);
      turning = 1.5;
      G.audio.door(pos, 'open');
      G.toast('Somewhere below, old water roars into the sump. The flood slows.', 'skill', 4500);
    },
  });
  G.updaters.push((dt) => { if (turning > 0) { turning -= dt; wheel.rotation.x += dt * 4; } });
}

function buildDrains() {
  // Dark drain mouths low in the side walls, where the Skitterers live.
  const mouthMat = new THREE.MeshBasicMaterial({ color: 0x010101 });
  for (const [x, z, ry] of [[-9.6, -6.5, Math.PI / 2], [9.6, -6.8, -Math.PI / 2], [-9.6, 1.2, Math.PI / 2]]) {
    const g = new THREE.Group();
    const mouth = new THREE.Mesh(new THREE.CircleGeometry(0.45, 16, 0, Math.PI), mouthMat);
    g.add(mouth);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.06, 6, 16, Math.PI), MAT.rust);
    g.add(rim);
    g.position.set(x, 0.02, z);
    g.rotation.y = ry;
    g.userData.interact = { kind: 'inspect', label: 'Inspect drain', text: 'A side drain, slick with something that is not water. Things click and shuffle deep inside.' };
    G.world.add(g);
  }
}
