// Deepseam — the Old Foundry (middle tier). Floor at y = 9.
//
// Layout (interior x[-16, 4], z[-42, -20]):
//   S edge     ladder hole up from the Flooded Tunnel shaft (x[-7.5,-5.5], z[-22,-20])
//   W wall     two cold smelting hearths + a cold brazier between them, the brass-cornered
//              tool chest (Vane's ledger, Lock 2) and the locked sulfur cage (Lock 1)
//   centre     three chemical vats; Vat #2 glows (the vitriol brewing zone)
//   N wall     brine cooling trough, the smelter's chalkboard, the stairwell up (x[0,3])
//   NW corner  crate alcove hiding the ventilation blueprint; a grated vent 3.2 m up
//   SE corner  Maren's enclosure behind an oil-soaked partition; an oil spill outside it;
//              a low side-flue (crouch) runs behind the south wall into her enclosure
//   SW         a crushed cage: the miners who didn't make it

import * as THREE from 'three';
import { G } from '../game.js';
import { MAT, SCULPT, glowTexture } from '../world.js';
import { makeBox, GROUP } from '../physics.js';
import { makeFlammable } from '../fire.js';
import { usable, Lock, lockedUsable, addHitbox } from '../interactables.js';
import { registerLight, flicker } from '../lighting.js';
import { boulderGeometry } from '../rock.js';
import { woodTexture } from '../textures.js';
import { rng } from '../noise.js';
import { makeSconce, makeWallLamp, mountOnWall } from '../wallProps.js';

export const F = 9; // foundry floor height

const plankMat = new THREE.MeshStandardMaterial({ map: woodTexture(17, [128, 96, 62]), roughness: 0.9 });
const oilPlankMat = new THREE.MeshStandardMaterial({ map: woodTexture(19, [92, 70, 48]), roughness: 0.45, metalness: 0.1 });
const brassMat = new THREE.MeshStandardMaterial({ color: 0xb08a4a, metalness: 0.85, roughness: 0.35 });

export function buildFoundry() {
  const w = G.world;
  shell(w);
  hearthsAndBrazier(w);
  vats(w);
  toolChest(w);
  sulfurCage(w);
  brineTrough(w);
  chalkboard(w);
  // Torch sconces on the brick walls (lit: Maren keeps the hall's torches going).
  mountOnWall(makeSconce({ lit: true }), new THREE.Vector3(3.2, F + 2.3, -37.5), new THREE.Vector3(1, 0, 0));
  mountOnWall(makeSconce({ lit: true }), new THREE.Vector3(-2.4, F + 2.3, -41.2), new THREE.Vector3(0, 0, -1));
  crateAlcoveAndVent(w);
  marenEnclosure(w);
  sideFlue(w);
  crushedCage(w);
  stairwell(w);
  dressing(w);
}

// ---------------------------------------------------------------------------
function shell(w) {
  const S = SCULPT;
  // Floor slab with the ladder hole at x[-7.5,-5.5], z[-22,-20].
  w.solid(-16.5, F - 1, -42.5, -7.5, F, -19.5, MAT.floor, { sculpt: S.GROUND, seed: 60 });
  w.solid(-5.5, F - 1, -42.5, 4.5, F, -19.5, MAT.floor, { sculpt: S.GROUND, seed: 61 });
  w.solid(-7.5, F - 1, -42.5, -5.5, F, -22, MAT.floor, { sculpt: S.GROUND, seed: 62 });
  w.solid(-7.5, F - 1, -20, -5.5, F, -19.5, MAT.floor, { sculpt: S.GROUND, seed: 63 });
  // Railing posts around the hole (decor).
  for (const [x, z] of [[-7.7, -22.2], [-5.3, -22.2], [-7.7, -19.7], [-5.3, -19.7]]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.0, 6), MAT.iron);
    post.position.set(x, F + 0.5, z);
    w.add(post);
  }
  // Ceiling: a tall industrial hall.
  w.solid(-17, 17, -43, 5, 18, -19, MAT.rockDark, { sculpt: S.CEIL, seed: 64 });
  // West wall with the vent opening x=-16, z[-41.4,-39.6], y[12.2,13.4].
  w.solid(-17, F, -43, -16, 12.2, -19, MAT.brick, { sculpt: false });
  w.solid(-17, 12.2, -39.6, -16, 17, -19, MAT.brick, { sculpt: false });
  w.solid(-17, 12.2, -43, -16, 17, -41.4, MAT.brick, { sculpt: false });
  w.solid(-17, 13.4, -41.4, -16, 17, -39.6, MAT.brick, { sculpt: false });
  // East wall.
  w.solid(4, F, -43, 5, 17, -19, MAT.brick, { sculpt: false });
  // North wall with the stairwell opening x[0,3], y[9,12.4].
  w.solid(-16, F, -43, 0, 17, -42, MAT.brick, { sculpt: false });
  w.solid(3, F, -43, 4, 17, -42, MAT.brick, { sculpt: false });
  w.solid(0, 12.4, -43, 3, 17, -42, MAT.brick, { sculpt: false });
  // South wall with two low flue mouths: x[-4.6,-3.6] and x[2.4,3.4], y[9,10.15].
  w.solid(-16, F, -20, -4.6, 17, -19, MAT.brick, { sculpt: false });
  w.solid(-4.6, 10.15, -20, -3.6, 17, -19, MAT.brick, { sculpt: false });
  w.solid(-3.6, F, -20, 2.4, 17, -19, MAT.brick, { sculpt: false });
  w.solid(2.4, 10.15, -20, 3.4, 17, -19, MAT.brick, { sculpt: false });
  w.solid(3.4, F, -20, 4, 17, -19, MAT.brick, { sculpt: false });
  // Iron roof trusses (decor) and the old smelting-crane rail.
  for (let z = -40; z <= -22; z += 6) {
    const truss = new THREE.Mesh(new THREE.BoxGeometry(20, 0.3, 0.25), MAT.iron);
    truss.position.set(-6, 15.6, z);
    w.add(truss);
  }
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 22), MAT.rust);
  rail.position.set(-6, 15.2, -31);
  w.add(rail);
}

