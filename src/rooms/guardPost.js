// Deepseam — the Guard Post (top tier). Floor at y = 18.
//
// Interior x[-6, 12], z[-74, -58]. The stairs arrive through the south wall
// (x[0,3]); the ventilation duct from the Foundry ends in the west wall, high up
// behind the guard booth. The Exit Lift Gate sits in the north wall (x[2,6]) with a
// broken air vent right above it; beyond is the lift cage and the spiked winch.
//
// Three ways through the gate, plus the vent:
//   lockpick  Lockpicking 3 with the Iron Lockpick (the lock is warded against Unbind)
//   acid      pour Concentrated Vitriol on the pig-iron hinges
//   key       Garrick's own key (spike call-out in dialogue)
//   vent      stack crates, crouch-mantle into the vent above the gate, drop into the lift

import * as THREE from 'three';
import { G } from '../game.js';
import { MAT, SCULPT, glowTexture } from '../world.js';
import { makeBox, GROUP } from '../physics.js';
import { usable, addHitbox } from '../interactables.js';
import { registerLight } from '../lighting.js';
import { makeBrazier } from './foundry.js';
import { woodTexture } from '../textures.js';
import { Garrick } from '../enemies/garrick.js';
import { makeSconce, makePlaque, mountOnWall } from '../wallProps.js';

export const GP = 18;
const timber = new THREE.MeshStandardMaterial({ map: woodTexture(23, [120, 90, 60]), roughness: 0.85 });

export function buildGuardPost() {
  const w = G.world;
  shell(w);
  liftShaft(w);
  booth(w);
  const brazier = brazierAndBucket(w);
  furniture(w);
  gate(w);
  winch(w);
  G.garrick = new Garrick(brazier);
}

function shell(w) {
  const S = SCULPT;
  w.solid(-7, GP - 1, -81.5, 13, GP, -57, MAT.floor, { sculpt: S.GROUND, seed: 100 });
  w.solid(-7, 24, -75, 13, 25, -57, MAT.rockDark, { sculpt: S.CEIL, seed: 101 });
  // West wall: duct mouth at z[-74,-72.5], y[22,23.2].
  w.solid(-7, GP, -75, -6, 22, -57, MAT.brick, { sculpt: false });
  w.solid(-7, 22, -72.5, -6, 24, -57, MAT.brick, { sculpt: false });
  w.solid(-7, 23.2, -75, -6, 24, -72.5, MAT.brick, { sculpt: false });
  // East wall.
  w.solid(12, GP, -75, 13, 24, -57, MAT.brick, { sculpt: false });
  // South wall: stair opening x[0,3], y[18,21.2].
  w.solid(-6, GP, -58, 0, 24, -57, MAT.brick, { sculpt: false });
  w.solid(3, GP, -58, 12, 24, -57, MAT.brick, { sculpt: false });
  w.solid(0, 21.2, -58, 3, 24, -57, MAT.brick, { sculpt: false });
  // North wall: gate x[2,6] y[18,21], lintel, vent x[3,5] y[21.2,22.4].
  w.solid(-6, GP, -75, 2, 24, -74, MAT.brick, { sculpt: false });
  w.solid(6, GP, -75, 12, 24, -74, MAT.brick, { sculpt: false });
  w.solid(2, 21, -75, 6, 21.2, -74, MAT.iron, { sculpt: false });        // lintel
  w.solid(2, 21.2, -75, 3, 22.4, -74, MAT.brick, { sculpt: false });
  w.solid(5, 21.2, -75, 6, 22.4, -74, MAT.brick, { sculpt: false });
  w.solid(2, 22.4, -75, 6, 24, -74, MAT.brick, { sculpt: false });
  // The broken vent: a bent grille hanging off one corner.
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 0.04), new THREE.MeshStandardMaterial({ color: 0x3a3a3a, metalness: 0.7, roughness: 0.5, wireframe: true }));
  grille.position.set(3.4, 21.5, -73.9);
  grille.rotation.set(0.2, 0, 0.5);
  grille.userData.interact = { kind: 'inspect', label: 'Inspect broken vent', text: 'An air vent above the lift gate, its grille hanging by one bolt. 3.2 m up. Two stacked crates and a crouched scramble (Shift + jump) would get you through.' };
  w.add(grille);
  // Sensor in the vent tunnel: going through it means you bypassed the gate.
  G.physics.addTrigger({ name: 'gate_vent', box: makeBox(3, 21.2, -75, 5, 22.4, -74), mask: GROUP.PLAYER, onEnter: () => { if (!G.liftEntry) G.liftEntry = 'vent'; } });
  // Wall map, weapons rack (inspect).
  const map = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1), new THREE.MeshStandardMaterial({ color: 0xcfc0a0, roughness: 1 }));
  map.userData.interact = { kind: 'inspect', label: 'Inspect the shift board', text: 'The watch roster. Every name on the night shift has been struck through in fresh ink — the same evening as the "gas pocket". Someone did the paperwork early.' };
  mountOnWall(map, new THREE.Vector3(11.2, 20, -64), new THREE.Vector3(1, 0, 0), { inset: 0.006 });
  // Burnt-out sconces (no light: the post stays as dark as Garrick's brazier leaves it).
  mountOnWall(makeSconce({ lit: false }), new THREE.Vector3(-5.2, GP + 2.3, -66), new THREE.Vector3(-1, 0, 0));
  mountOnWall(makeSconce({ lit: false }), new THREE.Vector3(7.5, GP + 2.3, -58.8), new THREE.Vector3(0, 0, 1));
  // The lift plaque: who holds the keys.
  mountOnWall(makePlaque(['LIFT Nº 3', 'WATCH USE ONLY', 'KEYS: CAPTAIN OF THE WATCH · ONE SPARE'], {
    label: 'Read the brass plaque',
    text: 'LIFT Nº 3 · WATCH USE ONLY. Smaller, below: "Keys held by the Captain of the Watch. One spare, in his keeping."',
  }), new THREE.Vector3(7.4, GP + 1.55, -73.3), new THREE.Vector3(0, 0, -1));
}

