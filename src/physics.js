// Deepseam — tiny axis-aligned box physics.
//
// Everything solid is an axis-aligned box (AABB). Static level geometry never
// moves; dynamic bodies (crates, meat) fall, slide, stack, sleep and wake.
// Movement is resolved one axis at a time with a swept test, which keeps stacks
// stable and is inherently continuous (no tunnelling, so no separate CCD).
//
// Architecture follows the 3d-rpg-physics skill, adapted to boxes:
//   * fixed timestep with an accumulator (main.js) + render interpolation
//   * collision groups / masks (WORLD, PLAYER, PROP, ENTITY, HITBOX, TRIGGER)
//   * sensor triggers with enter/exit events (firepit, flood) — never solid
//   * mass, controlled momentum transfer, sleeping bodies that wake on demand

export const GRAVITY = 22;
export const GROUP = {
  WORLD: 0x0001,
  PLAYER: 0x0002,
  PROP: 0x0004,
  ENTITY: 0x0008,
  HITBOX: 0x0010,
  TRIGGER: 0x0020,
};
const AXES = ['x', 'y', 'z'];
const SIDE_EPS = 0.002; // touching faces on the other axes do not block
const PEN_EPS = 0.02;   // already-overlapping boxes are ignored so things can escape
const SLEEP_SPEED = 0.06;
const SLEEP_TIME = 0.5;

/** A static box collider. min/max are plain {x,y,z} objects. */
export function makeBox(minX, minY, minZ, maxX, maxY, maxZ, tag = 'world', group = GROUP.WORLD) {
  return { min: { x: minX, y: minY, z: minZ }, max: { x: maxX, y: maxY, z: maxZ }, tag, group, body: null };
}

/** Build a box from a center and half-extents. */
export function boxFromCenter(cx, cy, cz, hx, hy, hz, tag = 'world', group = GROUP.WORLD) {
  return makeBox(cx - hx, cy - hy, cz - hz, cx + hx, cy + hy, cz + hz, tag, group);
}

function boxesOverlap(a, b) {
  return a.min.x < b.max.x && a.max.x > b.min.x &&
         a.min.y < b.max.y && a.max.y > b.min.y &&
         a.min.z < b.max.z && a.max.z > b.min.z;
}

/**
 * Move a box (center `pos`, half-extents `half`) by `delta` along one axis,
 * stopping at the first solid it would hit. Mutates pos. Returns the solid hit (or null).
 */
export function sweepAxis(pos, half, axisIndex, delta, solids) {
  if (delta === 0) return null;
  const a = AXES[axisIndex];
  const o1 = AXES[(axisIndex + 1) % 3];
  const o2 = AXES[(axisIndex + 2) % 3];
  let allowed = delta;
  let hit = null;

  for (let i = 0; i < solids.length; i++) {
    const s = solids[i];
    if (pos[o1] + half[o1] <= s.min[o1] + SIDE_EPS || pos[o1] - half[o1] >= s.max[o1] - SIDE_EPS) continue;
    if (pos[o2] + half[o2] <= s.min[o2] + SIDE_EPS || pos[o2] - half[o2] >= s.max[o2] - SIDE_EPS) continue;
    if (delta > 0) {
      const gap = s.min[a] - (pos[a] + half[a]);
      if (gap < -PEN_EPS) continue; // behind us, or already overlapping
      const limit = Math.max(0, gap);
      if (limit < allowed) { allowed = limit; hit = s; }
    } else {
      const gap = (pos[a] - half[a]) - s.max[a];
      if (gap < -PEN_EPS) continue;
      const limit = -Math.max(0, gap);
      if (limit > allowed) { allowed = limit; hit = s; }
    }
  }
  pos[a] += allowed;
  return hit;
}

