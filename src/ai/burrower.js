// Deepseam — Slag Burrowers: armoured, heat-loving crawlers in the Old Foundry's
// slag channels. The "brute" archetype (enemy-ai-combat skill), data-driven:
//
//   BURIED   plates just above the slag, glowing; perception at 5 Hz
//   ALERT    noise or sight wakes it: it surfaces with a hiss, turns to you
//   CHASE    whisker-steered pursuit to engagement range
//   STRAFE   circles at ~2.2 m while waiting for an attack token
//   ATTACK   WINDUP 0.6 s (rears up, glow flares, growl) -> ACTIVE lunge-bite 0.15 s
//            -> RECOVERY 0.9 s (long, punishable)
//   STAGGER  on parry or a heavy blow (poise broken): 1.2 s open window
//   SPIT     anti-cheese: if you're out of reach (on crates) for 2.5 s, it spits slag
//   DEAD     curls, cools, stops colliding
//
// Fire doesn't hurt it (it lives in slag); steel does.

import * as THREE from 'three';
import { G } from '../game.js';
import { attackTokens } from './tokens.js';
import { steer, turnToward, separation } from './steering.js';
import { sweepAxis, GROUP, makeBox } from '../physics.js';
import { mitigate } from '../combat/melee.js';

export const BRUTE = {
  name: 'Slag Burrower', hp: 70, armor: 5, poise: 22,
  speed: 2.1, strafeSpeed: 1.2, turnRate: 3.2,
  sight: 9, hearing: 7, engage: 2.2,
  windup: 0.6, active: 0.15, recover: 0.9, reach: 2.3, damage: 16,
};

const crustMat = new THREE.MeshStandardMaterial({ color: 0x2a201c, roughness: 0.85, metalness: 0.2 });
const glowMatBase = new THREE.MeshStandardMaterial({ color: 0x2a0a02, emissive: 0xff5a10, emissiveIntensity: 1.4, roughness: 0.9 });
const _sep = { x: 0, z: 0 };
const _half = { x: 0.45, y: 0.3, z: 0.45 };

function buildBody() {
  const root = new THREE.Group();
  const segs = [];
  const glow = glowMatBase.clone();
  for (let i = 0; i < 6; i++) {
    const seg = new THREE.Group();
    const r = 0.34 - i * 0.035;
    const shell = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), crustMat);
    shell.scale.set(1.1, 0.75, 1);
    const crack = new THREE.Mesh(new THREE.TorusGeometry(r * 0.92, 0.018, 4, 14), glow);
    crack.rotation.x = Math.PI / 2;
    crack.position.y = 0.02;
    seg.add(shell, crack);
    seg.position.z = -i * 0.38;
    root.add(seg);
    segs.push(seg);
  }
  // Head: blunt crusted wedge with glowing maw and mandibles.
  const head = segs[0];
  const maw = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 6), glow);
  maw.position.set(0, -0.04, 0.3);
  maw.scale.set(1.3, 0.6, 0.6);
  head.add(maw);
  const mands = [];
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.32, 6), crustMat);
    m.position.set(s * 0.16, -0.02, 0.34);
    m.rotation.set(Math.PI / 2, 0, s * 0.5);
    head.add(m);
    mands.push(m);
  }
  root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { root, segs, glow, mands };
}

