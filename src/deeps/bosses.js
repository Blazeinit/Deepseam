// Deepseam — boss fights (hybrid-action-rpg-combat + enemy-ai-combat skills).
//
// Every boss: an arena (enter it and a slab drops behind you), a screen-top health bar,
// telegraphed attacks with a readable rhythm, a phase change at half health, a weakness you can
// learn, and a reward (trophy, scrip, a memory fragment). Die and the fight resets; win and it
// stays won (quest.state.world['region:boss'] = 'dead').
//
//   BroodMother   (Glowcap Grotto)  charge / bite / acid spit; calls crawlers; fire hurts her more;
//                                   a charge into the wall leaves her stunned and open.
//   PaleMaw       (Hollowdeep mine) burrows under you (watch the dust ring), erupts, then hangs
//                                   exposed for a few seconds; at half health it erupts twice.
//   LanternWarden (the Barrow)      his lantern wards him (hits barely land) until you break the
//                                   ward with Unbind or Shove; slam shockwave (jump it), sweep.

import * as THREE from 'three';
import { G } from '../game.js';
import { buildBeetle } from '../enemies/skitterers.js';
import { buildFigure } from '../figure.js';
import { registerLight } from '../lighting.js';
import { Lock } from '../interactables.js';
import { ITEMS } from '../data/items.js';
import { MaterialLibrary as ML } from '../graphics/MaterialLibrary.js';

const _v = new THREE.Vector3(), _w = new THREE.Vector3();
const world = () => (G.quest.state.world = G.quest.state.world || {});

// --- the boss bar ---------------------------------------------------------------------------
let barEl = null;
function bossBar(name, ratio, show = true) {
  if (!barEl) {
    barEl = document.createElement('div');
    barEl.id = 'bossbar';
    barEl.innerHTML = '<span class="bn"></span><div class="bb"><div class="bf"></div></div>';
    document.getElementById('hud').appendChild(barEl);
  }
  barEl.classList.toggle('show', show);
  if (!show) return;
  barEl.querySelector('.bn').textContent = name;
  barEl.querySelector('.bf').style.width = `${Math.max(0, ratio) * 100}%`;
}

class Boss {
  constructor(region, key, { name, hp, x, z, arena, gate, reward }) {
    this.region = region;
    this.id = `${region.id}:${key}`;
    this.name = name;
    this.maxHp = hp;
    this.hp = hp;
    this.home = new THREE.Vector3(x, region.field.floorAt(x, z), z);
    this.pos = this.home.clone();
    this.yaw = 0;
    this.arena = arena;          // { x, z, r }
    this.gate = gate;            // arenaGate()
    this.reward = reward;        // { items: [[id, n]], scrip, note: {x, z, note, key} }
    this.state = world()[this.id] === 'dead' ? 'defeated' : 'dormant';
    this.t = 0;
    this.phase2 = false;
    G.bosses = G.bosses || [];
    G.bosses.push(this);
    region.updaters.push((dt, you) => this._tick(dt, you));
    (region.onDeactivate = region.onDeactivate || []).push(() => { if (this.active) this.reset(); });
    G.restorers.push(() => {
      const dead = world()[this.id] === 'dead';
      if (dead && this.state !== 'defeated') { this.state = 'defeated'; if (this.gate) this.gate.open(); bossBar('', 0, false); this.onDefeat && this.onDefeat(); }
      else if (!dead && this.state !== 'dormant') this.reset();
    });
  }

  get active() { return this.state !== 'dormant' && this.state !== 'defeated'; }

  _registerTarget(extra) {
    const self = this;
    this.target = G.combat.addTarget({
      name: this.name, boss: true, blood: extra.blood || 'ichor',
      alive: () => self.active && self.region.active && self.targetable(),
      box: (out) => self.box(out),
      aware: () => true,
      engaged: () => self.active,
      hpRatio: () => self.hp / self.maxHp,
      headPos: (out) => out.set(self.pos.x, self.pos.y + (extra.height || 2), self.pos.z),
      stagger: (s) => self.onStagger && self.onStagger(s),
      onHit: (h) => self.damage(h),
    });
  }