// ---------------------------------------------------------------------------
function hearthsAndBrazier(w) {
  const brick = MAT.brickWarm;
  for (const [z0, z1] of [[-32.5, -29.5], [-26.5, -23.5]]) {
    w.solid(-16, F, z0, -13.8, F + 3.2, z1, MAT.brickWarm, { sculpt: false });
    const mouth = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.2), new THREE.MeshBasicMaterial({ color: 0x0a0605 }));
    mouth.position.set(-13.78, F + 0.8, (z0 + z1) / 2);
    mouth.rotation.y = Math.PI / 2;
    w.add(mouth);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 1.8), brick);
    lintel.position.set(-13.75, F + 1.55, (z0 + z1) / 2);
    w.add(lintel);
    const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.4, 2.4, 4), brick);
    hood.position.set(-14.9, F + 4.4, (z0 + z1) / 2);
    hood.rotation.y = Math.PI / 4;
    w.add(hood);
    const flue = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 4, 10), brick);
    flue.position.set(-14.9, F + 7.6, (z0 + z1) / 2);
    w.add(flue);
    mouth.userData.interact = { kind: 'inspect', label: 'Inspect hearth', text: 'A cold smelting hearth. Clinker and yellow ash. Nobody has fed it since the collapse.' };
  }
  // Cold brazier between the hearths: Spark lights it.
  const pos = new THREE.Vector3(-14.4, F, -28);
  const g = new THREE.Group();
  g.position.copy(pos);
  for (let i = 0; i < 3; i++) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 5), MAT.iron);
    const a = (i / 3) * Math.PI * 2;
    leg.position.set(Math.cos(a) * 0.22, 0.45, Math.sin(a) * 0.22);
    leg.rotation.set(Math.sin(a) * 0.25, 0, -Math.cos(a) * 0.25);
    g.add(leg);
  }
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.25, 0.25, 14, 1, true), MAT.iron);
  bowl.position.y = 0.95;
  bowl.material = MAT.iron.clone();
  bowl.material.side = THREE.DoubleSide;
  g.add(bowl);
  const coals = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.06, 12), new THREE.MeshStandardMaterial({ color: 0x151010, emissive: 0xff4a10, emissiveIntensity: 0 }));
  coals.position.y = 1.02;
  g.add(coals);
  w.add(g);
  G.physics.addStatic(makeBox(pos.x - 0.4, F, pos.z - 0.4, pos.x + 0.4, F + 1.1, pos.z + 0.4));
  makeBrazier({ group: g, pos, coals, height: 1.05, lit: false, flag: 'foundryBrazierLit', room: 'old_foundry' });
  usable(g, {
    prompt: () => (G.quest.flag('foundryBrazierLit') ? null : { text: 'Cold brazier', sub: 'Pitch-soaked coals. A Spark (triangle) would light it.' }),
    use: () => {},
  });
}

/**
 * Shared brazier behaviour (Foundry and Guard Post): flame sprites, a light that
 * stays in the scene at 0 when out, ignite()/douse() and a registry entry so Spark
 * can light it and the sand bucket / water jug can put it out.
 */
export function makeBrazier({ group, pos, coals, height = 1.05, lit = false, flag = null, room = null, shadow = false, intensity = 14 }) {
  const tex = glowTexture([[0, 'rgba(255,225,150,1)'], [0.35, 'rgba(255,120,35,0.6)'], [1, 'rgba(0,0,0,0)']]);
  const flames = [];
  for (let i = 0; i < 6; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    s.userData = { ph: i * 1.7, ox: (Math.random() - 0.5) * 0.35, oz: (Math.random() - 0.5) * 0.35, noRay: true };
    s.visible = lit;
    group.add(s);
    flames.push(s);
  }
  const light = new THREE.PointLight(0xff8a3a, lit ? intensity : 0, 13, 1.8);
  light.position.set(pos.x, pos.y + height + 0.5, pos.z);
  if (shadow) {
    light.castShadow = true;
    light.shadow.mapSize.set(512, 512);
    light.shadow.bias = -0.004;
    light.shadow.autoUpdate = false;
    light.shadow.camera.far = 14;
    if (room) G.rooms.addShadowLight(room, light);
  }
  G.scene.add(light);
  registerLight(light, 1);
  const b = {
    pos: pos.clone().setY(pos.y + height), lit, light,
    ignite() {
      if (b.lit) return;
      b.lit = true;
      flames.forEach((s) => (s.visible = true));
      G.audio.ignite(b.pos);
      if (flag) G.quest.setFlag(flag, true);
      if (b.onChange) b.onChange(true);
    },
    douse() {
      if (!b.lit) return;
      b.lit = false;
      flames.forEach((s) => (s.visible = false));
      G.audio.douse(b.pos);
      if (b.onChange) b.onChange(false);
    },
    onChange: null,
  };
  G.braziers.push(b);
  G.updaters.push(() => {
    const t = performance.now() / 1000;
    const f = flicker(t, pos.x, 0.3);
    light.intensity = b.lit ? intensity * f : 0;
    if (coals) coals.material.emissiveIntensity = b.lit ? 1.6 * f : 0.05;
    if (!b.lit) return;
    for (const s of flames) {
      const d = s.userData;
      const k = 0.7 + 0.45 * flicker(t, d.ph, 1);
      s.position.set(d.ox, height + 0.25 * k, d.oz);
      s.scale.set(0.45 * k, 0.8 * k, 1);
    }
  });
  return b;
}

