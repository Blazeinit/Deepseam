// Deepseam — first-person sword combat (sword-combat + design-action-combat + rpg skills).
//
// Verbs (weapon readied with R; the torch moves to the off hand):
//   LMB tap      LIGHT attack, chaining a 3-hit combo: slash R->L, slash L->R, thrust.
//                Movement at windup start biases it (strafe = slash, forward = chop).
//   LMB hold     HEAVY attack after 0.25 s: 1.5x-2.2x damage, wider cleave, breaks guards.
//   RMB hold     GUARD. Raising it 0.22 s before impact is a PARRY (no damage, attacker
//                staggered). A blocked hit that empties stamina is a GUARD BREAK (1 s).
//
// Each swing: WINDUP -> ACTIVE (contact) -> FOLLOW_THROUGH (next attack can be buffered
// in its second half) -> RECOVERY. Contact is authoritative simulation, not the
// view-model: the blade segment from socket_base to socket_tip is swept from the
// previous substep to the current one (6 interpolated substeps, 8 capsule points per segment);
// each target is registered once per swing. Striking stone first aborts the swing with
// a clank and sparks.
//
// Damage = lerp(min,max) x type x heavy x fatigue x Blade skill, then armour by the
// ratio formula dmg*K/(K+armour) (never immune). Fatigue: 0.5x at empty stamina,
// 1.0x above 40%. Unaware targets take a sneak-attack bonus.

import * as THREE from 'three';
import { G } from '../game.js';
import { makeSword, SWORD_TYPES } from '../swords.js';
import { buildModel } from '../models.js';
import { inventory } from '../inventory.js';
import { XP_RULES } from '../data/questState.js';
import { GROUP } from '../physics.js';
import { HitFX } from './hitfx.js';
import { prepViewmodelMesh } from '../viewmodel/viewmodel.js';
import { HealthBars } from '../ui/healthBars.js';

export const ARMOR_K = 10;
export const mitigate = (dmg, armor) => (dmg * ARMOR_K) / (ARMOR_K + Math.max(0, armor));
export const fatigueMul = (ratio) => (ratio >= 0.4 ? 1 : 0.5 + 0.5 * (ratio / 0.4));

// Phase timings (s) before weapon speed scaling.
const TYPES = {
  slashR: { windup: 0.14, active: 0.12, follow: 0.12, recover: 0.2, reach: 1.0, dmg: 1.0, arc: [1.1, -1.1], plane: 'h' },
  slashL: { windup: 0.14, active: 0.12, follow: 0.12, recover: 0.2, reach: 1.0, dmg: 1.0, arc: [-1.1, 1.1], plane: 'h' },
  chop:   { windup: 0.2,  active: 0.14, follow: 0.16, recover: 0.26, reach: 1.0, dmg: 1.2, arc: [1.15, -0.5], plane: 'v' },
  thrust: { windup: 0.16, active: 0.1,  follow: 0.12, recover: 0.24, reach: 1.2, dmg: 0.95, arc: [0, 0], plane: 't' },
};
const COMBO = ['slashR', 'slashL', 'thrust'];
const HEAVY_AFTER = 0.28;   // hybrid-action-rpg-combat: hold >= 0.28 s for a power attack
const BASH_STAMINA = 18;
const PARRY_WINDOW = 0.18;   // hybrid-action-rpg-combat: timed parry within 0.18 s
const HEAD_MUL = 1.75;

// Scratch (no per-frame allocation in hot paths).
const _fwd = new THREE.Vector3(), _right = new THREE.Vector3(), _up = new THREE.Vector3();
const _dir = new THREE.Vector3(), _hand = new THREE.Vector3(), _pt = new THREE.Vector3();
const _base = new THREE.Vector3(), _tip = new THREE.Vector3();
const _box = { min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 0, z: 0 } };

export class Melee {
  constructor() {
    this.drawn = false;
    this.state = 'idle';     // idle | windup | active | follow | recover | block | stagger
    this.t = 0;
    this.type = 'slashR';
    this.heavy = false;
    this.held = 0;           // how long LMB has been held in windup
    this.combo = 0;
    this.comboTimer = 0;
    this.buffered = false;
    this.hitSet = new Set();
    this.blockT = 0;
    this.regenDelay = 0;
    this.lastP = 0;
    this.fx = new HitFX();
    this.bars = new HealthBars(G.scene);   // world-space enemy bars + damage numbers
    this.burning = [];                       // [{ target, left, tick }] from torch bashes
    this.targets = [];       // { alive(), box(out), aware(), onHit(hit), friendly?, blood? }
    // View-model on a sway pivot (mouse velocity + bob + anticipation).
    this.sway = new THREE.Group();
    this.root = new THREE.Group();
    this.sway.add(this.root);
    G.camera.add(this.sway);
    this.sway.visible = false;
    this.modelId = null;
    this.pose = { x: 0.3, y: -0.3, z: -0.5, rx: 0, ry: 0, rz: 0 };
    this.swayV = { x: 0, y: 0 };
    G.combat = this;
    G.hurtPlayer = (h) => this.hurtPlayer(h);
  }