  targetable() { return true; }

  damage(h) {
    if (!this.active) return { killed: true };
    let dmg = h.dmg * this.damageMul(h);
    this.hp -= dmg;
    if (this.hp <= this.maxHp * 0.5 && !this.phase2) { this.phase2 = true; this.onPhase2 && this.onPhase2(); }
    if (this.hp <= 0) { this.defeat(); return { killed: true }; }
    return dmg < h.dmg * 0.4 ? { blocked: true } : {};
  }
  damageMul() { return 1; }

  _tick(dt, you) {
    if (this.state === 'defeated') { this.idlePose && this.idlePose(dt, true); return; }
    if (this.state === 'dormant') {
      this.idlePose && this.idlePose(dt, false);
      if (Math.hypot(you.x - this.arena.x, you.z - this.arena.z) < this.arena.r && Math.abs(you.y - this.home.y) < 6 && G.player.hp > 0) this.begin();
      return;
    }
    // You died or fled the arena: reset the fight.
    if (G.player.hp <= 0 || G.mode() === 'dead' || Math.hypot(you.x - this.arena.x, you.z - this.arena.z) > this.arena.r + 14) { this.reset(); return; }
    this.update(dt, you);
    bossBar(this.name, this.hp / this.maxHp, true);
  }

  begin() {
    this.state = 'intro';
    this.t = 1.6;
    if (this.gate) this.gate.close();
    G.audio.alertSting && G.audio.alertSting();
    G.hud.roomCard(this.name, this.subtitle || '');
    this.onBegin && this.onBegin();
  }

  reset() {
    this.state = 'dormant';
    this.hp = this.maxHp;
    this.phase2 = false;
    this.pos.copy(this.home);
    if (this.gate) this.gate.open();
    bossBar('', 0, false);
    this.onReset && this.onReset();
  }

  defeat() {
    this.state = 'defeated';
    world()[this.id] = 'dead';
    if (this.gate) this.gate.open();
    bossBar('', 0, false);
    G.audio.rumble(0.8);
    G.hud.roomCard(`${this.name} falls`, 'The Deeps go quiet for a moment.');
    const q = G.quest;
    const got = [];
    for (const [id, n] of this.reward.items || []) { q.giveItem(id, n); got.push(id); }
    if (this.reward.scrip) q.state.scrip = (q.state.scrip || 0) + this.reward.scrip;
    q.addXP && q.addXP('blade', 6);
    G.toast(`Victory. You take what's left: ${(this.reward.items || []).map(([id, n]) => `${ITEMS[id].name}${n > 1 ? ' ×' + n : ''}`).join(', ')}${this.reward.scrip ? ` and ${this.reward.scrip} scrip` : ''}.`, 'item', 5000);
    if (this.reward.onDefeat) this.reward.onDefeat();
    this.onDefeat && this.onDefeat();
  }

  /** Step toward (dx, dz) on the field, wall-aware. */
  move(dx, dz, dt, speed, r = 1.2) {
    const f = this.region.field;
    const nx = this.pos.x + dx * speed * dt, nz = this.pos.z + dz * speed * dt;
    let hitWall = false;
    if (f.sdfAt(nx, this.pos.z) < -r) this.pos.x = nx; else hitWall = true;
    if (f.sdfAt(this.pos.x, nz) < -r) this.pos.z = nz; else hitWall = true;
    this.pos.y += (f.floorAt(this.pos.x, this.pos.z) - this.pos.y) * Math.min(1, dt * 10);
    return hitWall;
  }
  turnTo(yaw, dt, rate) { let d = yaw - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * rate); }
}

