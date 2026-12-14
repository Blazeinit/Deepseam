// Deepseam — Captain Garrick: perception, alert states, crossbow, dialogue, flight.
//
// Perception (quests-journal-npcs skill + the brief):
//   * Vision cone and range come from getGarrickPerception() (questState.js): wide when
//     your torch is lit or you stand by his brazier; brazier out + torch out = -75%.
//   * What he can actually see is scaled by your real light level (lighting.js) and
//     blocked by colliders between his eyes and you (crates hide you).
//   * Footsteps carry: walking (not crouched) inside his hearing range draws his eye.
//   * Awareness fills while he sees you; states go Unaware -> Suspicious -> Spotted.
// Spotted (not hostile): he halts you and talks (seenByGarrick). Hostile: he shoots.
// Brazier out: he panics and looses bolts at shadows. Spike call-out: he flees into the
// booth closet and bolts the door.

import * as THREE from 'three';
import { G } from '../game.js';
import { buildFigure } from '../figure.js';
import { getGarrickPerception } from '../data/questState.js';
import { makeBox, GROUP, sweepAxis } from '../physics.js';
import { mitigate } from '../combat/melee.js';
import { makeSword } from '../swords.js';
import { NpcLipSync } from '../lipSync.js';

const GP = 18;
const POST = { x: 5.6, z: -70.2 };
const STAIRS = { x: 1.5, z: -58 };
const CLOSET = { x: -2.7, z: -69.8 };
const DOOR = { x: -2.7, z: -67.4 };

/** Segment-vs-AABB test (slab method). */
function segmentHitsBox(a, b, box) {
  let t0 = 0, t1 = 1;
  for (const k of ['x', 'y', 'z']) {
    const d = b[k] - a[k];
    if (Math.abs(d) < 1e-9) { if (a[k] < box.min[k] || a[k] > box.max[k]) return false; continue; }
    let ta = (box.min[k] - a[k]) / d, tb = (box.max[k] - a[k]) / d;
    if (ta > tb) [ta, tb] = [tb, ta];
    t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
    if (t0 > t1) return false;
  }
  return t1 > 0.02 && t0 < 0.98;
}