  addTarget(t) { this.targets.push(t); return t; }

  // --- input ------------------------------------------------------------------------------
  /** Returns true while the weapon is readied (LMB/RMB belong to combat). */
  handleInput(dt) {
    const input = G.input;
    if (input.wasPressed('KeyR')) this.toggleDrawn();
    this.swayV.x += input.mouseDX * 0.0004; this.swayV.y += input.mouseDY * 0.0004;
    if (!this.drawn) return false;
    const p = G.player;
    // Guard
    if (input.rightDown && (this.state === 'idle' || this.state === 'block' || this.state === 'recover')) {
      if (this.state !== 'block') { this.state = 'block'; this.blockT = 0; }
    } else if (this.state === 'block' && !input.rightDown) { this.state = 'idle'; this.regenDelay = 0.6; }
    // Bash: left-click while guarding (pommel, or the lit torch in your off hand).
    if (input.leftClicked && this.state === 'block') { this._bash(); return true; }
    // Attack start (or buffer during the second half of follow-through / recovery).
    if (input.leftClicked) {
      if (this.state === 'idle' && p.stamina > 3) this._beginWindup();
      else if (this.state === 'idle') G.toast('Too winded to swing. Catch your breath.', 'warn', 1800);
      else if ((this.state === 'follow' && this.t > this._phase('follow') * 0.5) || this.state === 'recover') this.buffered = true;
    }
    if (this.state === 'windup') {
      if (input.leftDown) this.held += dt;
      this.heavy = this.held >= HEAVY_AFTER;
      if (!input.leftDown && this.t >= this._phase('windup')) this._release();
    }
    return true;
  }

  toggleDrawn() {
    const w = inventory.weapon();
    if (!this.drawn && !w) { G.toast('You have no weapon. Find one, then press R to ready it.', 'warn', 2200); return; }
    if (G.props.held) G.props.drop();
    this.drawn = !this.drawn;
    this.state = 'idle';
    this.combo = 0;
    if (this.drawn) G.audio.unsheathe(); else G.audio.sheathe();
  }

  _beginWindup() {
    const i = G.input;
    const side = i.down('KeyA') || i.down('KeyD');
    if (side) this.type = i.down('KeyA') ? 'slashL' : 'slashR';
    else if (i.down('KeyW')) this.type = 'chop';
    else this.type = COMBO[this.combo % COMBO.length];
    this.state = 'windup';
    this.t = 0;
    this.held = 0;
    this.heavy = false;
  }

  _speed() {
    const w = inventory.weapon();
    const p = G.player;
    return (w ? w.weapon.speed : 1) * (0.75 + 0.25 * fatigueMul(p.stamina / p.maxStamina));
  }
  _phase(name) { return TYPES[this.type][name] / this._speed() * (this.heavy && name !== 'windup' ? 1.25 : 1); }

  _release() {
    const w = inventory.weapon();
    const p = G.player;
    const cost = w.weapon.stamina * (this.heavy ? 2.0 : 0.8);
    p.stamina = Math.max(0, p.stamina - cost);
    this.state = 'active';
    this.t = 0;
    this.lastP = 0;
    this.hitSet.clear();       // single-hit registry, fresh each ACTIVE phase
    G.audio.swing(w.weapon.type === 'blunt' ? 0.75 : 1, this.heavy ? 1 : 0.3);
    if (this.heavy && G.voice) G.voice.playGrunt('power_attack');
    G.noise && G.noise(G.player.feet, 5);
  }