export class Burrower {
  constructor(x, z, floorY, id) {
    this.id = id;
    this.cfg = BRUTE;
    this.floorY = floorY;
    this.home = { x, z };
    this.pos = { x, y: floorY + _half.y, z };
    this.vel = { x: 0, z: 0 };
    this.yaw = Math.random() * 6;
    this.hp = BRUTE.hp;
    this.poise = BRUTE.poise;
    this.state = 'buried';
    this.t = 0;
    this.perceiveT = Math.random() * 0.2;
    this.unreachT = 0;
    this.flash = 0;
    this.attackHit = false;
    this.strafeDir = Math.random() < 0.5 ? 1 : -1;
    const b = buildBody();
    this.mesh = b;
    G.scene.add(b.root);
    this.collider = G.physics.addStatic(makeBox(0, 0, 0, 0, 0, 0, 'npc', GROUP.ENTITY));
    this._place(0);
    // Combat target registration (authoritative hurtbox = an AABB around the body).
    this.target = G.combat.addTarget({
      alive: () => this.state !== 'dead',
      box: (out) => {
        const h = this.state === 'buried' ? 0.25 : 0.6;
        out.min.x = this.pos.x - 0.5; out.max.x = this.pos.x + 0.5;
        out.min.y = this.floorY; out.max.y = this.floorY + h + (this.state === 'attack' && this.phase === 'windup' ? 0.4 : 0);
        out.min.z = this.pos.z - 0.5; out.max.z = this.pos.z + 0.5;
      },
      aware: () => this.state !== 'buried',
      engaged: () => this.state !== 'buried' && this.state !== 'dead',
      onHit: (h) => this.onHit(h),
      blood: 'slag',
      hpRatio: () => this.hp / BRUTE.hp,
      headPos: (out) => out.set(this.pos.x, this.floorY + 1.0, this.pos.z),
      name: BRUTE.name,
    });
  }

  enter(state) {
    if (this.state === 'attack') attackTokens.release(this);
    this.state = state;
    this.t = 0;
    if (state === 'alert') { G.audio.growl(this._p3(), 1.2); }
    if (state === 'dead') {
      attackTokens.release(this);
      this.collider.max.y = this.collider.min.y;
      G.audio.growl(this._p3(), 0.7);
    }
  }

  _p3() { return { x: this.pos.x, y: this.floorY + 0.5, z: this.pos.z }; }

  stagger(time = 1.2) {
    if (this.state === 'dead') return;
    this.enter('stagger');
    this.staggerTime = time;
  }

  onHit(h) {
    if (this.state === 'dead') return {};
    this.flash = 0.08;
    // Its crust turns light, glancing blows aside; heavy strikes and thrusts bite deep.
    const dmg = mitigate(h.dmg * (h.type === 'thrust' ? 1.1 : 1), BRUTE.armor);
    this.hp -= dmg;
    this.poise -= h.heavy ? dmg * 1.4 : dmg * 0.6;
    if (h.dir) { this.vel.x += h.dir.x * (h.heavy ? 3 : 1.5); this.vel.z += h.dir.z * (h.heavy ? 3 : 1.5); }
    if (this.state === 'buried') this.enter('alert');
    if (this.hp <= 0) { this.enter('dead'); return { killed: true }; }
    if (this.poise <= 0) { this.poise = BRUTE.poise; this.stagger(1.2); }
    return {};
  }

  _canSee(p) {
    const dx = p.x - this.pos.x, dz = p.z - this.pos.z;
    const d = Math.hypot(dx, dz);
    const light = G.lightLevel();
    return d < BRUTE.sight * (0.4 + light) && Math.abs(G.player.feet.y - this.floorY) < 2.5;
  }