// ---------------------------------------------------------------------------
function vats(w) {
  const r = rng(88);
  const vatMat = new THREE.MeshStandardMaterial({ color: 0x3c3a36, roughness: 0.4, metalness: 0.7 });
  const liquidMats = [
    new THREE.MeshStandardMaterial({ color: 0x2a3424, roughness: 0.15, emissive: 0x0f1a08, emissiveIntensity: 0.5 }),
    new THREE.MeshStandardMaterial({ color: 0xc8c83a, roughness: 0.1, emissive: 0xb0c020, emissiveIntensity: 1.3 }),
    new THREE.MeshStandardMaterial({ color: 0x2c2a20, roughness: 0.15 }),
  ];
  const xs = [-10, -6.5, -3];
  xs.forEach((x, i) => {
    const z = -36;
    const g = new THREE.Group();
    g.position.set(x, F, z);
    const tub = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.0, 1.6, 20, 1, true), vatMat);
    tub.position.y = 0.8;
    tub.material = vatMat.clone();
    tub.material.side = THREE.DoubleSide;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.1, 20), vatMat);
    base.position.y = 0.05;
    const liquid = new THREE.Mesh(new THREE.CircleGeometry(1.05, 24).rotateX(-Math.PI / 2), liquidMats[i]);
    liquid.position.y = 1.35;
    const lip = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.05, 6, 24), brassMat);
    lip.rotation.x = Math.PI / 2;
    lip.position.y = 1.6;
    g.add(tub, base, liquid, lip);
    for (const yy of [0.35, 1.0]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(1.07, 0.035, 6, 24), MAT.iron);
      band.rotation.x = Math.PI / 2;
      band.position.y = yy;
      g.add(band);
    }
    // Number plate.
    const c = document.createElement('canvas');
    c.width = 64; c.height = 64;
    const cx = c.getContext('2d');
    cx.fillStyle = '#d8c48a'; cx.fillRect(0, 0, 64, 64);
    cx.fillStyle = '#2a1a0a'; cx.font = 'bold 44px serif'; cx.fillText(String(i + 1), 20, 48);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.28), new THREE.MeshStandardMaterial({ map: tex, metalness: 0.4, roughness: 0.5 }));
    plate.position.set(0, 1.15, 1.08);
    g.add(plate);
    w.add(g);
    G.physics.addStatic(makeBox(x - 1.0, F, z - 1.0, x + 1.0, F + 1.6, z + 1.0));
    if (i === 1) vatTwo(g, liquid, x, z);
    else g.userData.interact = { kind: 'inspect', label: `Inspect Vat ${i + 1}`, text: i === 0 ? 'Vat 1: spent liquor, black and inert.' : 'Vat 3: cracked, mostly drained. A smell like rotten eggs.' };
    // Feed pipes into the ceiling.
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 6, 8), MAT.rust);
    pipe.position.set(x + 0.7, F + 4.6, z - 0.7);
    w.add(pipe);
  });
}

function vatTwo(g, liquid, x, z) {
  // Vat #2: still warm and reacting. Bubbles, a sickly glow, and the brewing station.
  const light = new THREE.PointLight(0xc8e040, 9, 13, 1.7);
  light.position.set(x, F + 2.2, z);
  G.scene.add(light);
  registerLight(light, 0.8);
  const bubTex = glowTexture([[0, 'rgba(240,255,170,0.9)'], [0.5, 'rgba(200,220,60,0.4)'], [1, 'rgba(0,0,0,0)']]);
  const bubbles = Array.from({ length: 10 }, (_, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.userData = { ph: i * 0.63, noRay: true };
    g.add(s);
    return s;
  });
  G.updaters.push((dt) => {
    const t = performance.now() / 1000;
    light.intensity = 9 * flicker(t * 0.5, 2.2, 0.2);
    liquid.material.emissiveIntensity = 1.1 + 0.3 * Math.sin(t * 1.3);
    for (const s of bubbles) {
      const k = ((t * 0.5 + s.userData.ph) % 1);
      const a = s.userData.ph * 9;
      s.position.set(Math.cos(a) * 0.6 * (1 - k * 0.3), 1.38 + k * 0.5, Math.sin(a) * 0.6 * (1 - k * 0.3));
      s.scale.setScalar(0.08 + k * 0.12);
      s.material.opacity = 1 - k;
    }
  });
  usable(g, {
    prompt: () => {
      const q = G.quest;
      const hasS = q.hasItem('sulfur_powder'), hasB = q.hasItem('brine_jar');
      if (!q.flag('knowsVitriolRecipe')) return { text: 'Vat 2', sub: 'Warm, yellow, reacting. You know vitriol when you smell it, but not the proportions.' };
      if (!hasS || !hasB) return { text: 'Vat 2 — brewing station', sub: `Need ${hasS ? '' : 'Sulfur Powder (yellow bin)'}${!hasS && !hasB ? ' + ' : ''}${hasB ? '' : 'a Brine Jar (cooling trough)'}` };
      if (oilTooClose(x, z)) return { text: 'Vat 2 — brewing station', sub: 'Lamp oil too close: the fumes would catch.' };
      return { text: '[Hold E] Brew vitriol', sub: '1 part sulfur + 1 part brine, into the warm vat' };
    },
    hold: () => {
      const q = G.quest;
      return q.flag('knowsVitriolRecipe') && q.hasItem('sulfur_powder') && q.hasItem('brine_jar') && !oilTooClose(x, z) ? 3.2 : 0;
    },
    use: () => {
      const q = G.quest;
      if (!(q.flag('knowsVitriolRecipe') && q.hasItem('sulfur_powder') && q.hasItem('brine_jar'))) return;
      q.takeItem('sulfur_powder');
      q.takeItem('brine_jar');
      q.giveItem('vitriol_flask');
      G.audio.acidHiss(new THREE.Vector3(x, F + 1.4, z));
      G.toast('The mixture fumes yellow and settles. Concentrated vitriol.', 'skill', 3500);
    },
  });
}

let oilSpills = [];
function oilTooClose(x, z) {
  return oilSpills.some((o) => !o.burned && Math.hypot(o.pos.x - x, o.pos.z - z) < 3);
}

