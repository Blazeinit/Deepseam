// Deepseam — creatures of the Deeps (enemy-ai-combat + corpse-looting-hitboxes skills).
//
// Creatures walk the cave fields directly: floor height from field.floorAt, walls from the
// signed distance field (slide along them, steer off them), so they need no physics bodies.
// States: idle -> wander -> chase -> windup -> strike -> recover (stagger, dead). At most two
// creatures hold attack tokens at once; the rest circle. They notice you by distance, scaled by
// your stance and your torch. Each registers a combat target (health bar while engaged, head
// zone, stagger, burns) and stays dead across saves (quest.state.world['region:id']).
//
// Per-frame code allocates nothing: module scratch only.

import * as THREE from 'three';
import { G } from '../game.js';
import { attackTokens } from '../ai/tokens.js';
import { buildBeetle } from '../enemies/skitterers.js';
import { buildFigure } from '../figure.js';
import { buildSkeleton } from '../characters/Skeleton.js';
import { makeSword } from '../items/ItemMeshFactory.js';
import { MaterialLibrary as ML } from '../graphics/MaterialLibrary.js';
import { flatten } from '../graphics/mergeStatic.js';
import { rng } from '../noise.js';

const _v = new THREE.Vector3();

export const TYPES = {
  crawler: {
    name: 'Cave Crawler', hp: 16, speed: 3.1, wander: 0.9, reach: 0.9, dmg: 7, windup: 0.32, recover: 0.55,
    sense: 11, radius: 0.35, height: 0.55, scale: 1.45, blood: 'ichor', loot: [['glowcap', 0.35]], xp: 1,
  },
  bandit: {
    name: 'Bandit', hp: 48, speed: 2.9, wander: 0.8, reach: 1.8, dmg: 12, windup: 0.45, recover: 0.6,
    sense: 15, radius: 0.4, height: 1.8, scale: 1, blood: 'blood', faction: 'bandits', block: 0.35, weapon: 'shortblade',
    loot: [['scrip', 0.95], ['tin_ration', 0.3], ['healing_draught', 0.15], ['iron_lockpick', 0.1]], xp: 3,
  },
  crossbow: {
    name: 'Bandit Crossbowman', hp: 34, speed: 2.6, wander: 0.7, reach: 1.4, dmg: 8, windup: 0.4, recover: 0.6,
    sense: 18, radius: 0.4, height: 1.8, scale: 1, blood: 'blood', faction: 'bandits',
    ranged: { min: 5, max: 17, aim: 1.0, reload: 2.4, dmg: 14, speed: 26 },
    loot: [['scrip', 0.95], ['linen_bandage', 0.3], ['stamina_brew', 0.2]], xp: 3,
  },
  skeleton: {
    name: 'Barrow Skeleton', hp: 36, speed: 1.9, wander: 0.6, reach: 1.75, dmg: 13, windup: 0.55, recover: 0.7,
    sense: 13, radius: 0.38, height: 1.8, scale: 1, blood: 'dust', weapon: 'shortblade',
    resist: { blade: 0.65, blunt: 1.6, fire: 1.3 }, reassemble: true,
    loot: [['scrip', 0.35], ['crystal_shard', 0.12]], xp: 3,
  },
  bat: {
    name: 'Cave Bat', hp: 6, speed: 5.2, wander: 1.0, reach: 0.9, dmg: 4, windup: 0.22, recover: 0.5,
    sense: 14, radius: 0.25, height: 0.35, scale: 1, blood: 'blood', flying: true,
    loot: [], xp: 1,
  },
  hollow: {
    name: 'Hollow', hp: 42, speed: 2.0, wander: 0.7, reach: 1.7, dmg: 13, windup: 0.62, recover: 0.8,
    sense: 13, radius: 0.4, height: 1.8, scale: 1, blood: 'dust', loot: [['iron_ore', 0.3], ['linen_bandage', 0.25], ['scrip', 0.6]], xp: 3,
  },
};


function buildHollow(seed) {
  const r = rng(seed);
  const fig = buildFigure({
    skin: 0x8f9089, shirt: 0x34302a, vest: 0x1f1c18, trousers: 0x2a2722, boots: 0x1a1612,
    hair: 0x3a3a36, beard: r() < 0.5, cap: false, bulk: 0.9 + r() * 0.15, kit: 'husk', eyes: 0x9ff0ff, gaunt: 1,
  });
  // A rusted pick in the right hand.
  const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.75, 6), new THREE.MeshStandardMaterial({ color: 0x4a3322, roughness: 0.9 }));
  haft.position.set(0, -0.3, 0.05); haft.rotation.x = 1.4;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.38), new THREE.MeshStandardMaterial({ color: 0x5a3a28, metalness: 0.6, roughness: 0.6 }));
  head.position.set(0, -0.62, 0.12);
  fig.arms[1].hand.add(haft, head);
  fig.root.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  return fig;
}

