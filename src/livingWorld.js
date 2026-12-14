// Deepseam — the living world: things that happen whether or not you're looking.
//
//   Moths      pale cave moths circle whatever light is nearest: Bram's fire, lit braziers,
//              Maren's sconces, and your own torch when it burns. One InstancedMesh; wings
//              "beat" by squashing each instance's width.
//   Rats       a few cave rats nose around the floors, freeze, sniff, and bolt squeaking for
//              a crack in the rock when you get close. They come back once you've gone.
//   Settling   every minute or two the mine groans: a low rumble, a shiver in the view, grit
//              and pebbles sifting down from the roof above you.
//   Barks      Bram and Maren say things when you're near but not talking to them (data in
//              data/barks.js; voiced with the Kokoro recordings, captioned).
//
// Skills: npc-schedules-ai (idle routines, ambient life), rpg-voice-audio (barks, rate limits,
// captions), atmosphere-weather (underground acoustics, settling), procedural-3d-models (rat).
// Zero per-frame allocation: module scratch objects only.

import * as THREE from 'three';
import { G } from './game.js';
import { GROUP, overlapsAny } from './physics.js';
import { BARKS } from './data/barks.js';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _e = new THREE.Euler();
const _probe = { x: 0, y: 0, z: 0 };
const _half = { x: 0.07, y: 0.05, z: 0.07 };

const MOTHS = 22;
const PER_ANCHOR = 6;
const MOTH_RANGE = 15;   // anchors further than this from you get no moths

const lerp = (a, b, k) => a + (b - a) * k;
const rand = (a, b) => a + Math.random() * (b - a);

/** Highest walkable top under (x, z) between y-drop and y+rise, or NaN. */
function floorAt(x, y, z, drop = 0.8, rise = 0.5) {
  let best = NaN;
  for (const s of G.physics.statics) {
    if (!(s.group & GROUP.WORLD)) continue;
    if (x < s.min.x || x > s.max.x || z < s.min.z || z > s.max.z) continue;
    const top = s.max.y;
    if (top < y - drop || top > y + rise) continue;
    if (!(top <= best)) best = top;
  }
  return best;
}

/** Lowest ceiling above (x, y, z) within 9 m, or y + 4. */
function ceilingAt(x, y, z) {
  let best = y + 4;
  for (const s of G.physics.statics) {
    if (!(s.group & GROUP.WORLD)) continue;
    if (x < s.min.x || x > s.max.x || z < s.min.z || z > s.max.z) continue;
    if (s.min.y > y + 0.5 && s.min.y < best) best = s.min.y;
  }
  return Math.min(best, y + 9);
}

// --- the rat --------------------------------------------------------------------------

let ratMats = null;
function makeRat() {
  if (!ratMats) {
    ratMats = {
      fur: new THREE.MeshStandardMaterial({ color: 0x5e4c40, roughness: 0.9 }),
      skin: new THREE.MeshStandardMaterial({ color: 0x9a6f66, roughness: 0.7 }),
      eye: new THREE.MeshStandardMaterial({ color: 0x050303, roughness: 0.15, metalness: 0.2, emissive: 0x200404 }),
    };
  }
  const g = new THREE.Group();
  g.name = 'rat';
  // Body: a slightly pear-shaped lathe so the haunches are heavier than the shoulders.
  const prof = [[0, -0.075], [0.035, -0.065], [0.05, -0.03], [0.048, 0.02], [0.034, 0.06], [0.016, 0.08], [0, 0.085]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 10), ratMats.fur);
  body.rotation.x = Math.PI / 2;
  body.scale.set(1, 1, 0.85);
  body.position.y = 0.045;
  g.add(body);
  // Head: a cone snout on a small sphere.
  const head = new THREE.Group();
  head.position.set(0, 0.05, 0.075);
  g.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), ratMats.fur);
  head.add(skull);
  const snout = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.05, 8), ratMats.fur);
  snout.rotation.x = Math.PI / 2;
  snout.position.z = 0.035;
  head.add(snout);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 4), ratMats.skin);
  nose.position.z = 0.06;
  head.add(nose);
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.CircleGeometry(0.014, 8), ratMats.skin);
    ear.position.set(sx * 0.018, 0.022, -0.006);
    ear.rotation.set(-0.3, sx * 0.6, 0);
    ear.material.side = THREE.DoubleSide;
    head.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.005, 6, 4), ratMats.eye);
    eye.position.set(sx * 0.016, 0.01, 0.018);
    head.add(eye);
  }
  // Tail: a thin tapered tube along a curve; it swings from its root.
  const tail = new THREE.Group();
  tail.position.set(0, 0.03, -0.07);
  g.add(tail);
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.01, -0.015, -0.05),
    new THREE.Vector3(-0.01, -0.025, -0.1), new THREE.Vector3(0.02, -0.028, -0.15),
  ]);
  const tube = new THREE.TubeGeometry(curve, 12, 0.005, 5);
  tail.add(new THREE.Mesh(tube, ratMats.skin));
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.userData.noRay = true; } });
  return { root: g, head, tail };
}