// ---------------------------------------------------------------------------
function toolChest(w) {
  const pos = new THREE.Vector3(-15.1, F, -34.4);
  const g = new THREE.Group();
  g.position.copy(pos);
  g.rotation.y = Math.PI / 2;
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 0.6), plankMat);
  box.position.y = 0.28;
  const lid = new THREE.Group();
  lid.position.set(0, 0.55, -0.3);
  const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.1, 0.62), plankMat);
  lidMesh.position.set(0, 0.05, 0.3);
  lid.add(lidMesh);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const corner = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.57, 0.1), brassMat);
    corner.position.set(sx * 0.52, 0.28, sz * 0.27);
    g.add(corner);
  }
  const lockPlate = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 0.03), brassMat);
  lockPlate.position.set(0, 0.45, 0.31);
  g.add(box, lid, lockPlate);
  // The ledger inside (visible once opened).
  const ledger = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.42), new THREE.MeshStandardMaterial({ color: 0x3a2412, roughness: 0.7 }));
  ledger.position.y = 0.5;
  ledger.visible = false;
  g.add(ledger);
  w.add(g);
  G.physics.addStatic(makeBox(pos.x - 0.32, F, pos.z - 0.58, pos.x + 0.32, F + 0.62, pos.z + 0.58));
  const lock = new Lock({
    name: 'Brass-cornered tool chest', level: 2, pos: pos.clone().setY(F + 0.5),
    onOpen: () => {
      lid.rotation.x = -1.9;
      G.audio.door(pos, 'lid');
      ledger.visible = true;
      G.quest.setFlag('toolChestOpened', true);
    },
  });
  // On load: an opened chest shows the ledger only if you never took it.
  G.restorers.push(() => { if (lock.open && (G.quest.hasItem('vanes_ledger') || G.quest.flag('ledgerSurrendered'))) ledger.visible = false; });
  lockedUsable(g, lock, {
    prompt: () => (ledger.visible ? { text: "[E] Take Vane's ledger", sub: 'Oilskin-wrapped. Waterproof. Heavy with pages.' } : { text: 'Tool chest', sub: 'Empty now.' }),
    use: () => {
      if (!ledger.visible) return;
      ledger.visible = false;
      G.quest.giveItem('vanes_ledger');
      G.readNote && G.readNote('ledger');
    },
  });
}

function sulfurCage(w) {
  // A barred supply cage against the west wall, x[-16,-13.6], z[-38.4,-36.4]; door faces east.
  const x0 = -16, x1 = -13.6, z0 = -38.4, z1 = -36.4, h = 2.4;
  const g = new THREE.Group();
  const bar = new THREE.CylinderGeometry(0.02, 0.02, h, 5);
  for (let z = z0 + 0.15; z < z1; z += 0.22) {
    const b = new THREE.Mesh(bar, MAT.iron);
    b.position.set(x1, F + h / 2, z);
    g.add(b);
  }
  for (const z of [z0, z1]) for (let x = x0 + 0.2; x < x1; x += 0.25) {
    const b = new THREE.Mesh(bar, MAT.iron);
    b.position.set(x, F + h / 2, z);
    g.add(b);
  }
  const top = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.05, z1 - z0), MAT.iron);
  top.position.set((x0 + x1) / 2, F + h, (z0 + z1) / 2);
  g.add(top);
  const padlock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.08), brassMat);
  padlock.position.set(x1 + 0.04, F + 1.1, (z0 + z1) / 2);
  g.add(padlock);
  w.add(g);
  const doorCollider = G.physics.addStatic(makeBox(x1 - 0.05, F, z0, x1 + 0.05, F + h, z1));
  G.physics.addStatic(makeBox(x0, F, z0 - 0.05, x1, F + h, z0 + 0.05));
  G.physics.addStatic(makeBox(x0, F, z1 - 0.05, x1, F + h, z1 + 0.05));
  // The yellow sulfur bin inside.
  const bin = new THREE.Group();
  bin.position.set(-15.1, F, -37.4);
  const binBox = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.7, 1.2), new THREE.MeshStandardMaterial({ color: 0x6a5a2a, roughness: 0.8 }));
  binBox.position.y = 0.35;
  const powder = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.05, 1.1), new THREE.MeshStandardMaterial({ color: 0xe8d040, roughness: 0.9, emissive: 0x302800 }));
  powder.position.y = 0.66;
  bin.add(binBox, powder);
  w.add(bin);
  const lock = new Lock({
    name: 'Supply cage', level: 1, pos: new THREE.Vector3(x1, F + 1.1, (z0 + z1) / 2),
    onOpen: () => {
      G.physics.removeStatic(doorCollider);
      g.children.filter((c) => Math.abs(c.position.x - x1) < 0.01).forEach((c) => (c.visible = false));
      padlock.visible = false;
      G.audio.door(new THREE.Vector3(x1, F + 1.1, (z0 + z1) / 2), 'open');
      G.quest.setFlag('supplyCageOpened', true);
    },
  });
  lockedUsable(padlock, lock, { prompt: () => null, use: () => {} });
  addHitbox(g, 0.2, h, z1 - z0, x1, F + h / 2, (z0 + z1) / 2);
  lockedUsable(g, lock, { prompt: () => null, use: () => {} });
  usable(bin, {
    prompt: () => (G.quest.hasItem('sulfur_powder') ? { text: 'Yellow sulfur bin', sub: 'You already carry a measure.' } : { text: '[E] Scoop a measure of sulfur powder' }),
    use: () => { if (!G.quest.hasItem('sulfur_powder')) G.quest.giveItem('sulfur_powder'); },
  });
}

function brineTrough(w) {
  const g = new THREE.Group();
  g.position.set(-1.6, F, -41.1);
  const trough = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.8, 1.1), new THREE.MeshStandardMaterial({ color: 0x4a4440, roughness: 0.6, metalness: 0.4 }));
  trough.position.y = 0.4;
  const brine = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 0.9).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x9fb8b0, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.8 }));
  brine.position.y = 0.81;
  g.add(trough, brine);
  for (let i = 0; i < 4; i++) {
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.2, 10), new THREE.MeshStandardMaterial({ color: 0xb8c8c0, roughness: 0.1, transparent: true, opacity: 0.6 }));
    jar.position.set(-1.6 + i * 0.25, 0.9, 0.42);
    g.add(jar);
  }
  w.add(g);
  G.physics.addStatic(makeBox(-3.7, F, -41.7, 0.5, F + 0.8, -40.55));
  usable(g, {
    prompt: () => (G.quest.hasItem('brine_jar') ? { text: 'Cooling trough', sub: 'Salt brine. You already have a jar.' } : { text: '[E] Fill a jar with brine' }),
    use: () => { if (!G.quest.hasItem('brine_jar')) G.quest.giveItem('brine_jar'); },
  });
}