  // --- simulation ---------------------------------------------------------------------------
  update(dt) {
    this.fx.update(dt);
    this.bars.update(dt);
    this._burn(dt);
    this._syncModel();
    const p = G.player;
    // Stamina: paused during windup/active/guard, resumes 0.6 s after.
    if (this.state === 'windup' || this.state === 'active' || this.state === 'block') this.regenDelay = 0.6;
    else if (this.regenDelay > 0) this.regenDelay -= dt;
    else p.stamina = Math.min(p.maxStamina, p.stamina + 18 * dt);
    this.comboTimer -= dt;
    if (this.comboTimer <= 0) this.combo = 0;
    if (this.drawn) {
      this.t += dt;
      if (this.state === 'block') this.blockT += dt;
      if (this.state === 'active') {
        const dur = this._phase('active');
        const prog = Math.min(1, this.t / dur);
        for (let s = 1; s <= 6; s++) { if (this.state !== 'active') break; this._contact(this.lastP + (prog - this.lastP) * (s / 6)); }
        this.lastP = prog;
        if (this.state === 'active' && this.t >= dur) { this.state = 'follow'; this.t = 0; }
      } else if (this.state === 'follow' && this.t >= this._phase('follow')) { this.state = 'recover'; this.t = 0; }
      else if (this.state === 'recover' && this.t >= this._phase('recover')) {
        this.state = 'idle'; this.t = 0;
        this.combo++; this.comboTimer = 0.6;
        if (this.buffered) { this.buffered = false; if (p.stamina > 3) this._beginWindup(); else G.toast('Too winded to swing. Catch your breath.', 'warn', 1800); }
      } else if (this.state === 'stagger' && this.t >= this.staggerTime) { this.state = 'idle'; this.t = 0; }
    }
    this._animate(dt);
  }

  /** Blade direction at swing progress p (0..1). */
  _bladeDir(p, out) {
    const T = TYPES[this.type];
    const cam = G.camera;
    cam.getWorldDirection(_fwd);
    _right.set(1, 0, 0).applyQuaternion(cam.quaternion);
    _up.set(0, 1, 0).applyQuaternion(cam.quaternion);
    const widen = this.heavy ? 1.25 : 1;
    const a = THREE.MathUtils.lerp(T.arc[0] * widen, T.arc[1] * widen, p);
    if (T.plane === 'v') out.copy(_fwd).multiplyScalar(Math.cos(a)).addScaledVector(_up, Math.sin(a));
    else if (T.plane === 'h') out.copy(_fwd).multiplyScalar(Math.cos(a)).addScaledVector(_right, Math.sin(a)).addScaledVector(_up, -0.1);
    else out.copy(_fwd);
    return out.normalize();
  }

  _contact(p) {
    const w = inventory.weapon();
    if (!w) return;
    const T = TYPES[this.type];
    const reach = w.weapon.reach * T.reach * (T.plane === 't' ? 0.5 + 0.5 * p : 1);
    const cam = G.camera;
    _right.set(1, 0, 0).applyQuaternion(cam.quaternion);
    _hand.copy(cam.position).addScaledVector(_right, 0.18);
    _hand.y -= 0.2;
    this._bladeDir(p, _dir);
    _base.copy(_hand).addScaledVector(_dir, 0.25);      // socket_base
    _tip.copy(_hand).addScaledVector(_dir, reach);      // socket_tip
    // Capsule sweep: 8 points along base->tip, each with the blade's capsule radius.
    for (let i = 0; i <= 7; i++) {
      _pt.lerpVectors(_base, _tip, i / 7);
      for (const t of this.targets) {
        if (!t.alive() || this.hitSet.has(t)) continue;
        t.box(_box);
        const m = 0.16; // blade capsule radius
        if (_pt.x < _box.min.x - m || _pt.x > _box.max.x + m || _pt.y < _box.min.y - m || _pt.y > _box.max.y + m || _pt.z < _box.min.z - m || _pt.z > _box.max.z + m) continue;
        this.hitSet.add(t);
        this._hitTarget(t, w, _pt.clone(), _dir.clone());
        if (this.state !== 'active') return;
      }
      for (const prop of G.props.props) {
        const b = prop.body;
        if (b.held || this.hitSet.has(b)) continue;
        if (_pt.x < b.box.min.x || _pt.x > b.box.max.x || _pt.y < b.box.min.y || _pt.y > b.box.max.y || _pt.z < b.box.min.z || _pt.z > b.box.max.z) continue;
        this.hitSet.add(b);
        const imp = (4 + (this.heavy ? 7 : 2)) / Math.sqrt(b.mass);
        b.wake();
        b.vel.x += _dir.x * imp; b.vel.y += 1.2 + Math.max(0, _dir.y) * imp; b.vel.z += _dir.z * imp;
        G.audio.impact(b.kind === 'metal' ? 'metal' : b.kind, 4, b.pos);
        this.fx.burst(_pt, b.kind === 'crate' ? 'wood' : 'spark', 5);
        this._hitStop(0.035);
      }
      // Stone first: clank, sparks, abort into recovery.
      if (i >= 4 && this._inSolid(_pt)) {
        this.fx.burst(_pt, 'spark', 9);
        G.audio.clang(_pt, 0.6);
        G.noise && G.noise(_pt, 6);
        this.state = 'recover';
        this.t = 0;
        this._punch(0.025, 0.02);
        return;
      }
    }
  }