class Rat {
  constructor(home) {
    this.home = home.clone();
    const m = makeRat();
    this.root = m.root; this.head = m.head; this.tail = m.tail;
    this.pos = home.clone();
    this.target = home.clone();
    this.yaw = Math.random() * Math.PI * 2;
    this.state = 'idle';
    this.t = rand(0.5, 2);
    this.hiddenT = 0;
    this.phase = Math.random() * 10;
    this.root.position.copy(this.pos);
    G.scene.add(this.root);
  }

  _pickTarget(radius) {
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * Math.PI * 2, r = rand(0.6, radius);
      const x = this.home.x + Math.cos(a) * r, z = this.home.z + Math.sin(a) * r;
      const y = floorAt(x, this.home.y, z, 0.4, 0.3);
      if (Number.isNaN(y)) continue;
      _probe.x = x; _probe.y = y + 0.07; _probe.z = z;
      if (overlapsAny(_probe, _half, G.physics.solidsFor(null, GROUP.WORLD))) continue;
      this.target.set(x, y, z);
      return true;
    }
    return false;
  }

  update(dt, you) {
    this.phase += dt;
    const far = (this.pos.x - you.x) ** 2 + (this.pos.z - you.z) ** 2 > 30 * 30 || Math.abs(this.pos.y - you.y) > 6;
    if (far) { this.root.visible = false; return; }
    if (this.state !== 'hidden') this.root.visible = true;
    const dx = you.x - this.pos.x, dz = you.z - this.pos.z;
    const near = Math.hypot(dx, dz) < 2.6 && Math.abs(you.y - this.pos.y) < 2.2;

    if (this.state === 'hidden') {
      this.hiddenT -= dt;
      if (this.hiddenT <= 0 && this.home.distanceTo(you) > 9) {
        this.pos.copy(this.home); this.root.position.copy(this.pos);
        this.root.visible = true; this.state = 'idle'; this.t = rand(1, 3);
      }
      return;
    }
    if (near && this.state !== 'flee') {
      // Bolt directly away, out to the edge of the territory, then vanish into a crack.
      this.state = 'flee';
      const len = Math.hypot(dx, dz) || 1;
      const x = this.pos.x - (dx / len) * 3.5, z = this.pos.z - (dz / len) * 3.5;
      const y = floorAt(x, this.pos.y, z, 0.4, 0.3);
      if (Number.isNaN(y)) this._pickTarget(3.5); else this.target.set(x, y, z);
      this.t = 1.6;
      G.audio.squeak(this.pos);
      if (Math.random() < 0.6) G.audio.squeak(this.pos);
    }

    const speed = this.state === 'flee' ? 3.0 : this.state === 'walk' ? 0.55 : 0;
    if (speed > 0) {
      _p.subVectors(this.target, this.pos); _p.y = 0;
      const d = _p.length();
      const desired = Math.atan2(_p.x, _p.z);
      let dy = desired - this.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      this.yaw += dy * Math.min(1, dt * (this.state === 'flee' ? 14 : 6));
      const step = Math.min(d, speed * dt);
      const nx = this.pos.x + Math.sin(this.yaw) * step, nz = this.pos.z + Math.cos(this.yaw) * step;
      const ny = floorAt(nx, this.pos.y, nz, 0.35, 0.25);
      _probe.x = nx; _probe.y = (Number.isNaN(ny) ? this.pos.y : ny) + 0.07; _probe.z = nz;
      const blocked = Number.isNaN(ny) || overlapsAny(_probe, _half, G.physics.solidsFor(null, GROUP.WORLD));
      if (!blocked) { this.pos.set(nx, ny, nz); }
      this.t -= dt;
      if (d < 0.05 || blocked || this.t <= 0) {
        // Cornered against rock with the run barely started: try another way out first.
        if (this.state === 'flee' && blocked && this.t > 1.1 && this._pickTarget(3.5)) { this.t = 1.0; return; }
        if (this.state === 'flee') { this.state = 'hidden'; this.hiddenT = rand(18, 30); this.root.visible = false; return; }
        this.state = 'idle'; this.t = rand(1.2, 4);
      }
    } else {
      this.t -= dt;
      if (this.t <= 0) {
        if (this._pickTarget(2.8)) { this.state = 'walk'; this.t = 7; } else this.t = rand(1, 2);
      }
    }

    // Pose: scurry bob and tail swing when moving; sniff (quick head bobs) when still.
    const moving = speed > 0;
    const bob = moving ? Math.abs(Math.sin(this.phase * (this.state === 'flee' ? 38 : 16))) * 0.012 : 0;
    this.root.position.set(this.pos.x, this.pos.y + bob, this.pos.z);
    this.root.rotation.y = this.yaw;
    this.tail.rotation.y = Math.sin(this.phase * (moving ? 14 : 2.2)) * (moving ? 0.35 : 0.15);
    this.head.rotation.x = moving ? 0.05 : -0.12 + Math.max(0, Math.sin(this.phase * 9)) * 0.12 * (Math.sin(this.phase * 0.7) > 0 ? 1 : 0);
    this.head.rotation.y = moving ? 0 : Math.sin(this.phase * 0.9) * 0.4;
  }
}