// --- models for the newer creatures ------------------------------------------------------------
const BANDIT_COLOURS = [[0x4a3a2a, 0x2a2018, 0x5a2a22], [0x3a3a2e, 0x24221c, 0x3a4a2a], [0x46322a, 0x2a1e18, 0x6a4a22], [0x2e3036, 0x1e1e22, 0x5a1e1e]];
function buildBandit(seed) {
  const [shirt, vest, scarf] = BANDIT_COLOURS[seed % BANDIT_COLOURS.length];
  const fig = buildFigure({ kit: 'bandit', skin: [0xb07f62, 0x9a6a50, 0xc89a7a][seed % 3], shirt, vest, trousers: 0x2a2620, boots: 0x1e1610, hair: 0x2a1e16, beard: seed % 2 === 0, cap: false, bulk: 0.95 + (seed % 5) * 0.04, scarf, cloak: seed % 4 === 0 ? 0x2a241c : undefined });
  fig.root.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  return fig;
}

let xbowParts = null;
function buildCrossbow() {
  if (!xbowParts) {
    const wood = ML.get('wood', { color: 0x5a3a22, repeat: [1, 2] }), iron = ML.get('steel', { color: 0x8a8e96, repeat: [2, 2] });
    const stockShape = new THREE.Shape([new THREE.Vector2(-0.03, -0.35), new THREE.Vector2(0.03, -0.35), new THREE.Vector2(0.035, 0.3), new THREE.Vector2(-0.035, 0.3)]);
    const stock = new THREE.ExtrudeGeometry(stockShape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2 }).rotateX(Math.PI / 2).translate(0, 0.025, 0);
    const prodPts = []; for (let i = 0; i <= 10; i++) { const t = i / 10 * 2 - 1; prodPts.push(new THREE.Vector3(t * 0.32, 0, 0.3 - t * t * 0.08)); }
    const prod = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(prodPts), 10, 0.014, 5, false);
    const string = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-0.32, 0, 0.22), new THREE.Vector3(0, 0, 0.12), new THREE.Vector3(0.32, 0, 0.22)]), 4, 0.002, 3, false);
    xbowParts = { stock, prod, string, wood, iron };
  }
  const g = new THREE.Group();
  g.add(new THREE.Mesh(xbowParts.stock, xbowParts.wood), new THREE.Mesh(xbowParts.prod, xbowParts.iron), new THREE.Mesh(xbowParts.string, new THREE.MeshBasicMaterial({ color: 0xc8c0a8 })));
  return g;
}

let batMats = null;
function buildBat() {
  if (!batMats) batMats = { fur: ML.get('wool', { color: 0x2a2220, repeat: [4, 4] }), wing: ML.get('leather', { color: 0x3a2a24, repeat: [3, 3], side: THREE.DoubleSide }), eye: new THREE.MeshBasicMaterial({ color: 0xff5a3a }) };
  const root = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6).scale(0.9, 0.8, 1.3), batMats.fur);
  root.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), batMats.fur); head.position.set(0, 0.02, 0.09); root.add(head);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.05, 4), batMats.fur); ear.position.set(s * 0.025, 0.065, 0.09); root.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.008, 5, 4), batMats.eye); eye.position.set(s * 0.02, 0.03, 0.13); root.add(eye);
  }
  // Wings: a scalloped membrane on finger struts, hinged at the shoulder.
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.02); shape.lineTo(0.18, 0.08); shape.lineTo(0.34, 0.02); shape.quadraticCurveTo(0.27, -0.02, 0.24, -0.08);
  shape.quadraticCurveTo(0.17, -0.04, 0.13, -0.1); shape.quadraticCurveTo(0.07, -0.05, 0, -0.06); shape.closePath();
  const wingGeo = new THREE.ShapeGeometry(shape, 4).rotateX(-Math.PI / 2);
  const wings = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(s * 0.04, 0.02, 0); root.add(pivot);
    const w = new THREE.Mesh(wingGeo, batMats.wing); w.scale.x = s; pivot.add(w);
    wings.push(pivot);
  }
  root.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  return { root, wings };
}

const DETOUR = [0.7, -0.7, 1.4, -1.4, 2.1, -2.1]; // radians off the direct line