function liftShaft(w) {
  // The lift area x[1,7], z[-80.5,-75], open to a shaft rising toward the Crown Hold.
  w.solid(0, GP, -81.5, 1, 42, -75, MAT.rock, { seed: 112 });
  w.solid(7, GP, -81.5, 8, 42, -75, MAT.rock, { seed: 113 });
  w.solid(1, GP, -81.5, 7, 42, -80.5, MAT.rock, { seed: 114 });
  w.solid(1, 24, -75, 7, 42, -74, MAT.rock, { seed: 115 });
  // Faint cold light from far above, past the Hold: not fire. Nobody knows what it is.
  const skyTex = glowTexture([[0, 'rgba(220,235,255,1)'], [0.4, 'rgba(120,150,190,0.5)'], [1, 'rgba(0,0,0,0)']]);
  const sky = new THREE.Sprite(new THREE.SpriteMaterial({ map: skyTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  sky.scale.setScalar(6);
  sky.position.set(4, 41, -77.7);
  sky.userData.noRay = true;
  w.add(sky);
  const skyLight = new THREE.PointLight(0x9ab4d8, 6, 26, 1.2);
  skyLight.position.set(4, 32, -77.7);
  G.scene.add(skyLight);
  registerLight(skyLight, 0.5);
  // Lift cage.
  const cage = new THREE.Group();
  cage.position.set(4, GP, -77.8);
  const iron = MAT.iron;
  const floor = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.1, 4.2), MAT.rust);
  floor.position.y = 0.05;
  cage.add(floor);
  for (const [x, z] of [[-1.65, -2.05], [1.65, -2.05], [-1.65, 2.05], [1.65, 2.05]]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.6, 0.08), iron);
    post.position.set(x, 1.3, z);
    cage.add(post);
  }
  for (let x = -1.5; x <= 1.5; x += 0.3) for (const z of [-2.05]) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 2.6, 4), iron);
    bar.position.set(x, 1.3, z);
    cage.add(bar);
  }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.08, 4.2), iron);
  roof.position.y = 2.6;
  cage.add(roof);
  for (const x of [-1.2, 1.2]) {
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 22, 5), iron);
    cable.position.set(x, 13.6, 0);
    cage.add(cable);
  }
  w.add(cage);
  G.liftCage = cage;
}