// --- moths ----------------------------------------------------------------------------

function mothGeometry() {
  // Two wings as a flat bow-tie, body along +Z (local), wings along ±X.
  const g = new THREE.BufferGeometry();
  const v = new Float32Array([
    0, 0, 0.012, -0.03, 0, 0.004, -0.024, 0, -0.016,
    0, 0, 0.012, -0.024, 0, -0.016, 0, 0, -0.01,
    0, 0, 0.012, 0.024, 0, -0.016, 0.03, 0, 0.004,
    0, 0, 0.012, 0, 0, -0.01, 0.024, 0, -0.016,
  ]);
  g.setAttribute('position', new THREE.BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}

export class LivingWorld {
  constructor({ firePos, ratHomes = [] }) {
    this.time = 0;
    this.firePos = firePos;

    // Moths.
    this.moths = new THREE.InstancedMesh(mothGeometry(),
      new THREE.MeshBasicMaterial({ color: 0xd9cdb0, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthWrite: false }), MOTHS);
    this.moths.frustumCulled = false;
    this.moths.userData.noRay = true;
    this.moths.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    G.scene.add(this.moths);
    this.m = [];
    for (let i = 0; i < MOTHS; i++) {
      this.m.push({
        anchor: -1, pos: new THREE.Vector3(0, -100, 0), vis: 0,
        r: rand(0.25, 0.7), h: rand(-0.1, 0.45), w: rand(1.4, 3.2) * (Math.random() < 0.5 ? -1 : 1),
        ph: Math.random() * 10, flap: rand(28, 40),
      });
    }
    // Anchor slots, rebuilt each second: { pos: Vector3, lit: bool }.
    this.anchors = [];
    for (let i = 0; i < 8; i++) this.anchors.push({ pos: new THREE.Vector3(), on: false, d: 0 });
    this._assignT = 0;

    // Rats.
    this.rats = ratHomes.map((h) => new Rat(h));

    // Settling.
    this.settleT = rand(40, 70);
    this.dustN = 90;
    const pos = new Float32Array(this.dustN * 3).fill(-999);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dustVel = new Float32Array(this.dustN);
    this.dustLife = new Float32Array(this.dustN);
    this.dust = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0x9c8f7c, size: 0.03, transparent: true, opacity: 0.8, depthWrite: false }));
    this.dust.frustumCulled = false;
    this.dust.userData.noRay = true;
    G.scene.add(this.dust);
    this.pebbles = [];      // pending pebble ticks: { t, x, y, z }

    // Barks.
    this.bark = {};
    this.barkDefs = Object.entries(BARKS);
    for (const [id, b] of this.barkDefs) this.bark[id] = { t: rand(8, 16), last: -1, cooldown: b.cooldown };
    this.captionToken = 0;
  }

  // --- moths -----------------------------------------------------------------------------

  _gatherAnchors(you) {
    const list = this.anchors;
    let n = 0;
    const push = (p, on) => {
      if (n >= list.length || !on) return;
      const d = p.distanceTo(you);
      if (d > MOTH_RANGE) return;
      list[n].pos.copy(p); list[n].on = true; list[n].d = d; n++;
    };
    push(this.firePos, true);
    for (const b of G.braziers) push(b.pos, b.lit);
    for (const a of G.lightAnchors) push(a.pos, a.lit());
    for (let i = n; i < list.length; i++) list[i].on = false;
    // Nearest first (insertion sort on a handful).
    for (let i = 1; i < n; i++) {
      for (let j = i; j > 0 && list[j].d < list[j - 1].d; j--) { const t = list[j]; list[j] = list[j - 1]; list[j - 1] = t; }
    }
    this.anchorCount = n;
  }

  _assign() {
    // Fill the nearest anchors first, PER_ANCHOR each; the torch (slot -2) takes three when lit.
    const torch = G.torch && G.torch.lit && G.mode() === 'play';
    let k = 0;
    for (let i = 0; i < MOTHS; i++) {
      const m = this.m[i];
      let a = -1;
      if (torch && i < 3) a = -2;
      else {
        const slot = Math.floor(k / PER_ANCHOR);
        if (slot < this.anchorCount) a = slot;
        k++;
      }
      if (a !== m.anchor) {
        // Joining a new light: appear near it rather than teleport through walls.
        if (m.vis <= 0.01) m.pos.set(0, -100, 0);
        m.anchor = a;
      }
    }
  }

  _updateMoths(dt, cam) {
    const t = this.time;
    for (let i = 0; i < MOTHS; i++) {
      const m = this.m[i];
      let cx, cy, cz;
      if (m.anchor === -2) {
        // Your torch: ahead and to the left of the eye.
        _p.set(-0.32, 0.1, -0.75).applyQuaternion(cam.quaternion).add(cam.position);
        cx = _p.x; cy = _p.y; cz = _p.z;
      } else if (m.anchor >= 0 && this.anchors[m.anchor].on) {
        const a = this.anchors[m.anchor].pos;
        cx = a.x; cy = a.y + 0.55; cz = a.z;
      } else {
        m.vis = Math.max(0, m.vis - dt * 1.5);
        _s.set(0, 0, 0);
        _m.compose(m.pos, _q.identity(), _s);
        this.moths.setMatrixAt(i, _m);
        continue;
      }
      const ph = t * m.w + m.ph;
      const r = m.r * (m.anchor === -2 ? 0.45 : 1) * (1 + 0.25 * Math.sin(t * 1.7 + m.ph));
      const tx = cx + Math.cos(ph) * r + Math.sin(t * 7.3 + m.ph) * 0.05;
      const ty = cy + m.h * (m.anchor === -2 ? 0.3 : 1) + Math.sin(t * 2.3 + m.ph * 2) * 0.12;
      const tz = cz + Math.sin(ph) * r + Math.cos(t * 6.1 + m.ph) * 0.05;
      if (m.pos.y < -50) m.pos.set(tx, ty + 0.6, tz);
      const k = Math.min(1, dt * (m.anchor === -2 ? 9 : 4));
      const px = m.pos.x, pz = m.pos.z;
      m.pos.set(lerp(m.pos.x, tx, k), lerp(m.pos.y, ty, k), lerp(m.pos.z, tz, k));
      m.vis = Math.min(1, m.vis + dt * 0.8);
      // Face the direction of travel; wings beat by squashing width.
      const yaw = Math.atan2(m.pos.x - px, m.pos.z - pz);
      _e.set(Math.sin(t * 3 + m.ph) * 0.3, yaw, Math.sin(t * 11 + m.ph) * 0.25);
      _q.setFromEuler(_e);
      const beat = 0.25 + 0.75 * Math.abs(Math.sin(t * m.flap + m.ph));
      const sc = m.vis * (m.anchor === -2 ? 0.8 : 1);
      _s.set(beat * sc, sc, sc);
      _m.compose(m.pos, _q, _s);
      this.moths.setMatrixAt(i, _m);
    }
    this.moths.instanceMatrix.needsUpdate = true;
  }

  // --- settling ---------------------------------------------------------------------------

  settle(intensity = 1) {
    const you = G.player.feet;
    G.audio.rumble(0.45 * intensity);
    G.player.shake = Math.max(G.player.shake, 0.55 * intensity);
    const ceil = ceilingAt(you.x, you.y + 1.6, you.z);
    const arr = this.dust.geometry.attributes.position.array;
    for (let i = 0; i < this.dustN; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * 3.2;
      arr[i * 3] = you.x + Math.cos(a) * r;
      arr[i * 3 + 1] = ceil - 0.05 - Math.random() * 0.3;
      arr[i * 3 + 2] = you.z + Math.sin(a) * r;
      this.dustVel[i] = rand(0.2, 0.9);
      this.dustLife[i] = rand(1.5, 3.2) + Math.random() * 1.2;
    }
    this.dust.geometry.attributes.position.needsUpdate = true;
    this.dustFloor = you.y;
    for (let i = 0; i < 6; i++) {
      const a = Math.random() * Math.PI * 2, r = rand(0.5, 3);
      this.pebbles.push({ t: rand(0.3, 2.2), x: you.x + Math.cos(a) * r, y: you.y + 0.1, z: you.z + Math.sin(a) * r });
    }
    // Bram, if you're near him, has an opinion about it.
    const bram = G.npcs && G.npcs.npcs.find((n) => n.id === 'bram');
    if (bram && bram.root.position.distanceTo(you) < BARKS.bram.range + 2) {
      const i = BARKS.bram.lines.findIndex((l) => l.text.startsWith('Hear that groan'));
      this.bark.bram.t = Math.min(this.bark.bram.t, 2.6);
      this.bark.bram.force = i;
    }
  }

  _updateDust(dt) {
    const arr = this.dust.geometry.attributes.position.array;
    let any = false;
    for (let i = 0; i < this.dustN; i++) {
      if (this.dustLife[i] <= 0) continue;
      any = true;
      this.dustLife[i] -= dt;
      this.dustVel[i] = Math.min(2.6, this.dustVel[i] + dt * 3.5);
      arr[i * 3 + 1] -= this.dustVel[i] * dt;
      arr[i * 3] += Math.sin(this.time * 3 + i) * dt * 0.05;
      if (arr[i * 3 + 1] < this.dustFloor || this.dustLife[i] <= 0) { this.dustLife[i] = 0; arr[i * 3 + 1] = -999; }
    }
    if (any) this.dust.geometry.attributes.position.needsUpdate = true;
    for (let i = this.pebbles.length - 1; i >= 0; i--) {
      const p = this.pebbles[i];
      p.t -= dt;
      if (p.t > 0) continue;
      _p.set(p.x, p.y, p.z);
      G.audio.pebble(_p);
      this.pebbles.splice(i, 1);
    }
  }

  // --- barks ------------------------------------------------------------------------------

  _updateBarks(dt) {
    const you = G.player.feet;
    const flags = G.quest.state.flags;
    for (const [id, def] of this.barkDefs) {
      const b = this.bark[id];
      b.t -= dt;
      const n = G.npcs.npcs.find((x) => x.id === id);
      if (!n || !n.root.visible || (def.gone && def.gone(flags))) { b.t = Math.max(b.t, 10); continue; }
      const d = n.root.position.distanceTo(you);
      // Guide hints first: one-time calls, from further away, that fire as soon as they apply.
      if (def.hints && !G.voice.busy && !G.npcs.talkingTo && !(b.hintT > 0)) {
        const heard = (G.quest.state.hintsHeard = G.quest.state.hintsHeard || []);
        let h = null;
        for (const x of def.hints) if (!heard.includes(x.id) && d < x.range && Math.abs(n.root.position.y - you.y) < 4 && x.when(flags, you, G.quest)) { h = x; break; }
        if (h) { heard.push(h.id); b.t = Math.max(b.t, 8); b.hintT = 4; this._speak(n, h.text, d); continue; }
      }
      if (b.hintT > 0) b.hintT -= dt;
      if (b.t > 0) continue;
      if (d > def.range || Math.abs(n.root.position.y - you.y) > 2.5 || G.voice.busy || G.npcs.talkingTo) { b.t = 1.5; continue; }
      let idx = b.force != null && b.force >= 0 ? b.force : -1;
      b.force = null;
      if (idx < 0) {
        const pool = [];
        def.lines.forEach((l, i) => { if (i !== b.last && (!l.when || l.when(flags))) pool.push(i); });
        if (!pool.length) { b.t = 10; continue; }
        idx = pool[Math.floor(Math.random() * pool.length)];
      }
      b.last = idx;
      b.t = rand(def.cooldown[0], def.cooldown[1]);
      this._speak(n, def.lines[idx].text, d);
    }
  }

  _speak(n, text, dist) {
    const token = ++this.captionToken;
    G.hud.setSubtitle(n.name, text);
    // The caption stays until the voice has finished AND there has been time to read it
    // (speech synthesis returns at once, a recording resolves when it ends).
    let pending = 2;
    const done = () => { if (--pending === 0 && token === this.captionToken && G.mode() === 'play') G.hud.setSubtitle(null); };
    const p = G.voice.say(n.id, text, { dist: dist * 0.5, maxRange: 14, lip: n.lip, pos: n.root.position });
    Promise.resolve(p).then(() => setTimeout(done, 500), done);
    setTimeout(done, 1200 + text.split(/\s+/).length * 300);
  }

  /** Something interrupted the world (dialogue opened, a cutscene): drop the bark caption. */
  hush() { this.captionToken++; }

  update(dt) {
    this.time += dt;
    const you = G.player.feet;
    this._assignT -= dt;
    if (this._assignT <= 0) { this._assignT = 1; this._gatherAnchors(you); this._assign(); }
    this._updateMoths(dt, G.camera);
    for (const r of this.rats) r.update(dt, you);
    this._updateDust(dt);
    if (G.mode() !== 'play') return;
    this.settleT -= dt;
    if (this.settleT <= 0) { this.settleT = rand(65, 130); this.settle(rand(0.7, 1)); }
    this._updateBarks(dt);
  }
}