function chalkboard(w) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 300;
  const x = c.getContext('2d');
  x.fillStyle = '#1e2a22'; x.fillRect(0, 0, 512, 300);
  x.strokeStyle = 'rgba(235,240,225,0.85)'; x.fillStyle = 'rgba(235,240,225,0.85)';
  x.font = '30px "Segoe Print", cursive';
  x.fillText('VITRIOL', 30, 52);
  x.font = '22px "Segoe Print", cursive';
  x.fillText('1 sulfur (yellow bin)', 30, 105);
  x.fillText('+ 1 brine (trough)', 30, 145);
  x.fillText('NOT near oil!!', 30, 200);
  x.lineWidth = 3; x.beginPath(); x.moveTo(30, 215); x.lineTo(240, 212); x.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.3, 0.06), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
  board.position.z = 0.03;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.45, 0.04), plankMat);
  frame.position.z = 0.02;
  board.userData.interact = { kind: 'note', id: 'chalkboard' };
  const chalk = new THREE.Group();
  chalk.add(frame, board);
  mountOnWall(chalk, new THREE.Vector3(-7.2, F + 1.9, -41.2), new THREE.Vector3(0, 0, -1), { inset: 0.002 });
}

// ---------------------------------------------------------------------------
function crateAlcoveAndVent(w) {
  // Crates crowd the NW alcove, hiding the blueprint pinned low on the north wall.
  for (const [x, y, z] of [[-14.9, F, -41.4], [-13.9, F, -41.4], [-14.9, F + 0.8, -41.4], [-12.9, F, -40.2]]) G.props.spawnCrate(x, y, z);
  const bp = document.createElement('canvas');
  bp.width = 256; bp.height = 180;
  const x = bp.getContext('2d');
  x.fillStyle = '#1b3a66'; x.fillRect(0, 0, 256, 180);
  x.strokeStyle = '#d6e6ff'; x.lineWidth = 2; x.setLineDash([6, 5]);
  x.beginPath(); x.moveTo(30, 150); x.lineTo(30, 60); x.lineTo(200, 60); x.lineTo(200, 30); x.stroke();
  x.setLineDash([]); x.strokeRect(10, 130, 70, 40); x.strokeRect(160, 10, 80, 50);
  const tex = new THREE.CanvasTexture(bp);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.5), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
  sheet.userData.interact = { kind: 'note', id: 'blueprint' };
  mountOnWall(sheet, new THREE.Vector3(-14.4, F + 0.55, -41.2), new THREE.Vector3(0, 0, -1), { inset: 0.006 });

  // The vent: x=-16, z[-41.4,-39.6], y[12.2,13.4], behind an iron grate.
  const grate = new THREE.Group();
  grate.position.set(-15.95, 12.8, -40.5);
  const gmat = MAT.rust;
  for (let i = -3; i <= 3; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.2, 0.04), gmat);
    b.position.z = i * 0.25;
    grate.add(b);
  }
  for (const yy of [-0.5, 0, 0.5]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 1.8), gmat);
    b.position.y = yy;
    grate.add(b);
  }
  addHitbox(grate, 0.2, 1.2, 1.8);
  w.add(grate);
  const grateCollider = G.physics.addStatic(makeBox(-16.1, 12.2, -41.4, -15.85, 13.4, -39.6));
  let falling = null;
  const removeGrate = (dir) => {
    if (G.quest.flag('ventGrateRemoved')) return;
    G.quest.setFlag('ventGrateRemoved', true);
    G.physics.removeStatic(grateCollider);
    G.audio.thud(grate.position);
    falling = { vy: 0, vx: dir ? dir.x * 2 : 1.5, spin: 0 };
    G.toast('The rusted grate tears free. A dark duct leads west.', 'item', 3500);
  };
  G.shoveables.push({ pos: grate.position.clone(), range: 9, onShove: (dir, pull) => { if (pull) removeGrate(new THREE.Vector3(1, 0, 0)); else G.toast('The grate rattles in its frame. It opens outward, toward you.', '', 2500); } });
  usable(grate, {
    prompt: () => {
      if (G.quest.flag('ventGrateRemoved')) return null;
      const reach = G.player.feet.y > 10.4;
      return reach ? { text: '[Hold E] Pry the grate loose', sub: 'Rusted bolts. Put your weight on it.' } : { text: 'Iron vent grate', sub: 'Too high to reach. Stack crates — or pull it free with a Shove drawn toward you.' };
    },
    hold: () => (!G.quest.flag('ventGrateRemoved') && G.player.feet.y > 10.4 ? 2.0 : 0),
    use: () => removeGrate(new THREE.Vector3(1, 0, 0)),
  });
  G.updaters.push((dt) => {
    if (!falling) return;
    falling.vy -= 22 * dt;
    grate.position.y = Math.max(F + 0.05, grate.position.y + falling.vy * dt);
    grate.position.x += falling.vx * dt;
    grate.rotation.z = Math.min(Math.PI / 2, grate.rotation.z + dt * 3);
    if (grate.position.y <= F + 0.05) { if (falling.vy < -3) G.audio.thud(grate.position); falling = null; }
  });

  G.restorers.push((f) => {
    if (!f.ventGrateRemoved || !G.physics.statics.includes(grateCollider)) return;
    G.physics.removeStatic(grateCollider);
    grate.position.y = F + 0.05; grate.position.x += 1.2; grate.rotation.z = Math.PI / 2;
  });
  buildDuct(w);
}

