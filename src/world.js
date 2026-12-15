// Deepseam — level geometry for the Session 1 slice: the Flooded Tunnel cavern.
//
// Every wall/floor/ledge is built with `solid()`, which creates both a sculpted
// rock mesh and the matching box collider. The rock only recedes into its box,
// so what you bump into is never in front of what you see.

import * as THREE from 'three';
import { pushToSurface, wallMeshes } from './WallSnapper.js';
import { makeBox, GROUP } from './physics.js';
import { registerLight, flicker } from './lighting.js';
import { stoneTextures, woodTexture, worldScaleBoxUVs } from './textures.js';
import { sculptedBoxGeometry, boulderGeometry } from './rock.js';
import { rng } from './noise.js';
import { buildDressing } from './dressing.js';
import { makeWaterMaterial, addWetness } from './shaders.js';
import { textureLibrary } from './ProceduralTextures.js';

// ---------------------------------------------------------------------------
// Layout constants (metres). Interior of the cavern spans x[-10,10], z[-9,9].
export const LEDGE_HEIGHT = 2.6;
export const FIREPIT_POS = new THREE.Vector3(2, 0, 1);
export const FIREPIT_COOK_RADIUS = 1.7;
export const PLAYER_SPAWN = { x: -7, y: 0, z: 7.3, yaw: 0 };

const STONE = stoneTextures(11, [108, 101, 92]);
const STONE_DARK = stoneTextures(23, [78, 73, 67]);
const FLOOR = stoneTextures(37, [96, 89, 78]);
const WOOD = woodTexture(5);

export const MAT = {
  rock: new THREE.MeshStandardMaterial({ map: STONE.map, bumpMap: STONE.bump, bumpScale: 3, roughness: 0.93 }),
  rockDark: new THREE.MeshStandardMaterial({ map: STONE_DARK.map, bumpMap: STONE_DARK.bump, bumpScale: 3, roughness: 0.95 }),
  floor: new THREE.MeshStandardMaterial({ map: FLOOR.map, bumpMap: FLOOR.bump, bumpScale: 2, roughness: 0.82 }),
  ledge: new THREE.MeshStandardMaterial({ map: STONE.map, bumpMap: STONE.bump, bumpScale: 3, color: 0xd9ccb8, roughness: 0.9 }),
  boulder: new THREE.MeshStandardMaterial({ map: STONE.map, bumpMap: STONE.bump, bumpScale: 2, color: 0xbab0a4, roughness: 0.93 }),
  boulderDark: new THREE.MeshStandardMaterial({ map: STONE_DARK.map, bumpMap: STONE_DARK.bump, bumpScale: 2, roughness: 0.95 }),
  timber: textureLibrary().timber,
  iron: textureLibrary().iron,
  rust: textureLibrary().rustIron,
  brick: textureLibrary().brick,
  brickWarm: textureLibrary().brickWarm,
  water: makeWaterMaterial(),
  void: new THREE.MeshBasicMaterial({ color: 0x020202 }),
  slate: new THREE.MeshStandardMaterial({ color: 0x2c3136, roughness: 0.7, flatShading: true }),
  mushStem: new THREE.MeshStandardMaterial({ color: 0xbfd8cf, roughness: 0.6, emissive: 0x15403a, emissiveIntensity: 0.8 }),
  mushCap: new THREE.MeshStandardMaterial({ color: 0x2fe0c0, emissive: 0x2af5d5, emissiveIntensity: 2.2, roughness: 0.4 }),
  mushGill: new THREE.MeshBasicMaterial({ color: 0x9ffff0 }),
  coal: new THREE.MeshStandardMaterial({ color: 0x1a0e08, emissive: 0xff4a10, emissiveIntensity: 2.0, roughness: 1 }),
  ash: new THREE.MeshStandardMaterial({ color: 0x3a3532, roughness: 1 }),
  log: new THREE.MeshStandardMaterial({ map: WOOD, color: 0x6a5040, roughness: 0.95 }),
  charred: new THREE.MeshStandardMaterial({ color: 0x1b1310, roughness: 1, emissive: 0x501000, emissiveIntensity: 0.6 }),
};

// Stone near the flood gets wet (darker, glossier) in the shader.
for (const k of ['rock', 'rockDark', 'floor', 'boulder', 'boulderDark']) addWetness(MAT[k], k);