  _inSolid(pt) {
    for (const s of G.physics.statics) {
      if (!(s.group & GROUP.WORLD)) continue;
      if (pt.x > s.min.x && pt.x < s.max.x && pt.y > s.min.y && pt.y < s.max.y && pt.z > s.min.z && pt.z < s.max.z) return true;
    }
    return false;
  }

  _hitTarget(t, w, point, dir) {
    if (t.friendly) {
      t.onHit({ dmg: 0, dir, point, friendly: true });
      this.state = 'recover'; this.t = 0;
      return;
    }
    const q = G.quest, p = G.player;
    const T = TYPES[this.type];
    const [lo, hi] = w.weapon.dmg;
    let dmg = THREE.MathUtils.lerp(lo, hi, Math.random()) * T.dmg;
    if (this.heavy) dmg *= 1.5 + 0.7 * Math.min(1, (this.held - HEAVY_AFTER) / 0.6);
    dmg *= fatigueMul(p.stamina / p.maxStamina);
    dmg *= 1 + (q.skill('blade') - 1) * 0.1;
    // Locational: the top quarter of a target with a head is a head hit (x1.75, staggers).
    const head = !!t.headPos && point.y > _box.max.y - (_box.max.y - _box.min.y) * 0.25;
    if (head) { dmg *= HEAD_MUL; if (t.stagger && this.heavy) t.stagger(0.35); }
    const sneak = !t.aware() && p.crouched;
    if (sneak) { dmg *= 2.5; q.addXP('sneak', 1); G.toast('Sneak attack!', 'skill', 1400); }
    const res = t.onHit({ dmg: Math.round(dmg * 10) / 10, dir, point, sneak, heavy: this.heavy, type: this.type }) || {};
    this.bars.track(t);
    this.bars.pop(point, res.blocked ? 'Blocked' : head ? `Crit ${Math.max(1, Math.round(dmg))}` : Math.max(1, Math.round(dmg)), res.blocked ? 'blocked' : head || sneak || this.heavy ? 'crit' : 'hit');
    if (res.blocked) {
      this.fx.burst(point, 'spark', 12);
      G.audio.clang(point, 1);
      this.state = 'stagger'; this.t = 0; this.staggerTime = 0.5;
      this._punch(0.03, -0.03);
    } else {
      this.fx.burst(point, t.blood || 'ichor', this.heavy ? 16 : 10, dir);
      G.audio.fleshHit(point, w.weapon.type);
      q.addXP('blade', XP_RULES.bladePerHit);
      this._hitStop(res.killed || this.heavy ? 0.07 : 0.045);
      const roll = this.type === 'slashR' ? 0.03 : this.type === 'slashL' ? -0.03 : 0;
      this._punch(0.018 + (this.heavy ? 0.02 : 0), roll);
    }
  }

  _hitStop(s) { G.hitStop = Math.max(G.hitStop || 0, s); }
  _punch(pitch, roll) { G.player.kick += pitch; G.player.kickRoll += roll; }

