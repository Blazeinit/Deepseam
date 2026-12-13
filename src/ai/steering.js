// Deepseam — steering helpers (enemy-ai-combat skill): five whisker probes
// (-45, -22, 0, +22, +45 degrees) against static colliders, clamped turning,
// and separation so crowds fan out instead of stacking.

import { G } from '../game.js';
import { GROUP } from '../physics.js';

const WHISKERS = [-0.785, -0.384, 0, 0.384, 0.785];

function pointBlocked(x, y, z) {
  for (const s of G.physics.statics) {
    if (!(s.group & (GROUP.WORLD | GROUP.ENTITY))) continue;
    if (x > s.min.x && x < s.max.x && y > s.min.y && y < s.max.y && z > s.min.z && z < s.max.z) return true;
  }
  return false;
}

/** Best heading near `desired` that the whiskers say is clear. */
export function steer(pos, y, desired, look = 1.4) {
  let best = desired, bestScore = -Infinity;
  for (const off of WHISKERS) {
    const a = desired + off;
    const free = !pointBlocked(pos.x + Math.sin(a) * look, y, pos.z + Math.cos(a) * look)
      && !pointBlocked(pos.x + Math.sin(a) * look * 0.5, y, pos.z + Math.cos(a) * look * 0.5);
    const score = (free ? 10 : 0) - Math.abs(off);
    if (score > bestScore) { bestScore = score; best = a; }
  }
  return best;
}

/** Turn `cur` toward `target` at no more than `rate` rad/s. */
export function turnToward(cur, target, rate, dt) {
  let d = target - cur;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  const m = rate * dt;
  return cur + Math.max(-m, Math.min(m, d));
}

/** Push apart from neighbours (array of {pos}). Mutates out {x, z}. */
export function separation(self, others, radius, out) {
  out.x = 0; out.z = 0;
  for (const o of others) {
    if (o === self || o.dead) continue;
    const dx = self.pos.x - o.pos.x, dz = self.pos.z - o.pos.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.001 && d < radius) { out.x += (dx / d) * (radius - d); out.z += (dz / d) * (radius - d); }
  }
  return out;
}