/** The ventilation run: Foundry vent -> ladder up -> crawl north -> drops behind the guard booth. */
function buildDuct(w) {
  const iron = MAT.iron;
  const plain = { sculpt: false };
  const box = (x0, y0, z0, x1, y1, z1) => w.solid(x0, y0, z0, x1, y1, z1, iron, plain);
  // A: horizontal from the vent mouth west, x[-19,-16], z[-41.4,-39.6], y[12.2,13.4].
  box(-20.6, 11.9, -41.7, -16, 12.2, -39.3);   // floor
  box(-19, 13.4, -41.7, -16, 13.7, -39.3);     // roof
  box(-20.6, 12.2, -41.7, -16, 13.4, -41.4);   // north side
  box(-20.6, 12.2, -39.6, -16, 13.4, -39.3);   // south side
  // B: vertical shaft x[-20.6,-19], z[-41.4,-39.6], y 12.2 -> 22.
  box(-21, 12.2, -41.7, -20.6, 23.6, -39.3);   // west
  box(-20.6, 13.4, -39.6, -19, 22, -39.3);     // south
  box(-19, 13.7, -41.7, -18.7, 22, -39.3);     // east (above duct A)
  box(-20.6, 13.4, -41.7, -19, 21.7, -41.4);   // north (C's floor continues above)
  w.addLadder(-20.5, 12.2, -40.5, 22.0, 'west', 0.6);
  // C: crawl north at y 22, x[-20.6,-19], z[-74,-41.4].
  box(-21, 21.7, -74.3, -18.7, 22, -41.7);     // floor (hole above shaft B handled by B being south of it)
  box(-21, 23.2, -74.3, -18.7, 23.5, -39.3);   // roof
  box(-21, 22, -74.3, -20.6, 23.2, -41.7);     // west
  box(-19, 22, -72.5, -18.7, 23.2, -41.7);     // east
  box(-21, 22, -74.3, -18.7, 23.2, -74);       // north end
  // D: crawl east at y 22, z[-74,-72.5], x[-18.7,-6] into the Guard Post west wall.
  box(-18.7, 21.7, -74.3, -6, 22, -72.2);      // floor
  box(-18.7, 23.2, -74.3, -6, 23.5, -72.2);    // roof
  box(-18.7, 22, -74.3, -6, 23.2, -74);        // north
  box(-18.7, 22, -72.5, -6, 23.2, -72.2);      // south
  // A faint blue draught marks the duct's far end (motivated: grate slits to the Guard Post).
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.8), new THREE.MeshBasicMaterial({ color: 0x2a3a4a, transparent: true, opacity: 0.4 }));
  glow.position.set(-6.4, 22.6, -73.25);
  glow.rotation.y = -Math.PI / 2;
  w.add(glow);
}

// ---------------------------------------------------------------------------
function marenEnclosure(w) {
  // Partition: oil-soaked planks along x=-2 (z -28..-20) and z=-28 (x -2..4), 4.5 m tall.
  const H = 4.5;
  const partition = (x0, z0, x1, z1) => {
    w.solid(x0, F, z0, x1, F + H, z1, oilPlankMat, { sculpt: false });
  };
  partition(-2.1, -28.1, 4, -27.95);
  partition(-2.1, -28.1, -1.95, -25.6);
  partition(-2.1, -23.4, -1.95, -20);
  // The barricade "door" z[-25.6,-23.4]: stacked boards, flammable.
  const door = new THREE.Group();
  const r = rng(5);
  for (let i = 0; i < 9; i++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 2.3), oilPlankMat);
    p.position.set(-2.02 + (i % 2) * 0.05, F + 0.2 + i * 0.3, -24.5);
    p.rotation.x = (r() - 0.5) * 0.12;
    door.add(p);
  }
  // Gaps between the top boards let you see (and talk) through.
  w.add(door);
  const doorCollider = G.physics.addStatic(makeBox(-2.15, F, -25.6, -1.9, F + H, -23.4));
  // Lamp inside, and Maren.
  const lampLight = new THREE.PointLight(0xffb060, 3.5, 7, 1.8);
  lampLight.position.set(2.6, F + 1.4, -26.5);
  G.scene.add(lampLight);
  registerLight(lampLight, 0.8);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.22, 10), new THREE.MeshStandardMaterial({ color: 0xffd090, emissive: 0xffa040, emissiveIntensity: 1.6 }));
  lamp.position.set(2.6, F + 1.15, -26.5);
  w.add(lamp);
  // ...standing on an upended crate, not on air.
  const stand = new THREE.Mesh(new THREE.BoxGeometry(0.44, 1.04, 0.44), MAT.timber);
  stand.position.set(2.6, F + 0.52, -26.5);
  w.add(stand);
  G.physics.addStatic(makeBox(2.38, F, -26.72, 2.82, F + 1.04, -26.28));
  const cot = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.35, 1.9), new THREE.MeshStandardMaterial({ color: 0x4a3a30, roughness: 1 }));
  cot.position.set(3.4, F + 0.18, -23.5);
  w.add(cot);
  usable(cot, {
    id: 'maren_cot',
    prompt: () => G.quest.flag('marenAllied') ? { text: '[E] Rest on Maren\'s cot', sub: 'Ten minutes pass. The water does not wait.' } : { text: "Maren's bedroll", sub: 'She would gut you for touching it.' },
    use: () => { if (G.quest.flag('marenAllied')) G.rest(); else G.toast('Maren: "Off my bed."', 'warn', 1800); },
  });
  const canteen = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 14).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x5a5d58, metalness: 0.6, roughness: 0.45 }));
  canteen.position.set(3.2, F + 0.4, -23.2);
  w.add(canteen);

  const maren = G.npcs.spawnMaren(0.6, F, -24.4, -Math.PI / 2);
  G.maren = maren;

  // Talk through the boards.
  const talkPrompt = () => {
    const q = G.quest;
    if (q.flag('marenCampBurned')) return null;
    if (q.flag('marenAllied')) return null;
    return { text: '[E] Call through the boards', sub: 'Someone is breathing on the other side.' };
  };
  usable(door, { prompt: () => (talkPrompt() || { text: 'Oil-soaked barricade', sub: 'Reeks of lamp oil. It would go up in a heartbeat.' }), use: () => { if (talkPrompt()) G.openDialogue('maren'); } });

  // Fire: the barricade and the oil spill in front of it.
  const doorFlam = makeFlammable({
    pos: new THREE.Vector3(-2.0, F + 1.2, -24.5), radius: 1.3, burnTime: 6, meshes: [door], collider: doorCollider, size: 1.5,
    onIgnite: () => {
      if (!G.quest.flag('marenAllied')) {
        G.quest.setFlag('marenCampBurned', true);
        G.toast('"NO! Not the water — not the bedroll—" Maren scrambles back from the flames.', 'warn', 5000);
        G.marenRetreat = 2.5;
      }
    },
  });
  doorFlam.warn = 'Maren: "Get that torch AWAY from my boards!"';
  const spillMesh = new THREE.Mesh(new THREE.CircleGeometry(1.4, 20).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x14110c, roughness: 0.05, metalness: 0.5, transparent: true, opacity: 0.85 }));
  spillMesh.scale.set(1, 1, 1.4);
  spillMesh.position.set(-3.4, F + 0.02, -24.5);
  spillMesh.userData.burnAway = false;
  spillMesh.userData.interact = { kind: 'inspect', label: 'Inspect oil spill', text: 'Lamp oil, spread thick in front of the boards. Whoever is behind them wants fire to be your last mistake.' };
  w.add(spillMesh);
  const spill = makeFlammable({ pos: new THREE.Vector3(-3.4, F + 0.1, -24.5), radius: 1.5, burnTime: 7, meshes: [spillMesh], size: 1.1 });
  spill.torchable = false; // oil on the floor: Spark lights it, walking past with a torch doesn't
  oilSpills.push(spill);
  void doorFlam;

  // Ally: she drags the boards aside.
  G.quest.on((type, p) => {
    if (type === 'flag' && p.name === 'marenAllied' && p.value) {
      setTimeout(() => {
        if (doorFlam.burned) return;
        door.visible = false;
        G.physics.removeStatic(doorCollider);
        doorFlam.burned = true; // can't burn what's gone
      }, 400);
    }
  });
  G.restorers.push((f) => {
    if (f.marenAllied && !doorFlam.burned) { door.visible = false; G.physics.removeStatic(doorCollider); doorFlam.burned = true; }
  });
  // Hostile: retreat into the far corner and crouch.
  G.updaters.push((dt) => {
    if (!(G.marenRetreat > 0)) return;
    G.marenRetreat -= dt;
    const t = 1 - Math.max(0, G.marenRetreat) / 2.5;
    maren.moveTo(0.6 + (3.2 - 0.6) * t, -24.4 + (-27.2 + 24.4) * t);
    maren.root.rotation.y = Math.PI * 0.75;
    maren.fig.pelvis.position.y = 0.92 - 0.25 * t;
  });
}