export class Creature {
  constructor(mgr, type, x, z, { id, region, home = null } = {}) {
    this.mgr = mgr;
    this.T = TYPES[type];
    this.type = type;
    this.id = id;
    this.region = region;
    this.field = region.field;
    const y = this.field.floorAt(x, z);
    this.pos = new THREE.Vector3(x, y, z);
    this.home = home ? home.clone() : this.pos.clone();
    this.yaw = Math.random() * Math.PI * 2;
    this.hp = this.T.hp;
    this.state = 'idle';
    this.t = Math.random() * 2;
    this.wanderTo = this.pos.clone();
    this.stun = 0;
    this.flash = 0;
    this.phase = Math.random() * 10;
    this.aware = false;
    const seed = id.length * 31 + Math.round(x * 7 + z * 13);
    if (type === 'crawler') {
      const m = buildBeetle();
      m.root.scale.setScalar(this.T.scale);
      this.model = m;
      this.root = m.root;
    } else if (type === 'bat') {
      this.model = buildBat();
      this.root = this.model.root;
      this.flyH = 1.8 + Math.random() * 1.2;
    } else {
      if (type === 'skeleton') this.fig = buildSkeleton({ armour: seed % 2 === 0, seed });
      else if (type === 'bandit' || type === 'crossbow') this.fig = buildBandit(seed);
      else this.fig = buildHollow(seed);
      this.root = this.fig.root;
      if (this.T.weapon) {
        const sw = makeSword(this.T.weapon === 'shortblade' && type === 'bandit' && seed % 3 === 0 ? 'saber' : this.T.weapon);
        sw.rotation.x = Math.PI / 2; sw.position.set(0, -0.08, 0.02);
        this.fig.arms[1].hand.add(flatten(sw));
      }
      if (type === 'crossbow') { const xb = buildCrossbow(); xb.position.set(0.05, 0.22, 0.32); this.fig.chest.add(xb); this.xbow = xb; }
    }
    this.root.position.copy(this.pos);
    this.root.traverse((o) => { if (o.isMesh) o.castShadow = false; });
    this.root.userData.cullDynamic = true; this.root.userData.cullRadius = 3;
    region.content.add(this.root);
    const self = this;
    this.target = G.combat.addTarget({
      name: this.T.name, blood: this.T.blood,
      alive: () => self.state !== 'dead' && self.region.active,
      box: (out) => { const p = self.pos, r = self.T.radius, y0 = p.y + (self.fly || 0); out.min.x = p.x - r; out.max.x = p.x + r; out.min.y = y0; out.max.y = y0 + self.T.height; out.min.z = p.z - r; out.max.z = p.z + r; },
      aware: () => self.aware,
      engaged: () => self.aware && self.state !== 'dead' && self.state !== 'wander' && self.state !== 'idle',
      hpRatio: () => Math.max(0, self.hp / self.T.hp),
      headPos: (out) => out.set(self.pos.x, self.pos.y + (self.fly || 0) + self.T.height + 0.25, self.pos.z),
      stagger: (s) => { if (self.state !== 'dead') { self.stun = Math.max(self.stun, s); self.state = 'stagger'; attackTokens.release(self); } },
      onHit: (h) => self.hit(h),
    });
  }

  hit(h) {
    if (this.state === 'dead' || this.state === 'collapsed') return { killed: true };
    let dmg = h.dmg;
    if (h.fire && this.type === 'crawler') dmg *= 1.5;
    // What kind of hit: the wielded weapon's type for swings, else bash/fire.
    const w = G.inventory && G.inventory.weapon && G.inventory.weapon();
    const kind = h.fire ? 'fire' : h.bash ? 'blunt' : (w && w.weapon ? w.weapon.type : 'blade');
    this.lastHit = kind;
    if (this.T.resist && this.T.resist[kind]) dmg *= this.T.resist[kind];
    // Bandits parry light swings they can see coming.
    if (this.T.block && !h.heavy && !h.bash && !h.fire && this.aware && (this.state === 'chase' || this.state === 'recover' || this.state === 'idle')) {
      const toYou = Math.atan2(G.player.feet.x - this.pos.x, G.player.feet.z - this.pos.z);
      let dy = toYou - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      if (Math.abs(dy) < 0.9 && Math.random() < this.T.block) { this.blockT = 0.35; G.audio.clang(this.pos, 0.8); return { blocked: true }; }
    }
    if (this.type === 'skeleton') G.audio.stoneClank(this.pos);
    this.hp -= dmg;
    this.flash = 0.1;
    this.aware = true;
    if (h.dir) { this.knock = 0.18; this.kx = h.dir.x; this.kz = h.dir.z; }
    if (h.heavy || h.bash) { this.stun = Math.max(this.stun, h.bash ? 0.9 : 0.45); this.state = 'stagger'; attackTokens.release(this); }
    this._alertAllies();
    if (this.hp <= 0) { this.die(); return { killed: true }; }
    if (this.type === 'crawler') G.audio.chitter(this.pos); else if (this.type === 'bat') G.audio.squeak(this.pos); else if (this.type !== 'skeleton') G.audio.growl(this.pos, 0.8);
    return {};
  }