  // --- incoming melee: guard, parry, guard break, armour ------------------------------------
  hurtPlayer(h) {
    const p = G.player;
    let amount = h.amount;
    let blocked = false, parried = false;
    if (h.melee && this.drawn && this.state === 'block' && h.from) {
      G.camera.getWorldDirection(_fwd);
      const dx = h.from.x - p.feet.x, dz = h.from.z - p.feet.z, d = Math.hypot(dx, dz) || 1;
      if ((_fwd.x * dx + _fwd.z * dz) / (d * (Math.hypot(_fwd.x, _fwd.z) || 1)) > 0.34) {
        blocked = true;
        if (this.blockT < PARRY_WINDOW) {
          parried = true;
          amount = 0;
          p.stamina = Math.max(0, p.stamina - 2);
          if (h.attacker && h.attacker.stagger) h.attacker.stagger(0.9);
          G.toast('Parried!', 'skill', 1000);
          G.quest.addXP('blade', XP_RULES.bladePerHit);
          this._hitStop(0.06);
        } else {
          amount *= 0.3;       // a held guard stops 70 %
          p.stamina = Math.max(0, p.stamina - h.amount * 1.2);
          if (p.stamina <= 0) {
            amount = h.amount * 0.6;
            this.state = 'stagger'; this.t = 0; this.staggerTime = 1.0;
            G.toast('Guard broken!', 'warn', 1200);
          }
        }
        G.audio.clang({ x: p.feet.x, y: p.feet.y + 1.2, z: p.feet.z }, parried ? 1.3 : 0.8);
        _pt.set(p.feet.x + (dx / d) * 0.6, p.feet.y + 1.25, p.feet.z + (dz / d) * 0.6);
        this.fx.burst(_pt, 'spark', parried ? 16 : 7);
        this._punch(parried ? 0.01 : 0.02, 0);
      }
    }
    if (!h.unarmored) amount = mitigate(amount, inventory.armor());
    if (amount > 0) { p.damage(amount, h.source || 'hurt'); if (!blocked) this._punch(0.035, (Math.random() - 0.5) * 0.04); }
    return { taken: amount, blocked, parried };
  }

  // --- bash (hybrid-action-rpg-combat) ---------------------------------------------------------
  /** Left-click while guarding: a short shove with the pommel, or a torch jab that sets them alight. */
  _bash() {
    const p = G.player;
    if (p.stamina < BASH_STAMINA) { G.toast('Too winded to bash.', 'warn', 900); return; }
    p.stamina -= BASH_STAMINA;
    this.state = 'recover'; this.t = 0;
    const torch = G.torch && G.torch.lit;
    if (G.viewmodel) G.viewmodel.jab(torch);
    G.camera.getWorldDirection(_fwd);
    let hit = null, best = 1.7;
    for (const t of this.targets) {
      if (!t.alive() || t.friendly) continue;
      t.box(_box);
      const cx = (_box.min.x + _box.max.x) / 2, cz = (_box.min.z + _box.max.z) / 2;
      const dx = cx - p.feet.x, dz = cz - p.feet.z, d = Math.hypot(dx, dz);
      if (d < best && (dx * _fwd.x + dz * _fwd.z) / (d || 1) > 0.5) { best = d; hit = t; }
    }
    G.audio.swing(0.6, 0.2);
    if (!hit) return;
    hit.box(_box);
    _pt.set((_box.min.x + _box.max.x) / 2, _box.min.y + (_box.max.y - _box.min.y) * 0.7, (_box.min.z + _box.max.z) / 2);
    _dir.set(_fwd.x, 0, _fwd.z).normalize();
    const res = hit.onHit({ dmg: 2 + Math.random() * 2, dir: _dir.clone(), point: _pt.clone(), bash: true, heavy: true, type: 'bash' }) || {};
    if (hit.stagger) hit.stagger(0.8);
    this.bars.track(hit);
    G.audio.thud ? G.audio.thud(_pt) : G.audio.impact('crate', 6, _pt);
    this._hitStop(0.05);
    this._punch(0.02, 0);
    if (torch && !res.blocked) {
      this.fx.burst(_pt, 'spark', 16, _dir);
      const b = this.burning.find((x) => x.target === hit);
      if (b) b.left = 3; else this.burning.push({ target: hit, left: 3, tick: 0 });
      this.bars.pop(_pt, 'Burning', 'fire');
      G.audio.ignite && G.audio.ignite(_pt);
    } else this.bars.pop(_pt, res.blocked ? 'Blocked' : 'Bash', res.blocked ? 'blocked' : 'hit');
  }

  /** Torch-bash burns: ~4 damage per second for 3 s, in half-second ticks. */
  _burn(dt) {
    for (let i = this.burning.length - 1; i >= 0; i--) {
      const b = this.burning[i];
      b.left -= dt; b.tick -= dt;
      if (!b.target.alive() || b.left <= 0) { this.burning.splice(i, 1); continue; }
      if (b.tick <= 0) {
        b.tick = 0.5;
        b.target.box(_box);
        _pt.set((_box.min.x + _box.max.x) / 2, _box.max.y, (_box.min.z + _box.max.z) / 2);
        this.fx.burst(_pt, 'spark', 4);
        b.target.onHit({ dmg: 2, dir: null, point: _pt, fire: true, type: 'fire' });
        this.bars.track(b.target);
        this.bars.pop(_pt, 2, 'fire');
      }
    }
  }