function sideFlue(w) {
  // A low duct behind the south wall: z[-19,-17.9], x[-4.6,3.4], y[9,10.15] — crouch only.
  const plain = { sculpt: false };
  w.solid(-4.8, F - 0.3, -19.0, 3.6, F, -17.6, MAT.rockDark, plain);
  w.solid(-4.8, 10.15, -19.0, 3.6, 10.6, -17.6, MAT.rockDark, plain);
  w.solid(-4.8, F, -17.9, 3.6, 10.15, -17.6, MAT.rockDark, plain);
  w.solid(-4.9, F, -19.0, -4.6, 10.15, -17.9, MAT.rockDark, plain);
  w.solid(3.4, F, -19.0, 3.7, 10.15, -17.9, MAT.rockDark, plain);
  // Soot streaks at the mouth make it findable.
  const soot = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.4), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.55 }));
  soot.position.set(-4.1, F + 0.9, -19.98);
  w.add(soot);
  soot.userData.interact = { kind: 'inspect', label: 'Inspect low flue', text: 'An old side-flue, chest-high and black with soot. It runs east behind the wall. You would have to crouch (Shift) to fit.' };
  // Entering it: Maren notices you or doesn't (Sneak 3).
  G.physics.addTrigger({
    name: 'flue', box: makeBox(-4.6, F, -19.0, 3.4, 10.15, -17.9), mask: GROUP.PLAYER,
    onEnter: () => {
      const q = G.quest;
      if (q.flag('marenAllied') || q.flag('marenCampBurned') || q.flag('enteredSideFlue')) return;
      q.setFlag('enteredSideFlue', true);
      if (q.skill('sneak') >= 3) {
        q.addXP('sneak', 1);
        G.flueSneak = true; // the meeting happens when you climb out on her side
      } else {
        setTimeout(() => G.openDialogue('maren'), 300);
      }
    },
  });
  G.physics.addTrigger({
    name: 'flue_exit', box: makeBox(1.8, F, -20.6, 3.4, F + 1.2, -19.8), mask: GROUP.PLAYER,
    onEnter: () => { if (G.flueSneak && !G.quest.flag('marenAllied')) { G.flueSneak = false; G.openDialogue('maren'); } },
  });
}

function crushedCage(w) {
  const r = rng(12);
  const g = new THREE.Group();
  g.position.set(-11.5, F, -22.8);
  for (let i = 0; i < 6; i++) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 2.6), MAT.timber);
    beam.position.set((r() - 0.5) * 1.6, 0.2 + r() * 0.6, (r() - 0.5) * 0.8);
    beam.rotation.set(r() * 0.6, r() * 3, r() * 0.4);
    g.add(beam);
  }
  for (let i = 0; i < 5; i++) {
    const rock = new THREE.Mesh(boulderGeometry(0.25 + r() * 0.35, { seed: 900 + i }), MAT.boulderDark);
    rock.position.set((r() - 0.5) * 2.2, 0.2, (r() - 0.5) * 1.2);
    g.add(rock);
  }
  const helmetMat = new THREE.MeshStandardMaterial({ color: 0x6a5a3a, roughness: 0.6, metalness: 0.3 });
  for (let i = 0; i < 3; i++) {
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), helmetMat);
    helm.position.set(-0.9 + i * 0.8, 0.05, 0.9);
    helm.rotation.set(0.3 * (i - 1), i, 0.4);
    g.add(helm);
  }
  g.userData.interact = { kind: 'inspect', label: 'Inspect the crushed cage', text: 'The night-shift lift cage, folded under a fallen truss. Three helmets in the dust. You call out. Nobody answers. (Of the shift, three of you are left.)' };
  w.add(g);
  G.physics.addStatic(makeBox(-12.9, F, -23.8, -10.1, F + 1.0, -21.8));
}