  _alertAllies() {
    if (!this.T.faction) return;
    for (const c of this.mgr.list) if (c !== this && c.T.faction === this.T.faction && c.state !== 'dead' && c.pos.distanceTo(this.pos) < 20) c.aware = true;
  }

  die() {
    // A skeleton not smashed (blunt) or burned pulls itself back together once.
    if (this.T.reassemble && !this.reassembled && this.lastHit !== 'blunt' && this.lastHit !== 'fire') {
      this.reassembled = true;
      this.state = 'collapsed';
      this.t = 6;
      attackTokens.release(this);
      G.toast('The bones clatter down... and twitch. Smash them — blunt weapons, or fire.', 'warn', 2600);
      return;
    }
    this.state = 'dead';
    this.t = 0;
    attackTokens.release(this);
    G.quest.addXP && G.quest.addXP('blade', this.T.xp * 0.5, { silent: true });
    const world = (G.quest.state.world = G.quest.state.world || {});
    world[this.id] = 'dead';
    const r = Math.random;
    for (const [item, chance] of this.T.loot) {
      if (r() > chance) continue;
      if (item === 'scrip') { const n = 2 + Math.floor(r() * 6); G.quest.state.scrip = (G.quest.state.scrip || 0) + n; G.toast(`You find ${n} scrip on the body.`, 'item', 2200); continue; }
      G.props.spawnItem(item, this.pos.x + (r() - 0.5) * 0.4, this.pos.y + 0.4, this.pos.z + (r() - 0.5) * 0.4);
    }
  }

  /** Walkable height under (x, z): the cave floor, or a bridge deck within a step of us. */
  _ground(x, z) {
    let fl = this.field.floorAt(x, z);
    const wb = this.region.walkBoxes;
    if (wb) for (let i = 0; i < wb.length; i++) {
      const b = wb[i];
      if (x < b.min.x || x > b.max.x || z < b.min.z || z > b.max.z) continue;
      if (b.max.y > fl && b.max.y - this.pos.y < 0.6) fl = b.max.y;
    }
    return fl;
  }

  /** Wall-aware step toward a heading; returns true if it moved. */
  _move(dx, dz, dt, speed) {
    const f = this.field, r = this.T.radius + 0.1;
    const nx = this.pos.x + dx * speed * dt, nz = this.pos.z + dz * speed * dt;
    let moved = false;
    // Walkable: clear of walls, and no steeper than ~52 degrees (the player's limit) unless it's a
    // step of a stair or bridge deck. Otherwise chasers slid down sheer banks into the river.
    const g0 = this._ground(this.pos.x, this.pos.z);
    const ok = (gx, gz, step) => { const g = this._ground(gx, gz); return Math.abs(g - this.pos.y) < 0.9 && Math.abs(g - g0) <= Math.max(0.3, Math.abs(step) * 1.3); };
    if (f.sdfAt(nx, this.pos.z) < -r && ok(nx, this.pos.z, nx - this.pos.x)) { this.pos.x = nx; moved = true; }
    if (f.sdfAt(this.pos.x, nz) < -r && ok(this.pos.x, nz, nz - this.pos.z)) { this.pos.z = nz; moved = true; }
    const fl = this._ground(this.pos.x, this.pos.z);
    this.pos.y += (fl - this.pos.y) * Math.min(1, dt * 12);
    return moved;
  }

  /**
   * Chase step that doesn't grind into walls or ledges (enemy-ai-combat: steering): when the direct
   * line is blocked, fan out left/right (keeping whichever side worked last); if nothing works for
   * 2.5 s, give up, go home and stay calm for a moment instead of standing stuck forever.
   */
  _chaseStep(ux, uz, dt, speed, dist) {
    // Routing through a crossing (bridge): head for its near end, then its far end.
    if (this.via0) {
      const w = this.via0, vx = w[0] - this.pos.x, vz = w[2] - this.pos.z, vd = Math.hypot(vx, vz);
      if (vd < 1.0) { this.via0 = this.via1; this.via1 = null; if (!this.via0) this.bestDist = Infinity; }
      else { this._turnTo(Math.atan2(vx, vz), dt, 8); ux = vx / vd; uz = vz / vd; }
    } else {
      // Progress watchdog: sliding along a bank isn't "blocked", but it isn't getting closer either.
      if (!(dist < (this.bestDist ?? Infinity) - 0.3)) this.noProg = (this.noProg || 0) + dt;
      else { this.bestDist = dist; this.noProg = 0; }
      if (this.noProg > 1.5) { this.noProg = 0; this.bestDist = dist; if (this._routeVia()) return true; }
    }
    if (this._move(ux, uz, dt, speed)) { this.stuckT = 0; return true; }
    if (!this.via0 && this._routeVia()) return true;
    const side = this.detour || 1;
    for (let k = 0; k < DETOUR.length; k++) {
      const a = DETOUR[k] * side, c = Math.cos(a), s = Math.sin(a);
      if (this._move(ux * c - uz * s, ux * s + uz * c, dt, speed)) { this.detour = a < 0 ? -1 : 1; this.stuckT = Math.max(0, (this.stuckT || 0) - dt); return true; }
    }
    this.stuckT = (this.stuckT || 0) + dt;
    if (this.stuckT > 2.5) {
      this.stuckT = 0; this.aware = false; this.calm = 4; this.state = 'wander'; this.t = 6;
      this.wanderTo.copy(this.home); this.via0 = this.via1 = null; attackTokens.release(this);
    }
    return false;
  }