// Rock sculpt presets.
const WALL = { amp: 0.38, topAmp: 0.05, seg: 0.42, scale: 0.55 };
const CEIL = { amp: 0.6, topAmp: 0.05, seg: 0.5, scale: 0.45 };
const GROUND = { amp: 0.25, topAmp: 0.045, seg: 0.5, scale: 0.6 };
const GROUP_FLOOR = GROUND;
export const SCULPT = { WALL: null, CEIL: null, GROUND: null, SMALL: null }; // filled below
const SMALL = { amp: 0.14, topAmp: 0.03, seg: 0.22, scale: 1.4 };
Object.assign(SCULPT, { WALL, CEIL, GROUND, SMALL });

export function glowTexture(stops) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 38, 1, 32, 32, 31);
  stops.forEach(([t, col]) => grad.addColorStop(t, col));
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class World {
  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;
    this.group = new THREE.Group();     // raycast target: level geometry + inspectables
    this.group.name = 'world';
    scene.add(this.group);
    this.flames = [];
    this.lights = [];
    this.animated = [];                 // objects with userData.update(dt, t)
    this.time = 0;

    this._buildShell();
    this._buildLedgeAndShaft();
    this._buildCulvert();
    this._buildWater();
    this._buildFirepit();
    this._buildMushrooms();
    this._buildTimbers();
    this._buildSupplyStone();
    this._buildNotes();
    this._scatterRocks();
    buildDressing(this);
    this._buildLighting();
  }

  // --- helpers -------------------------------------------------------------
  /** Box collider + visible mesh. `sculpt` = rock preset, or false for a plain box. */
  solid(x0, y0, z0, x1, y1, z1, mat = MAT.rock, { visible = true, tag = 'world', sculpt = WALL, seed = 3 } = {}) {
    this.lastCollider = this.physics.addStatic(makeBox(x0, y0, z0, x1, y1, z1, tag));
    if (!visible) return null;
    const geo = sculpt
      ? sculptedBoxGeometry([x0, y0, z0, x1, y1, z1], { ...sculpt, seed })
      : worldScaleBoxUVs(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), x1 - x0, y1 - y0, z1 - z0, 2.5)
        .translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData.wall = true; // render metadata: WallSnapper casts against these
    mesh.receiveShadow = true;
    mesh.castShadow = !sculpt;
    this.group.add(mesh);
    return mesh;
  }

  add(obj) { this.group.add(obj); return obj; }

  // --- construction ----------------------------------------------------------
  _buildShell() {
    this.solid(-11, -1, -10, 11, 0, 10, MAT.floor, { sculpt: GROUND, seed: 4 });
    this.solid(-11, 7, -10, 11, 8.5, 10, MAT.rockDark, { sculpt: CEIL, seed: 5 });
    this.solid(-11.2, 0, -10, -10, 7, 10, MAT.rock, { seed: 6 });     // west
    // East wall, split around the East Crack (z -1.6..0.6): the way into the Deeps.
    this.solid(10, 0, -10, 11.2, 7, -1.6, MAT.rock, { seed: 7 });
    this.solid(10, 0, 0.6, 11.2, 7, 10, MAT.rock, { seed: 70 });
    this.solid(10, 3.1, -1.6, 11.2, 7, 0.6, MAT.rock, { seed: 71 });
    this.solid(-10, 0, 9, 10, 7, 10.2, MAT.rock, { seed: 8 });        // south
    // North wall has an opening above the ledge for the upward shaft.
    this.solid(-10, 0, -10.2, -7.5, 7, -9, MAT.rock, { seed: 9 });
    this.solid(-5.5, 0, -10.2, 10, 7, -9, MAT.rock, { seed: 10 });
    this.solid(-7.5, 5, -10.2, -5.5, 7, -9, MAT.rock, { seed: 11 });
  }

  _buildLedgeAndShaft() {
    // Upper ledge along the north wall: too high to jump (needs stacked crates).
    this.solid(-10, 0, -9, 3, LEDGE_HEIGHT, -5.5, MAT.ledge, { sculpt: { ...WALL, amp: 0.3 }, seed: 12 });
    const r = rng(7);

    // Corridor north from the ledge, through the old timber barricade, to the ladder shaft.
    this.solid(-8.5, 1.6, -20, -4.5, LEDGE_HEIGHT, -10, MAT.ledge, { sculpt: GROUP_FLOOR, seed: 13 });
    this.solid(-8.7, LEDGE_HEIGHT, -20, -7.5, 5, -10, MAT.rock, { seed: 14 });
    this.solid(-5.5, LEDGE_HEIGHT, -20, -4.3, 5, -10, MAT.rock, { seed: 15 });
    this.solid(-8.5, 5, -19, -4.5, 6, -10, MAT.rockDark, { sculpt: CEIL, seed: 16 });
    // Vertical shaft x[-7.5,-5.5] z[-22,-20], climbing from the corridor (y 2.6) to the Foundry floor (y 9).
    this.solid(-8.7, LEDGE_HEIGHT, -23.2, -7.5, 8, -19, MAT.rock, { seed: 41 });
    this.solid(-5.5, LEDGE_HEIGHT, -23.2, -4.3, 8, -19, MAT.rock, { seed: 42 });
    this.solid(-7.5, LEDGE_HEIGHT, -23.2, -5.5, 8, -22, MAT.rock, { seed: 43 });
    this.solid(-8.5, 1.6, -22, -4.5, LEDGE_HEIGHT, -20, MAT.ledge, { sculpt: GROUP_FLOOR, seed: 44 });
    this.solid(-8.5, 6, -20, -4.5, 8, -19, MAT.rockDark, { sculpt: CEIL, seed: 45 }); // lintel over the corridor mouth
    this.addLadder(-6.5, LEDGE_HEIGHT, -21.85, 9.0, 'north');

    // Old rail sleepers on the corridor floor.
    for (let z = -10.4; z > -19.5; z -= 0.9) {
      const sl = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.25), MAT.timber);
      sl.position.set(-6.5, LEDGE_HEIGHT + 0.04, z);
      sl.rotation.y = (r() - 0.5) * 0.1;
      this.add(sl);
    }
    // Rubble heaped against the corridor walls (decor only; the way is the barricade).
    for (let i = 0; i < 10; i++) {
      const b = new THREE.Mesh(boulderGeometry(0.2 + r() * 0.3, { seed: i, roughness: 0.3 }), i % 3 ? MAT.boulder : MAT.boulderDark);
      const side = i % 2 ? -7.3 : -5.7;
      b.position.set(side + (r() - 0.5) * 0.2, LEDGE_HEIGHT + 0.15, -12 - r() * 3.5);
      b.rotation.set(r() * 3, r() * 3, r() * 3);
      this.add(b);
    }
    // Planks laid along the ledge lip.
    for (let x = -9.4; x < 2.6; x += 1.5) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.05, 0.28), MAT.timber);
      p.position.set(x + 0.7, LEDGE_HEIGHT + 0.02, -5.75);
      p.rotation.y = (r() - 0.5) * 0.06;
      p.receiveShadow = true;
      this.add(p);
    }
  }

  /**
   * A climbable ladder: rails + rungs against a wall, and a 'ladder' sensor zone
   * that reaches a little above the top so you can step off onto the floor.
   */
  addLadder(x, y0, z, y1, facing = 'north', width = 0.7) {
    const g = new THREE.Group();
    const h = y1 - y0;
    for (const dx of [-width / 2, width / 2]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, h + 0.9, 0.06), MAT.timber);
      rail.position.set(dx, h / 2 + 0.45, 0);
      rail.castShadow = true;
      g.add(rail);
    }
    for (let yy = 0.3; yy < h + 0.6; yy += 0.32) {
      const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, width, 6).rotateZ(Math.PI / 2), MAT.iron);
      rung.position.set(0, yy, 0);
      g.add(rung);
    }
    g.position.set(x, y0, z);
    if (facing === 'east' || facing === 'west') g.rotation.y = Math.PI / 2;
    this.add(g);
    // The sensor sits on the climber's side: facing north => climber stands south (+z).
    const w = width / 2 + 0.1, near = 0.2, far = 0.85, top = y1 + 0.7;
    const box = {
      north: makeBox(x - w, y0, z - near, x + w, top, z + far),
      south: makeBox(x - w, y0, z - far, x + w, top, z + near),
      west: makeBox(x - near, y0, z - w, x + far, top, z + w),
      east: makeBox(x - far, y0, z - w, x + near, top, z + w),
    }[facing];
    this.physics.addTrigger({ name: 'ladder', box, mask: GROUP.PLAYER });
    return g;
  }

  _buildCulvert() {
    // The drainage culvert you wake up in: a riveted iron pipe mouth in the south wall.
    const pipeMat = new THREE.MeshStandardMaterial({ color: 0x4a4744, roughness: 0.7, metalness: 0.4, side: THREE.DoubleSide });
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 1.4, 28, 1, true), pipeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(-7, 1.0, 8.9);
    this.add(pipe);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.27, 0.08, 8, 32), MAT.rust);
    rim.position.set(-7, 1.0, 8.22);
    this.add(rim);
    const rivetGeo = new THREE.SphereGeometry(0.035, 6, 4);
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const rv = new THREE.Mesh(rivetGeo, MAT.iron);
      rv.position.set(-7 + Math.cos(a) * 1.36, 1.0 + Math.sin(a) * 1.36, 8.22);
      this.add(rv);
    }
    const mouth = new THREE.Mesh(new THREE.CircleGeometry(1.2, 24), MAT.void);
    mouth.position.set(-7, 1.0, 9.55);
    mouth.rotation.y = Math.PI;
    this.add(mouth);
    this.solid(-8.3, 0, 8.25, -5.7, 0.22, 9, MAT.rockDark, { sculpt: SMALL, seed: 17 }); // lip
  }

  _buildWater() {
    // Flood water pooling along the south wall.
    // Sensor zone for the flood (wet footsteps, later: drowning). Its north edge follows the flood clock.
    this.floodTrigger = this.physics.addTrigger({ name: 'flood', box: makeBox(-10, -1, 5.4, 10, 0.4, 9), mask: GROUP.PROP | GROUP.PLAYER });
    // Flat plane: the waves live in the water shader's normals (see shaders.js).
    const geo = new THREE.PlaneGeometry(20, 3.6);
    geo.rotateX(-Math.PI / 2);
    const water = new THREE.Mesh(geo, MAT.water);
    water.position.set(0, 0.05, 7.2);
    water.receiveShadow = true;
    water.userData.noRay = true; // items lying in the flood stay grabbable
    this.add(water);
    this.water = water;
  }

  _buildFirepit() {
    const p = FIREPIT_POS;
    const pit = new THREE.Group();
    pit.position.copy(p);
    const r = rng(42);
    // Ring of sculpted river stones.
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * Math.PI * 2 + r() * 0.1;
      const s = new THREE.Mesh(boulderGeometry(0.2 + r() * 0.06, { seed: 100 + i, roughness: 0.22, squash: 0.7 }), MAT.boulder);
      s.position.set(Math.cos(a) * 0.82, 0.12, Math.sin(a) * 0.82);
      s.rotation.y = r() * 3;
      pit.add(s);
    }
    // Ash bed, glowing coals, charred logs in a teepee.
    const ash = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.05, 20), MAT.ash);
    ash.position.y = 0.025;
    pit.add(ash);
    for (let i = 0; i < 14; i++) {
      const coal = new THREE.Mesh(boulderGeometry(0.06 + r() * 0.05, { detail: 0, seed: 200 + i }), MAT.coal);
      coal.position.set((r() - 0.5) * 0.7, 0.06, (r() - 0.5) * 0.7);
      pit.add(coal);
    }
    for (let i = 0; i < 5; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.085, 0.95, 8), i % 2 ? MAT.log : MAT.charred);
      const a = (i / 5) * Math.PI * 2;
      log.position.set(Math.cos(a) * 0.22, 0.3, Math.sin(a) * 0.22);
      log.rotation.set(0, -a, 0);
      log.rotateZ(0.55);
      log.castShadow = true;
      pit.add(log);
    }
    // Flames: layered additive sprites, wobbling every frame.
    const outer = glowTexture([[0, 'rgba(255,210,130,1)'], [0.35, 'rgba(255,110,30,0.6)'], [1, 'rgba(0,0,0,0)']]);
    const core = glowTexture([[0, 'rgba(255,255,230,1)'], [0.4, 'rgba(255,190,90,0.7)'], [1, 'rgba(0,0,0,0)']]);
    for (let i = 0; i < 9; i++) {
      const isCore = i < 3;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: isCore ? core : outer, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
      const size = isCore ? 0.45 : 0.6 + r() * 0.4;
      s.userData = { phase: r() * 10, size, baseY: isCore ? 0.35 : 0.45 + r() * 0.35, ox: (r() - 0.5) * 0.3, oz: (r() - 0.5) * 0.3, noRay: true };
      s.position.set(s.userData.ox, s.userData.baseY, s.userData.oz);
      pit.add(s);
      this.flames.push(s);
    }
    pit.userData.interact = { kind: 'inspect', label: 'Inspect firepit', text: 'River stones ringed around driftwood coals. Drop raw meat beside the flames and wait for it to brown.' };
    this.add(pit);
    this.firepit = pit;

    // Square ring of colliders: you can't walk through the fire, but meat
    // tossed into the middle falls onto the coals.
    const o = 1.0, i2 = 0.62, h = 0.45; // taller than a step-up, so you can't stroll into the coals
    const inv = { visible: false };
    this.solid(p.x - o, 0, p.z - o, p.x + o, h, p.z - i2, MAT.rock, inv);
    this.solid(p.x - o, 0, p.z + i2, p.x + o, h, p.z + o, MAT.rock, inv);
    this.solid(p.x - o, 0, p.z - i2, p.x - i2, h, p.z + i2, MAT.rock, inv);
    this.solid(p.x + i2, 0, p.z - i2, p.x + o, h, p.z + i2, MAT.rock, inv);

    // Sensor zone: anything resting here cooks (see data/recipes.js). Not solid.
    this.physics.addTrigger({ name: 'firepit', box: makeBox(p.x - 1.5, -0.5, p.z - 1.5, p.x + 1.5, 1.2, p.z + 1.5), mask: GROUP.PROP | GROUP.PLAYER });

    this.fireLight = new THREE.PointLight(0xff8a3c, 16, 11, 2);
    this.fireLight.position.set(p.x, p.y + 1.0, p.z);
    this.fireLight.castShadow = true;
    this.fireLight.shadow.mapSize.set(512, 512);
    this.fireLight.shadow.bias = -0.004;
    this.fireLight.shadow.camera.near = 0.3;
    this.fireLight.shadow.camera.far = 12; // only the cave: the default 500 m would redraw the whole Deeps x6
    this.scene.add(this.fireLight);
    registerLight(this.fireLight, 1);
  }

  _buildMushrooms() {
    const r = rng(99);
    const clusters = [
      [-9.0, 0, -2.2], [8.8, 0, 0.6], [1.6, LEDGE_HEIGHT, -8.3], [-3.2, 0, 8.3], [8.5, 0, -7.5], [-9.3, 0, 5.2],
    ];
    // Cap: a lathe-turned dome with a curled rim. Gills: a glowing underside disc.
    const capGeo = new THREE.LatheGeometry([
      [0, 0.5], [0.45, 0.42], [0.8, 0.22], [1.0, 0.0], [0.92, -0.06], [0.2, 0.02],
    ].map(([x, y]) => new THREE.Vector2(x, y)), 14);
    const gillGeo = new THREE.CircleGeometry(0.9, 14).rotateX(Math.PI / 2);
    const stemGeo = new THREE.CylinderGeometry(0.025, 0.045, 1, 7);
    clusters.forEach(([cx, cy, cz], ci) => {
      const g = new THREE.Group();
      g.position.set(cx, cy, cz);
      const n = 6 + Math.floor(r() * 5);
      for (let i = 0; i < n; i++) {
        const h = 0.1 + r() * 0.4;
        const ox = (r() - 0.5) * 0.8, oz = (r() - 0.5) * 0.8;
        const lean = (r() - 0.5) * 0.4;
        const stem = new THREE.Mesh(stemGeo, MAT.mushStem);
        stem.scale.y = h;
        stem.position.set(ox, h / 2, oz);
        stem.rotation.z = lean;
        const cr = 0.05 + r() * 0.11;
        const cap = new THREE.Mesh(capGeo, MAT.mushCap);
        cap.scale.set(cr, cr * 0.8, cr);
        cap.position.set(ox - Math.sin(lean) * h, h * Math.cos(lean), oz);
        cap.rotation.z = lean * 0.6;
        const gill = new THREE.Mesh(gillGeo, MAT.mushGill);
        gill.scale.setScalar(cr);
        gill.position.copy(cap.position);
        gill.position.y -= 0.004;
        g.add(stem, cap, gill);
      }
      g.userData.interact = { kind: 'inspect', label: 'Inspect glowcaps', text: 'Pale glowcaps. They drink seep-water and give off a cold teal light — enough to see by, not enough to be seen by.' };
      this.add(g);
      if (ci < 3) {
        const l = new THREE.PointLight(0x3cf0d0, 2.4, 6, 1.8);
        l.position.set(cx, cy + 0.6, cz);
        this.scene.add(l);
        this.lights.push(l);
        registerLight(l, 1);
      }
    });
  }

  _buildTimbers() {
    // Old support frames: posts are solid; crossbeams and braces are overhead.
    const frames = [
      { x0: -9.9, x1: 9.9, z: -4.0 },
      { x0: -9.9, x1: 9.9, z: 4.4 },
    ];
    const plain = { sculpt: false };
    for (const f of frames) {
      this.solid(f.x0, 0, f.z - 0.16, f.x0 + 0.32, 6.6, f.z + 0.16, MAT.timber, plain);
      this.solid(f.x1 - 0.32, 0, f.z - 0.16, f.x1, 6.6, f.z + 0.16, MAT.timber, plain);
      const beam = new THREE.Mesh(new THREE.BoxGeometry(f.x1 - f.x0, 0.34, 0.34), MAT.timber);
      beam.position.set((f.x0 + f.x1) / 2, 6.55, f.z);
      beam.castShadow = true;
      this.add(beam);
      // Angled knee-braces where the beam meets each post.
      for (const [x, s] of [[f.x0 + 0.5, 1], [f.x1 - 0.5, -1]]) {
        const brace = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.3, 0.16), MAT.timber);
        brace.position.set(x + s * 0.2, 5.9, f.z);
        brace.rotation.z = s * -0.75;
        this.add(brace);
      }
      // Iron strapping on the beam.
      for (let x = f.x0 + 2; x < f.x1 - 1; x += 3.5) {
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.36), MAT.rust);
        strap.position.set(x, 6.55, f.z);
        this.add(strap);
      }
    }
    // A cracked central pillar — "Support Pillar 2", hollowed by the blasting.
    this.solid(-4.4, 0, -1.0, -3.6, 7, -0.2, MAT.rockDark, { sculpt: { amp: 0.18, topAmp: 0.05, seg: 0.2, scale: 1.2 }, seed: 18 });
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.18, 0.02), MAT.iron);
    plate.position.set(-4.0, 1.6, -0.18);
    this.add(plate);
    pushToSurface(plate, new THREE.Vector3(0, 0, -1), wallMeshes(this.group), { back: 0.01, embed: 0.004 }); // flush on the sculpted rock
    plate.userData.interact = { kind: 'inspect', label: 'Inspect pillar plate', text: 'A stamped iron plate: "SUPPORT PILLAR 2 — LOWER SHAFT". Fresh fractures spiderweb out from a neat, drilled hole at its base.' };
  }

  _buildSupplyStone() {
    // A flat stone where the night shift kept its supply sacks.
    this.solid(6.1, 0, 4.0, 7.5, 0.5, 5.2, MAT.rockDark, { sculpt: SMALL, seed: 19 });
    const sackMat = new THREE.MeshStandardMaterial({ color: 0x8a7656, bumpMap: FLOOR.bump, bumpScale: 4, roughness: 1 });
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0x8b7a5a, roughness: 1 });
    [[7.95, 5.7], [8.5, 4.45], [5.55, 5.75]].forEach(([x, z], i) => {
      const sack = new THREE.Group();
      const body = new THREE.Mesh(boulderGeometry(0.42, { detail: 3, roughness: 0.08, seed: 300 + i, squash: 0.75 }), sackMat);
      body.castShadow = true;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 0.18, 10), sackMat);
      neck.position.y = 0.32;
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.018, 6, 12), ropeMat);
      tie.rotation.x = Math.PI / 2;
      tie.position.y = 0.33;
      sack.add(body, neck, tie);
      sack.position.set(x, 0.3, z);
      sack.rotation.y = i * 1.7;
      sack.userData.interact = { kind: 'sack', index: i };
      this.add(sack);
    });
  }

  _buildNotes() {
    // Scratched Slate (note id 'slate') — leans against the south wall by the culvert.
    const slate = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.06), MAT.slate);
    slate.position.set(-4.6, 0.28, 8.6);
    slate.rotation.x = -0.25;
    const c = document.createElement('canvas');
    c.width = 256; c.height = 160;
    const g = c.getContext('2d');
    g.strokeStyle = 'rgba(220,226,228,0.75)';
    g.lineWidth = 2;
    const rr = rng(77); // jittery scratched "handwriting"
    for (let line = 0; line < 4; line++) {
      let x = 20;
      const y = 35 + line * 30;
      while (x < 230) {
        const w = 8 + rr() * 22;
        g.beginPath();
        g.moveTo(x, y + rr() * 6);
        for (let k = 0; k < 4; k++) g.lineTo(x + (w * (k + 1)) / 4, y + (rr() - 0.5) * 12);
        g.stroke();
        x += w + 8;
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const scratches = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.4), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.8 }));
    scratches.position.z = -0.032;
    scratches.rotation.y = Math.PI;
    slate.add(scratches);
    slate.userData.interact = { kind: 'note', id: 'slate' };
    this.add(slate);
  }

  _scatterRocks() {
    const r = rng(1234);
    // Fallen rocks along the wall bases, and stalactites overhead.
    for (let i = 0; i < 46; i++) {
      const side = i % 4;
      let x, z;
      if (side === 0) { x = -9.85 + r() * 0.3; z = -8.6 + r() * 17.2; }
      else if (side === 1) { x = 9.85 - r() * 0.3; z = -8.6 + r() * 17.2; }
      else if (side === 2) { z = 8.85 - r() * 0.3; x = -9.6 + r() * 19.2; }
      else { z = -5.4 + r() * 0.3; x = 3.5 + r() * 6; }
      if (side === 2 && x > -9 && x < -3.9) continue; // keep the culvert + slate clear
      const s = 0.18 + r() * 0.32;
      const m = new THREE.Mesh(boulderGeometry(s, { detail: 1, seed: 500 + i, roughness: 0.3, squash: 0.7 }), r() > 0.5 ? MAT.boulder : MAT.boulderDark);
      m.position.set(x, s * 0.45, z);
      m.rotation.y = r() * 6;
      m.castShadow = true;
      this.add(m);
    }
    const cone = new THREE.ConeGeometry(0.16, 1, 7, 3);
    const walls = wallMeshes(this.group), up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < 55; i++) {
      const m = new THREE.Mesh(cone, MAT.boulderDark);
      const len = 0.3 + r() * 1.1;
      m.scale.set(0.7 + r(), len, 0.7 + r());
      m.rotation.set(Math.PI + (r() - 0.5) * 0.2, r() * 3, (r() - 0.5) * 0.2);
      m.position.set(-9.5 + r() * 19, 7.1 - len / 2, -8.5 + r() * 17);
      this.add(m);
      // The sculpted ceiling recedes unevenly: root each one in the rock above it.
      pushToSurface(m, up, walls, { back: len / 2, embed: 0.12, far: 3 });
    }
  }

  _buildLighting() {
    // Barely-there fill so pitch dark is still readable on most monitors.
    this.hemi = new THREE.HemisphereLight(0x34506c, 0x1e160f, 0.6);
    this.scene.add(this.hemi);
  }

  /** Raise the flood: `level` 0..1 from the quest flood clock. */
  setFlood(level) {
    const y = 0.05 + level * 0.3;           // surface height
    const edge = 5.4 - level * 2.4;         // creeps north across the floor
    const depth = 9 - edge;
    this.water.position.set(0, y, (9 + edge) / 2);
    this.water.scale.set(1, 1, depth / 3.6);
    this.floodTrigger.box.min.z = edge;
    this.floodTrigger.box.max.y = y + 0.3;
    return { y, edge };
  }

  // --- per frame ---------------------------------------------------------------
  update(dt) {
    this.time += dt;
    const t = this.time;
    const flick = flicker(t, 1.7, 0.3);
    this.fireLight.intensity = 16 * flick;
    // Subtle position wander (±0.02 m) makes shadows breathe.
    this.fireLight.position.x = FIREPIT_POS.x + (flicker(t * 0.7, 4.1, 1) - 0.5) * 0.04;
    this.fireLight.position.z = FIREPIT_POS.z + (flicker(t * 0.6, 8.3, 1) - 0.5) * 0.04;
    for (const f of this.flames) {
      const d = f.userData;
      const k = 0.75 + 0.45 * flicker(t, d.phase, 1);
      f.scale.set(d.size * (0.8 + 0.15 * flick), d.size * k * 1.5, 1);
      f.position.y = d.baseY + 0.06 * Math.sin(t * 6 + d.phase);
      f.position.x = d.ox + Math.sin(t * 4 + d.phase) * 0.04;
    }
    for (let i = 0; i < this.lights.length; i++) {
      this.lights[i].intensity = 2.4 + 0.5 * Math.sin(t * 0.8 + i * 2.1);
    }
    for (const o of this.animated) o.userData.update(dt, t);
  }
}