export class Garrick {
  constructor(brazier) {
    this.brazier = brazier;
    const fig = buildFigure({
      skin: 0xa77860, shirt: 0x2c3442, vest: 0x1d2330, trousers: 0x2a2a2c, boots: 0x1a1410,
      hair: 0x3a3028, beard: true, cap: false, bulk: 1.12, height: 1.02, kit: 'watchCaptain', cloak: 0x2a3550,
    });
    this.fig = fig;
    this.lip = new NpcLipSync(fig.head, { jaw: fig.jaw });
    this.root = fig.root;
    // Crossbow, held across the body.
    const xb = new THREE.Group();
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.7), new THREE.MeshStandardMaterial({ color: 0x3a2616, roughness: 0.7 }));
    const prod = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.02, 6, 16, Math.PI), new THREE.MeshStandardMaterial({ color: 0x4a4a4c, metalness: 0.8, roughness: 0.35 }));
    prod.position.z = 0.32;
    prod.rotation.x = Math.PI / 2;
    prod.rotation.z = Math.PI;
    const string = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.005, 0.005), new THREE.MeshBasicMaterial({ color: 0xbbbbbb }));
    string.position.z = 0.18;
    xb.add(stock, prod, string);
    xb.position.set(0.05, 0.25, 0.3);
    fig.chest.add(xb);
    this.crossbow = xb;
    for (const arm of fig.arms) { arm.shoulder.rotation.set(-0.9, 0, 0); arm.elbow.rotation.set(-0.7, 0, 0); }
    this.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    const hitbox = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.8, 0.8), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    hitbox.position.y = 0.9;
    this.root.add(hitbox);
    this.root.userData.interact = { kind: 'npc', id: 'garrick' };
    G.npcs.group.add(this.root);

    this.pos = { x: POST.x, z: POST.z };
    this.yaw = Math.atan2(STAIRS.x - POST.x, STAIRS.z - POST.z);
    this.collider = G.physics.addStatic(makeBox(0, 0, 0, 0, 0, 0, 'npc', GROUP.ENTITY));
    this._place();
    this.state = 'guard';
    this.awareness = 0;
    this.lastKnown = null;
    this.boltT = 1.5;
    this.barkT = 0;
    this.talkCooldown = 0;
    this.warned = false;
    this.t = 0;
    this.bolts = [];
    // Melee kit (guard archetype): a saber for when you close the distance.
    this.hp = 90;
    this.armor = 6;
    this.flash = 0;
    this.melee = null;          // { phase, t, hit }
    this.guardT = 0;
    const saber = makeSword('saber');
    saber.position.set(0, -0.06, 0.06);
    saber.rotation.x = Math.PI / 2;
    saber.visible = false;
    fig.arms[1].hand.add(saber);
    this.saber = saber;
    G.combat.addTarget({
      alive: () => this.state !== 'dead' && this.state !== 'hidden' && this.state !== 'fleeing',
      box: (out) => { out.min.x = this.pos.x - 0.4; out.max.x = this.pos.x + 0.4; out.min.y = GP; out.max.y = GP + 1.85; out.min.z = this.pos.z - 0.4; out.max.z = this.pos.z + 0.4; },
      aware: () => this.awareness > 0.4 || this.state === 'hostile',
      engaged: () => this.state === 'hostile',
      onHit: (h) => this.onHit(h),
      blood: 'blood', name: 'Captain Garrick',
      hpRatio: () => this.hp / 90,
      headPos: (out) => out.set(this.pos.x, GP + 2.1, this.pos.z),
    });
    this.stuck = [];
    this.boltGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.45, 4).rotateX(Math.PI / 2);
    this.boltMat = new THREE.MeshStandardMaterial({ color: 0x5a4a3a, roughness: 0.6 });

    G.hitGarrick = (p) => {
      if (this.state === 'hidden') return false;
      const hit = Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < 0.6 && p.y > GP && p.y < GP + 2;
      if (hit) { this.becomeHostile('You set fire to the captain of the watch.'); }
      return hit;
    };
    G.noise = (pos, radius) => this.hearNoise(pos, radius);
    G.guardNear = () => this.state !== 'hidden' && this.awareness < 0.4 && this._playerInRoom() && this._distToPlayer() < 10;
    G.quest.on((type, p) => {
      if (type === 'event' && p.name === 'garrickFlees') this.flee();
      if (type === 'event' && p.name === 'garrickHostile') this.becomeHostile();
    });
    G.onRespawn = () => { this.awareness = 0; this.lastKnown = null; this.boltT = 3; if (this.state === 'confront' || this.state === 'suspicious') this.state = 'guard'; };
    G.updaters.push((dt) => this.update(dt));
  }

  _place() {
    this.root.position.set(this.pos.x, GP, this.pos.z);
    this.root.rotation.y = this.yaw;
    const c = this.collider;
    c.min.x = this.pos.x - 0.35; c.max.x = this.pos.x + 0.35;
    c.min.y = GP; c.max.y = GP + 1.85;
    c.min.z = this.pos.z - 0.35; c.max.z = this.pos.z + 0.35;
  }

  _playerInRoom() { return G.rooms.current && (G.rooms.current.id === 'guard_post' || G.rooms.current.id === 'stairwell' && G.player.feet.y > 16); }
  _distToPlayer() { return Math.hypot(G.player.feet.x - this.pos.x, G.player.feet.z - this.pos.z); }

  _lineOfSight(eye, target) {
    for (const s of G.physics.statics) {
      if (s === this.collider || s.max.y < GP - 0.5 || s.min.z > -56) continue;
      if (segmentHitsBox(eye, target, s)) return false;
    }
    for (const b of G.physics.bodies) if (segmentHitsBox(eye, target, b.box)) return false;
    return true;
  }

  hearNoise(pos, radius) {
    if (this.state === 'hidden' || this.state === 'fleeing') return;
    if (Math.hypot(pos.x - this.pos.x, pos.z - this.pos.z) > radius) return;
    this.lastKnown = { x: pos.x, z: pos.z };
    this.awareness = Math.min(1, this.awareness + 0.45);
    if (this.state === 'guard') this.state = 'suspicious';
    this._bark('"Who\'s there?!"');
  }

  becomeHostile(msg) {
    if (this.state === 'hidden' || this.state === 'fleeing') return;
    G.quest.setFlag('garrickHostile', true);
    G.quest.setFlag('seenByGarrick', true);
    this.state = 'hostile';
    this.boltT = Math.min(this.boltT, 1.0);
    if (msg) G.toast(msg, 'warn', 3000);
    G.audio.alertSting();
  }

  onHit(h) {
    if (this.state === 'dead') return {};
    // Guard: if he saw the swing coming from the front, his saber takes it.
    const toP = Math.atan2(G.player.feet.x - this.pos.x, G.player.feet.z - this.pos.z);
    const facing = Math.cos(toP - this.yaw) > 0.5;
    if (this.guardT > 0 && facing && !h.heavy && !h.sneak) return { blocked: true };
    this.flash = 0.08;
    this.hp -= mitigate(h.dmg, this.armor);
    if (this.state !== 'hostile') this.becomeHostile('You drew steel on the captain of the watch.');
    this.melee = null;
    if (this.hp <= 0) { this.die(); return { killed: true }; }
    if (h.heavy) this.stagger(0.8);
    return {};
  }

  stagger(time = 0.9) { this.staggerT = time; this.melee = null; this.guardT = 0; }

  die() {
    this.state = 'dead';
    G.quest.setFlag('garrickKilled', true);
    G.hud.setDetection(0, 'dead');
    this.collider.max.y = this.collider.min.y;
    this.deadT = 0;
    // His key falls where he does.
    if (!G.quest.hasItem('gate_key')) G.props.spawnItem('gate_key', this.pos.x + 0.4, GP + 0.1, this.pos.z + 0.3);
    G.audio.thud({ x: this.pos.x, y: GP + 0.5, z: this.pos.z });
    G.toast('Captain Garrick falls. Something iron clatters from his belt.', 'warn', 4000);
  }

  /** Saber fight at close range: telegraphed overhead (0.5 s), active 0.12 s, recovery 0.7 s. */
  _updateMelee(dt, dist) {
    if (this.staggerT > 0) { this.staggerT -= dt; return true; }
    this.guardT -= dt;
    const pm = G.combat;
    // Shield/guard archetype: raises his blade against a frontal windup.
    if (!this.melee && pm && pm.state === 'windup' && dist < 3 && this.guardT <= 0 && Math.random() < dt * 4) this.guardT = 0.7;
    if (!this.melee && dist < 2.6) { this.melee = { phase: 'windup', t: 0, hit: false }; G.audio.alertSting(); }
    if (!this.melee) return false;
    const m = this.melee;
    m.t += dt;
    if (m.phase === 'windup' && m.t >= 0.5) { m.phase = 'active'; m.t = 0; G.audio.swing(1.1, 0.6); }
    else if (m.phase === 'active') {
      const p = G.player.feet;
      const facing = Math.cos(Math.atan2(p.x - this.pos.x, p.z - this.pos.z) - this.yaw) > 0.4;
      if (!m.hit && dist < 2.5 && facing) { m.hit = true; G.hurtPlayer({ amount: 15, source: 'bolt', melee: true, from: this.pos, attacker: this }); }
      if (m.t >= 0.12) { m.phase = 'recover'; m.t = 0; }
    } else if (m.phase === 'recover' && m.t >= 0.7) this.melee = null;
    // Pose: raise the saber overhead during windup.
    const arm = this.fig.arms[1];
    const up = m.phase === 'windup' ? Math.min(1, m.t / 0.5) : m.phase === 'active' ? 1 - m.t / 0.12 : 0;
    arm.shoulder.rotation.x = -0.9 - up * 1.6;
    return true;
  }

  /** Loading a save: put him in the state he was saved in. */
  restore(state) {
    if (state === 'dead' && this.state !== 'dead') {
      this.state = 'dead';
      this.collider.max.y = this.collider.min.y;
      this.deadT = 10;
      this.root.rotation.x = -Math.PI / 2;
      this.root.position.y = GP + 0.25;
      G.hud.setDetection(0, 'dead');
    } else if ((state === 'hidden' || state === 'fleeing') && this.state !== 'hidden') {
      this.state = 'hidden';
      this.pos.x = CLOSET.x; this.pos.z = CLOSET.z;
      this.root.visible = false;
      this.collider.max.y = this.collider.min.y;
      if (G.boothDoor) G.boothDoor.rotation.y = 0;
      G.physics.addStatic(makeBox(-3.2, GP, -68.25, -2.2, GP + 2.3, -68.0));
      G.hud.setDetection(0, 'hidden');
      this._place();
    } else if (state === 'hostile') {
      this.state = 'hostile';
    }
  }

  flee() {
    this.state = 'fleeing';
    this.awareness = 0;
  }

  _bark(text) {
    if (this.barkT > 0) return;
    this.barkT = 6;
    G.toast(`Garrick: ${text}`, 'warn', 2600);
    // Voiced from the same Kokoro set as his dialogue (data/barks.js GARRICK_BARKS).
    if (G.voice) G.voice.say('garrick', text.replace(/^"|"$/g, ''), { dist: this.root.position.distanceTo(G.player.feet) * 0.5, maxRange: 30, lip: this.lip, pos: this.root.position });
  }

  update(dt) {
    this.lip.update(dt);
    this.t += dt;
    this.barkT -= dt;
    this.talkCooldown -= dt;
    this._updateBolts(dt);
    const f = this.fig;
    f.chest.scale.y = 1 + Math.sin(this.t * 1.8) * 0.012;

    if (this.state === 'hidden') return;
    if (this.state === 'fleeing') return this._updateFlee(dt);
    if (this.state === 'dead') {
      this.deadT += dt;
      this.root.rotation.x = -Math.min(Math.PI / 2, this.deadT * 3);
      this.root.position.y = GP + Math.min(0.25, this.deadT * 0.6);
      return;
    }
    this.flash = Math.max(0, this.flash - dt);
    this.saber.visible = this.state === 'hostile' && this._distToPlayer() < 4.5;

    const player = G.player.feet;
    const inRoom = this._playerInRoom();
    const perc = getGarrickPerception({ playerNearBrazier: this.brazier.lit && Math.hypot(player.x - this.brazier.pos.x, player.z - this.brazier.pos.z) < 3 });
    const panicked = !this.brazier.lit;

    // --- perceive ----------------------------------------------------------------
    let sees = false;
    const dist = this._distToPlayer();
    if (inRoom) {
      const dx = player.x - this.pos.x, dz = player.z - this.pos.z;
      let rel = Math.atan2(dx, dz) - this.yaw;
      rel = Math.abs(Math.atan2(Math.sin(rel), Math.cos(rel)));
      const lightK = Math.min(1, 0.3 + G.lightLevel() * 2.4) * (G.player.crouched ? 0.7 : 1);
      const range = perc.visionRange * lightK;
      if (dist < range && rel < (perc.visionConeDeg * Math.PI) / 360) {
        const eye = { x: this.pos.x, y: GP + 1.6, z: this.pos.z };
        const chest = { x: player.x, y: player.y + (G.player.crouched ? 0.7 : 1.2), z: player.z };
        sees = this._lineOfSight(eye, chest);
      }
      const heard = !G.player.crouched && G.player.moveAmount > 0.35 && dist < perc.hearingRange;
      if (sees) {
        this.awareness = Math.min(1, this.awareness + dt * (0.5 + 1.4 * (1 - dist / Math.max(1, range))));
        this.lastKnown = { x: player.x, z: player.z };
      } else if (heard) {
        this.awareness = Math.min(0.75, this.awareness + dt * 0.45);
        this.lastKnown = { x: player.x, z: player.z };
      } else this.awareness = Math.max(0, this.awareness - dt * (this.state === 'hostile' ? 0.06 : 0.12));
    } else this.awareness = Math.max(0, this.awareness - dt * 0.2);
    G.hud.setDetection(inRoom ? this.awareness : 0, this.state);

    // --- decide -------------------------------------------------------------------
    if (this.state === 'hostile' && dist < 3.4 && this._updateMelee(dt, dist)) {
      this._aimAt(player, dt, 3);
    } else if (this.state === 'hostile') {
      if (sees) this._aimAt(player, dt, 4);
      else if (this.lastKnown) this._aimAt(this.lastKnown, dt, 2);
      this.boltT -= dt;
      if (this.boltT <= 0 && (sees || (panicked && this.lastKnown))) { this.boltT = panicked ? 2.6 : 1.9; this._shoot(sees, perc.accuracy); }
    } else {
      if (this.awareness >= 1 && inRoom) this._spotted(dist);
      else if (this.awareness > 0.35) {
        if (this.state === 'guard') { this.state = 'suspicious'; this._bark(panicked ? '"Show yourself — I can hear you breathing!"' : '"Who goes there?"'); }
        if (this.lastKnown) this._aimAt(this.lastKnown, dt, 2.2);
      } else {
        if (this.state === 'suspicious' && this.awareness < 0.1) this.state = 'guard';
        if (this.state === 'guard') this._aimAt(STAIRS, dt, 1, Math.sin(this.t * 0.35) * 0.6);
      }
      // Panicked in the dark, he shoots at shadows.
      if (panicked && this.state !== 'confront' && this.awareness > 0.3) {
        this.boltT -= dt;
        if (this.boltT <= 0) { this.boltT = 3.2; this._shoot(false, perc.accuracy * 0.5); this._bark('"I SEE YOU!"'); }
      }
      // Walking up to the gate under his eyes is the last straw.
      if (this.state === 'confront' && sees && Math.hypot(player.x - 4, player.z + 74.5) < 2.4 && G.mode() === 'play') {
        if (!this.warned) { this.warned = true; this._bark('"Step away from that gate. Last warning."'); this.boltT = 2.5; }
        else { this.boltT -= dt; if (this.boltT <= 0) this.becomeHostile(); }
      }
    }
    // Crossbow raises when alarmed.
    const alarm = this.state === 'hostile' ? 1 : this.state === 'suspicious' || this.state === 'confront' ? 0.5 : 0;
    for (const arm of f.arms) arm.shoulder.rotation.x += ((-0.9 - alarm * 0.55) - arm.shoulder.rotation.x) * Math.min(1, dt * 5);
    this._place();
  }

  _spotted(dist) {
    G.quest.setFlag('seenByGarrick', true);
    if (this.state !== 'confront') {
      this.state = 'confront';
      G.audio.alertSting();
      this.barkT = 0;
      this._bark('"HALT! Stay right where you are!"');
    }
    if (dist < 14 && this.talkCooldown <= 0 && G.mode() === 'play') {
      this.talkCooldown = 45;
      G.openDialogue('garrick');
    }
  }

  _aimAt(target, dt, rate = 3, offset = 0) {
    const desired = Math.atan2(target.x - this.pos.x, target.z - this.pos.z) + offset;
    let d = desired - this.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.yaw += d * Math.min(1, dt * rate);
  }

  _shoot(aimedAtPlayer, accuracy) {
    const from = new THREE.Vector3(this.pos.x + Math.sin(this.yaw) * 0.6, GP + 1.45, this.pos.z + Math.cos(this.yaw) * 0.6);
    const p = G.player.feet;
    const hit = aimedAtPlayer && Math.random() < accuracy;
    let to;
    if (hit) to = new THREE.Vector3(p.x, p.y + 1.1, p.z);
    else {
      const base = this.lastKnown || { x: from.x + Math.sin(this.yaw) * 8, z: from.z + Math.cos(this.yaw) * 8 };
      to = new THREE.Vector3(base.x + (Math.random() - 0.5) * 3, GP + 0.6 + Math.random() * 1.6, base.z + (Math.random() - 0.5) * 3);
    }
    const dir = to.clone().sub(from).normalize();
    const mesh = new THREE.Mesh(this.boltGeo, this.boltMat);
    mesh.position.copy(from);
    mesh.lookAt(from.clone().add(dir));
    G.scene.add(mesh);
    this.bolts.push({ mesh, pos: { x: from.x, y: from.y, z: from.z }, vel: dir.multiplyScalar(38), hit, life: 1.5, whiz: false });
    G.audio.crossbow(from);
  }

  _updateBolts(dt) {
    const solids = G.physics.solidsFor(null, GROUP.WORLD | GROUP.PROP);
    const p = G.player.feet;
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.life -= dt;
      let stop = null;
      for (let a = 0; a < 3 && !stop; a++) stop = sweepAxis(b.pos, { x: 0.02, y: 0.02, z: 0.02 }, a, b.vel.getComponent(a) * dt, solids);
      b.mesh.position.set(b.pos.x, b.pos.y, b.pos.z);
      const dChest = Math.hypot(b.pos.x - p.x, b.pos.y - (p.y + 1.1), b.pos.z - p.z);
      if (!b.whiz && dChest < 1.6 && !b.hit) { b.whiz = true; G.audio.boltWhiz(); }
      if (b.hit && dChest < 0.6) {
        G.audio.boltHit(b.pos);
        G.player.damage(24, 'bolt');
        G.toast('A crossbow bolt tears into your shoulder!', 'warn', 2000);
        G.scene.remove(b.mesh);
        this.bolts.splice(i, 1);
        continue;
      }
      if (stop || b.life <= 0) {
        G.audio.boltHit(b.pos);
        this.bolts.splice(i, 1);
        this.stuck.push(b.mesh); // leave it quivering in the wall
        if (this.stuck.length > 14) G.scene.remove(this.stuck.shift());
      }
    }
  }

  _updateFlee(dt) {
    // Run for the booth door, then into the closet; the door slams and bolts.
    const target = Math.hypot(this.pos.x - DOOR.x, this.pos.z - DOOR.z) > 0.4 && !this._inDoor ? DOOR : CLOSET;
    if (target === CLOSET) this._inDoor = true;
    const dx = target.x - this.pos.x, dz = target.z - this.pos.z;
    const d = Math.hypot(dx, dz);
    this.yaw = Math.atan2(dx, dz);
    if (d > 0.1) {
      const step = Math.min(d, dt * 3.6);
      this.pos.x += (dx / d) * step;
      this.pos.z += (dz / d) * step;
      this.fig.legs.forEach((leg, i) => (leg.hip.rotation.x = Math.sin(this.t * 10 + i * Math.PI) * 0.6));
    } else if (target === CLOSET) {
      this.state = 'hidden';
      this.root.visible = false;
      this.collider.max.y = this.collider.min.y; // no longer solid
      if (G.boothDoor) { G.boothDoor.rotation.y = 0; G.audio.door(G.boothDoor.position, 'close'); }
      G.physics.addStatic(makeBox(-3.2, GP, -68.25, -2.2, GP + 2.3, -68.0));
      G.hud.setDetection(0, 'hidden');
    }
    this._place();
  }
}