// ---------------------------------------------------------------------------
function stairwell(w) {
  // Stone stairs north from the Foundry (y 9) to the Guard Post (y 18): 30 steps of 0.3 m.
  const steps = 30, rise = 0.3, run = 0.45, z0 = -42.3;
  for (let i = 0; i < steps; i++) {
    const za = z0 - i * run, zb = za - run;
    w.solid(0, F, zb, 3, F + rise * (i + 1), za, MAT.rock, { sculpt: false });
  }
  const zTop = z0 - steps * run; // -55.8
  w.solid(0, F, zTop - 2.2, 3, 18, zTop, MAT.rock, { sculpt: false }); // landing at y 18
  // Walls and a stepped ceiling.
  w.solid(-1, F, zTop - 2.2, 0, 21.5, -42, MAT.rock, { seed: 80 });
  w.solid(3, F, zTop - 2.2, 4, 21.5, -42, MAT.rock, { seed: 81 });
  for (let i = 0; i < 6; i++) {
    const za = z0 - i * 5 * run + (i === 0 ? 0.3 : 0), zb = z0 - (i + 1) * 5 * run;
    const y = F + rise * 5 * (i + 1) + 3.1;
    // Solid up to the roof: thin slabs left 0.7 m gaps you could mantle through into a sealed void.
    w.solid(-1, y, zb, 4, 22.2, za, MAT.rockDark, { sculpt: false });
  }
  w.solid(-1, 21.4, zTop - 2.2, 4, 22.2, zTop, MAT.rockDark, { sculpt: false });
  // A guttering wall lamp halfway up (motivated light on the climb).
  mountOnWall(makeWallLamp(), new THREE.Vector3(0.9, 16.2, -49), new THREE.Vector3(-1, 0, 0), { light: 2.5, range: 6 });
  // The watchman's torn memo, nailed to the wall on the landing below the lamp.
  const memo = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.4), new THREE.MeshStandardMaterial({ color: 0xe0d2b0, roughness: 1, side: THREE.DoubleSide }));
  memo.userData.interact = { kind: 'note', id: 'memo' };
  mountOnWall(memo, new THREE.Vector3(0.9, 15.6, -50.2), new THREE.Vector3(-1, 0, 0), { inset: 0.005 });
}

function workLamp(w, x, z, h = 2.6) {
  // Caged lamp on a pole. Maren still trims the wicks; she needs to see the vats.
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, h, 6), MAT.iron);
  pole.position.set(x, F + h / 2, z);
  w.add(pole);
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xffd8a0, emissive: 0xffa040, emissiveIntensity: 2.2 });
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.22, 10), lampMat);
  glass.position.set(x, F + h + 0.12, z);
  const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.26, 8, 1, true), new THREE.MeshStandardMaterial({ color: 0x2a2a28, metalness: 0.7, roughness: 0.5, wireframe: true }));
  cage.position.copy(glass.position);
  w.add(glass, cage);
  G.physics.addStatic(makeBox(x - 0.08, F, z - 0.08, x + 0.08, F + h, z + 0.08));
  const light = new THREE.PointLight(0xffb060, 7, 12, 1.7);
  light.position.set(x, F + h + 0.1, z);
  G.scene.add(light);
  registerLight(light, 0.8);
  G.updaters.push(() => { light.intensity = 7 * flicker(performance.now() / 1000, x * 3.3, 0.25); });
}

function slagRunnel(w) {
  // A channel in the floor where slag still glows under a crust.
  const glowMat = new THREE.MeshStandardMaterial({ color: 0x2a0a02, emissive: 0xff5a10, emissiveIntensity: 1.6, roughness: 0.9 });
  const crustMat = new THREE.MeshStandardMaterial({ color: 0x1a1210, roughness: 1 });
  const g = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const seg = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.02, 1.2), i % 3 === 1 ? crustMat : glowMat);
    seg.position.set(-12.6 + Math.sin(i * 0.8) * 0.3, F + 0.012, -32 + i * 1.15);
    seg.rotation.y = Math.sin(i) * 0.2;
    g.add(seg);
  }
  g.userData.interact = { kind: 'inspect', label: 'Inspect slag runnel', text: 'A floor channel of slag, crusted black but still glowing beneath. The foundry has been dying slowly for three days.' };
  w.add(g);
  const light = new THREE.PointLight(0xff5a1a, 4, 8, 1.8);
  light.position.set(-12.6, F + 0.6, -28.5);
  G.scene.add(light);
  registerLight(light, 0.6);
  G.updaters.push(() => {
    const k = flicker(performance.now() / 2000, 5.5, 0.3);
    light.intensity = 4 * k;
    glowMat.emissiveIntensity = 1.6 * k;
  });
}

function dressing(w) {
  const r = rng(77);
  workLamp(w, -8.4, -33.2);
  workLamp(w, -1.2, -31.5);
  slagRunnel(w);
  // Oil barrels near the enclosure (static, flammable for show).
  const barrelMat = new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.6, metalness: 0.3 });
  for (const [x, z] of [[-4.6, -27.6], [-5.4, -28.3], [-4.8, -29.2]]) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.95, 14), barrelMat);
    b.position.set(x, F + 0.48, z);
    b.castShadow = true;
    w.add(b);
    G.physics.addStatic(makeBox(x - 0.32, F, z - 0.32, x + 0.32, F + 0.95, z + 0.32));
    b.userData.interact = { kind: 'inspect', label: 'Inspect oil barrel', text: 'LAMP OIL — WATCH STORES. Sticky and half-empty.' };
  }
  // Slag heaps and tools.
  for (let i = 0; i < 8; i++) {
    const s = new THREE.Mesh(boulderGeometry(0.15 + r() * 0.25, { seed: 950 + i, squash: 0.6 }), MAT.boulderDark);
    s.position.set(-12 + r() * 4, F + 0.08, -33 + r() * 8);
    w.add(s);
  }
  // Ore cart on a short rail by the hearths.
  const cart = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.6, 0.7), MAT.rust);
  cart.position.set(-11.6, F + 0.45, -26);
  w.add(cart);
  G.physics.addStatic(makeBox(-12.1, F, -26.35, -11.1, F + 0.75, -25.65));
}