  /** Blocked on the wrong side of a river/chasm: pick the crossing that brings us closer to you. */
  _routeVia() {
    const links = this.region.walkLinks, you = G.player.feet;
    if (!links) return false;
    const dYou = Math.hypot(you.x - this.pos.x, you.z - this.pos.z);
    let best = null, bestCost = Infinity, far = null;
    for (let i = 0; i < links.length; i++) {
      for (let e = 0; e < 2; e++) {
        const near = links[i][e], other = links[i][1 - e];
        const toNear = Math.hypot(near[0] - this.pos.x, near[2] - this.pos.z);
        const farToYou = Math.hypot(other[0] - you.x, other[2] - you.z);
        if (farToYou >= dYou || toNear > 40) continue; // must actually help, and be nearby
        const cost = toNear + farToYou;
        if (cost < bestCost) { bestCost = cost; best = near; far = other; }
      }
    }
    if (!best) return false;
    this.via0 = best; this.via1 = far;
    return true;
  }

  _turnTo(yaw, dt, rate = 6) {
    let d = yaw - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    this.yaw += d * Math.min(1, dt * rate);
  }

  update(dt, you) {
    const T = this.T;
    this.phase += dt;
    const far = (this.pos.x - you.x) ** 2 + (this.pos.z - you.z) ** 2 > 55 * 55;
    this.root.visible = !far && !(this.state === 'dead' && this.t > 12);
    if (far && !this.aware) return; // dormant and unseen: skip the AI too
    if (this.flash > 0) this.flash -= dt;
    if (this.state === 'dead') { this._pose(dt, 0); return; }
    if (this.state === 'collapsed') {
      this.t -= dt;
      if (this.t <= 0) { this.state = 'chase'; this.hp = this.T.hp * 0.5; this.aware = true; G.audio.stoneClank(this.pos); }
      this._pose(dt, 0);
      return;
    }
    if (this.blockT > 0) this.blockT -= dt;
    if (this.reloadT > 0) this.reloadT -= dt;
    const dx = you.x - this.pos.x, dz = you.z - this.pos.z, dy = you.y - this.pos.y;
    const dist = Math.hypot(dx, dz);
    // Perception: closer in the light, further if you're crouched in the dark.
    const p = G.player;
    let sense = T.sense * (p.crouched ? 0.55 : 1) * (G.quest.state.torchLit ? 1.25 : 0.8);
    if (Math.abs(dy) > 3.5) sense = 0;
    if (this.calm > 0) { this.calm -= dt; sense = 0; }
    if (!this.aware && dist < sense) {
      this.aware = true;
      if (this.type === 'crawler') G.audio.chitter(this.pos); else if (this.type === 'bat') G.audio.squeak(this.pos);
      else if (this.T.faction) { G.audio.alertSting && G.audio.alertSting(); G.toast(`${this.T.name}: "There! Get them!"`, 'warn', 1800); } else G.audio.growl(this.pos, 0.9);
      this._alertAllies();
    }
    if (this.aware && (dist > T.sense * 2.6 || Math.abs(dy) > 5 || this.home.distanceTo(this.pos) > 34)) { this.aware = false; this.state = 'idle'; this.via0 = this.via1 = null; this.bestDist = Infinity; attackTokens.release(this); }
    if (this.knock > 0) { this.knock -= dt; this._move(this.kx, this.kz, dt, 4); }

    this.t -= dt;
    let speed = 0;
    switch (this.state) {
      case 'stagger':
        this.stun -= dt;
        if (this.stun <= 0) this.state = this.aware ? 'chase' : 'idle';
        break;
      case 'idle':
      case 'wander':
        if (this.aware) { this.state = 'chase'; break; }
        if (this.t <= 0) {
          this.state = this.state === 'idle' ? 'wander' : 'idle';
          this.t = this.state === 'idle' ? 1.5 + Math.random() * 3 : 3 + Math.random() * 3;
          const a = Math.random() * Math.PI * 2, rr = 2 + Math.random() * 6;
          this.wanderTo.set(this.home.x + Math.cos(a) * rr, 0, this.home.z + Math.sin(a) * rr);
        }
        if (this.state === 'wander') {
          const wx = this.wanderTo.x - this.pos.x, wz = this.wanderTo.z - this.pos.z, wl = Math.hypot(wx, wz);
          if (wl > 0.4) { this._turnTo(Math.atan2(wx, wz), dt, 3); speed = T.speed * T.wander * 0.5; if (!this._move(Math.sin(this.yaw), Math.cos(this.yaw), dt, speed)) this.t = 0; }
        }
        break;
      case 'aim': {
        // Crossbow: hold still, track you, loose when the aim completes (the glint is your warning).
        this._turnTo(Math.atan2(dx, dz), dt, 8);
        if (this.t <= 0) { this.mgr.fireBolt(this, you); this.reloadT = this.T.ranged.reload; this.state = 'chase'; }
        break;
      }
      case 'chase': {
        this._turnTo(Math.atan2(dx, dz), dt, 7);
        const R = this.T.ranged;
        if (R && dist > R.min && dist < R.max && !(this.reloadT > 0) && this.mgr.lineOfSight(this.pos, you)) {
          this.state = 'aim'; this.t = R.aim; G.audio.lockRattle && G.audio.lockRattle(); break;
        }
        if (R && dist < R.min && dist > this.T.reach) { speed = this.T.speed * 0.8; this._move(-dx / (dist || 1), -dz / (dist || 1), dt, speed); break; }
        if (R && dist >= R.min && dist < R.max) { speed = this.T.speed * 0.35; this._move(-dz / (dist || 1), dx / (dist || 1), dt, speed); break; } // reloading: sidestep
        // Ask for an attack token on approach; with one, close in and strike, without, circle.
        const tok = dist < T.reach + 2.2 && attackTokens.request(this);
        if (tok && dist < T.reach) { this.state = 'windup'; this.t = T.windup; if (this.type !== 'skeleton' && !this.T.faction) G.audio.growl(this.pos, this.type === 'crawler' ? 2 : 1); break; }
        const hold = tok ? 0 : T.reach + 1.4;
        if (dist > hold) { speed = T.speed; this._chaseStep(dx / (dist || 1), dz / (dist || 1), dt, speed, dist); }
        else { speed = T.speed * 0.4; this._move(-dz / (dist || 1), dx / (dist || 1), dt, speed); }
        break;
      }
      case 'windup':
        this._turnTo(Math.atan2(dx, dz), dt, 4);
        if (this.t <= 0) { this.state = 'strike'; this.t = 0.16; this.struck = false; }
        break;
      case 'strike':
        if (this.type === 'crawler') this._move(Math.sin(this.yaw), Math.cos(this.yaw), dt, 6);
        if (!this.struck && dist < T.reach + 0.45) {
          this.struck = true;
          const self = this;
          const res = G.hurtPlayer({ amount: T.dmg, source: this.type === 'crawler' ? 'bite' : 'blow', melee: true, from: this.pos, attacker: { stagger: (s) => { self.stun = s; self.state = 'stagger'; } } });
          if (this.type === 'crawler') G.audio.bite(); else G.audio.thud(this.pos);
          if (res && !res.blocked) G.combat.bars.track(this.target);
        }
        if (this.t <= 0 && this.state === 'strike') { this.state = 'recover'; this.t = T.recover; }
        break;
      case 'recover':
        if (this.t <= 0) { this.state = 'chase'; attackTokens.release(this); }
        break;
    }
    this._pose(dt, speed);
  }