// =============================================================================================
export class BroodMother extends Boss {
  constructor(region, key, opts) {
    super(region, key, { name: 'The Brood Mother', hp: 260, ...opts });
    this.subtitle = 'Queen of the crawlers · fire frightens her';
    this.creatures = opts.creatures;
    const m = buildBeetle();
    m.root.scale.setScalar(4.6);
    const sacMat = new THREE.MeshStandardMaterial({ color: 0x9fbf6a, emissive: 0x3a5a10, emissiveIntensity: 0.8, roughness: 0.4, transparent: true, opacity: 0.85 });
    for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), sacMat); s.position.set((i % 2 ? 1 : -1) * 0.07, 0.27, -0.15 + Math.floor(i / 2) * 0.07); m.body.add(s); }
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xbfff60 });
    for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 4), eyeMat); e.position.set(sx * 0.03, 0.16, 0.36); m.body.add(e); }
    this.model = m;
    this.root = m.root;
    this.root.position.copy(this.pos);
    this.root.userData.cullDynamic = true; this.root.userData.cullRadius = 8;
    region.content.add(this.root);
    this.spit = { active: false, pos: new THREE.Vector3(), vel: new THREE.Vector3(), mesh: new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 6), new THREE.MeshBasicMaterial({ color: 0xb8ff40 })) };
    this.spit.mesh.visible = false; this.spit.mesh.userData.noRay = true;
    this.puddle = new THREE.Mesh(new THREE.CircleGeometry(1.8, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x8adf30, transparent: true, opacity: 0.55, depthWrite: false }));
    this.puddle.visible = false; this.puddle.userData.noRay = true;
    region.content.add(this.spit.mesh, this.puddle);
    this.puddleT = 0;
    this.summoned = 0;
    this._registerTarget({ blood: 'ichor', height: 2.6 });
    if (this.state === 'defeated') this.root.visible = false;
  }
  box(out) { const p = this.pos; out.min.x = p.x - 1.4; out.max.x = p.x + 1.4; out.min.y = p.y; out.max.y = p.y + 2.4; out.min.z = p.z - 1.4; out.max.z = p.z + 1.4; }
  damageMul(h) { return (h.fire ? 1.6 : 1) * (this.state === 'stunned' ? 1.6 : 1); }
  hitTest(p, r) { return this.active && Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < r + 1.5 && p.y < this.pos.y + 2.8; }
  burnAt(p, r) { if (this.hitTest(p, r)) { this.damage({ dmg: 14, fire: true }); G.combat.bars.pop(_v.set(this.pos.x, this.pos.y + 2.6, this.pos.z), 'Burning ×1.6', 'fire'); } }
  onStagger() {}
  onBegin() { this.mode = 'stalk'; this.t = 1.5; G.audio.growl(this.pos, 0.5); }
  onReset() { this.root.visible = true; this.mode = null; this.summoned = 0; this.spit.active = false; this.spit.mesh.visible = false; this.puddle.visible = false; }
  onDefeat() { this.root.rotation.z = Math.PI; this.root.position.y += 1.2; }
  onPhase2() { G.toast('The Brood Mother shrieks. The walls answer.', 'warn', 2500); }

  update(dt, you) {
    const dx = you.x - this.pos.x, dz = you.z - this.pos.z, d = Math.hypot(dx, dz);
    this.t -= dt;
    // Calls for help at 66% and 33%.
    const thresh = this.summoned === 0 ? 0.66 : this.summoned === 1 ? 0.33 : -1;
    if (this.hp / this.maxHp < thresh && this.creatures) {
      this.summoned++;
      for (let i = 0; i < 3; i++) { const a = i * 2.1 + this.summoned; const c = this.creatures.spawn('crawler', this.arena.x + Math.cos(a) * this.arena.r * 0.7, this.arena.z + Math.sin(a) * this.arena.r * 0.7, `brood_${this.summoned}_${i}_${Date.now() % 100000}`); if (c) c.aware = true; }
      G.audio.chitter(this.pos);
    }
    let speed = 0;
    switch (this.state === 'intro' ? 'intro' : this.mode) {
      case 'intro': if (this.t <= 0) { this.state = 'fight'; this.mode = 'stalk'; this.t = 1; } break;
      case 'stalk':
        this.turnTo(Math.atan2(dx, dz), dt, 3);
        if (d > 3) { speed = this.phase2 ? 3.6 : 2.8; this.move(dx / d, dz / d, dt, speed); }
        if (this.t <= 0) {
          const r = Math.random();
          if (d < 3.4) { this.mode = 'bite'; this.t = 0.7; }
          else if (r < 0.45) { this.mode = 'rear'; this.t = 0.95; G.audio.growl(this.pos, 0.6); }
          else if (r < 0.8) { this.mode = 'spitwind'; this.t = 0.6; }
          else this.t = 0.8;
        }
        break;
      case 'bite':
        this.turnTo(Math.atan2(dx, dz), dt, 5);
        if (this.t <= 0) { if (d < 3.6) { G.hurtPlayer({ amount: 16, source: 'bite', melee: true, from: this.pos, attacker: this }); G.audio.bite(); } this.mode = 'stalk'; this.t = 1.1; }
        break;
      case 'rear': // telegraph: rears up, then charges in a straight line
        this.turnTo(Math.atan2(dx, dz), dt, 6);
        if (this.t <= 0) { this.mode = 'charge'; this.t = 0.85; this.cx = Math.sin(this.yaw); this.cz = Math.cos(this.yaw); this.chargeHit = false; }
        break;
      case 'charge': {
        speed = 13;
        const wall = this.move(this.cx, this.cz, dt, speed, 1.0);
        if (!this.chargeHit && d < 2.2) { this.chargeHit = true; G.hurtPlayer({ amount: 22, source: 'charge', melee: true, from: this.pos, attacker: this }); G.player.shake = Math.max(G.player.shake, 0.6); }
        if (wall) { this.mode = 'stunned'; this.state = 'stunned'; this.t = 2.2; G.audio.thud(this.pos); G.player.shake = Math.max(G.player.shake, 0.5); G.toast('She slams into the rock — stunned!', 'skill', 1500); }
        else if (this.t <= 0) { this.mode = 'stalk'; this.t = 1.2; }
        break;
      }
      case 'stunned':
        if (this.t <= 0) { this.state = 'fight'; this.mode = 'stalk'; this.t = 0.8; }
        break;
      case 'spitwind':
        this.turnTo(Math.atan2(dx, dz), dt, 5);
        if (this.t <= 0) {
          const s = this.spit;
          s.active = true; s.mesh.visible = true;
          s.pos.set(this.pos.x, this.pos.y + 2.2, this.pos.z);
          const T = 1.1; // flight time to your feet
          s.vel.set(dx / T, ((you.y - s.pos.y) + 0.5 * 18 * T * T) / T, dz / T);
          this.mode = 'stalk'; this.t = 1.4;
          G.audio.acidHiss(this.pos);
        }
        break;
    }
    // Acid glob and puddle.
    const s = this.spit;
    if (s.active) {
      s.vel.y -= 18 * dt;
      s.pos.addScaledVector(s.vel, dt);
      s.mesh.position.copy(s.pos);
      const fl = this.region.field.floorAt(s.pos.x, s.pos.z);
      if (s.pos.y <= fl) { s.active = false; s.mesh.visible = false; this.puddle.position.set(s.pos.x, fl + 0.04, s.pos.z); this.puddle.visible = true; this.puddleT = 3.5; G.audio.acidHiss(s.pos); }
    }
    if (this.puddleT > 0) {
      this.puddleT -= dt;
      this.puddleTick = (this.puddleTick || 0) - dt;
      if (this.puddleTick <= 0 && Math.hypot(you.x - this.puddle.position.x, you.z - this.puddle.position.z) < 1.8 && you.y < this.puddle.position.y + 0.6) { this.puddleTick = 0.5; G.hurtPlayer({ amount: 4, source: 'acid', unarmored: true }); }
      if (this.puddleT <= 0) this.puddle.visible = false;
    }
    this._pose(dt, speed);
  }
  idlePose(dt, dead) { if (!dead) { this.root.position.copy(this.pos); this.model.body.position.y = Math.sin(performance.now() / 700) * 0.01; } }
  _pose(dt, speed) {
    const m = this.model, t = performance.now() / 1000;
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.yaw;
    for (const leg of m.legs) { const sw = speed > 0.1 ? Math.sin(t * (speed > 8 ? 26 : 12) + leg.userData.phase) : 0; leg.rotation.y = sw * 0.45; leg.rotation.z = Math.max(0, sw) * 0.25 * leg.userData.side; }
    m.body.rotation.x = this.mode === 'rear' ? -0.55 : this.mode === 'stunned' ? 0.3 : this.mode === 'bite' ? 0.2 : 0;
    m.body.rotation.z = this.mode === 'stunned' ? Math.sin(t * 20) * 0.05 : 0;
  }
}