function booth(w) {
  // Guard booth x[-4.5,-1], z[-72,-68]: timber walls, door on the south side (x[-3.2,-2.2]).
  const plain = { sculpt: false };
  const H = GP + 2.6;
  w.solid(-4.5, GP, -72, -4.3, H, -68, timber, plain);
  w.solid(-1.2, GP, -72, -1, H, -68, timber, plain);
  w.solid(-4.5, GP, -72, -1, H, -71.8, timber, plain);
  w.solid(-4.5, GP, -68.2, -3.2, H, -68, timber, plain);
  w.solid(-2.2, GP, -68.2, -1, H, -68, timber, plain);
  w.solid(-4.5, H, -72, -1, H + 0.15, -68, timber, plain);
  w.solid(-3.2, GP + 2.32, -68.2, -2.2, H, -68, timber, plain); // lintel over the door (the sign hangs on it)
  // Closet door (open until Garrick bolts it).
  const door = new THREE.Group();
  door.position.set(-3.2, GP, -68.1);
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.3, 0.06), timber);
  leaf.position.set(0.5, 1.15, 0);
  door.add(leaf);
  door.rotation.y = 1.4;
  w.add(door);
  G.boothDoor = door;
  G.boothDoorCollider = null;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.18), new THREE.MeshBasicMaterial({ color: 0x2a2a2a }));
  sign.position.set(-2.7, GP + 2.46, -67.995);
  w.add(sign);
  usable(door, {
    prompt: () => (G.quest.flag('garrickFled') ? { text: '[E] Knock on the closet door', sub: 'Garrick is bolted in.' } : null),
    use: () => G.openDialogue('garrick'),
  });
}

function brazierAndBucket(w) {
  const pos = new THREE.Vector3(4, GP, -69);
  const g = new THREE.Group();
  g.position.copy(pos);
  const brass = new THREE.MeshStandardMaterial({ color: 0xb08a4a, metalness: 0.85, roughness: 0.3 });
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 1.0, 10), brass);
  stem.position.y = 0.5;
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.45, 18, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), brass);
  bowl.position.y = 1.15;
  bowl.rotation.x = Math.PI;
  const coals = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.05, 14), new THREE.MeshStandardMaterial({ color: 0x151010, emissive: 0xff4a10, emissiveIntensity: 1.5 }));
  coals.position.y = 1.12;
  g.add(stem, bowl, coals);
  w.add(g);
  G.physics.addStatic(makeBox(pos.x - 0.45, GP, pos.z - 0.45, pos.x + 0.45, GP + 1.2, pos.z + 0.45));
  const brazier = makeBrazier({ group: g, pos, coals, height: 1.15, lit: true, room: 'guard_post', shadow: true, intensity: 18 });
  brazier.onChange = (lit) => {
    G.quest.setFlag('garrickBrazierLit', lit);
    if (!lit) G.toast('The brass brazier gutters out. The Guard Post drops into darkness.', 'skill', 4000);
  };
  usable(g, { prompt: () => ({ text: brazier.lit ? 'The brass brazier' : 'The brazier, doused', sub: brazier.lit ? "The only light up here. Garrick never strays far from it." : 'Wet ash and steam.' }), use: () => {} });

  // Sand bucket on a stand beside it: Shove it (or tip it by hand) to smother the fire.
  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 0.5), timber);
  stand.position.set(2.7, GP + 0.45, -69.4);
  w.add(stand);
  G.physics.addStatic(makeBox(2.45, GP, -69.65, 2.95, GP + 0.9, -69.15));
  const bucket = new THREE.Group();
  bucket.position.set(2.7, GP + 0.9, -69.4);
  const pail = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.34, 14), MAT.rust);
  pail.position.y = 0.17;
  const sand = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.02, 14), new THREE.MeshStandardMaterial({ color: 0xb8a070, roughness: 1 }));
  sand.position.y = 0.32;
  bucket.add(pail, sand);
  w.add(bucket);
  let tipped = false, tipT = 0;
  const tip = () => {
    if (tipped) return;
    tipped = true;
    tipT = 0.001;
    G.noise && G.noise(bucket.position, 7);
  };
  G.shoveables.push({ pos: bucket.position.clone(), range: 8, onShove: () => tip() });
  usable(bucket, {
    prompt: () => (tipped ? null : { text: '[E] Tip the sand bucket into the brazier', sub: 'Right under the captain’s nose. A Shove from the shadows would be quieter.' }),
    use: () => tip(),
  });
  G.updaters.push((dt) => {
    if (!tipT || tipT > 1) return;
    tipT += dt * 2.5;
    bucket.rotation.z = -Math.min(1.9, tipT * 1.9);
    bucket.position.x = 2.7 + Math.min(1, tipT) * 0.6;
    if (tipT > 0.6 && brazier.lit) brazier.douse();
  });
  // The water jug works too: throw it at the brazier.
  G.impactHooks.push((body, speed) => {
    if (body.kind !== 'jug' || speed < 2) return;
    const d = Math.hypot(body.pos.x - pos.x, body.pos.z - pos.z);
    const prop = G.props.props.find((p) => p.body === body);
    if (d < 1.4 && body.pos.y > GP + 0.6) {
      if (brazier.lit) brazier.douse();
      G.audio.thud(body.pos);
      if (prop) setTimeout(() => G.props.remove(prop), 0);
    }
  });
  return brazier;
}

