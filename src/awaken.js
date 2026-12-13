// Deepseam — the awakening: first-person wake-up, the tally card, the torch.
//
// Runs after the opening shots (cutscene.js), in your own eyes. Skills applied:
//   cinematic-cutscene    beats under ~10 s each, one camera move per beat, fades at edges,
//                         the opening score carried through and ducked under speech
//   atmosphere-weather    dust motes drifting in a volume parented to the camera
//   fp-hands-viewmodel    both hands scripted with anticipation -> action -> settle
//   rpg-voice-audio       an off-screen voice (camera off the speaker), subtitles with the
//                         speaker's name, distance attenuation
//   rpg-story-quest-writer / 3d-item-inspection
//                         the tally card is a diegetic artifact you keep; its back carries
//                         a concrete clue you can find by turning it over
//
// Beats (seconds):
//   0    black, ears ringing, heartbeat          1.0  a drip lands; the lids crack, close
//   2.8  another drip; wider, blurred, close     4.4  a cold drop on the face: eyes open
//   7.0  left hand finds the floor, you sit up; right hand comes to your face
//   9.8  a voice down the tunnel (subtitled)     12.5 you remember: the tally card
//   card signed -> the title drops -> three strikes of flint, the torch catches -> play
// Space skips the waking (never the card).

import * as THREE from 'three';
import { G } from './game.js';
import { setTallyName } from './models.js';
import { registerLight } from './lighting.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const smooth = (t) => { t = clamp01(t); return t * t * (3 - 2 * t); };

export const TRADES = [
  { id: 'apothecary', name: "Apothecary's apprentice", text: 'You ground roots and weighed vitriol before the debt. Your master taught you three marks drawn in the air.', xp: { magic: 4 }, attrs: { willpower: 6 }, note: 'Magic +1 · Willpower +6' },
  { id: 'locksmith', name: 'Latch-and-lock smith', text: 'You filed wards for the Guild strongrooms until a missing key became your debt.', xp: { lockpicking: 4, sneak: 2 }, attrs: { agility: 6 }, note: 'Lockpicking +1 · Agility +6 · starts with a pick', give: 'iron_lockpick' },
  { id: 'brawler', name: 'Pit-yard brawler', text: 'Bare knuckles and borrowed blades in the yard behind the scrip office. You lost one fight too many.', xp: { blade: 4 }, attrs: { strength: 6, endurance: 4 }, note: 'Blade +1 · Strength +6 · Endurance +4' },
];

export const OMENS = [
  { id: 'lantern', name: 'The Lantern', text: 'Born while the shift-lamps burned.', note: 'Willpower +2 · Focus regained faster', attrs: { willpower: 4 } },
  { id: 'pick', name: 'The Pick', text: 'Born on a hewing day, to the sound of iron.', note: 'Endurance +6 · more stamina', attrs: { endurance: 6 } },
  { id: 'rat', name: 'The Rat', text: 'Born in a blackout, quiet as the dark.', note: 'Sneak +1 · Agility +2', xp: { sneak: 4 }, attrs: { agility: 2 } },
];

// Scripted hand anchors (camera space, held-object frame; see viewmodel.js).
const HAND = {
  rightDown: [0.3, -0.8, -0.4, 0.9, 0.1, -0.2],
  rightFace: [0.05, -0.09, -0.25, 1.75, 0.5, -0.7],
  rightRest: [0.3, -0.55, -0.45, 1.0, 0.15, -0.25],
  rightFlintBack: [0.02, -0.12, -0.42, 1.2, 0.6, -0.9],
  rightFlintHit: [-0.12, -0.08, -0.5, 1.1, 0.7, -1.0],
};

export class Awakening {
  constructor() {
    this.active = false;
    this.phase = 'idle';
    this.t = 0;
    this.onFinish = null;
    this.lids = document.getElementById('eyelids');
    this.card = document.getElementById('register');
    this.canvas = document.getElementById('game');
    this.drops = new Set();
    this._v = new THREE.Vector3();
    this._buildDust();
  }

