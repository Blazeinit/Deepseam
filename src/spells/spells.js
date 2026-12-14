// Deepseam — mouse-drawn runes.
//
// Hold right mouse: the world slows, a cursor appears at screen centre and your
// mouse movement draws a glowing stroke. Release to cast:
//   Triangle -> Spark   fire bolt: lights braziers, burns barricades, ignites oil, scatters bugs
//   Line     -> Shove   kinetic wave; draw away from you (up) to push, toward you (down) to pull
//   Circle   -> Unbind  opens a basic lock in front of you (Magic >= lock level)
// Every successful cast trains Magic (learn by doing). Casting costs Focus,
// which regenerates over time.

import * as THREE from 'three';
import { G } from '../game.js';
import { recognize } from './recognizer.js';
import { XP_RULES } from '../data/questState.js';
import { sweepAxis, GROUP } from '../physics.js';
import { registerLight } from '../lighting.js';
import { glowTexture } from '../world.js';
import { castChance, derived } from '../progression.js';

const COST = { spark: 25, shove: 20, unbind: 30, fizzle: 5 };
const FOCUS_MAX = 100;
const FOCUS_REGEN = 7; // per second
const NAMES = { spark: 'Spark', shove: 'Shove', unbind: 'Unbind' };

export class SpellSystem {
  constructor() {
    this.drawing = false;
    this.points = [];
    this.cursor = { x: 0, y: 0 };
    this.fade = 0;         // stroke fade-out after release
    this.fadeColor = '95,230,205';
    this.cooldown = 0;
    this.canvas = document.getElementById('runes');
    this.ctx = this.canvas.getContext('2d');
    this._resize();
    window.addEventListener('resize', () => this._resize());

    // --- VFX pools ---
    const core = glowTexture([[0, 'rgba(255,255,235,1)'], [0.35, 'rgba(255,170,70,0.8)'], [1, 'rgba(0,0,0,0)']]);
    const blue = glowTexture([[0, 'rgba(230,255,250,1)'], [0.4, 'rgba(95,230,205,0.6)'], [1, 'rgba(0,0,0,0)']]);
    const mk = (map, size) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
      s.scale.setScalar(size);
      s.visible = false;
      s.userData.noRay = true;
      G.scene.add(s);
      return s;
    };
    this.sparkSprite = mk(core, 0.45);
    this.trail = Array.from({ length: 10 }, () => mk(core, 0.25));
    this.bursts = Array.from({ length: 24 }, () => mk(core, 0.3));
    this.rings = Array.from({ length: 6 }, () => mk(blue, 1));
    // One pooled light for the bolt and its impact (kept in the scene at 0 intensity).
    this.light = new THREE.PointLight(0xff9a40, 0, 9, 1.6);
    G.scene.add(this.light);
    registerLight(this.light, 1.2);
    this.spark = null;     // active projectile
    this.effects = [];     // { sprite, life, max, grow, vel }
    this._v = new THREE.Vector3();
    this._d = new THREE.Vector3();
    this.scorched = false;
  }

  _resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = window.innerWidth * dpr;
    this.canvas.height = window.innerHeight * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // --- input -------------------------------------------------------------------------
  handleInput() {
    const input = G.input;
    if (input.rightPressed && !this.drawing && this.cooldown <= 0) {
      this.drawing = true;
      this.points = [];
      this.cursor.x = window.innerWidth / 2;
      this.cursor.y = window.innerHeight / 2;
      this.points.push({ ...this.cursor });
      document.body.dataset.drawing = '1';
    }
    if (this.drawing) {
      this.cursor.x = Math.max(0, Math.min(window.innerWidth, this.cursor.x + input.mouseDX));
      this.cursor.y = Math.max(0, Math.min(window.innerHeight, this.cursor.y + input.mouseDY));
      const last = this.points[this.points.length - 1];
      if (Math.hypot(this.cursor.x - last.x, this.cursor.y - last.y) > 3) {
        this.points.push({ ...this.cursor });
        if (this.points.length % 6 === 0) G.audio.runeStroke();
      }
      if (input.rightReleased || !input.rightDown) this.release();
    }
  }

  /** Finish a stroke: recognise and cast. Exposed for tests: release(points). */
  release(points = null) {
    if (points) this.points = points;
    this.drawing = false;
    document.body.dataset.drawing = '0';
    const result = recognize(this.points);
    this.fade = 1;
    if (G.viewmodel) G.viewmodel.castRelease();
    if (!result.rune) {
      this._fizzle('The rune falls apart.');
      return result;
    }
    const cost = COST[result.rune];
    if (G.quest.state.focus < cost) {
      this._fizzle('Not enough focus.');
      return { ...result, rune: null, reason: 'focus' };
    }
    // Cast chance (Magic, Willpower, fatigue): a failed roll still spends half the focus.
    if (!G.alwaysCast && Math.random() > castChance(cost)) {
      G.quest.state.focus -= Math.round(cost / 2) - COST.fizzle;
      this._fizzle(`The ${NAMES[result.rune]} mark slips (${Math.round(castChance(cost) * 100)}% chance).`);
      return { ...result, rune: null, reason: 'chance' };
    }
    G.quest.state.focus -= cost;
    this.fadeColor = '95,230,205';
    G.hud.runeHint(NAMES[result.rune]);
    const ok = this.cast(result);
    if (ok !== false) G.quest.addXP('magic', XP_RULES.magicPerCast);
    this.cooldown = 0.35;
    return result;
  }

  _fizzle(msg) {
    this.fadeColor = '201,120,100';
    G.hud.runeHint(msg, false);
    G.audio.fizzle();
    G.quest.state.focus = Math.max(0, G.quest.state.focus - COST.fizzle);
    this.cooldown = 0.25;
  }

  cast({ rune, dir }) {
    if (rune === 'spark') return this.castSpark();
    if (rune === 'shove') return this.castShove(dir && dir.y > 0.5); // drawn downward = pull
    if (rune === 'unbind') return this.castUnbind();
    return false;
  }

  // --- Spark ---------------------------------------------------------------------------
  castSpark() {
    const cam = G.camera;
    const fwd = cam.getWorldDirection(new THREE.Vector3());
    const pos = cam.position.clone().addScaledVector(fwd, 0.45).add(new THREE.Vector3(0, -0.1, 0));
    this.spark = { pos: { x: pos.x, y: pos.y, z: pos.z }, vel: fwd.multiplyScalar(19), life: 1.8, trailT: 0 };
    this.sparkSprite.visible = true;
    G.audio.sparkCast();
    return true;
  }

  _updateSpark(dt) {
    const s = this.spark;
    if (!s) return;
    s.life -= dt;
    s.vel.y -= 2.5 * dt;
    const before = { ...s.pos };
    const half = { x: 0.06, y: 0.06, z: 0.06 };
    const solids = G.physics.solidsFor(null, GROUP.WORLD | GROUP.PROP | GROUP.ENTITY);
    let hit = null;
    for (let a = 0; a < 3 && !hit; a++) hit = sweepAxis(s.pos, half, a, s.vel.getComponent(a) * dt, solids);
    // Did we fly near something flammable, a brazier, or a creature?
    const p = this._v.set(s.pos.x, s.pos.y, s.pos.z);
    for (const f of G.flammables) if (!f.burned && !f.burning && p.distanceTo(f.pos) < f.radius + 0.25) { hit = hit || true; }
    for (const b of G.braziers) if (!b.lit && p.distanceTo(b.pos) < 0.9) hit = hit || true;
    if (G.enemies && G.enemies.hitTest(p, 0.5)) hit = hit || true;
    if (G.creatureManagers) for (const m of G.creatureManagers) if (m.hitTest(p, 0.5)) hit = true;
    if (G.bosses) for (const b of G.bosses) if (b.hitTest && b.hitTest(p, 0.6)) hit = true;
    if (G.hitGarrick && G.hitGarrick(p)) hit = hit || true;

    this.sparkSprite.position.copy(p);
    this.sparkSprite.scale.setScalar(0.4 + Math.random() * 0.12);
    this.light.position.copy(p);
    this.light.intensity = 6;
    s.trailT -= dt;
    if (s.trailT <= 0) { s.trailT = 0.02; this._emit(this.trail, p, 0.25, 0.35, 0); }
    if (hit || s.life <= 0) this._sparkImpact(p, before);
  }

  _sparkImpact(p) {
    this.spark = null;
    this.sparkSprite.visible = false;
    G.audio.sparkHit(p);
    for (let i = 0; i < 12; i++) this._emit(this.bursts, p, 0.35, 0.6, 2.5);
    this.light.intensity = 14;
    this._lightFade = 0.5;
    // Ignite anything flammable close to the impact.
    for (const f of G.flammables) if (!f.burned && !f.burning && p.distanceTo(f.pos) < f.radius + 1.0) f.ignite();
    for (const b of G.braziers) if (!b.lit && p.distanceTo(b.pos) < 1.4) b.ignite();
    if (G.enemies) G.enemies.burnAt(p, 1.8);
    if (G.creatureManagers) for (const m of G.creatureManagers) m.burnAt(p, 1.8);
    if (G.bosses) for (const b of G.bosses) if (b.burnAt) b.burnAt(p, 2.2);
    for (const prop of G.props.props) {
      if (prop.type === 'meat' && !prop.cooked && p.distanceTo(this._d.set(prop.body.pos.x, prop.body.pos.y, prop.body.pos.z)) < 0.8) prop.cook = Math.min(2.4, prop.cook + 1.2);
    }
  }

  // --- Shove -----------------------------------------------------------------------------
  castShove(pull) {
    const cam = G.camera;
    const fwd = cam.getWorldDirection(new THREE.Vector3());
    const origin = cam.position;
    G.audio.shove(pull);
    // A translucent pressure ring rushing out (or in).
    const ringPos = origin.clone().addScaledVector(fwd, 1.2);
    this._emit(this.rings, ringPos, 0.5, 0.45, 0, pull ? -2.5 : 3.5, fwd.clone().multiplyScalar(pull ? -3 : 6));
    let moved = 0;
    const toward = new THREE.Vector3();
    for (const prop of G.props.props) {
      if (prop.body.held) continue;
      toward.set(prop.body.pos.x - origin.x, prop.body.pos.y - origin.y, prop.body.pos.z - origin.z);
      const dist = toward.length();
      if (dist > 7.5 || dist < 0.2) continue;
      toward.divideScalar(dist);
      if (toward.dot(fwd) < 0.85) continue; // ~30 degree cone
      const strength = (pull ? -7 : 9) / Math.sqrt(prop.body.mass) * (1 - dist / 9);
      prop.body.wake();
      prop.body.vel.x += fwd.x * strength;
      prop.body.vel.y += Math.max(1.5, fwd.y * strength + 2.5) * (prop.body.mass > 5 ? 0.6 : 1);
      prop.body.vel.z += fwd.z * strength;
      moved++;
    }
    for (const s of G.shoveables) {
      toward.copy(s.pos).sub(origin);
      const dist = toward.length();
      if (dist > (s.range || 7) || toward.normalize().dot(fwd) < 0.8) continue;
      s.onShove(fwd.clone().multiplyScalar(pull ? -1 : 1), pull);
      moved++;
    }
    if (G.enemies) G.enemies.shoveAt(origin, fwd, pull);
    if (G.creatureManagers) for (const m of G.creatureManagers) m.shoveAt(origin, fwd, pull);
    if (G.bosses) for (const b of G.bosses) if (b.shoveAt) b.shoveAt(origin, fwd, pull);
    if (G.crackedWalls) for (const w of G.crackedWalls) w.shoveAt(origin, fwd);
    if (!moved) G.toast(pull ? 'The pull tugs at nothing.' : 'The shove rolls out into the dark.', '', 1500);
    return true;
  }

  // --- Unbind ------------------------------------------------------------------------------
  castUnbind() {
    const cam = G.camera;
    const fwd = cam.getWorldDirection(new THREE.Vector3());
    let best = null, bestD = 3.8;
    for (const lock of G.locks) {
      if (lock.open) continue;
      const to = this._v.copy(lock.pos).sub(cam.position);
      const d = to.length();
      if (d < bestD && to.normalize().dot(fwd) > 0.55) { best = lock; bestD = d; }
    }
    G.audio.unbind();
    if (!best) {
      G.toast('The circle closes on nothing bound.', '', 1600);
      return true; // still a cast: it trains Magic
    }
    for (let i = 0; i < 3; i++) this._emit(this.rings, best.pos, 0.2 + i * 0.15, 0.9, 0, 1.6);
    best.unbind();
    return true;
  }

  // --- VFX helpers -----------------------------------------------------------------------
  _emit(pool, pos, size, life, spread = 0, grow = 0, vel = null) {
    const s = pool.find((x) => !x.visible);
    if (!s) return;
    s.visible = true;
    s.position.copy(pos);
    s.scale.setScalar(size);
    s.material.opacity = 1;
    const v = vel || new THREE.Vector3((Math.random() - 0.5) * spread, (Math.random() - 0.2) * spread, (Math.random() - 0.5) * spread);
    this.effects.push({ sprite: s, life, max: life, size, grow, vel: v });
  }

  update(dt) {
    const q = G.quest.state;
    if (!this.drawing) q.focus = Math.min(FOCUS_MAX, q.focus + (q.attributes ? derived().focusRegen : FOCUS_REGEN) * dt);
    this.cooldown -= dt;
    this._updateSpark(dt);
    if (!this.spark) {
      if (this._lightFade > 0) { this._lightFade -= dt; this.light.intensity = Math.max(0, this._lightFade * 28); }
      else this.light.intensity = 0;
    }
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.life -= dt;
      if (e.life <= 0) { e.sprite.visible = false; this.effects.splice(i, 1); continue; }
      const k = e.life / e.max;
      e.sprite.position.addScaledVector(e.vel, dt);
      e.sprite.scale.setScalar(Math.max(0.01, e.size + (1 - k) * e.grow));
      e.sprite.material.opacity = k;
    }
    // Rune-burnt fingertips once Magic reaches 2 (Bram notices).
    if (!this.scorched && G.quest.skill('magic') >= 2) { this.scorched = true; G.torch.setScorched(true); }
    this._draw(dt);
  }

  _draw(dt) {
    const c = this.ctx;
    const w = window.innerWidth, h = window.innerHeight;
    c.clearRect(0, 0, w, h);
    if (!this.drawing && this.fade <= 0) return;
    const alpha = this.drawing ? 1 : this.fade;
    if (!this.drawing) this.fade -= dt * 2.2;
    const col = this.drawing ? '95,230,205' : this.fadeColor;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    for (const [width, a, blur] of [[10, 0.18, 18], [3.5, 0.95, 8]]) {
      c.strokeStyle = `rgba(${col},${a * alpha})`;
      c.lineWidth = width;
      c.shadowColor = `rgba(${col},${alpha})`;
      c.shadowBlur = blur;
      c.beginPath();
      this.points.forEach((p, i) => (i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
      c.stroke();
    }
    if (this.drawing) {
      c.fillStyle = 'rgba(230,255,250,0.95)';
      c.beginPath();
      c.arc(this.cursor.x, this.cursor.y, 3.5, 0, Math.PI * 2);
      c.fill();
    }
    c.shadowBlur = 0;
  }
}