/** True if a box at pos/half overlaps any of the solids. */
export function overlapsAny(pos, half, solids, ignore = null) {
  for (const s of solids) {
    if (s === ignore) continue;
    if (pos.x + half.x <= s.min.x || pos.x - half.x >= s.max.x) continue;
    if (pos.y + half.y <= s.min.y || pos.y - half.y >= s.max.y) continue;
    if (pos.z + half.z <= s.min.z || pos.z - half.z >= s.max.z) continue;
    return true;
  }
  return false;
}

/** A dynamic box body. `pos` is the box center. */
export class Body {
  constructor({ pos, half, mesh = null, mass = 1, friction = 10, bounce = 0, kind = 'body', group = GROUP.PROP,
    mask = GROUP.WORLD | GROUP.PLAYER | GROUP.PROP | GROUP.ENTITY }) {
    this.pos = { x: pos.x, y: pos.y, z: pos.z };
    this.prev = { x: pos.x, y: pos.y, z: pos.z };   // last step, for render interpolation
    this.half = { x: half.x, y: half.y, z: half.z };
    this.vel = { x: 0, y: 0, z: 0 };
    this.mesh = mesh;
    this.mass = mass;
    this.friction = friction;
    this.bounce = bounce;
    this.kind = kind;
    this.group = group;
    this.mask = mask;
    this.grounded = false;
    this.held = false;
    this.holdTarget = null;
    this.stiffness = 14;      // held spring; lower for heavy things so they lag and sag
    this.sleeping = false;
    this.sleepTimer = 0;
    this.zones = new Set();   // names of triggers this body is inside
    this.box = { min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 0, z: 0 }, tag: 'body', group, body: this };
    this.updateBox();
  }

  updateBox() {
    const p = this.pos, h = this.half, b = this.box;
    b.min.x = p.x - h.x; b.min.y = p.y - h.y; b.min.z = p.z - h.z;
    b.max.x = p.x + h.x; b.max.y = p.y + h.y; b.max.z = p.z + h.z;
  }

  wake() { this.sleeping = false; this.sleepTimer = 0; }

  /** Place the mesh between the previous and current step (alpha 0..1). */
  interpolate(alpha) {
    if (!this.mesh) return;
    const p = this.pos, q = this.prev;
    this.mesh.position.set(q.x + (p.x - q.x) * alpha, q.y + (p.y - q.y) * alpha, q.z + (p.z - q.z) * alpha);
  }

  teleport(x, y, z) {
    this.pos.x = this.prev.x = x; this.pos.y = this.prev.y = y; this.pos.z = this.prev.z = z;
    this.vel.x = this.vel.y = this.vel.z = 0;
    this.wake();
    this.updateBox();
  }
}

export class PhysicsWorld {
  constructor() {
    this.statics = [];
    this.bodies = [];
    this.triggers = [];
    this.extraSolids = []; // e.g. the player's box, so dropped crates land on them
    this._scratch = [];
    this._probe = { x: 0, y: 0, z: 0 };
    this.onImpact = null;  // (body, speed) => void, for impact sounds
    this.terrains = [];    // CaveField heightfields of the Deeps (deeps/field.js)
    this.killY = -20;      // below this with no terrain under you, you've fallen out of the world
  }

  // --- terrain (the Deeps' cave fields) ------------------------------------------------------
  addTerrain(field) { this.terrains.push(field); return field; }
  /**
   * The cave field you're standing in at (x, z) with feet at y: inside its open space (or a
   * little into the wall), and its floor not far above you. Highest such floor wins (caves
   * can stack). null when no Deeps field covers the spot (the hand-built rooms).
   */
  terrainFor(x, z, y) {
    let best = null, bestFl = -Infinity;
    for (const f of this.terrains) {
      if (!f.active || !f.contains(x, z)) continue;
      if (f.sdfAt(x, z) > 0.8) continue;
      const fl = f.floorAt(x, z);
      if (fl > y + 0.75 || fl <= bestFl) continue;
      if (f.ceilAt(x, z) < y - 0.5) continue;
      best = f; bestFl = fl;
    }
    return best;
  }
  /** Floor height under (x, z) near y, or NaN. */
  groundAt(x, z, y) {
    const f = this.terrainFor(x, z, y);
    return f ? f.floorAt(x, z) : NaN;
  }