  // --- dust: a recycled volume of motes around the eyes ----------------------------------------
  _buildDust() {
    const N = 90;
    const geo = new THREE.BufferGeometry();
    this.dustPos = new Float32Array(N * 3);
    this.dustVel = new Float32Array(N);
    for (let i = 0; i < N; i++) this._resetMote(i, true);
    geo.setAttribute('position', new THREE.BufferAttribute(this.dustPos, 3));
    this.dust = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xd8c4a0, size: 0.012, transparent: true, opacity: 0, depthWrite: false }));
    this.dust.frustumCulled = false;
    this.dust.visible = false;
  }
  _resetMote(i, anywhere) {
    const p = this.dustPos;
    p[i * 3] = (Math.random() - 0.5) * 1.6;
    p[i * 3 + 1] = anywhere ? (Math.random() - 0.5) * 1.2 : 0.6;
    p[i * 3 + 2] = -0.3 - Math.random() * 1.4;
    this.dustVel[i] = 0.04 + Math.random() * 0.08;
  }
  _updateDust(dt, opacity) {
    const p = this.dustPos;
    for (let i = 0; i < this.dustVel.length; i++) {
      p[i * 3 + 1] -= this.dustVel[i] * dt;
      p[i * 3] += Math.sin(this.t * 0.7 + i) * 0.01 * dt;
      if (p[i * 3 + 1] < -0.6) this._resetMote(i, false);
    }
    this.dust.geometry.attributes.position.needsUpdate = true;
    this.dust.material.opacity = opacity;
  }

  // --- sound -----------------------------------------------------------------------------------
  _ctx() { return G.audio && G.audio.ctx; }
  /** Tinnitus whine and a slowing heartbeat. */
  _ears() {
    const a = G.audio, ctx = this._ctx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const whine = ctx.createOscillator();
    whine.frequency.setValueAtTime(5400, now);
    whine.frequency.linearRampToValueAtTime(5050, now + 9);
    const wg = ctx.createGain();
    wg.gain.setValueAtTime(0.0001, now);
    wg.gain.exponentialRampToValueAtTime(0.03, now + 0.6);
    wg.gain.exponentialRampToValueAtTime(0.0001, now + 9.5);
    whine.connect(wg).connect(a.ui);
    whine.start(now); whine.stop(now + 10);
    for (let i = 0; i < 9; i++) {
      const at = now + 0.3 + i * (0.9 + i * 0.05);
      for (const [off, f, v] of [[0, 58, 0.45], [0.16, 48, 0.28]]) {
        const o = ctx.createOscillator();
        o.frequency.setValueAtTime(f, at + off);
        o.frequency.exponentialRampToValueAtTime(30, at + off + 0.15);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, at + off);
        g.gain.exponentialRampToValueAtTime(v * (1 - i * 0.09), at + off + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, at + off + 0.22);
        o.connect(g).connect(a.ui);
        o.start(at + off); o.stop(at + off + 0.3);
      }
    }
  }
  /** A single water drop (close = on your face). */
  _drip(close) {
    const a = G.audio, ctx = this._ctx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(close ? 1400 : 2100, now);
    o.frequency.exponentialRampToValueAtTime(close ? 380 : 700, now + 0.07);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(close ? 0.22 : 0.08, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    o.connect(g).connect(a.sfx);
    o.start(now); o.stop(now + 0.2);
  }
  /** A sharp breath in, when the cold drop wakes you. */
  _gasp() {
    const a = G.audio;
    if (a && a.ctx) a._noiseHit({ dur: 0.45, type: 'bandpass', freq: 900, freqEnd: 1500, q: 1.2, vol: 0.14, attack: 0.08, bus: a.ui });
  }

  // --- flow ------------------------------------------------------------------------------------
  start() {
    this.active = true;
    this.phase = 'waking';
    this.t = 0;
    this.drops.clear();
    this.spoke = false;
    this.lids.classList.remove('hidden');
    this._setLids(0);
    G.hud.setFade(0);
    G.hud.setCinema(true);
    document.getElementById('cinema').classList.add('nobars');
    // Motivated light: a cold seep through the culvert grate that the eyes adjust to.
    if (!this.seep) { this.seep = new THREE.PointLight(0x8fa6c0, 0, 7, 1.5); registerLight(this.seep, 0); }
    this.seep.position.set(G.player.feet.x + 0.3, G.player.feet.y + 1.4, G.player.feet.z - 0.6);
    G.viewmodel.hidden = false;
    G.viewmodel.script = { anchor: HAND.rightDown, pose: 'idle' };
    G.camera.add(this.dust);
    this.dust.visible = true;
    this._ears();
  }

  /** Space: jump to the moment you sit up and hear the voice. */
  skip() { if (this.phase === 'waking' && this.t < 9.6) { this.t = 9.6; this.drops.add(1).add(2).add(3); } }

  _setLids(open, blur = 0) {
    const o = clamp01(open);
    this.lids.style.setProperty('--open', o.toFixed(3));
    this.canvas.style.filter = blur > 0.2 ? `blur(${blur.toFixed(1)}px) saturate(${(0.55 + 0.45 * o).toFixed(2)})` : '';
  }

  update(dt) {
    if (!this.active) return;
    this.t += dt;
    if (this.phase === 'waking') this._waking(dt);
    else if (this.phase === 'card') this._lookAround(dt);
    else if (this.phase === 'strike') this._strike(dt);
  }

  _waking(dt) {
    const t = this.t, cam = G.camera, p = G.player, vm = G.viewmodel;
    // Drops: the first two stir you, the third (on your face) opens your eyes.
    for (const [id, at, close] of [[1, 1.0, false], [2, 2.8, false], [3, 4.4, true]]) {
      if (t >= at && !this.drops.has(id)) { this.drops.add(id); this._drip(close); if (close) this._gasp(); }
    }
    let open = 0, blur = 14;
    if (t > 1.4 && t < 2.4) open = 0.2 * Math.sin(((t - 1.4) / 1.0) * Math.PI);
    else if (t > 3.0 && t < 4.3) open = 0.45 * Math.sin(((t - 3.0) / 1.3) * Math.PI);
    else if (t >= 4.45) open = smooth((t - 4.45) / 0.9);          // a startled, fast open
    if (t >= 4.45) blur = 12 * (1 - smooth((t - 4.45) / 5.5));
    // Blink twice as the world swims into focus.
    for (const b of [6.1, 8.3]) if (t > b && t < b + 0.22) open *= Math.abs(Math.cos(((t - b) / 0.22) * Math.PI));
    this._setLids(open, blur);
    this.seep.intensity = 2.6 * smooth((t - 4.3) / 3);
    this._updateDust(dt, 0.55 * smooth((t - 4.4) / 2) * (1 - smooth((t - 10) / 2.5)));

    // On your back in the culvert, then up onto an elbow and sitting (eye height 0.3 -> 0.95).
    const sit = smooth((t - 7.0) / 2.6);
    const f = p.feet;
    const breathe = Math.sin(t * 1.7) * 0.006;
    cam.position.set(f.x, f.y + 0.28 + 0.67 * sit + breathe, f.z + 0.35 * (1 - sit));
    const pitch = 1.25 * (1 - sit) + 0.04 * sit + Math.sin(t * 0.7) * 0.02;
    const yaw = p.yaw + Math.sin(t * 0.35) * 0.06 * (1 - sit) + this._toFire() * smooth((t - 9.8) / 1.6);
    cam.rotation.set(pitch, yaw, Math.sin(t * 0.5) * 0.03 * (1 - sit) - 0.05 * sit * (1 - smooth((t - 9.5) / 1)), 'YXZ');

    // Hands: the left pushes off the floor while you rise; the right comes to your face.
    if (t > 6.6 && t < 9.4) vm.scriptLeft = { anchor: [-0.3, -0.42 + 0.1 * smooth((t - 6.6) / 0.8), -0.42, 1.3, -0.2, 0.5], pose: 'claw' };
    else vm.scriptLeft = null;
    if (t > 7.5 && t < 9.5) vm.script = { anchor: HAND.rightFace, pose: t < 8.9 ? 'claw' : 'idle' };
    else if (t >= 9.5) vm.script = { anchor: HAND.rightRest, pose: 'idle' };

    // The voice from down the tunnel, off-screen, subtitled with who it might be.
    if (t > 9.8 && !this.spoke) {
      this.spoke = true;
      const line = 'Hello? Is somebody back in that pipe? I heard you. Come toward the fire, slow. Mind the water.';
      G.hud.setSubtitle('A voice, far off', line);
      if (G.voice) G.voice.say('bram', line, { dist: 7, maxRange: 16 });
      if (G.score) G.score.duck(true);
      this.captionUntil = t + 5.2;
    }
    if (this.captionUntil && t > this.captionUntil) { G.hud.setSubtitle(null); this.captionUntil = 0; if (G.score) G.score.duck(false); }
    if (t > 12.6) this._openCard();
  }

  /** Yaw offset from the spawn heading to the firepit (where Bram's voice comes from). */
  _toFire() {
    const f = G.player.feet, fp = G.world.firePos || { x: 2, z: 1 };
    let d = Math.atan2(-(fp.x - f.x), -(fp.z - f.z)) - G.player.yaw;
    return Math.atan2(Math.sin(d), Math.cos(d));
  }

  /** While the card is up, the eyes drift a little: the world stays alive behind it. */
  _lookAround() {
    const cam = G.camera, f = G.player.feet, t = this.t;
    cam.position.set(f.x, f.y + 0.95, f.z);
    cam.rotation.set(0.04 + Math.sin(t * 0.4) * 0.02, G.player.yaw + this._toFire() + Math.sin(t * 0.23) * 0.05, 0, 'YXZ');
  }

  // --- the tally card --------------------------------------------------------------------------
  _openCard() {
    this.phase = 'card';
    if (this.seep) this.seep.intensity = 2.6;
    G.hud.setSubtitle(null);
    this._setLids(1, 2.5);
    G.setMode('register');
    G.input.unlock();
    const c = this.card;
    const radio = (group, list, sel) => list.map((o) => `
      <label class="reg-opt"><input type="radio" name="${group}" value="${o.id}" ${o.id === sel ? 'checked' : ''}>
        <span><b>${o.name}</b><i>${o.text}</i><em>${o.note}</em></span></label>`).join('');
    c.querySelector('.reg-trades').innerHTML = radio('trade', TRADES, 'apothecary');
    c.querySelector('.reg-omens').innerHTML = radio('omen', OMENS, 'lantern');
    c.classList.remove('hidden');
    G.audio.noteOpen && G.audio.noteOpen();
    const name = c.querySelector('#reg-name');
    const echo = c.querySelector('.reg-echo');
    name.oninput = () => { echo.textContent = name.value.trim() || '—'; };
    name.oninput();
    c.querySelectorAll('input[type=radio]').forEach((r) => { r.onchange = () => G.audio.uiClick(); });
    setTimeout(() => name.focus(), 60);
    const form = c.querySelector('form');
    form.onsubmit = (e) => {
      e.preventDefault();
      form.onsubmit = null;
      this._sign(name.value.trim().slice(0, 24) || 'Ash', form.trade.value, form.omen.value);
    };
  }

  _sign(name, tradeId, omenId) {
    const q = G.quest, s = q.state;
    const trade = TRADES.find((x) => x.id === tradeId) || TRADES[0];
    const omen = OMENS.find((x) => x.id === omenId) || OMENS[0];
    s.playerName = name;
    s.background = { trade: trade.id, omen: omen.id, tradeName: trade.name, omenName: omen.name };
    for (const src of [trade, omen]) {
      for (const [k, v] of Object.entries(src.attrs || {})) s.attributes[k] = Math.min(100, s.attributes[k] + v);
      for (const [k, v] of Object.entries(src.xp || {})) q.addXP(k, v, { silent: true });
    }
    // Who you were is not progress toward your first level.
    s.levelUps = 0;
    for (const k of Object.keys(s.attrUps)) s.attrUps[k] = 0;
    G.applyDerived();
    G.player.stamina = G.player.maxStamina;
    setTallyName(name);
    this._quietGive('tally_card');
    if (trade.give) this._quietGive(trade.give);
    this.card.classList.add('hidden');
    if (!G.input.locked) G.input.lock(); // the Sign click is a user gesture
    // The title drops, then the torch.
    this.phase = 'strike';
    this.t = 0;
    this.strikes = 0;
    G.setMode('waking');
    this.lids.classList.add('hidden');
    this._setLids(1, 0);
    G.hud.roomCard('Deepseam', `${name} · tally Nº 0417 · ${trade.name.toLowerCase()} · born under ${omen.name.replace('The ', 'the ')}`);
    if (G.score) G.score.stop(6);
    G.torch.root.visible = true;
    G.setTorch(false);
  }

  /** Items you wake with arrive without the "Received" fanfare. */
  _quietGive(id) {
    G.quest.state.inventory[id] = (G.quest.state.inventory[id] || 0) + 1;
    G.quest.emitChange('silentItem', { id });
  }

  /** Flint on steel: two dead strikes, the third catches. */
  _strike(dt) {
    const t = this.t, vm = G.viewmodel;
    this._lookAround();
    this._updateDust(dt, 0);
    const hits = [0.9, 1.5, 2.1];
    const phaseIn = (at) => t > at - 0.22 && t < at;
    let anchor = HAND.rightRest;
    for (const at of hits) if (phaseIn(at)) anchor = t < at - 0.1 ? HAND.rightFlintBack : HAND.rightFlintHit;
    if (t > 0.5 && t < 2.4 && anchor === HAND.rightRest) anchor = HAND.rightFlintBack;
    vm.script = { anchor, pose: 'pinch' };
    vm.scriptLeft = { anchor: [-0.18, -0.24, -0.5, 0.3, -0.25, 0.3], pose: 'grip' };
    while (this.strikes < hits.length && t >= hits[this.strikes]) {
      const n = this.strikes++;
      G.torch.wrap && G.torch.wrap.getWorldPosition(this._v);
      if (G.combat && G.combat.fx) G.combat.fx.burst(this._v, 'spark', n === 2 ? 18 : 8);
      G.audio.clang(this._v, 0.25);
      if (n === 2) { G.setTorch(true); G.audio.torchOn(); }
    }
    if (t > 3.0) this._finish();
  }

  _finish() {
    G.player.yaw += this._toFire();
    this.active = false;
    this.phase = 'idle';
    this.canvas.style.filter = '';
    this.lids.classList.add('hidden');
    G.viewmodel.script = null;
    G.viewmodel.scriptLeft = null;
    this.dust.visible = false;
    if (this.dust.parent) this.dust.parent.remove(this.dust);
    if (this.seep) this.seep.intensity = 0;
    G.hud.setCinema(false);
    document.getElementById('cinema').classList.remove('nobars');
    if (this.onFinish) this.onFinish();
  }

  /** Tests / dev: accept the default card and skip the strike. */
  autoSign() {
    if (!this.active) return;
    if (this.phase !== 'strike') this._sign('Ash', 'apothecary', 'lantern');
    G.setTorch(true);
    this._finish();
  }
}
