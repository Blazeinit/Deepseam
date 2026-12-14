// Deepseam — Skitterers: blind, heat-sensing cave beetles of the Flooded Tunnel.
//
// Behaviour follows the lore (Scratched Slate, Bram):
//   * a light seen from afar (your lit torch at 6–22 m) draws them in: SEEK
//   * open flame up close (torch within ~2.8 m, the firepit, burning fires) scatters them: FLEE
//   * in the dark they wander; walk into one (or let it find you) and it BITES
//   * crouching still in the dark makes you hard to notice
//   * Spark kills them; Shove throws them back, stunned
// Dead beetles curl up and are replaced from the drains after a while.

import * as THREE from 'three';
import { G } from '../game.js';
import { sweepAxis, GROUP } from '../physics.js';
import { FIREPIT_POS } from '../world.js';
import { rng } from '../noise.js';
import { attackTokens } from '../ai/tokens.js';

const AREA = { x0: -9.4, x1: 9.4, z0: -4.8, z1: 8.6 };   // the cavern floor below the ledge
const DRAINS = [[-9.3, -6.5 + 2.2], [9.3, -6.8 + 2.2], [-9.3, 1.2]];
const COUNT = 6;
const HALF = { x: 0.22, y: 0.12, z: 0.22 };

const shellMat = new THREE.MeshStandardMaterial({ color: 0x1c2620, roughness: 0.25, metalness: 0.35, emissive: 0x050a08 });
const legMat = new THREE.MeshStandardMaterial({ color: 0x14100c, roughness: 0.6 });
const paleMat = new THREE.MeshStandardMaterial({ color: 0x9aa89c, roughness: 0.5 });

export function buildBeetle() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const abdomen = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), shellMat);
  abdomen.scale.set(0.9, 0.55, 1.35);
  abdomen.position.set(0, 0.16, -0.06);
  const seam = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.02, 0.5), legMat);
  seam.position.set(0, 0.27, -0.06);
  const thorax = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), shellMat);
  thorax.scale.set(1.1, 0.7, 0.9);
  thorax.position.set(0, 0.15, 0.2);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), paleMat);
  head.position.set(0, 0.13, 0.31);
  body.add(abdomen, seam, thorax, head);
  for (const s of [-1, 1]) {
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.28, 4), legMat);
    ant.position.set(s * 0.04, 0.2, 0.43);
    ant.rotation.set(1.1, 0, -s * 0.5);
    body.add(ant);
    const mand = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.07, 5), paleMat);
    mand.position.set(s * 0.03, 0.1, 0.37);
    mand.rotation.x = Math.PI / 2;
    body.add(mand);
  }
  const legs = [];
  for (let i = 0; i < 6; i++) {
    const side = i < 3 ? -1 : 1, row = i % 3;
    const hip = new THREE.Group();
    hip.position.set(side * 0.1, 0.14, 0.18 - row * 0.15);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.2, 5), legMat);
    upper.position.set(side * 0.09, 0.02, 0);
    upper.rotation.z = side * 1.1;
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.011, 0.2, 5), legMat);
    lower.position.set(side * 0.2, -0.06, 0);
    lower.rotation.z = -side * 0.4;
    hip.add(upper, lower);
    hip.userData = { side, phase: (row % 2 === 0 ? 0 : Math.PI) + (side > 0 ? Math.PI : 0) };
    body.add(hip);
    legs.push(hip);
  }
  root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { root, body, legs };
}