// =============================================================================================
export class PaleMaw extends Boss {
  constructor(region, key, opts) {
    super(region, key, { name: 'The Pale Maw', hp: 300, ...opts });
    this.subtitle = 'It swims through stone · watch the ground';
    // Pale ridged hide (MaterialLibrary chitin, bleached) with a darker ring at every segment.
    const mat = ML.get('chitin', { color: 0xe0d6c4, repeat: [2, 2], emissive: 0x2a2420, emissiveIntensity: 0.4 });
    const ringMat = ML.get('chitin', { color: 0x8a7a68, repeat: [3, 1] });
    this.segs = [];
    this.root = new THREE.Group();
    for (let i = 0; i < 18; i++) {
      const r = 1.05 - i * 0.04;
      // A lathe-turned segment: swollen middle, pinched ends, overlapping its neighbours.
      const prof = [[0.55, -0.7], [0.9, -0.45], [1.0, -0.1], [0.97, 0.25], [0.8, 0.55], [0.6, 0.72]].map(([a, b]) => new THREE.Vector2(a * r, b * r));
      const g = new THREE.LatheGeometry(prof, 16).rotateX(Math.PI / 2);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, mat);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.93, r * 0.06, 6, 20), ringMat);
      ring.position.z = -0.42 * r;
      m.add(ring);
      m.scale.set(1, 0.95, 1.0);
      this.root.add(m);
      this.segs.push(m);
    }
    // Head: a ring of teeth.
    const toothMat = new THREE.MeshStandardMaterial({ color: 0xf2eee2, roughness: 0.3 });
    for (let i = 0; i < 10; i++) { const tth = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.55, 6), toothMat); const a = (i / 10) * Math.PI * 2; tth.position.set(Math.cos(a) * 0.7, Math.sin(a) * 0.7, 0.9); tth.rotation.x = Math.PI / 2; this.segs[0].add(tth); }
    this.root.userData.cullDynamic = true; this.root.userData.cullRadius = 8;
    region.content.add(this.root);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.4, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xc8b8a0, transparent: true, opacity: 0, depthWrite: false }));
    this.ring.userData.noRay = true;
    region.content.add(this.ring);
    this.sub = new THREE.Vector3().copy(this.pos);  // where it is under the rock
    this.head = new THREE.Vector3().copy(this.pos);
    this.arc = 0;                                   // 0 buried .. 1 fully out
    this._registerTarget({ blood: 'blood', height: 4 });
    this.root.visible = false;
  }
  box(out) { const p = this.head; out.min.x = p.x - 1.2; out.max.x = p.x + 1.2; out.min.y = p.y - 1.4; out.max.y = p.y + 1.2; out.min.z = p.z - 1.2; out.max.z = p.z + 1.2; }
  targetable() { return this.mode === 'exposed' || this.mode === 'bitewind'; }
  damageMul() { return this.targetable() ? 1 : 0; }
  hitTest(p, r) { return this.active && this.targetable() && p.distanceTo(this.head) < r + 1.4; }
  burnAt(p, r) { if (this.hitTest(p, r)) this.damage({ dmg: 8, fire: true }); }
  onBegin() { this.mode = 'burrow'; this.t = 1.5; this.root.visible = true; }
  onReset() { this.root.visible = false; this.mode = null; this.ring.material.opacity = 0; this.arc = 0; }
  onDefeat() { this.mode = 'dead'; }
  onPhase2() { G.toast('The cavern shakes. The Maw is angry now.', 'warn', 2500); }

  update(dt, you) {
    this.t -= dt;
    const mode = this.state === 'intro' ? 'burrow' : this.mode;
    if (this.state === 'intro' && this.t <= 0) { this.state = 'fight'; this.mode = 'burrow'; this.t = 1.2; }
    switch (mode) {
      case 'burrow': // under the rock, sliding toward you; the dust ring marks where it will erupt
        this.arc = Math.max(0, this.arc - dt * 1.5);
        this.sub.x += (you.x - this.sub.x) * Math.min(1, dt * 1.4);
        this.sub.z += (you.z - this.sub.z) * Math.min(1, dt * 1.4);
        if (this.t <= 0) { this.mode = 'mark'; this.t = this.phase2 ? 0.9 : 1.25; this.ring.position.set(you.x, this.region.field.floorAt(you.x, you.z) + 0.05, you.z); G.audio.rumble(0.5); this.erupts = this.phase2 ? 2 : 1; }
        break;
      case 'mark':
        this.ring.material.opacity = 0.35 + Math.sin(performance.now() / 60) * 0.2;
        if (this.t <= 0) {
          this.mode = 'erupt'; this.t = 0.5;
          this.sub.copy(this.ring.position);
          this.ring.material.opacity = 0;
          G.player.shake = Math.max(G.player.shake, 0.7);
          G.audio.thud(this.sub); G.audio.growl(this.sub, 0.4);
          if (Math.hypot(you.x - this.sub.x, you.z - this.sub.z) < 2.4 && you.y < this.sub.y + 2) G.hurtPlayer({ amount: 25, source: 'erupt', unarmored: false });
        }
        break;
      case 'erupt':
        this.arc = Math.min(1, this.arc + dt * 4);
        if (this.t <= 0) {
          if (--this.erupts > 0) { this.mode = 'burrow'; this.t = 0.6; }
          else { this.mode = 'exposed'; this.t = this.phase2 ? 3 : 3.8; G.toast('It hangs there, exposed — strike!', 'skill', 1400); }
        }
        break;
      case 'exposed':
        this.arc = 1;
        if (this.t <= 0) { this.mode = 'bitewind'; this.t = 0.65; G.audio.growl(this.head, 0.5); }
        break;
      case 'bitewind':
        if (this.t <= 0) {
          _v.set(you.x - this.head.x, 0, you.z - this.head.z);
          if (_v.length() < 4.2) G.hurtPlayer({ amount: 20, source: 'bite', melee: true, from: this.head, attacker: this });
          this.mode = 'burrow'; this.t = 2.2;
        }
        break;
    }
    // Head: rises out of the eruption point, sways toward you.
    const base = this.region.field.floorAt(this.sub.x, this.sub.z);
    const lean = this.mode === 'bitewind' ? 2.2 : 0.8;
    _w.set(you.x - this.sub.x, 0, you.z - this.sub.z).normalize();
    const t = performance.now() / 1000;
    this.head.set(this.sub.x + _w.x * lean * this.arc + Math.sin(t * 1.7) * 0.4 * this.arc, base - 3 + this.arc * 7.5, this.sub.z + _w.z * lean * this.arc);
    this.pos.copy(this.sub).setY(base);
    for (let i = 0; i < this.segs.length; i++) {
      const k = i / this.segs.length;
      const s = this.segs[i];
      s.position.set(
        this.head.x - _w.x * i * 0.55 * this.arc,
        this.head.y - i * 0.75 * this.arc - (1 - this.arc) * 4,
        this.head.z - _w.z * i * 0.55 * this.arc,
      );
      s.visible = s.position.y > base - 1.2;
      s.lookAt(this.head.x + _w.x * 4, this.head.y + 1 - k, this.head.z + _w.z * 4);
    }
  }
  idlePose(dt, dead) {
    if (!dead) return;
    // Dead: the body lies coiled where it fell.
    this.arc = Math.max(0, this.arc - dt);
    for (let i = 0; i < this.segs.length; i++) this.segs[i].position.y = Math.max(this.region.field.floorAt(this.segs[i].position.x, this.segs[i].position.z) + 0.6, this.segs[i].position.y - dt * 6);
  }
}