  _pose(dt, speed) {
    const root = this.root;
    root.position.copy(this.pos);
    root.rotation.y = this.yaw;
    const t = this.phase;
    if (this.type === 'bat') {
      if (this.state === 'dead') { this.fly = Math.max(0, (this.fly || 0) - dt * 4); root.position.y += this.fly + 0.05; root.rotation.z = 1.4; for (const w of this.model.wings) w.rotation.z = 0; return; }
      const you = G.player.feet;
      const target = (this.state === 'windup' || this.state === 'strike') ? Math.max(0.8, you.y + 1.4 - this.pos.y) : this.flyH + Math.sin(t * 1.3) * 0.4;
      this.fly = (this.fly ?? this.flyH) + (target - (this.fly ?? this.flyH)) * Math.min(1, dt * 4);
      root.position.y += this.fly + Math.sin(t * 9) * 0.06;
      const flap = Math.sin(t * 22) * 0.9;
      this.model.wings[0].rotation.z = flap; this.model.wings[1].rotation.z = -flap;
      root.rotation.x = this.state === 'strike' ? 0.6 : 0.1;
      return;
    }
    if (this.type === 'crawler') {
      const m = this.model;
      if (this.state === 'dead') { root.rotation.z = Math.min(Math.PI, root.rotation.z + dt * 6); root.position.y += 0.15; return; }
      for (const leg of m.legs) { const sw = speed > 0.1 ? Math.sin(t * 20 + leg.userData.phase) : 0; leg.rotation.y = sw * 0.45; leg.rotation.z = Math.max(0, sw) * 0.25 * leg.userData.side; }
      m.body.rotation.x = this.state === 'windup' ? -0.35 : this.state === 'strike' ? 0.25 : 0;
      m.body.position.y = speed > 0.1 ? Math.abs(Math.sin(t * 20)) * 0.01 : 0;
      return;
    }
    const f = this.fig;
    if (this.state === 'collapsed') {
      root.rotation.x = Math.max(-Math.PI / 2, root.rotation.x - dt * 5);
      root.position.y = this.pos.y + 0.1;
      return;
    }
    if (root.rotation.x < 0 && this.state !== 'dead') root.rotation.x = Math.min(0, root.rotation.x + dt * 3); // rising again
    if (this.state === 'dead') {
      this.t += dt;
      root.rotation.x = Math.max(-Math.PI / 2, -this.t * 3.2);
      root.position.y = this.pos.y + 0.12;
      if (this.t > 12) root.visible = false;
      return;
    }
    const walk = Math.min(1, speed / 2);
    const s = Math.sin(t * 6.5) * 0.55 * walk;
    f.legs[0].hip.rotation.x = s; f.legs[1].hip.rotation.x = -s;
    f.legs[0].knee.rotation.x = Math.max(0, -s) * 0.9; f.legs[1].knee.rotation.x = Math.max(0, s) * 0.9;
    f.spine.rotation.x = 0.25 + Math.sin(t * 1.3) * 0.03;            // the Hollow stoop
    f.neck.rotation.x = 0.2;
    f.arms[0].shoulder.rotation.x = -s * 0.6 + 0.1;
    let raise = 0;
    if (this.state === 'windup') raise = 1 - Math.max(0, this.t / this.T.windup);
    else if (this.state === 'strike') raise = -0.4;
    else if (this.state === 'stagger') raise = 0.3;
    f.arms[1].shoulder.rotation.x = s * 0.6 - raise * 2.6 + (this.state === 'strike' ? 1.4 : 0);
    f.arms[1].elbow.rotation.x = -0.4 - raise * 0.5;
    if (this.blockT > 0) { f.arms[1].shoulder.rotation.x = -1.35; f.arms[1].elbow.rotation.x = -0.9; f.arms[1].shoulder.rotation.z = 0.5; }
    else f.arms[1].shoulder.rotation.z = 0.08;
    if (this.type === 'crossbow') {
      const aim = this.state === 'aim' ? 1 : 0;
      for (const a of f.arms) { a.shoulder.rotation.x = -0.9 - aim * 0.5; a.elbow.rotation.x = -0.7 + aim * 0.4; }
      if (this.xbow) { this.xbow.position.y = 0.22 + aim * 0.12; this.xbow.rotation.x = -aim * 0.15; }
      f.spine.rotation.x = 0.05;
    }
    if (this.type === 'skeleton' || this.T.faction) f.spine.rotation.x = this.type === 'skeleton' ? 0.12 : 0.06;
  }
}