  update(dt) {
    this.t += dt;
    this.flash = Math.max(0, this.flash - dt);
    const player = G.player.feet;
    const dx = player.x - this.pos.x, dz = player.z - this.pos.z;
    const dist = Math.hypot(dx, dz);
    const toPlayer = Math.atan2(dx, dz);
    const sameLevel = Math.abs(player.y - this.floorY) < 0.9;
    // Far away: sleep (skill: skip updates beyond 35 m).
    if (dist > 35) return;

    // Perception at 5 Hz.
    this.perceiveT -= dt;
    let perceived = false;
    if (this.perceiveT <= 0) {
      this.perceiveT = 0.2;
      const loud = !G.player.crouched && G.player.moveAmount > 0.4 && dist < BRUTE.hearing;
      perceived = loud || this._canSee(player);
    }

    switch (this.state) {
      case 'buried':
        if (perceived) this.enter('alert');
        break;
      case 'alert':
        this.yaw = turnToward(this.yaw, toPlayer, BRUTE.turnRate, dt);
        if (this.t > 0.8) this.enter('chase');
        break;
      case 'chase': {
        if (dist > 18) { this.enter('buried'); break; }
        if (dist < BRUTE.engage + 0.3 && sameLevel) { this.enter('strafe'); break; }
        this._move(steer(this.pos, this.floorY + 0.3, toPlayer), BRUTE.speed, dt, toPlayer);
        this._unstick(dt, dist, sameLevel);
        break;
      }
      case 'strafe': {
        if (dist > BRUTE.engage + 1.5) { this.enter('chase'); break; }
        if (attackTokens.request(this) && this.t > 0.6) { this.enter('attack'); this.phase = 'windup'; this.attackHit = false; G.audio.growl(this._p3(), 1.0); break; }
        // Circle the player, keeping spacing; flip direction now and then.
        if (Math.random() < dt * 0.3) this.strafeDir *= -1;
        const around = toPlayer + this.strafeDir * Math.PI / 2;
        const spacing = (dist - BRUTE.engage) * 1.5;
        this._move(steer(this.pos, this.floorY + 0.3, around), BRUTE.strafeSpeed, dt, toPlayer, spacing);
        this._unstick(dt, dist, sameLevel);
        break;
      }
      case 'attack': {
        this.yaw = turnToward(this.yaw, toPlayer, this.phase === 'windup' ? 2.2 : 0.3, dt);
        if (this.phase === 'windup' && this.t >= BRUTE.windup) { this.phase = 'active'; this.t = 0; this.vel.x += Math.sin(this.yaw) * 5; this.vel.z += Math.cos(this.yaw) * 5; }
        else if (this.phase === 'active') {
          if (!this.attackHit && dist < BRUTE.reach && sameLevel) {
            const facing = Math.cos(toPlayer - this.yaw);
            if (facing > 0.5) {
              this.attackHit = true;
              G.audio.bite();
              G.hurtPlayer({ amount: BRUTE.damage, source: 'burrower', melee: true, from: this.pos, attacker: this });
            }
          }
          if (this.t >= BRUTE.active) { this.phase = 'recover'; this.t = 0; }
        } else if (this.phase === 'recover' && this.t >= BRUTE.recover) this.enter('strafe');
        this._move(this.yaw, 0, dt, toPlayer);
        break;
      }
      case 'stagger':
        this._move(this.yaw, 0, dt, toPlayer);
        if (this.t >= (this.staggerTime || 1.2)) this.enter('strafe');
        break;
      case 'spit':
        this.yaw = turnToward(this.yaw, toPlayer, 3, dt);
        if (this.t > 0.5 && !this.spat) { this.spat = true; this._spit(); }
        if (this.t > 1.4) { this.spat = false; this.unreachT = 0; this.enter('chase'); }
        break;
      case 'dead':
        break;
    }
    this._place(dt);
  }

  _unstick(dt, dist, sameLevel) {
    // Can't reach you (you're up on crates): after 2.5 s, spit instead of grinding into walls.
    if (!sameLevel && dist < 6) this.unreachT += dt; else this.unreachT = Math.max(0, this.unreachT - dt);
    if (this.unreachT > 2.5) this.enter('spit');
  }

  _spit() {
    G.audio.growl(this._p3(), 1.4);
    const p = G.player.feet;
    const dist = Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
    const from = new THREE.Vector3(this.pos.x, this.floorY + 0.6, this.pos.z);
    // Arcing glob, mostly accurate at short range; fx sparks along its path.
    const steps = 8;
    for (let i = 1; i <= steps; i++) {
      const k = i / steps;
      setTimeout(() => {
        const pt = new THREE.Vector3(from.x + (p.x - from.x) * k, from.y + (p.y + 1 - from.y) * k + Math.sin(k * Math.PI) * 0.8, from.z + (p.z - from.z) * k);
        G.combat.fx.burst(pt, 'slag', 3);
        if (i === steps && dist < 7 && Math.random() < 0.7) G.hurtPlayer({ amount: 9, source: 'fire', unarmored: false });
      }, i * 45);
    }
  }