// =============================================================================================
export class LanternWarden extends Boss {
  constructor(region, key, opts) {
    super(region, key, { name: 'The Lantern Warden', hp: 340, ...opts });
    this.subtitle = 'Keeper of the First Diggers · break the lantern-ward';
    const fig = buildFigure({ kit: 'warden', skin: 0x6a6a64, shirt: 0x2a2a30, trousers: 0x22222a, boots: 0x1a1a1e, beard: false, cap: false, bulk: 1.3, eyes: 0x9fd8ff, metalTint: 0xaab4c4 });
    fig.root.scale.setScalar(1.75);
    // Greatsword in the right hand, lantern in the left.
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.3, 0.012), new THREE.MeshStandardMaterial({ color: 0xb8bcc4, metalness: 0.9, roughness: 0.25 }));
    blade.position.set(0, -0.8, 0.12); blade.rotation.x = 1.5; fig.arms[1].hand.add(blade);
    this.lanternMat = new THREE.MeshStandardMaterial({ color: 0x9ad8ff, emissive: 0x58b8ff, emissiveIntensity: 3, transparent: true, opacity: 0.8 });
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.2, 6), this.lanternMat);
    lantern.position.set(0, -0.2, 0); fig.arms[0].hand.add(lantern);
    this.fig = fig;
    this.root = fig.root;
    this.root.position.copy(this.pos);
    this.root.userData.cullDynamic = true; this.root.userData.cullRadius = 8;
    region.content.add(this.root);
    this.light = new THREE.PointLight(0x7ac8ff, 18, 16, 1.6);
    registerLight(this.light, 0.8);
    this.wardUp = true;
    this.wardT = 0;
    // The ward behaves like a lock you can Unbind (circle rune).
    this.wardLock = new Lock({ name: 'Lantern-ward', level: 1, pos: this.pos.clone(), onOpen: () => this.breakWard('Unbind') });
    this.wave = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.6, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    this.wave.userData.noRay = true;
    region.content.add(this.wave);
    this.waveR = 0;
    this._registerTarget({ blood: 'spark', height: 3.4 });
    if (this.state === 'defeated') { this.root.rotation.x = -Math.PI / 2; this.light.intensity = 0; }
  }
  box(out) { const p = this.pos; out.min.x = p.x - 0.8; out.max.x = p.x + 0.8; out.min.y = p.y; out.max.y = p.y + 3.2; out.min.z = p.z - 0.8; out.max.z = p.z + 0.8; }
  damageMul() { return this.wardUp ? 0.2 : 1.2; }
  breakWard(how) {
    if (!this.active || !this.wardUp) return;
    this.wardUp = false; this.wardT = 7;
    this.lanternMat.emissiveIntensity = 0.3;
    G.toast(`${how} cracks the lantern-ward — he's open!`, 'skill', 2000);
    G.audio.unbind && G.audio.unbind();
  }
  shoveAt(origin, fwd) {
    if (!this.active) return;
    _v.copy(this.pos).sub(origin);
    if (_v.length() < 8 && _v.normalize().dot(fwd) > 0.75) { this.breakWard('Your Shove'); this.mode = 'stagger'; this.t = 1.0; }
  }
  onBegin() { this.mode = 'advance'; this.t = 1; }
  onReset() { this.mode = null; this.wardUp = true; this.lanternMat.emissiveIntensity = 3; this.wardLock.open = false; this.root.rotation.x = 0; }
  onDefeat() { this.light.intensity = 0; this.lanternMat.emissiveIntensity = 0; this.root.rotation.x = -Math.PI / 2; }
  onPhase2() { G.toast('The lantern blazes white. He moves faster now.', 'warn', 2500); if (G.hud.setFade) { G.hud.setFade(0.6, true); setTimeout(() => G.hud.setFade(0), 260); } }

  update(dt, you) {
    const dx = you.x - this.pos.x, dz = you.z - this.pos.z, d = Math.hypot(dx, dz);
    this.t -= dt;
    // Ward regenerates.
    if (!this.wardUp) { this.wardT -= dt; if (this.wardT <= 0) { this.wardUp = true; this.wardLock.open = false; this.lanternMat.emissiveIntensity = 3; G.toast('The lantern-ward flares back up.', 'warn', 1500); } }
    this.wardLock.pos.set(this.pos.x, this.pos.y + 2, this.pos.z);
    const fast = this.phase2 ? 1.35 : 1;
    let speed = 0;
    const mode = this.state === 'intro' ? 'intro' : this.mode;
    switch (mode) {
      case 'intro': if (this.t <= 0) { this.state = 'fight'; this.mode = 'advance'; this.t = 0.8; } break;
      case 'advance':
        this.turnTo(Math.atan2(dx, dz), dt, 3 * fast);
        if (d > 2.8) { speed = 2.2 * fast; this.move(dx / d, dz / d, dt, speed, 1.0); }
        if (this.t <= 0) {
          if (d < 3.4) { this.mode = Math.random() < 0.55 ? 'sweepwind' : 'slamwind'; this.t = this.mode === 'sweepwind' ? 0.6 / fast : 1.0 / fast; G.audio.growl(this.pos, 0.5); }
          else if (d < 9 && Math.random() < 0.35) { this.mode = 'slamwind'; this.t = 1.0 / fast; }
          else this.t = 0.4;
        }
        break;
      case 'sweepwind':
        this.turnTo(Math.atan2(dx, dz), dt, 4);
        if (this.t <= 0) { if (d < 3.6) G.hurtPlayer({ amount: 20, source: 'blade', melee: true, from: this.pos, attacker: this }); G.audio.swing(1.4, 1); this.mode = 'recover'; this.t = 0.9 / fast; }
        break;
      case 'slamwind':
        if (this.t <= 0) { this.mode = 'recover'; this.t = 1.1 / fast; this.waveR = 0.5; G.audio.thud(this.pos); G.player.shake = Math.max(G.player.shake, 0.6); this.waveHit = false; }
        break;
      case 'stagger':
      case 'recover':
        if (this.t <= 0) { this.mode = 'advance'; this.t = 0.5; }
        break;
    }
    // Shockwave ring: jump over it.
    if (this.waveR > 0) {
      this.waveR += dt * 9;
      this.wave.position.set(this.pos.x, this.pos.y + 0.08, this.pos.z);
      this.wave.scale.setScalar(this.waveR);
      this.wave.material.opacity = Math.max(0, 0.7 - this.waveR / 16);
      const dd = Math.hypot(dx, dz);
      if (!this.waveHit && Math.abs(dd - this.waveR * 0.5) < 0.7 && G.player.grounded) { this.waveHit = true; G.hurtPlayer({ amount: 16, source: 'shockwave', unarmored: false }); }
      if (this.waveR > 18) { this.waveR = 0; this.wave.material.opacity = 0; }
    }
    this._pose(dt, speed);
  }
  idlePose(dt, dead) { if (!dead) { this.root.position.copy(this.pos); this.light.position.set(this.pos.x, this.pos.y + 2, this.pos.z); } }
  _pose(dt, speed) {
    const f = this.fig, t = performance.now() / 1000;
    this.root.position.copy(this.pos);
    this.root.rotation.y = this.yaw;
    this.light.position.set(this.pos.x, this.pos.y + 2.2, this.pos.z);
    this.light.intensity = this.wardUp ? 18 + Math.sin(t * 9) * 2 : 5;
    const s = Math.sin(t * 5) * 0.45 * Math.min(1, speed / 2);
    f.legs[0].hip.rotation.x = s; f.legs[1].hip.rotation.x = -s;
    let raise = 0;
    if (this.mode === 'slamwind') raise = 1 - Math.max(0, this.t);
    if (this.mode === 'sweepwind') { f.spine.rotation.y = 0.8 * (1 - Math.max(0, this.t / 0.6)); raise = 0.5; } else f.spine.rotation.y *= 0.9;
    f.arms[1].shoulder.rotation.x = -raise * 2.6 + (this.mode === 'recover' ? 0.8 : 0);
    f.arms[0].shoulder.rotation.x = -0.6;
    f.spine.rotation.x = this.mode === 'stagger' ? -0.3 : 0.05;
  }
}