/** One manager per region: spawns from the region spec, updates while the region is active. */
export class CreatureManager {
  constructor(region) {
    this.region = region;
    this.list = [];
    region.updaters.push((dt, you) => { for (const c of this.list) c.update(dt, you); this._updateBolts(dt, you); });
    // Leaving the region freezes its creatures: hand back their attack tokens.
    (region.onDeactivate = region.onDeactivate || []).push(() => { for (const c of this.list) { attackTokens.release(c); if (c.state === 'windup' || c.state === 'strike' || c.state === 'aim') c.state = 'chase'; } });
    // Save/load: match each creature to the loaded world map (dead stays dead, alive comes back).
    G.restorers.push(() => {
      const world = G.quest.state.world || {};
      for (const c of this.list) {
        const dead = world[c.id] === 'dead';
        if (dead && c.state !== 'dead') { c.state = 'dead'; c.t = 99; c.root.visible = false; attackTokens.release(c); }
        else if (!dead && (c.state === 'dead' || c.state === 'collapsed' || c.hp < c.T.hp)) {
          c.state = 'idle'; c.hp = c.T.hp; c.aware = false; c.reassembled = false; c.pos.copy(c.home); c.t = 1;
          c.root.rotation.set(0, c.yaw, 0); c.root.visible = true;
        }
      }
    });
    G.creatureManagers = G.creatureManagers || [];
    G.creatureManagers.push(this);
  }

  /** Is the straight line from a to b open cave (no rock in between)? */
  lineOfSight(a, b) {
    const f = this.region.field;
    for (let i = 1; i < 10; i++) { const k = i / 10; if (f.sdfAt(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k) > -0.2) return false; }
    return true;
  }