  _move(heading, speed, dt, face, spacing = 0) {
    separation(this, G.burrowers || [], 1.6, _sep);
    let vx = Math.sin(heading) * speed + _sep.x, vz = Math.cos(heading) * speed + _sep.z;
    if (spacing) { vx += Math.sin(face) * spacing; vz += Math.cos(face) * spacing; }
    this.vel.x += (vx - this.vel.x) * Math.min(1, dt * 5);
    this.vel.z += (vz - this.vel.z) * Math.min(1, dt * 5);
    const solids = G.physics.solidsFor(null, GROUP.WORLD | GROUP.PROP);
    const col = this.collider;
    const prevMax = col.max.y; col.max.y = col.min.y; // don't collide with ourselves
    sweepAxis(this.pos, _half, 0, this.vel.x * dt, solids);
    sweepAxis(this.pos, _half, 2, this.vel.z * dt, solids);
    col.max.y = prevMax;
    if (this.state !== 'attack' || this.phase !== 'windup') this.yaw = turnToward(this.yaw, speed > 0.2 ? heading : face, BRUTE.turnRate, dt);
  }

  _place(dt) {
    const m = this.mesh;
    const buried = this.state === 'buried';
    const dead = this.state === 'dead';
    const rear = this.state === 'attack' && this.phase === 'windup' ? Math.min(1, this.t / BRUTE.windup) : 0;
    const targetY = buried ? -0.25 : dead ? -0.1 : 0;
    m.root.position.x = this.pos.x;
    m.root.position.z = this.pos.z;
    m.root.position.y += (this.floorY + targetY - m.root.position.y) * Math.min(1, dt * 4);
    m.root.rotation.y = this.yaw;
    const t = performance.now() / 1000;
    const moving = Math.hypot(this.vel.x, this.vel.z);
    m.segs.forEach((s, i) => {
      s.position.x = Math.sin(t * 6 - i * 0.9) * 0.08 * Math.min(1, moving);
      s.position.y = 0.25 + (i === 0 ? rear * 0.55 : i === 1 ? rear * 0.25 : 0) - (dead ? 0.1 : 0);
      s.rotation.x = i === 0 ? -rear * 0.9 : 0;
      if (dead) s.rotation.z = Math.min(1.4, (s.rotation.z || 0) + (dt || 0) * 2);
    });
    m.mands.forEach((md, i) => (md.rotation.z = (i ? -1 : 1) * (0.5 + (this.state === 'attack' && this.phase === 'active' ? -0.5 : rear * 0.4 + Math.sin(t * 9) * 0.05))));
    // Glow: flares on windup, white flash when hit, cools in death.
    const base = dead ? Math.max(0, 1.4 - this.t * 0.5) : buried ? 1.0 : 1.4;
    m.glow.emissiveIntensity = base + rear * 2.5 + (this.flash > 0 ? 3 : 0);
    const c = this.collider;
    if (!dead) {
      c.min.x = this.pos.x - 0.42; c.max.x = this.pos.x + 0.42;
      c.min.y = this.floorY; c.max.y = this.floorY + (buried ? 0.2 : 0.7);
      c.min.z = this.pos.z - 0.42; c.max.z = this.pos.z + 0.42;
    }
  }
}

export function spawnBurrowers(list) {
  G.burrowers = list.map(([x, z, y], i) => new Burrower(x, z, y, i));
  G.updaters.push((dt) => { for (const b of G.burrowers) b.update(dt); });
  return G.burrowers;
}