function furniture(w) {
  // Table with the water jug, a cot, crates for stacking.
  const table = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 1.4), timber);
  table.position.set(9.6, GP + 0.85, -61.5);
  w.add(table);
  for (const [dx, dz] of [[-0.7, -0.6], [0.7, -0.6], [-0.7, 0.6], [0.7, 0.6]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 0.08), timber);
    leg.position.set(9.6 + dx, GP + 0.42, -61.5 + dz);
    w.add(leg);
  }
  G.physics.addStatic(makeBox(8.8, GP + 0.8, -62.2, 10.4, GP + 0.89, -60.8));
  G.props.spawnJug(9.4, GP + 0.89, -61.6);
  const cot = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.4, 2.0), new THREE.MeshStandardMaterial({ color: 0x3a3a44, roughness: 1 }));
  cot.position.set(11.2, GP + 0.2, -71.5);
  w.add(cot);
  usable(cot, { id: 'watch_cot', prompt: () => ({ text: '[E] Rest on the watch cot', sub: 'Ten minutes pass.' }), use: () => G.rest() });
  G.physics.addStatic(makeBox(10.75, GP, -72.5, 11.65, GP + 0.4, -70.5));
  for (const [x, z] of [[9.4, -66.2], [10.5, -67.4], [8.6, -68.8]]) G.props.spawnCrate(x, GP, z);
  // Weapons rack (empty pegs: the watch took their crossbows up top).
  const rackBoard = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.6, 0.1), timber);
  rackBoard.position.z = 0.05;
  rackBoard.userData.interact = { kind: 'inspect', label: 'Inspect weapons rack', text: 'Twelve pegs, eleven empty. The night watch went up the winch the evening before the collapse. All but one.' };
  const rack = new THREE.Group();
  rack.add(rackBoard);
  for (let i = 0; i < 12; i++) {
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 6).rotateX(Math.PI / 2), MAT.iron);
    peg.position.set(-0.99 + i * 0.18, 0.45, 0.16);
    rack.add(peg);
  }
  mountOnWall(rack, new THREE.Vector3(11.2, GP + 1.2, -60), new THREE.Vector3(1, 0, 0), { inset: 0.002 });
}