  /** Loose a crossbow bolt from creature c at your chest (with a little lead and spread). */
  fireBolt(c, you) {
    if (!this.bolts) {
      this.bolts = [];
      const shaft = new THREE.CylinderGeometry(0.008, 0.008, 0.42, 5).rotateX(Math.PI / 2);
      const mat = ML.get('wood', { color: 0x6a4a2a });
      for (let i = 0; i < 6; i++) {
        const m = new THREE.Mesh(shaft, mat); m.visible = false; m.userData.noRay = true;
        this.region.content.add(m);
        this.bolts.push({ m, pos: new THREE.Vector3(), vel: new THREE.Vector3(), life: 0, stuck: 0, dmg: 0 });
      }
    }
    const b = this.bolts.find((x) => x.life <= 0 && x.stuck <= 0) || this.bolts[0];
    const R = c.T.ranged;
    b.pos.set(c.pos.x, c.pos.y + 1.45, c.pos.z);
    _v.set(you.x + G.player.vel.x * 0.25 + (Math.random() - 0.5) * 0.5, you.y + 1.2, you.z + G.player.vel.z * 0.25 + (Math.random() - 0.5) * 0.5).sub(b.pos).normalize();
    b.vel.copy(_v).multiplyScalar(R.speed);
    b.life = 1.4; b.stuck = 0; b.dmg = R.dmg; b.from = c.pos;
    b.m.visible = true; b.m.position.copy(b.pos); b.m.lookAt(_v.add(b.pos));
    G.audio.crossbow && G.audio.crossbow(c.pos);
  }

  _updateBolts(dt, you) {
    if (!this.bolts) return;
    const f = this.region.field;
    for (const b of this.bolts) {
      if (b.stuck > 0) { b.stuck -= dt; if (b.stuck <= 0) b.m.visible = false; continue; }
      if (b.life <= 0) continue;
      b.life -= dt;
      b.vel.y -= 3 * dt;
      b.pos.addScaledVector(b.vel, dt);
      b.m.position.copy(b.pos);
      // Hit you?
      const dx = b.pos.x - you.x, dz = b.pos.z - you.z, dy = b.pos.y - (you.y + 1.0);
      if (dx * dx + dz * dz < 0.2 && Math.abs(dy) < 0.85) {
        b.life = 0; b.m.visible = false;
        G.hurtPlayer({ amount: b.dmg, source: 'bolt', melee: true, from: b.from, attacker: null });
        G.audio.boltHit && G.audio.boltHit(b.pos);
        continue;
      }
      if (f.sdfAt(b.pos.x, b.pos.z) > 0 || b.pos.y < f.floorAt(b.pos.x, b.pos.z) || b.pos.y > f.ceilAt(b.pos.x, b.pos.z)) { b.life = 0; b.stuck = 3; G.audio.boltHit && G.audio.boltHit(b.pos); }
      else if (b.life <= 0) b.m.visible = false;
    }
  }

  spawn(type, x, z, key) {
    const id = `${this.region.id}:${key}`;
    const world = G.quest.state.world || {};
    if (world[id] === 'dead') return null;
    const c = new Creature(this, type, x, z, { id, region: this.region });
    this.list.push(c);
    return c;
  }

  // Spell hooks (spells.js): Spark burns, Shove knocks back.
  hitTest(p, r) {
    if (!this.region.active) return false;
    for (const c of this.list) { const y0 = c.pos.y + (c.fly || 0); if (c.state !== 'dead' && Math.hypot(c.pos.x - p.x, c.pos.z - p.z) < r + c.T.radius && p.y > y0 - 0.3 && p.y < y0 + c.T.height + 0.3) return true; }
    return false;
  }
  burnAt(p, r) {
    if (!this.region.active) return;
    for (const c of this.list) {
      if (c.state === 'dead') continue;
      if (_v.set(c.pos.x - p.x, c.pos.y + 0.5 - p.y, c.pos.z - p.z).length() < r + c.T.radius) {
        c.hit({ dmg: 9, fire: true, type: 'fire' });
        G.combat.bars.track(c.target);
        G.combat.bars.pop(_v.set(c.pos.x, c.pos.y + c.T.height, c.pos.z), 'Burning', 'fire');
      }
    }
  }
  shoveAt(origin, fwd, pull) {
    if (!this.region.active) return;
    for (const c of this.list) {
      if (c.state === 'dead') continue;
      _v.set(c.pos.x - origin.x, 0, c.pos.z - origin.z);
      const d = _v.length();
      if (d > 7 || _v.normalize().dot(fwd) < 0.75) continue;
      c.knock = 0.35; c.kx = fwd.x * (pull ? -1 : 1); c.kz = fwd.z * (pull ? -1 : 1);
      c.stun = Math.max(c.stun, 0.8); c.state = 'stagger'; c.aware = true;
    }
  }
}
