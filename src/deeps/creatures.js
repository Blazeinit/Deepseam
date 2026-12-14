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
import { rng } from '../noise.js';

const _v = new THREE.Vector3();

export const TYPES = {
  crawler: {
    name: 'Cave Crawler', hp: 16, speed: 3.1, wander: 0.9, reach: 0.9, dmg: 7, windup: 0.32, recover: 0.55,
    sense: 11, radius: 0.35, height: 0.55, scale: 1.45, blood: 'ichor', loot: [['glowcap', 0.35]], xp: 1,
  },
  hollow: {
    name: 'Hollow', hp: 42, speed: 2.0, wander: 0.7, reach: 1.7, dmg: 13, windup: 0.62, recover: 0.8,
    sense: 13, radius: 0.4, height: 1.8, scale: 1, blood: 'dust', loot: [['iron_ore', 0.3], ['linen_bandage', 0.25], ['scrip', 0.6]], xp: 3,
  },
};

const hollowEyes = new THREE.MeshBasicMaterial({ color: 0x9ff0ff });

function buildHollow(seed) {
  const r = rng(seed);
  const fig = buildFigure({
    skin: 0x8f9089, shirt: 0x34302a, vest: 0x1f1c18, trousers: 0x2a2722, boots: 0x1a1612,
    hair: 0x3a3a36, beard: r() < 0.5, cap: r() < 0.4, capColor: 0x2a2620, bulk: 0.9 + r() * 0.15,
  });
  for (const sx of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 4), hollowEyes);
    e.position.set(sx * 0.035, 0.06, 0.1);
    fig.head.add(e);
  }
  // A rusted pick in the right hand.
  const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.75, 6), new THREE.MeshStandardMaterial({ color: 0x4a3322, roughness: 0.9 }));
  haft.position.set(0, -0.3, 0.05); haft.rotation.x = 1.4;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.38), new THREE.MeshStandardMaterial({ color: 0x5a3a28, metalness: 0.6, roughness: 0.6 }));
  head.position.set(0, -0.62, 0.12);
  fig.arms[1].hand.add(haft, head);
  fig.root.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  return fig;
}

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
    if (type === 'crawler') {
      const m = buildBeetle();
      m.root.scale.setScalar(this.T.scale);
      this.model = m;
      this.root = m.root;
    } else {
      this.fig = buildHollow(id.length * 31 + x);
      this.root = this.fig.root;
    }
    this.root.position.copy(this.pos);
    region.content.add(this.root);
    const self = this;
    this.target = G.combat.addTarget({
      name: this.T.name, blood: this.T.blood,
      alive: () => self.state !== 'dead' && self.region.active,
      box: (out) => { const p = self.pos, r = self.T.radius; out.min.x = p.x - r; out.max.x = p.x + r; out.min.y = p.y; out.max.y = p.y + self.T.height; out.min.z = p.z - r; out.max.z = p.z + r; },
      aware: () => self.aware,
      engaged: () => self.aware && self.state !== 'dead' && self.state !== 'wander' && self.state !== 'idle',
      hpRatio: () => Math.max(0, self.hp / self.T.hp),
      headPos: (out) => out.set(self.pos.x, self.pos.y + self.T.height + 0.25, self.pos.z),
      stagger: (s) => { if (self.state !== 'dead') { self.stun = Math.max(self.stun, s); self.state = 'stagger'; attackTokens.release(self); } },
      onHit: (h) => self.hit(h),
    });
  }

  hit(h) {
    if (this.state === 'dead') return { killed: true };
    let dmg = h.dmg;
    if (h.fire && this.type === 'crawler') dmg *= 1.5;
    this.hp -= dmg;
    this.flash = 0.1;
    this.aware = true;
    if (h.dir) { this.knock = 0.18; this.kx = h.dir.x; this.kz = h.dir.z; }
    if (h.heavy || h.bash) { this.stun = Math.max(this.stun, h.bash ? 0.9 : 0.45); this.state = 'stagger'; attackTokens.release(this); }
    if (this.hp <= 0) { this.die(); return { killed: true }; }
    if (this.type === 'crawler') G.audio.chitter(this.pos); else G.audio.growl(this.pos, 0.8);
    return {};
  }

  die() {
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

  /** Wall-aware step toward a heading; returns true if it moved. */
  _move(dx, dz, dt, speed) {
    const f = this.field, r = this.T.radius + 0.1;
    const nx = this.pos.x + dx * speed * dt, nz = this.pos.z + dz * speed * dt;
    let moved = false;
    if (f.sdfAt(nx, this.pos.z) < -r && Math.abs(f.floorAt(nx, this.pos.z) - this.pos.y) < 0.9) { this.pos.x = nx; moved = true; }
    if (f.sdfAt(this.pos.x, nz) < -r && Math.abs(f.floorAt(this.pos.x, nz) - this.pos.y) < 0.9) { this.pos.z = nz; moved = true; }
    const fl = f.floorAt(this.pos.x, this.pos.z);
    this.pos.y += (fl - this.pos.y) * Math.min(1, dt * 12);
    return moved;
  }

  _turnTo(yaw, dt, rate = 6) {
    let d = yaw - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    this.yaw += d * Math.min(1, dt * rate);
  }

  update(dt, you) {
    const T = this.T;
    this.phase += dt;
    if (this.flash > 0) this.flash -= dt;
    if (this.state === 'dead') { this._pose(dt, 0); return; }
    const dx = you.x - this.pos.x, dz = you.z - this.pos.z, dy = you.y - this.pos.y;
    const dist = Math.hypot(dx, dz);
    // Perception: closer in the light, further if you're crouched in the dark.
    const p = G.player;
    let sense = T.sense * (p.crouched ? 0.55 : 1) * (G.quest.state.torchLit ? 1.25 : 0.8);
    if (Math.abs(dy) > 3.5) sense = 0;
    if (!this.aware && dist < sense) { this.aware = true; if (this.type === 'crawler') G.audio.chitter(this.pos); else G.audio.growl(this.pos, 0.9); }
    if (this.aware && (dist > T.sense * 2.6 || Math.abs(dy) > 5 || this.home.distanceTo(this.pos) > 34)) { this.aware = false; this.state = 'idle'; attackTokens.release(this); }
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
      case 'chase': {
        this._turnTo(Math.atan2(dx, dz), dt, 7);
        if (dist < T.reach && attackTokens.request(this)) { this.state = 'windup'; this.t = T.windup; G.audio.growl(this.pos, this.type === 'crawler' ? 2 : 1); break; }
        // Without a token, hold at a short distance and circle.
        const hold = attackTokens.has(this) ? 0 : T.reach + 1.4;
        if (dist > hold) { speed = T.speed; this._move(dx / (dist || 1), dz / (dist || 1), dt, speed); }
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
    if (this.type === 'crawler') {
      const m = this.model;
      if (this.state === 'dead') { root.rotation.z = Math.min(Math.PI, root.rotation.z + dt * 6); root.position.y += 0.15; return; }
      for (const leg of m.legs) leg.rotation.x = speed > 0.1 ? Math.sin(t * 20 + leg.userData.phase) * 0.5 : 0;
      m.body.rotation.x = this.state === 'windup' ? -0.35 : this.state === 'strike' ? 0.25 : 0;
      m.body.position.y = speed > 0.1 ? Math.abs(Math.sin(t * 20)) * 0.01 : 0;
      return;
    }
    const f = this.fig;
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
  }
}

/** One manager per region: spawns from the region spec, updates while the region is active. */
export class CreatureManager {
  constructor(region) {
    this.region = region;
    this.list = [];
    region.updaters.push((dt, you) => { for (const c of this.list) c.update(dt, you); });
    G.creatureManagers = G.creatureManagers || [];
    G.creatureManagers.push(this);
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
    for (const c of this.list) if (c.state !== 'dead' && Math.hypot(c.pos.x - p.x, c.pos.z - p.z) < r + c.T.radius && p.y > c.pos.y - 0.3 && p.y < c.pos.y + c.T.height + 0.3) return true;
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
