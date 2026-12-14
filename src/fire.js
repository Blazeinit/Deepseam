// Deepseam — burning things. One system for every fire Spark can start:
// timber barricades, oil spills, Maren's oil-soaked partition.
//
//   makeFlammable({ pos, radius, burnTime, meshes, collider, onBurned, onIgnite })
// registers with G.flammables so Spark (and spreading fire) can ignite it. While
// burning it shows layered flame sprites, crackles, lights the room (two pooled
// lights, so the shader light count never changes), hurts anyone standing in it
// and spreads to flammables nearby. When it finishes, its meshes char and fall
// away and its collider is removed.

import * as THREE from 'three';
import { G, onUpdate } from './game.js';
import { glowTexture } from './world.js';
import { registerLight, flicker } from './lighting.js';

let flameTex = null;
let lights = null;
const fires = [];

function ensurePools() {
  if (lights) return;
  flameTex = glowTexture([[0, 'rgba(255,230,160,1)'], [0.35, 'rgba(255,120,30,0.65)'], [1, 'rgba(0,0,0,0)']]);
  lights = [0, 1].map(() => {
    const l = new THREE.PointLight(0xff7a2a, 0, 12, 1.8);
    G.scene.add(l);
    registerLight(l, 1);
    return l;
  });
  onUpdate(updateFires);
}

export function makeFlammable({ pos, radius = 1, burnTime = 4, meshes = [], collider = null, spreads = true, onIgnite = null, onBurned = null, size = 1 }) {
  ensurePools();
  const f = {
    pos: pos.clone(), radius, burnTime, meshes, collider, spreads, size,
    burning: false, burned: false, t: 0, sprites: [], phase: Math.random() * 10,
    onBurned,
    ignite() {
      if (f.burning || f.burned) return;
      f.burning = true;
      f.t = 0;
      G.audio.ignite(f.pos);
      for (let i = 0; i < Math.round(6 + radius * 4); i++) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
        s.userData = { ox: (Math.random() - 0.5) * radius * 1.6, oz: (Math.random() - 0.5) * radius * 1.6, oy: Math.random() * 0.8 * size, ph: Math.random() * 10, noRay: true };
        G.scene.add(s);
        f.sprites.push(s);
      }
      fires.push(f);
      if (onIgnite) onIgnite();
    },
  };
  G.flammables.push(f);
  return f;
}

function updateFires(dt) {
  const t = performance.now() / 1000;
  // Hand the two lights to the two most recent live fires.
  const live = fires.filter((f) => f.burning);
  lights.forEach((l, i) => {
    const f = live[live.length - 1 - i];
    if (!f) { l.intensity = 0; return; }
    const k = Math.min(1, f.t / 0.6) * Math.min(1, (f.burnTime - f.t) / 1.2);
    l.position.set(f.pos.x, f.pos.y + 0.8, f.pos.z);
    l.intensity = 22 * k * flicker(t, i * 3.1, 0.35);
  });

  for (const f of live) {
    f.t += dt;
    const life = f.t / f.burnTime;
    const swell = Math.min(1, f.t / 0.6) * Math.max(0, Math.min(1, (f.burnTime - f.t) / 1.2));
    for (const s of f.sprites) {
      const d = s.userData;
      const k = 0.75 + 0.45 * flicker(t * 1.2, d.ph, 1);
      s.position.set(f.pos.x + d.ox, f.pos.y + d.oy + 0.35 * k * f.size, f.pos.z + d.oz);
      s.scale.set(0.7 * k * f.size * swell + 0.01, 1.3 * k * f.size * swell + 0.01, 1);
    }
    // Char the meshes as it burns.
    for (const m of f.meshes) {
      m.traverse((o) => {
        if (o.isMesh && o.material && o.material.color) {
          if (!o.userData.baseColor) { o.material = o.material.clone(); o.userData.baseColor = o.material.color.clone(); }
          o.material.color.copy(o.userData.baseColor).multiplyScalar(Math.max(0.12, 1 - life * 1.2));
          if (o.material.emissive) { o.material.emissive.setHex(0x601800); o.material.emissiveIntensity = 0.8 * swell; }
        }
      });
    }
    if (Math.random() < dt * 9) G.audio.crackle(f.pos);
    // Heat: standing in it hurts. Creatures flee or die (enemies handle burnAt).
    const p = G.player.feet;
    const dx = p.x - f.pos.x, dz = p.z - f.pos.z;
    if (Math.hypot(dx, dz) < f.radius * 0.9 && Math.abs(p.y - f.pos.y) < 1.6 && swell > 0.3) G.player.damage(16 * dt, 'fire');
    if (G.enemies) G.enemies.burnAt(f.pos, f.radius + 0.6, true);
    // Spread to neighbours after a moment.
    if (f.spreads && f.t > 1.2) {
      for (const o of G.flammables) if (!o.burning && !o.burned && o !== f && o.pos.distanceTo(f.pos) < f.radius + o.radius + 0.4) o.ignite();
    }
    if (f.t >= f.burnTime) finish(f);
  }
  for (let i = fires.length - 1; i >= 0; i--) if (!fires[i].burning) fires.splice(i, 1);
}

/** Loading a save: the thing is already burned. No sounds, no toasts, no callbacks. */
export function burnOutSilently(f) {
  if (f.burned) return;
  f.burning = false;
  f.burned = true;
  for (const s of f.sprites) { G.scene.remove(s); s.material.dispose(); }
  f.sprites.length = 0;
  for (const m of f.meshes) if (m.userData.burnAway !== false) m.parent && m.parent.remove(m);
  if (f.collider) G.physics.removeStatic(f.collider);
}

function finish(f) {
  f.burning = false;
  f.burned = true;
  for (const s of f.sprites) { G.scene.remove(s); s.material.dispose(); }
  f.sprites.length = 0;
  for (const m of f.meshes) if (m.userData.burnAway !== false) m.parent && m.parent.remove(m);
  if (f.collider) G.physics.removeStatic(f.collider);
  if (f.onBurned) f.onBurned();
}