function gate(w) {
  // The Exit Lift Gate: iron bars x[2,6] at z -74.5, hinges on the west jamb.
  const g = new THREE.Group();
  g.position.set(2.05, GP, -74.5);
  const leaf = new THREE.Group();
  for (let x = 0.2; x < 3.95; x += 0.28) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 2.95, 6), MAT.iron);
    bar.position.set(x, 1.5, 0);
    leaf.add(bar);
  }
  for (const y of [0.25, 1.5, 2.8]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.08, 0.06), MAT.iron);
    rail.position.set(1.95, y, 0);
    leaf.add(rail);
  }
  const lockBox = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 0.12), new THREE.MeshStandardMaterial({ color: 0x5a4a2a, metalness: 0.8, roughness: 0.4 }));
  lockBox.position.set(3.75, 1.3, 0.05);
  leaf.add(lockBox);
  g.add(leaf);
  const hingeMat = new THREE.MeshStandardMaterial({ color: 0x4a4038, metalness: 0.6, roughness: 0.7 });
  const hinges = [0.5, 2.5].map((y) => {
    const h = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 8), hingeMat);
    h.position.set(0.02, y, 0);
    g.add(h);
    return h;
  });
  addHitbox(g, 3.95, 3.0, 0.3, 1.97, 1.5, 0);
  w.add(g);
  const collider = G.physics.addStatic(makeBox(2, GP, -74.65, 6, GP + 3, -74.35));
  const fumeTex = glowTexture([[0, 'rgba(230,240,140,0.7)'], [0.5, 'rgba(180,190,60,0.3)'], [1, 'rgba(0,0,0,0)']]);
  const fumes = [];
  let open = false, swing = 0, fall = 0, melt = 0;

  const openGate = (method, how) => {
    if (open) return;
    open = true;
    G.liftEntry = G.liftEntry || method;
    G.physics.removeStatic(collider);
    G.audio.door(new THREE.Vector3(4, GP + 1, -74.5), 'gate');
    G.noise && G.noise(new THREE.Vector3(4, GP + 1, -74.5), 14);
    if (how === 'fall') fall = 0.001; else swing = 0.001;
  };
  const pos = new THREE.Vector3(4, GP + 1.3, -74.5);
  G.restorers.push((f) => {
    if (open || !(f.gateUnlocked || f.gateHingesMelted)) return;
    openGate(G.liftEntry || (f.gateHingesMelted ? 'acid' : 'key'), f.gateHingesMelted ? 'fall' : 'swing');
    if (f.gateHingesMelted) { fall = 0.999; melt = 3; } else swing = 0.999;
  });
  usable(g, {
    prompt: () => {
      if (open) return null;
      const q = G.quest;
      if (q.hasItem('gate_key')) return { text: "[E] Unlock the gate with Garrick's key" };
      const pick = q.hasItem('iron_lockpick') && q.skill('lockpicking') >= 3;
      if (pick) return { text: '[Hold E] Pick the gate lock', sub: 'Lock 3 · your Lockpicking ' + q.skill('lockpicking') };
      if (q.hasItem('vitriol_flask')) return { text: '[Hold E] Pour vitriol on the hinges', sub: 'Cheap pig-iron. It will eat right through.' };
      return { text: 'Exit Lift Gate — locked', sub: `Lock 3, warded against runes (your Lockpicking ${q.skill('lockpicking')}). The hinges look like cheap pig-iron.` };
    },
    hold: () => {
      const q = G.quest;
      if (open || q.hasItem('gate_key')) return 0;
      if (q.hasItem('iron_lockpick') && q.skill('lockpicking') >= 3) return 2.6;
      if (q.hasItem('vitriol_flask')) return 2.4;
      return 0;
    },
    use: () => {
      const q = G.quest;
      if (open) return;
      if (q.hasItem('gate_key')) { q.setFlag('gateUnlocked', true); openGate('key', 'swing'); return; }
      if (q.hasItem('iron_lockpick') && q.skill('lockpicking') >= 3) {
        q.addXP('lockpicking', 2);
        q.setFlag('gateUnlocked', true);
        G.audio.lockOpen();
        openGate('lockpick', 'swing');
        return;
      }
      if (q.hasItem('vitriol_flask')) {
        q.takeItem('vitriol_flask');
        melt = 0.001;
        G.audio.acidHiss(pos);
        G.toast('The vitriol bites. The hinges smoke, sag, and run like wax.', 'skill', 4000);
        for (let i = 0; i < 10; i++) {
          const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: fumeTex, transparent: true, depthWrite: false }));
          s.userData = { ph: i, noRay: true };
          g.add(s);
          fumes.push(s);
        }
        return;
      }
      G.audio.lockRattle();
    },
  });
  G.updaters.push((dt) => {
    if (swing && swing < 1) { swing = Math.min(1, swing + dt * 0.6); leaf.rotation.y = swing * 1.6; }
    if (melt && melt < 3) {
      melt += dt;
      hinges.forEach((h) => { h.scale.y = Math.max(0.05, 1 - melt / 2.2); h.material.color.setHex(0x8a8a3a); });
      fumes.forEach((s, i) => {
        const k = (melt * 0.6 + i * 0.1) % 1;
        s.position.set(0.1 + Math.sin(i) * 0.1, (i % 2 ? 0.5 : 2.5) + k * 0.8, 0.1);
        s.scale.setScalar(0.25 + k * 0.5);
        s.material.opacity = 0.8 * (1 - k);
      });
      if (Math.random() < dt * 6) G.audio.acidHiss(pos);
      if (melt >= 2.2 && !open) { G.quest.setFlag('gateHingesMelted', true); openGate('acid', 'fall'); fumes.forEach((s) => g.remove(s)); }
    }
    if (fall && fall < 1) {
      fall = Math.min(1, fall + dt * 1.4);
      leaf.rotation.x = -fall * 1.45;
      leaf.position.z = fall * 0.2;
      if (fall >= 1) G.audio.thud(pos);
    }
  });
}

