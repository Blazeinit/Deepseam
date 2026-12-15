// Deepseam — first-person player controller.
// Pointer-lock mouse look, WASD movement, Space jump, Shift crouch/sneak,
// solid box collision against the level and every physics prop.
//
// Controller rules (3d-rpg-physics skill, box edition):
//   * auto step-up for small ledges (<= 0.35 m) and snap-down when walking off them
//   * mantle onto edges within reach while airborne (how you climb crate stacks)
//   * the player box is wide, so standing on crate edges still counts as grounded
//   * props are pushed only deliberately (crouch + walk), with mass-capped speed

import * as THREE from 'three';
import { sweepAxis, overlapsAny, GRAVITY, GROUP } from './physics.js';

const AXES = ['x', 'y', 'z'];
const RADIUS = 0.3;           // half-width of the player box
const STAND_HEIGHT = 1.7;
const CROUCH_HEIGHT = 1.1;
const EYE_OFFSET = 0.12;      // eyes sit this far below the top of the head
const WALK_SPEED = 4.2;
const SNEAK_SPEED = 1.9;
const JUMP_SPEED = 7.2;       // ~1.18 m jump: one crate yes, the 2.6 m ledge no
const BASE_SENS = 0.0022;
const SAFE_FALL_SPEED = 12.5; // dropping off the ledge is safe; higher falls hurt
const MANTLE_REACH = 0.5;     // airborne: pull up onto an edge at most this far above your feet
const STEP_HEIGHT = 0.35;     // grounded: walk straight up lips and small stones
const PUSH_SPEED = 1.3;       // crouch-push speed for a light prop

const ZERO_TRAV = { drop: 0, pitch: 0, roll: 0 };