  // --- view-model -----------------------------------------------------------------------------
  _syncModel() {
    const w = inventory.weapon();
    const id = this.drawn && w ? w.id : null;
    if (id === this.modelId) return;
    this.modelId = id;
    if (this.blade) this.root.remove(this.blade);
    this.blade = null;
    if (!id) return;
    // Swords from the sword factory (grip origin, blade +Y); other weapons from models.js.
    let model;
    if (SWORD_TYPES[w.model]) model = makeSword(w.model);
    else { model = buildModel(w.model); model.rotation.z = Math.PI / 2; model.position.y = 0.3; }
    const clone = model.clone(true);
    clone.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); prepViewmodelMesh(o); } });
    // The right hand (viewmodel/hands.js) mounts itself on this root, fist on the grip.
    this.root.add(clone);
    this.blade = clone;
  }

  _animate(dt) {
    const visible = this.drawn && !!this.modelId;
    this.sway.visible = visible;
    // Sway spring from mouse velocity.
    this.swayV.x *= Math.exp(-10 * dt); this.swayV.y *= Math.exp(-10 * dt);
    this.sway.position.set(-Math.max(-0.04, Math.min(0.04, this.swayV.x)), Math.max(-0.04, Math.min(0.04, this.swayV.y)), 0);
    this.sway.rotation.z = Math.max(-0.08, Math.min(0.08, this.swayV.x)) * 0.8;
    if (!visible) return;
    const s = this.pose;
    // Rest guard: blade up and forward, a little across the body.
    let x = 0.25, y = -0.24, z = -0.5, rx = -0.5, ry = 0.05, rz = 0.22;
    y += Math.sin(performance.now() / 160) * 0.008 * G.player.moveAmount;
    const T = TYPES[this.type];
    const phase = (n) => Math.min(1, this.t / Math.max(0.001, this._phase(n)));
    const h = this.heavy ? 1.25 : 1;
    if (this.state === 'windup') {
      const k = Math.min(1, phase('windup') + (this.heavy ? 0.3 : 0));
      if (T.plane === 'v') { y += 0.16 * k * h; rx += 1.1 * k; z += 0.08 * k; }
      else if (this.type === 'slashR') { x += 0.16 * k; rz -= 1.15 * k * h; ry += 0.35 * k; }
      else if (this.type === 'slashL') { x -= 0.36 * k; rz += 0.9 * k * h; ry -= 0.4 * k; }
      else { z += 0.16 * k; rx -= 0.95 * k; }
      if (this.heavy) { const q = Math.sin(performance.now() / 20) * 0.003; x += q; y += q; }
    } else if (this.state === 'active' || this.state === 'follow' || this.state === 'recover') {
      const k = this.state === 'active' ? phase('active') : 1;
      const back = this.state === 'recover' ? phase('recover') : 0;
      const a = k * (1 - back);
      const wind = 1 - back;
      if (T.plane === 'v') { y += (0.16 * h - 0.42 * a) * wind; rx += (1.1 - 2.3 * a) * wind; z -= 0.14 * a; }
      else if (this.type === 'slashR') { x += (0.16 - 0.6 * a) * wind; rz += (-1.15 * h + 0.5 * a) * wind; ry += (0.35 - 1.5 * a) * wind; z -= 0.1 * a; }
      else if (this.type === 'slashL') { x += (-0.36 + 0.66 * a) * wind; rz += (0.9 * h - 1.4 * a) * wind; ry += (-0.4 + 1.3 * a) * wind; z -= 0.1 * a; }
      else { z += (0.16 - 0.55 * a) * wind; rx += (-0.95 + 0.15 * a) * wind; }
    } else if (this.state === 'block') {
      x -= 0.2; y += 0.1; rz += 1.2; rx -= 0.15; z += 0.04;
    } else if (this.state === 'stagger') {
      x += 0.1; y -= 0.14; rx += 0.7;
    }
    const k = Math.min(1, dt * (this.state === 'active' ? 45 : 16));
    s.x += (x - s.x) * k; s.y += (y - s.y) * k; s.z += (z - s.z) * k;
    s.rx += (rx - s.rx) * k; s.ry += (ry - s.ry) * k; s.rz += (rz - s.rz) * k;
    this.root.position.set(s.x, s.y, s.z);
    this.root.rotation.set(s.rx, s.ry, s.rz);
  }
}