function winch(w) {
  // Winch drum on the east side of the lift, jammed with an iron spike.
  const g = new THREE.Group();
  g.position.set(6.2, GP, -78.2);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.3, 1.2), MAT.iron);
  frame.position.y = 0.65;
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.9, 16).rotateX(Math.PI / 2), MAT.rust);
  drum.position.set(0, 1.4, 0);
  const crank = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.7), MAT.iron);
  crank.position.set(-0.45, 1.4, 0.3);
  const spike = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.005, 0.55, 6), new THREE.MeshStandardMaterial({ color: 0x9a9a9a, metalness: 0.9, roughness: 0.25 }));
  spike.position.set(-0.2, 1.65, 0.1);
  spike.rotation.z = 0.9;
  g.add(frame, drum, crank, spike);
  w.add(g);
  G.physics.addStatic(makeBox(5.8, GP, -78.8, 6.6, GP + 1.3, -77.6));
  G.restorers.push((f) => { if (f.spikePulled) spike.visible = false; });
  usable(g, {
    prompt: () => {
      const q = G.quest;
      if (!q.flag('spikePulled')) return { text: '[Hold E] Work the iron spike out of the gears', sub: "A watchman's spike, hammered between the teeth. The winch was never jammed." };
      return { text: '[E] Haul on the winch — ride up to the Crown Hold', sub: 'There is no coming back down.' };
    },
    hold: () => (G.quest.flag('spikePulled') ? 0 : 2.0),
    use: () => {
      const q = G.quest;
      if (!q.flag('spikePulled')) {
        q.setFlag('spikePulled', true);
        spike.visible = false;
        G.audio.lockOpen();
        G.noise && G.noise(g.position, 10);
        G.toast('The spike screeches free and rings off the floor. The gears turn.', 'item', 3500);
        return;
      }
      G.ending.start(G.liftEntry || 'vent');
    },
  });
}