export class Player {
  constructor(camera) {
    this.camera = camera;
    camera.rotation.order = 'YXZ';
    this.feet = { x: 0, y: 0, z: 0 };
    this.prevFeet = { x: 0, y: 0, z: 0 };   // for render interpolation
    this.vel = { x: 0, y: 0, z: 0 };
    this.yaw = 0;
    this.pitch = 0;
    this.height = STAND_HEIGHT;
    this.eyeHeight = STAND_HEIGHT - EYE_OFFSET;
    this.crouched = false;
    this.grounded = false;
    this.groundBody = null;   // the physics body we're standing on (if any)
    this.maxHp = 100;
    this.maxStamina = 100;
    this.stamina = 100;
    this.kick = 0;           // camera pitch punch (rad), springs back
    this.kickRoll = 0;       // camera roll punch
    this.shake = 0;          // screen shake amplitude (mine settling)
    this.hp = 55;             // you were near the blast — start hurt
    this.moveAmount = 0;
    this.sensitivity = 1;
    this.speedMul = 1;        // encumbrance / carrying a crate
    this.viewBob = true;
    this.bobPhase = 0;
    this.onDamage = null;
    this.onLand = null;       // (fallSpeed) => void
    this.stepDistance = 0;    // metres walked on the ground, for footstep timing
    this.zones = new Set();   // trigger volumes we're inside (flood, firepit...)

    this._center = { x: 0, y: 0, z: 0 };
    this._half = { x: RADIUS, y: STAND_HEIGHT / 2, z: RADIUS };
    // The player's own box, registered with physics so dropped props land on you.
    this.box = { min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 0, z: 0 }, tag: 'player', group: GROUP.PLAYER, body: null, owner: this };
  }

  spawn({ x, y, z, yaw = 0 }) {
    this.feet.x = this.prevFeet.x = x;
    this.feet.y = this.prevFeet.y = y;
    this.feet.z = this.prevFeet.z = z;
    this.vel.x = this.vel.y = this.vel.z = 0;
    this.yaw = yaw; this.pitch = 0;
    this.updateBox();
    this.updateCamera();
  }

  get sneaking() { return this.crouched; }

  /** Mouse look: runs once per rendered frame. */
  look(input) {
    const s = BASE_SENS * this.sensitivity;
    this.yaw -= input.mouseDX * s;
    this.pitch -= input.mouseDY * s;
    const lim = (85 * Math.PI) / 180; // pitch clamp +-85 deg
    this.pitch = Math.max(-lim, Math.min(lim, this.pitch));
  }

  /** Movement + collision: runs at the fixed physics rate. */
  step(dt, input, physics, controlsEnabled) {
    this.prevFeet.x = this.feet.x; this.prevFeet.y = this.feet.y; this.prevFeet.z = this.feet.z;

    // --- intent -------------------------------------------------------------
    let fx = 0, fz = 0;
    if (controlsEnabled && input.analog) {
      fx = input.moveX; fz = input.moveZ; // touch stick: partial tilt walks slower
    } else if (controlsEnabled) {
      if (input.down('KeyW')) fz -= 1;
      if (input.down('KeyS')) fz += 1;
      if (input.down('KeyA')) fx -= 1;
      if (input.down('KeyD')) fx += 1;
    }
    const len = Math.hypot(fx, fz);
    if (len > 1) { fx /= len; fz /= len; }
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const wishX = fx * cos + fz * sin;
    const wishZ = -fx * sin + fz * cos;

    // --- crouch ---------------------------------------------------------------
    const solids = physics.solidsFor(null, GROUP.WORLD | GROUP.PROP | GROUP.ENTITY);
    // Slide (run, then C): a burst of momentum along your heading that decays over 0.65 s.
    // Driven through velocity so walls and props still stop you. (Not Ctrl: with W held,
    // key repeat would send Ctrl+W and close the tab.)
    if (this.slideT > 0) this.slideT = Math.max(0, this.slideT - dt);
    const cDown = controlsEnabled && input.down('KeyC');
    if (cDown && !this._cWas && this.grounded && !this.climbing && !(this.slideT > 0) && !this.crouched &&
        Math.hypot(this.vel.x, this.vel.z) > WALK_SPEED * 0.7 && this.stamina > 10) {
      const v = Math.hypot(this.vel.x, this.vel.z);
      this.slideT = 0.65; this.slideX = this.vel.x / v; this.slideZ = this.vel.z / v;
      this.stamina -= 8;
      if (this.onSlide) this.onSlide();
    }
    this._cWas = cDown;
    const wantCrouch = this.slideT > 0 || (controlsEnabled && (input.down('ShiftLeft') || input.down('ShiftRight')));
    if (wantCrouch && !this.crouched) {
      this.crouched = true;
      this.height = CROUCH_HEIGHT;
    } else if (!wantCrouch && this.crouched) {
      const c = { x: this.feet.x, y: this.feet.y + STAND_HEIGHT / 2, z: this.feet.z };
      if (!overlapsAny(c, { x: RADIUS - 0.01, y: STAND_HEIGHT / 2 - 0.01, z: RADIUS - 0.01 }, solids)) {
        this.crouched = false;
        this.height = STAND_HEIGHT;
      }
    }

    // --- velocity -------------------------------------------------------------
    const speed = (this.crouched ? SNEAK_SPEED : WALK_SPEED) * this.speedMul * (this.wading ? 0.55 : 1);
    const k = Math.min(1, (this.grounded ? 14 : 3.5) * dt);
    if (this.slideT > 0) {
      const s = Math.max(SNEAK_SPEED, 7.5 * (this.slideT / 0.65));
      this.vel.x = this.slideX * s; this.vel.z = this.slideZ * s;
    } else {
      this.vel.x += (wishX * speed - this.vel.x) * k;
      this.vel.z += (wishZ * speed - this.vel.z) * k;
    }

    let jumped = false;
    // Ladders: inside a 'ladder' sensor, W climbs, S descends, nothing = hang on.
    if (this.ladderOff > 0) this.ladderOff -= dt;
    this.climbing = this.zones.has('ladder') && controlsEnabled && !(this.ladderOff > 0);
    if (this.climbing && input.down('Space') && !this.grounded) {
      // Quick dismount: kick back and up off the rungs.
      this.climbing = false;
      this.ladderOff = 0.45;
      this.vel.y = 4.6;
      this.vel.x = Math.sin(this.yaw) * 2.4; this.vel.z = Math.cos(this.yaw) * 2.4;
    }
    if (this.climbing) {
      this.vel.y = fz < 0 ? 2.8 : fz > 0 ? -2.8 : 0;
      if (fz > 0 && this.grounded) this.vel.y = 0;
      this.climbDistance = (this.climbDistance || 0) + Math.abs(this.vel.y) * dt;
    } else {
      if (controlsEnabled && this.grounded && input.down('Space') && this.stamina > 5) {
        this.stamina -= 6;
        this.vel.y = JUMP_SPEED;
        this.grounded = false;
        jumped = true;
      }
      this.vel.y -= GRAVITY * dt;
      if (this.vel.y < -40) this.vel.y = -40;
    }

    // --- collide, one axis at a time -------------------------------------------
    const c = this._center, h = this._half;
    h.y = this.height / 2;
    c.x = this.feet.x; c.y = this.feet.y + h.y; c.z = this.feet.z;
    const fallSpeed = -this.vel.y;
    const wasGrounded = this.grounded;
    this.grounded = false;
    this.groundBody = null;
    for (let axis = 0; axis < 3; axis++) {
      const a = AXES[axis];
      const hit = sweepAxis(c, h, axis, this.vel[a] * dt, solids);
      if (!hit) continue;
      if (axis === 1) {
        if (this.vel.y < 0) {
          this.grounded = true;
          this.groundBody = hit.body;
          if (!wasGrounded && fallSpeed > SAFE_FALL_SPEED) this.damage((fallSpeed - SAFE_FALL_SPEED) * 7, 'fall');
          if (!wasGrounded && fallSpeed > 3 && this.onLand) this.onLand(fallSpeed);
        }
        this.vel.y = 0;
        continue;
      }
      const dir = axis === 0 ? wishX : wishZ;
      const blockedSpeed = this.vel[a];
      this.vel[a] = 0;
      if (!controlsEnabled || Math.abs(dir) < 0.3) continue;
      if (wasGrounded) {
        // Deliberate push: crouch-walk into a prop to slide it along.
        if (hit.body && this.crouched) {
          hit.body.wake();
          hit.body.vel[a] = Math.sign(dir) * PUSH_SPEED * Math.min(1, 6 / hit.body.mass);
        } else if (this._tryRise(c, h, a, dir, hit, solids, STEP_HEIGHT)) {
          this.vel[a] = blockedSpeed; // keep walking over the lip
        }
      } else {
        const before = c.y;
        if (this._tryRise(c, h, a, dir, hit, solids, MANTLE_REACH) && this.onMantle) this.onMantle(c.y - before);
      }
    }

    // Snap down small drops so walking off a lip doesn't hop.
    if (wasGrounded && !this.grounded && !jumped && this.vel.y <= 0) {
      const y0 = c.y;
      const hit = sweepAxis(c, h, 1, -STEP_HEIGHT, solids);
      if (hit) { this.grounded = true; this.groundBody = hit.body; this.vel.y = 0; }
      else c.y = y0;
    }

    // The Deeps: cave-field floors, walls and roofs (physics.terrainFor). Box solids above
    // still handle props, ladders and the hand-built rooms.
    if (physics.terrains.length) this._terrain(c, h, physics, wasGrounded, jumped, fallSpeed);

    this.feet.x = c.x; this.feet.y = c.y - h.y; this.feet.z = c.z;
    this.moveAmount = this.grounded ? Math.min(1, Math.hypot(this.vel.x, this.vel.z) / WALK_SPEED) : 0;
    if (this.grounded) this.stepDistance += Math.hypot(this.vel.x, this.vel.z) * dt;
    this.updateBox();
  }

  _terrain(c, h, physics, wasGrounded, jumped, fallSpeed) {
    const T = physics.terrainFor(c.x, c.z, c.y - h.y);
    if (!T) return;
    const px = this.prevFeet.x, pz = this.prevFeet.z;
    const r = RADIUS + 0.06;
    // Walls: slide along them by undoing one axis of the move (or both, in a corner).
    if (T.sdfAt(c.x, c.z) > -r) {
      if (T.sdfAt(px, c.z) <= -r) { c.x = px; this.vel.x = 0; }
      else if (T.sdfAt(c.x, pz) <= -r) { c.z = pz; this.vel.z = 0; }
      else if (T.sdfAt(px, pz) <= -r) { c.x = px; c.z = pz; this.vel.x = 0; this.vel.z = 0; }
    }
    let fl = T.floorAt(c.x, c.z);
    let feet = c.y - h.y;
    // Too steep to walk up (steeper than ~50 degrees and more than a step): treat it as wall.
    const moved = Math.hypot(c.x - px, c.z - pz);
    if (fl - feet > STEP_HEIGHT * 0.5 && fl - T.floorAt(px, pz) > moved * 1.2 + 0.02) {
      c.x = px; c.z = pz; this.vel.x = 0; this.vel.z = 0;
      fl = T.floorAt(c.x, c.z);
    }
    if (feet <= fl + 0.002) {
      if (this.vel.y <= 0) {
        if (!wasGrounded && fallSpeed > SAFE_FALL_SPEED) this.damage((fallSpeed - SAFE_FALL_SPEED) * 7, 'fall');
        if (!wasGrounded && fallSpeed > 3 && this.onLand) this.onLand(fallSpeed);
        this.vel.y = 0;
        this.grounded = true;
        this.groundBody = null;
      }
      c.y = fl + h.y;
    } else if (wasGrounded && !jumped && this.vel.y <= 0 && !this.grounded && feet - fl < 0.6) {
      c.y = fl + h.y; this.vel.y = 0; this.grounded = true; this.groundBody = null; // walk downhill
    }
    feet = c.y - h.y;
    const cl = T.ceilAt(c.x, c.z) - 0.08;
    if (c.y + h.y > cl && cl - feet > 1.0) { c.y = cl - h.y; if (this.vel.y > 0) this.vel.y = 0; }
  }

  /** Step-up (grounded) or mantle (airborne) onto `hit` if its top is within `reach`. */
  _tryRise(c, h, a, dir, hit, solids, reach) {
    const feetY = c.y - h.y;
    const top = hit.max.y;
    if (top <= feetY || top - feetY > reach) return false;
    const test = { x: c.x, y: top + h.y + 0.003, z: c.z };
    test[a] += Math.sign(dir) * 0.06;
    const slim = { x: h.x - 0.01, y: h.y - 0.01, z: h.z - 0.01 };
    if (overlapsAny(test, slim, solids)) return false;
    c.y = top + h.y + 0.003;
    if (this.vel.y < 0) this.vel.y = 0;
    // Standing on what we just stepped onto. Without this, a rise frame has no downward sweep to
    // register ground, and over cave terrain _terrain() "walks you downhill" back under the step:
    // every bridge and stair over the Deeps became a wall.
    if (reach === STEP_HEIGHT) { this.grounded = true; this.groundBody = hit.body || null; }
    return true;
  }

  updateBox() {
    const b = this.box, f = this.feet;
    b.min.x = f.x - RADIUS; b.min.y = f.y; b.min.z = f.z - RADIUS;
    b.max.x = f.x + RADIUS; b.max.y = f.y + this.height; b.max.z = f.z + RADIUS;
  }

  /** Per-frame camera placement: interpolated feet, smoothed crouch, optional view bob. */
  updateCamera(dt = 1, alpha = 1) {
    const targetEye = this.height - EYE_OFFSET;
    this.eyeHeight += (targetEye - this.eyeHeight) * Math.min(1, dt * 12);
    const p = this.prevFeet, f = this.feet;
    const x = p.x + (f.x - p.x) * alpha, y = p.y + (f.y - p.y) * alpha, z = p.z + (f.z - p.z) * alpha;
    this.bobPhase += dt * (this.crouched ? 6 : 9) * this.moveAmount;
    const bob = this.viewBob ? Math.sin(this.bobPhase) * 0.022 * this.moveAmount : 0;
    // Combat punch (spring back, frame-rate independent) and settling-mine shake.
    const decay = 1 - Math.exp(-14 * dt);
    this.kick -= this.kick * decay;
    this.kickRoll -= this.kickRoll * decay;
    this.shake = Math.max(0, this.shake - dt * 0.6);
    const sh = this.shake * (this.reduceMotion ? 0.25 : 1);
    const t = performance.now() / 1000;
    const sx = sh * Math.sin(t * 37) * 0.04, sy = sh * Math.sin(t * 29 + 1.3) * 0.04;
    const tr = this.trav || ZERO_TRAV;
    this.camera.position.set(x + sx, y + this.eyeHeight + bob + sy + tr.drop, z);
    this.camera.rotation.set(this.pitch + this.kick + sy * 0.3 + tr.pitch, this.yaw + sx * 0.3, this.kickRoll + tr.roll);
  }

  forward(out = new THREE.Vector3()) {
    return this.camera.getWorldDirection(out);
  }

  damage(amount, source = 'hurt') {
    if (amount <= 0 || this.hp <= 0) return;
    this.hp = Math.max(0, this.hp - amount);
    if (this.onDamage) this.onDamage(amount, source);
  }

  heal(amount) {
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }
}