  /** Keep a body on the terrain floor and out of its walls (after the box sweeps). */
  _terrainBody(body) {
    const T = this.terrainFor(body.pos.x, body.pos.z, body.pos.y - body.half.y);
    if (!T) return false;
    const r = Math.max(body.half.x, body.half.z);
    if (T.sdfAt(body.pos.x, body.pos.z) > -r) {
      body.pos.x = body.prev.x; body.pos.z = body.prev.z;
      body.vel.x *= -0.2; body.vel.z *= -0.2;
    }
    const fl = T.floorAt(body.pos.x, body.pos.z);
    if (body.pos.y - body.half.y <= fl + 0.002) {
      const speed = -body.vel.y;
      if (speed > 1.5 && !body.held && this.onImpact) this.onImpact(body, speed);
      body.pos.y = fl + body.half.y;
      if (body.vel.y < 0) body.vel.y = speed > 2 ? speed * body.bounce : 0;
      body.grounded = true;
    }
    return true;
  }

  addStatic(box) { this.statics.push(box); return box; }
  removeStatic(box) {
    const i = this.statics.indexOf(box);
    if (i >= 0) this.statics.splice(i, 1);
    this.wakeAround(box, 0.2); // anything resting on it should fall
  }
  addBody(body) { this.bodies.push(body); return body; }
  removeBody(body) {
    const i = this.bodies.indexOf(body);
    if (i >= 0) this.bodies.splice(i, 1);
    for (const t of this.triggers) t.inside.delete(body);
  }

  /**
   * A non-solid sensor volume. `mask` picks which groups it reports.
   * onEnter / onExit receive the body (or the player's box object).
   */
  addTrigger({ name, box, mask = GROUP.PROP | GROUP.PLAYER, onEnter = null, onExit = null }) {
    const t = { name, box, mask, onEnter, onExit, inside: new Set(), group: GROUP.TRIGGER };
    this.triggers.push(t);
    return t;
  }

  /** Every solid matching `mask`, except `excludeBody` and held bodies. */
  solidsFor(excludeBody = null, mask = GROUP.WORLD | GROUP.PROP | GROUP.ENTITY) {
    const out = this._scratch;
    out.length = 0;
    for (const s of this.statics) if (s.group & mask) out.push(s);
    if (mask & GROUP.PROP) for (const b of this.bodies) if (b !== excludeBody && !b.held) out.push(b.box);
    for (const s of this.extraSolids) if (s.group & mask) out.push(s);
    return out;
  }

  /** Wake every sleeping body touching (or resting on) the given box. */
  wakeAround(box, margin = 0.05) {
    const grown = {
      min: { x: box.min.x - margin, y: box.min.y - margin, z: box.min.z - margin },
      max: { x: box.max.x + margin, y: box.max.y + margin, z: box.max.z + margin },
    };
    for (const b of this.bodies) if (b.sleeping && boxesOverlap(grown, b.box)) b.wake();
  }

  /** Does anything still hold this body up? (cheap probe just below it) */
  _supported(body, solids) {
    const p = this._probe;
    p.x = body.pos.x; p.y = body.pos.y - 0.03; p.z = body.pos.z;
    if (this.terrains.length) {
      const T = this.terrainFor(p.x, p.z, body.pos.y - body.half.y);
      if (T && body.pos.y - body.half.y - T.floorAt(p.x, p.z) < 0.04) return true;
    }
    const h = { x: body.half.x - 0.01, y: body.half.y, z: body.half.z - 0.01 };
    return overlapsAny(p, h, solids, body.box);
  }