export class Skitterers {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'enemies';
    G.scene.add(this.group);
    this.rand = rng(4242);
    this.list = [];
    for (let i = 0; i < COUNT; i++) this.list.push(this._spawn(i, true));
    this.biteCooldown = 0;
    this.nearestDist = Infinity;
    // Sword hurtboxes: one per slot (the beetle in a slot is replaced on respawn).
    this.targets = [];
    this.list.forEach((_, i) => this.targets[i] = G.combat.addTarget({
      alive: () => !this.list[i].dead,
      box: (out) => { const b = this.list[i]; out.min.x = b.pos.x - 0.38; out.max.x = b.pos.x + 0.38; out.min.y = 0; out.max.y = 0.5; out.min.z = b.pos.z - 0.38; out.max.z = b.pos.z + 0.38; },
      aware: () => ['seek', 'hunt', 'flee'].includes(this.list[i].state),
      engaged: () => this.list[i].state === 'hunt',
      onHit: (h) => {
        const b = this.list[i];
        b.hp -= h.dmg; b.flash = 0.08;
        if (h.dir) { b.vel.x += h.dir.x * 6; b.vel.z += h.dir.z * 6; }
        b.stun = 0.5;
        if (b.hp <= 0) { this._kill(b); return { killed: true }; }
        this._flee(b, G.player.feet, 1.2);
        return {};
      },
      blood: 'ichor', name: 'Skitterer',
      hpRatio: () => Math.max(0, this.list[i].hp / 12),
      headPos: (out) => out.set(this.list[i].pos.x, 0.7, this.list[i].pos.z),
    }));
    this.respawnTimer = 0;
  }

  _spawn(i, initial = false) {
    const r = this.rand;
    const m = buildBeetle();
    let x, z;
    if (initial) { x = AREA.x0 + r() * (AREA.x1 - AREA.x0); z = AREA.z0 + r() * 6; }
    else { const d = DRAINS[i % DRAINS.length]; x = d[0]; z = d[1]; }
    const b = {
      mesh: m, pos: { x, y: HALF.y, z }, vel: { x: 0, z: 0 }, yaw: r() * 6, state: 'wander',
      target: null, t: r() * 5, stun: 0, fleeT: 0, dead: false, deadT: 0, speed: 1.4 + r() * 0.5, chitterT: r() * 3, hp: 12, flash: 0,
    };
    m.root.position.set(x, 0, z);
    this.group.add(m.root);
    return b;
  }

  /** Is a beetle within `radius` of p? (Spark hit test) */
  hitTest(p, radius) {
    return this.list.some((b) => !b.dead && Math.hypot(b.pos.x - p.x, b.pos.z - p.z) < radius && Math.abs(p.y - 0.2) < 1.2);
  }

  /** Fire at p: beetles inside `radius` die (or, for ambient fires, flee). */
  burnAt(p, radius, ambient = false) {
    for (const b of this.list) {
      if (b.dead) continue;
      const d = Math.hypot(b.pos.x - p.x, b.pos.z - p.z);
      if (d > radius || Math.abs(p.y - 0.2) > 2) continue;
      if (ambient && d > radius * 0.6) { this._flee(b, p, 2); continue; }
      this._kill(b);
    }
  }

  shoveAt(origin, dir, pull) {
    for (const b of this.list) {
      if (b.dead) continue;
      const dx = b.pos.x - origin.x, dz = b.pos.z - origin.z;
      const d = Math.hypot(dx, dz);
      if (d > 7 || (dx * dir.x + dz * dir.z) / d < 0.8) continue;
      const s = pull ? -4 : 7;
      b.vel.x = dir.x * s; b.vel.z = dir.z * s;
      b.stun = 1.4;
    }
  }

  _kill(b) {
    attackTokens.release(b);
    b.dead = true;
    b.deadT = 0;
    G.audio.chitter(b.pos);
    G.audio.crackle(b.pos);
  }

  _flee(b, from, time) {
    b.state = 'flee';
    b.fleeT = time;
    b.target = { x: b.pos.x + (b.pos.x - from.x) * 3, z: b.pos.z + (b.pos.z - from.z) * 3 };
  }

  /** For Sneak XP: is an unaware beetle within `r` of the player? */
  enemyNear(r = 8) { return this.nearestDist < r; }
  /** Any beetle actively coming for you within r metres (resting is refused). */
  threatNear(r = 10) {
    const p = G.player.feet;
    return this.list.some((b) => !b.dead && (b.state === 'seek' || b.state === 'hunt') && Math.hypot(b.pos.x - p.x, b.pos.z - p.z) < r);
  }

  update(dt) {
    const player = G.player.feet;
    const torchLit = G.torch.lit;
    const onFloor = player.y < 1.0 && player.z > AREA.z0 - 1;
    this.nearestDist = Infinity;
    this.biteCooldown -= dt;
    const solids = G.physics.solidsFor(null, GROUP.WORLD | GROUP.ENTITY | GROUP.PROP);

    let alive = 0;
    for (const b of this.list) {
      b.t += dt;
      if (b.dead) { this._animateDead(b, dt); continue; }
      alive++;
      const dx = player.x - b.pos.x, dz = player.z - b.pos.z;
      const dist = Math.hypot(dx, dz);
      if (onFloor) this.nearestDist = Math.min(this.nearestDist, dist);
      const fireD = Math.hypot(b.pos.x - FIREPIT_POS.x, b.pos.z - FIREPIT_POS.z);

      // --- decide -----------------------------------------------------------------
      if (b.stun > 0) b.stun -= dt;
      else if (fireD < 3.4) this._flee(b, FIREPIT_POS, 1.5);
      else if (torchLit && onFloor && dist < 2.8) this._flee(b, player, 2.2);
      else if (b.state === 'flee' && (b.fleeT -= dt) > 0) { /* keep fleeing */ }
      else if (torchLit && dist >= 2.8 && dist < 22) { b.state = 'seek'; b.target = { x: player.x, z: player.z }; }
      else {
        // In the dark: notice you only up close (less when crouched and still).
        const sense = G.player.crouched ? (G.player.moveAmount > 0.1 ? 1.0 : 0.5) : 1.8;
        if (onFloor && dist < sense) { b.state = 'hunt'; b.target = { x: player.x, z: player.z }; }
        else if (b.state !== 'wander' || !b.target || Math.hypot(b.target.x - b.pos.x, b.target.z - b.pos.z) < 0.4) {
          b.state = 'wander';
          b.target = { x: AREA.x0 + this.rand() * (AREA.x1 - AREA.x0), z: AREA.z0 + this.rand() * (AREA.z1 - AREA.z0) };
        }
      }

      // --- move -------------------------------------------------------------------
      let speed = b.state === 'flee' ? 3.2 : b.state === 'seek' ? 2.2 : b.state === 'hunt' ? 1.6 : b.speed * 0.6;
      if (b.stun > 0) speed = 0;
      if (b.target && speed > 0) {
        const tx = b.target.x - b.pos.x, tz = b.target.z - b.pos.z;
        const tl = Math.hypot(tx, tz) || 1;
        // Seekers circle at a respectful distance from the bright light they crave.
        const stopAt = b.state === 'seek' ? 3.2 : 0.35;
        const want = tl > stopAt ? 1 : 0;
        const desired = Math.atan2(tx, tz) + (b.state === 'seek' && tl < 5 ? Math.sin(b.t * 1.7 + b.speed * 9) * 1.1 : 0);
        let d = desired - b.yaw;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        b.yaw += d * Math.min(1, dt * 6);
        b.vel.x += (Math.sin(b.yaw) * speed * want - b.vel.x) * Math.min(1, dt * 5);
        b.vel.z += (Math.cos(b.yaw) * speed * want - b.vel.z) * Math.min(1, dt * 5);
      } else {
        b.vel.x *= Math.exp(-4 * dt); b.vel.z *= Math.exp(-4 * dt);
      }
      const hx = sweepAxis(b.pos, HALF, 0, b.vel.x * dt, solids);
      const hz = sweepAxis(b.pos, HALF, 2, b.vel.z * dt, solids);
      if (hx || hz) { b.target = null; if (b.state === 'flee') b.yaw += Math.PI / 2; }
      b.pos.x = Math.max(AREA.x0, Math.min(AREA.x1, b.pos.x));
      b.pos.z = Math.max(AREA.z0 - 1, Math.min(AREA.z1, b.pos.z));

      // --- bite -------------------------------------------------------------------
      if (onFloor && dist < 0.75 && this.biteCooldown <= 0 && !(torchLit && dist < 2.8) && b.stun <= 0 && attackTokens.request(b)) {
        this.biteCooldown = 1.2;
        G.audio.bite();
        const res = G.hurtPlayer({ amount: 6, source: 'bite', melee: true, from: b.pos, attacker: { stagger: (t) => { b.stun = t; } } });
        if (!res.blocked) G.toast('Something bites your ankle!', 'warn', 1400);
        G.combat.bars.track(this.targets[this.list.indexOf(b)]); // it's a fight now: show its bar
        this._flee(b, player, 0.8);
        attackTokens.release(b);
      }

      // --- animate ----------------------------------------------------------------
      const m = b.mesh;
      m.root.position.set(b.pos.x, 0, b.pos.z);
      m.root.rotation.y = b.yaw;
      const moving = Math.hypot(b.vel.x, b.vel.z);
      const gait = b.t * (8 + moving * 6);
      for (const leg of m.legs) {
        const ph = leg.userData.phase;
        leg.rotation.y = Math.sin(gait + ph) * 0.45 * Math.min(1, moving);
        leg.rotation.z = Math.max(0, Math.sin(gait + ph)) * 0.25 * Math.min(1, moving) * leg.userData.side;
      }
      m.body.position.y = Math.abs(Math.sin(gait * 2)) * 0.012 * Math.min(1, moving);
      b.chitterT -= dt;
      if (b.chitterT <= 0) {
        b.chitterT = b.state === 'seek' || b.state === 'hunt' ? 0.7 + this.rand() : 2 + this.rand() * 4;
        if (dist < 14) G.audio.chitter({ x: b.pos.x, y: 0.2, z: b.pos.z });
      }
    }

    // Replace the dead from the drains, slowly.
    if (alive < COUNT) {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) {
        this.respawnTimer = 35;
        const idx = this.list.findIndex((b) => b.dead && b.deadT > 6);
        if (idx >= 0) { this.group.remove(this.list[idx].mesh.root); this.list[idx] = this._spawn(idx); }
      }
    }
  }

  _animateDead(b, dt) {
    b.deadT += dt;
    const m = b.mesh;
    m.root.rotation.z = Math.min(Math.PI, m.root.rotation.z + dt * 6); // flip over
    m.root.position.y = Math.min(0.25, b.deadT * 0.5);
    for (const leg of m.legs) leg.rotation.z = leg.userData.side * Math.min(1.2, b.deadT * 2);
    if (b.deadT > 1 && !b.charred) {
      b.charred = true;
      m.root.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.multiplyScalar(0.35); } });
    }
  }
}