  step(dt) {
    for (const b of this.bodies) { b.prev.x = b.pos.x; b.prev.y = b.pos.y; b.prev.z = b.pos.z; }
    // Settle lower bodies first so stacks resolve bottom-up.
    this.bodies.sort((a, b) => a.pos.y - b.pos.y);

    for (const body of this.bodies) {
      const solids = this.solidsFor(body, body.held ? body.mask & ~GROUP.PLAYER : body.mask);
      if (body.sleeping) {
        if (this._supported(body, solids)) continue;
        body.wake();              // support was pulled away: fall
      }
      const v = body.vel;

      if (body.held && body.holdTarget) {
        // Spring toward the hold point; still collides with the world.
        const t = body.holdTarget, k = body.stiffness;
        v.x = (t.x - body.pos.x) * k;
        v.y = (t.y - body.pos.y) * k;
        v.z = (t.z - body.pos.z) * k;
        const speed = Math.hypot(v.x, v.y, v.z), maxSpeed = 14;
        if (speed > maxSpeed) { v.x *= maxSpeed / speed; v.y *= maxSpeed / speed; v.z *= maxSpeed / speed; }
      } else {
        v.y -= GRAVITY * dt;
        if (v.y < -40) v.y = -40;
      }

      body.grounded = false;
      for (let axis = 0; axis < 3; axis++) {
        const a = AXES[axis];
        const hit = sweepAxis(body.pos, body.half, axis, v[a] * dt, solids);
        if (!hit) continue;
        if (axis === 1 && v.y < 0) body.grounded = true;
        const speed = Math.abs(v[a]);
        if (speed > 1.5 && !body.held && this.onImpact) this.onImpact(body, speed);
        // Controlled momentum transfer into whatever body we struck.
        const other = hit.body;
        if (other && speed > 0.8) {
          other.wake();
          if (axis !== 1) {
            const share = body.mass / (body.mass + other.mass);
            other.vel[a] += v[a] * share * 0.7;
          }
        }
        v[a] = speed > 2 ? -v[a] * body.bounce : 0;
      }

      if (this.terrains.length) this._terrainBody(body);

      if (body.grounded && !body.held) {
        const f = Math.exp(-body.friction * dt);
        v.x *= f; v.z *= f;
        if (Math.abs(v.x) < 0.01) v.x = 0;
        if (Math.abs(v.z) < 0.01) v.z = 0;
        // Fall asleep after resting a moment.
        if (Math.hypot(v.x, v.y, v.z) < SLEEP_SPEED + GRAVITY * dt) {
          body.sleepTimer += dt;
          if (body.sleepTimer > SLEEP_TIME) { body.sleeping = true; v.x = v.y = v.z = 0; }
        } else body.sleepTimer = 0;
      } else body.sleepTimer = 0;

      // Safety net: anything that escapes the level is returned to its spawn.
      if (body.pos.y < this.killY && body.spawn) body.teleport(body.spawn.x, body.spawn.y, body.spawn.z);
      body.updateBox();
    }
    this._updateTriggers();
  }

  _updateTriggers() {
    for (const t of this.triggers) {
      const check = (obj, group) => {
        if (!(t.mask & group)) return;
        const inside = boxesOverlap(t.box, obj.box);
        const was = t.inside.has(obj);
        if (inside && !was) { t.inside.add(obj); obj.zones.add(t.name); if (t.onEnter) t.onEnter(obj); }
        else if (!inside && was) { t.inside.delete(obj); obj.zones.delete(t.name); if (t.onExit) t.onExit(obj); }
      };
      for (const b of this.bodies) check(b, b.group);
      // Extra solids (the player) report through their owner, which carries .box and .zones.
      for (const e of this.extraSolids) if (e.owner) check(e.owner, e.group);
    }
  }

  /** Render interpolation for every body mesh. */
  interpolate(alpha) {
    for (const b of this.bodies) b.interpolate(alpha);
  }
}
