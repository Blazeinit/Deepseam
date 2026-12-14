// Deepseam — fully procedural audio (Web Audio API, no sound files).
//
// Rules followed (from the ui-sound-design skill):
//  * one AudioContext singleton, created/resumed inside a user gesture
//  * every envelope: setValueAtTime() first, exponential ramps, never to 0 (0.001)
//  * capture ctx.currentTime once per sound; stop oscillators 10 ms after the envelope
//  * BufferSources disconnect their whole chain in onended
//  * nothing exceeds 0.8 gain; UI cues stay quiet
//
// Ambient beds (cave drone, fire, flood trickle, torch, sizzle) are looping
// noise through filters whose gains follow the listener. Spot sounds (drips,
// crackles, pump clanks, footsteps, impacts, UI) are short one-shots.

import * as THREE from 'three';
import { SampleBank } from './samples.js';

const clampVol = (v) => Math.min(0.8, Math.max(0.001, v));

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.volume = 0.8;
    this.timers = { drip: 1.5, crackle: 0.2, clank: 0 };
    this.lastSurge = 0;
    this.voices = new Map();      // polyphony cap per sound key
    this._f = new THREE.Vector3();
    this._p = new THREE.Vector3();
  }

  setVolume(v) {
    this.volume = v;
    if (this.ctx) this.master.gain.setTargetAtTime(Math.min(0.8, Math.max(0.0001, v)), this.ctx.currentTime, 0.05);
  }

  /** Call from a click/keydown handler. Safe to call repeatedly; never leaves a rejected promise. */
  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) { this.enabled = false; return; }
    const ctx = (this.ctx = new Ctx());
    const now = ctx.currentTime;
    // Master -> compressor -> destination; sfx / ambient / ui sub-buses.
    this.master = ctx.createGain();
    this.master.gain.setValueAtTime(Math.min(0.8, Math.max(0.0001, this.volume)), now);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.setValueAtTime(-14, now);
    this.master.connect(comp).connect(ctx.destination);
    this.sfx = ctx.createGain(); this.sfx.connect(this.master);
    this.ambient = ctx.createGain(); this.ambient.gain.setValueAtTime(0.9, now); this.ambient.connect(this.master);
    this.ui = ctx.createGain(); this.ui.gain.setValueAtTime(0.8, now); this.ui.connect(this.master);
    // Recorded clips (public/audio) load now; procedural sounds cover the first moments.
    this.samples = new SampleBank(this);
    this.samples.load();
    // Cavern reverb: procedural impulse response (1.9 s of decaying, darkened noise).
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this._makeIR(1.9);
    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.setValueAtTime(0.24, now);
    this.reverbSend.connect(this.reverb).connect(this.master);
    this.sfx.connect(this.reverbSend);
    // Shared noise pools, generated once.
    this.noise = this._makeNoise(2, 'white');
    this.pink = this._makeNoise(2, 'pink');
    this.brown = this._makeNoise(4, 'brown');
    // Ambient beds.
    this.beds = {
      drone: this._bed(this.brown, 'lowpass', 160, 0.7, 0.16),
      rumble: this._bed(this.brown, 'lowpass', 55, 0.5, 0.12),
      draft: this._bed(this.pink, 'bandpass', 420, 0.9, 0.03),
      fire: this._bed(this.noise, 'bandpass', 450, 0.6, 0.0, true),
      water: this._bed(this.noise, 'bandpass', 1400, 0.8, 0.0),
      torch: this._bed(this.brown, 'bandpass', 700, 0.8, 0.0),
      sizzle: this._bed(this.noise, 'highpass', 3800, 0.7, 0.0, true),
    };
  }

  _makeNoise(seconds, color) {
    const ctx = this.ctx;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0, b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      if (color === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
      else if (color === 'pink') { b0 = 0.997 * b0 + w * 0.029; b1 = 0.985 * b1 + w * 0.032; b2 = 0.95 * b2 + w * 0.048; d[i] = (b0 + b1 + b2 + w * 0.05) * 1.6; }
      else d[i] = w;
    }
    return buf;
  }

  _makeIR(seconds) {
    const ctx = this.ctx;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        lp = lp * 0.55 + (Math.random() * 2 - 1) * 0.45; // darken: stone absorbs highs
        d[i] = lp * Math.pow(1 - t, 2.6) * (i < 40 ? i / 40 : 1);
      }
    }
    return buf;
  }

  /** A 3D emitter routed to `bus` (or the bus itself for first-person sounds). */
  _out(pos, bus) {
    if (!pos) return { node: bus, done: () => {} };
    const ctx = this.ctx;
    const p = ctx.createPanner();
    p.panningModel = 'equalpower';
    p.distanceModel = 'inverse';
    p.refDistance = 2;
    p.maxDistance = 35;
    p.rolloffFactor = 1.5;
    if (p.positionX) { p.positionX.value = pos.x; p.positionY.value = pos.y; p.positionZ.value = pos.z; }
    else p.setPosition(pos.x, pos.y, pos.z);
    p.connect(bus);
    return { node: p, done: () => p.disconnect() };
  }

  _bed(buffer, type, freq, q, vol, spatial = false) {
    const ctx = this.ctx, now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, now);
    filter.Q.setValueAtTime(q, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(clampVol(vol), now);
    let panner = null;
    if (spatial) {
      panner = ctx.createPanner();
      panner.panningModel = 'equalpower';
      panner.distanceModel = 'inverse';
      panner.refDistance = 2; panner.maxDistance = 35; panner.rolloffFactor = 1.2;
      src.connect(filter).connect(gain).connect(panner).connect(this.ambient);
    } else src.connect(filter).connect(gain).connect(this.ambient);
    src.start(now, Math.random() * buffer.duration);
    return { src, filter, gain, panner };
  }

  _setBed(name, vol, pos = null, tc = 0.15) {
    const b = this.beds[name];
    const now = this.ctx.currentTime;
    b.gain.gain.setTargetAtTime(clampVol(vol), now, tc);
    if (b.panner && pos) {
      if (b.panner.positionX) { b.panner.positionX.value = pos.x; b.panner.positionY.value = pos.y; b.panner.positionZ.value = pos.z; }
      else b.panner.setPosition(pos.x, pos.y, pos.z);
    }
  }

  /** Voice limiting: at most `max` overlapping copies of the same sound key. */
  _voice(key, dur, max = 3) {
    if (!key) return true;
    const n = this.voices.get(key) || 0;
    if (n >= max) return false;
    this.voices.set(key, n + 1);
    setTimeout(() => this.voices.set(key, Math.max(0, (this.voices.get(key) || 1) - 1)), dur * 1000 + 30);
    return true;
  }

  /** Play a recorded clip if it has loaded (true), else false so the caller synthesises. */
  _clip(set, opts) {
    if (!this.ctx) return false;
    if (!this.samples) { this.samples = new SampleBank(this); this.samples.load(); }
    return this.samples.play(set, opts);
  }

  // --- one-shot building blocks (pitch jitter on by default) ---------------------------------
  _noiseHit({ dur = 0.08, type = 'bandpass', freq = 1000, freqEnd = null, q = 1, vol = 0.3, attack = 0.002, pos = null, bus = null, key = null, jitter = 0.08, buffer = null }) {
    if (!this.ctx || !this._voice(key, dur)) return;
    const ctx = this.ctx, now = ctx.currentTime;
    const j = 1 + (Math.random() * 2 - 1) * jitter;
    const src = ctx.createBufferSource();
    src.buffer = buffer || this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.setValueAtTime(q, now);
    filter.frequency.setValueAtTime(freq * j, now);
    if (freqEnd) filter.frequency.exponentialRampToValueAtTime(freqEnd * j, now + dur);
    const gain = ctx.createGain();
    const v = vol * (1 + (Math.random() * 2 - 1) * 0.12);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(clampVol(v), now + attack);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    const out = this._out(pos, bus || this.sfx);
    src.connect(filter).connect(gain).connect(out.node);
    src.start(now, Math.random() * (src.buffer.duration - dur - 0.05));
    src.stop(now + dur + 0.02);
    src.onended = () => { src.disconnect(); filter.disconnect(); gain.disconnect(); out.done(); };
  }

  _tone({ type = 'sine', f0 = 440, f1 = null, dur = 0.15, vol = 0.2, attack = 0.002, pos = null, bus = null, delay = 0, key = null, jitter = 0.06 }) {
    if (!this.ctx || !this._voice(key, dur + delay)) return;
    const ctx = this.ctx, now = ctx.currentTime + delay;
    const j = 1 + (Math.random() * 2 - 1) * jitter;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f0 * j, now);
    if (f1) osc.frequency.exponentialRampToValueAtTime(f1 * j, now + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(clampVol(vol), now + attack);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    const out = this._out(pos, bus || this.sfx);
    osc.connect(gain).connect(out.node);
    osc.start(now);
    osc.stop(now + dur + 0.01);
    osc.onended = () => { gain.disconnect(); out.done(); };
  }

  /** FM bell (notification recipe): carrier + inharmonic modulator, on the UI bus. */
  _bell({ f = 660, ratio = 1.4, depth = 300, dur = 0.6, vol = 0.18, delay = 0, bus = null }) {
    if (!this.ctx) return;
    const ctx = this.ctx, now = ctx.currentTime + delay;
    const car = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();
    car.frequency.setValueAtTime(f, now);
    mod.frequency.setValueAtTime(f * ratio, now);
    modGain.gain.setValueAtTime(depth, now);
    modGain.gain.exponentialRampToValueAtTime(1, now + dur);
    mod.connect(modGain).connect(car.frequency);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(clampVol(vol), now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    car.connect(gain).connect(bus || this.ui);
    car.start(now); mod.start(now);
    car.stop(now + dur + 0.01); mod.stop(now + dur + 0.01);
    car.onended = () => { gain.disconnect(); modGain.disconnect(); };
  }

  // --- combat foley (3d-audio recipes) --------------------------------------------------------
  /** Swing whoosh: band-passed pink noise sweeping 280 -> 950 -> 220 Hz. weight<1 = heavier. */
  swing(weight = 1, heavy = 0.3) {
    if (!this.ctx) return;
    if (this._clip('swing', { vol: 0.45 + heavy * 0.25, rate: (heavy > 0.6 ? 0.82 : 1) * (0.9 + weight * 0.1) })) return;
    const ctx = this.ctx, now = ctx.currentTime;
    const dur = 0.16 + heavy * 0.08 + (1 - weight) * 0.06;
    const k = weight * (1 + (Math.random() * 2 - 1) * 0.08);
    const src = ctx.createBufferSource(); src.buffer = this.pink;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.setValueAtTime(3, now);
    f.frequency.setValueAtTime(280 * k, now);
    f.frequency.exponentialRampToValueAtTime(950 * k, now + dur * 0.45);
    f.frequency.exponentialRampToValueAtTime(220 * k, now + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(clampVol(0.35 + heavy * 0.25), now + dur * 0.4);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(f).connect(g).connect(this.sfx);
    src.start(now, Math.random()); src.stop(now + dur + 0.02);
    src.onended = () => { src.disconnect(); f.disconnect(); g.disconnect(); };
  }
  /** Blade clash / parry: detuned metallic partials + a 15 ms click. */
  clang(pos, strength = 1) {
    if (this._clip('clang', { pos, vol: 0.35 + 0.3 * strength, rate: 1.05 })) return;
    if (!this._voice('clang', 0.45)) return;
    for (const [f, v] of [[1450, 0.16], [2380, 0.12], [3910, 0.08], [5420, 0.05]]) {
      this._tone({ type: 'triangle', f0: f, f1: f * 0.98, dur: 0.25 + strength * 0.2, vol: v * strength, pos, jitter: 0.05 });
    }
    this._noiseHit({ dur: 0.015, type: 'highpass', freq: 3000, q: 0.7, vol: 0.35 * strength, pos });
  }
  /** Flesh/chitin hit: sine thud 130 -> 42 Hz + a low-passed noise burst. */
  fleshHit(pos, weaponType = 'blade') {
    this._clip('hit', { pos, vol: 0.5, rate: weaponType === 'blunt' ? 0.8 : 1 });
    this._tone({ f0: weaponType === 'blunt' ? 110 : 130, f1: 42, dur: 0.11, vol: 0.4, pos, key: 'flesh' });
    this._noiseHit({ dur: 0.07, type: 'lowpass', freq: 600, q: 0.8, vol: 0.35, pos, key: 'fleshn' });
  }
  /** Stone/wall clank: high ping + gritty 1.8 kHz burst. */
  stoneClank(pos) {
    this._tone({ type: 'triangle', f0: 2600, f1: 2400, dur: 0.12, vol: 0.12, pos });
    this._noiseHit({ dur: 0.06, type: 'bandpass', freq: 1800, q: 1.5, vol: 0.3, pos });
  }
  unsheathe() { if (this._clip('draw', { vol: 0.4 })) return; this._noiseHit({ dur: 0.35, type: 'bandpass', freq: 2200, freqEnd: 5200, q: 4, vol: 0.12, attack: 0.03 }); this._tone({ type: 'triangle', f0: 3200, dur: 0.3, vol: 0.04, delay: 0.3 }); }
  sheathe() { this._noiseHit({ dur: 0.3, type: 'bandpass', freq: 4000, freqEnd: 1600, q: 3, vol: 0.1, attack: 0.02 }); this._tone({ f0: 180, f1: 120, dur: 0.06, vol: 0.12, delay: 0.28 }); }
  uiClick() { if (this._clip('click', { bus: 'ui', vol: 0.32, jitter: 0.03 })) return; if (this.ctx) this._noiseHit({ dur: 0.025, type: 'bandpass', freq: 2600, q: 3, vol: 0.1, bus: this.ui, key: 'ui' }); }
  /** Title / menu: a crisp wood-and-metal tick on hover. */
  uiHover() { if (this._clip('hover', { bus: 'ui', vol: 0.18, jitter: 0.03 })) return; this._sweep('triangle', 520, 180, 0.05, 0.06); }
  /** A deep confirm thud with a small chime above it. */
  uiSelect() { if (this._clip('select', { bus: 'ui', vol: 0.4, jitter: 0 })) return; this._sweep('sine', 140, 55, 0.38, 0.22); this._sweep('sine', 880, 760, 0.5, 0.03); }
  /** A parchment swoosh for tabs. */
  uiTab() { if (this._clip('tab', { bus: 'ui', vol: 0.28, jitter: 0.03 })) return; this._sweep('sine', 260, 420, 0.14, 0.08); }
  _sweep(type, f0, f1, dur, vol) {
    if (!this.ctx) return;
    const ctx = this.ctx, now = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, now);
    o.frequency.exponentialRampToValueAtTime(f1, now + dur * 0.9);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(g).connect(this.ui);
    o.start(now); o.stop(now + dur + 0.02);
  }
  uiOpen() { if (this._clip('bookOpen', { bus: 'ui', vol: 0.35 })) return; if (this.ctx) this._noiseHit({ dur: 0.14, type: 'lowpass', freq: 1400, freqEnd: 500, q: 0.7, vol: 0.12, attack: 0.01, bus: this.ui }); }
  rumble(intensity = 1) {
    this._noiseHit({ dur: 2.4, type: 'lowpass', freq: 90, freqEnd: 50, q: 0.6, vol: 0.6 * intensity, attack: 0.3, buffer: this.brown, bus: this.ambient });
    this._noiseHit({ dur: 1.6, type: 'bandpass', freq: 600, freqEnd: 250, q: 0.8, vol: 0.12 * intensity, attack: 0.5, bus: this.ambient });
  }
  growl(pos, pitch = 1) {
    this._tone({ type: 'sawtooth', f0: 80 * pitch, f1: 55 * pitch, dur: 0.6, vol: 0.12, pos, attack: 0.08, key: 'growl' });
    this._noiseHit({ dur: 0.55, type: 'lowpass', freq: 380 * pitch, q: 2, vol: 0.25, pos, attack: 0.06, key: 'growln' });
  }
  /** A pebble or two of grit ticking down off the rock (the mine settling). */
  pebble(pos) {
    this._noiseHit({ dur: 0.03, type: 'bandpass', freq: 2600 + Math.random() * 2400, q: 4, vol: 0.14, pos, key: 'pebble', jitter: 0.2 });
    this._tone({ type: 'triangle', f0: 1700 + Math.random() * 900, f1: 1200, dur: 0.04, vol: 0.03, pos, delay: 0.09 + Math.random() * 0.1, key: 'pebble2' });
  }
  squeak(pos) { this._tone({ f0: 3200, f1: 4200, dur: 0.06, vol: 0.05, pos, key: 'squeak', jitter: 0.15 }); }

  // --- game sounds -----------------------------------------------------------------
  footstep({ wet = false, soft = false } = {}) {
    if (this._clip('step', { vol: soft ? 0.18 : 0.34, rate: soft ? 0.92 : 1, jitter: 0.08 }) && !wet) return;
    const v = soft ? 0.12 : 0.26;
    this._noiseHit({ dur: 0.09, type: 'lowpass', freq: 520 + Math.random() * 200, q: 0.8, vol: v });
    this._noiseHit({ dur: 0.035, type: 'bandpass', freq: 2200 + Math.random() * 800, q: 1.2, vol: v * 0.35 });
    if (wet) this._noiseHit({ dur: 0.18, type: 'bandpass', freq: 1500, freqEnd: 700, q: 0.9, vol: v * 0.9, attack: 0.01 });
  }

  land(speed) {
    const v = Math.min(0.6, 0.15 + speed * 0.04);
    this._noiseHit({ dur: 0.16, type: 'lowpass', freq: 380, q: 0.7, vol: v });
    this._tone({ f0: 90, f1: 45, dur: 0.14, vol: v * 0.6 });
  }

  impact(kind, speed, pos) {
    const v = Math.min(0.55, speed * 0.07);
    if (v < 0.03) return;
    if (kind === 'crate') {
      // Hollow wooden knock: a damped triangle body + short noise.
      this._tone({ type: 'triangle', f0: 150 + Math.random() * 40, f1: 95, dur: 0.16, vol: v, pos });
      this._noiseHit({ dur: 0.05, type: 'bandpass', freq: 900, q: 1.5, vol: v * 0.7, pos });
    } else {
      this._noiseHit({ dur: 0.07, type: 'lowpass', freq: 650, q: 0.7, vol: v * 0.9, pos }); // wet slap
    }
  }

  grab() { this._noiseHit({ dur: 0.05, type: 'bandpass', freq: 1200, q: 1, vol: 0.12 }); }
  throwWhoosh() { this._noiseHit({ dur: 0.25, type: 'bandpass', freq: 500, freqEnd: 2200, q: 1.5, vol: 0.18, attack: 0.04 }); }

  torchOn() {
    this._noiseHit({ dur: 0.35, type: 'bandpass', freq: 300, freqEnd: 1800, q: 0.9, vol: 0.3, attack: 0.03 });
    this._noiseHit({ dur: 0.06, type: 'highpass', freq: 3000, q: 0.7, vol: 0.12, attack: 0.001 });
  }
  torchOff() {
    this._noiseHit({ dur: 0.3, type: 'bandpass', freq: 1600, freqEnd: 250, q: 0.8, vol: 0.25, attack: 0.01 });
    this._tone({ f0: 120, f1: 60, dur: 0.12, vol: 0.12 });
  }

  pickup() { // success recipe: ascending major third, soft
    this._tone({ type: 'triangle', f0: 523, dur: 0.16, vol: 0.12 });
    this._tone({ type: 'triangle', f0: 659, dur: 0.28, vol: 0.12, delay: 0.09 });
  }
  skillUp() { this._bell({ f: 587, vol: 0.14, dur: 0.7 }); this._bell({ f: 880, vol: 0.1, dur: 0.9, delay: 0.12 }); }
  noteOpen() { if (this._clip('page', { bus: 'ui', vol: 0.32 })) return; this._noiseHit({ dur: 0.22, type: 'bandpass', freq: 3500, freqEnd: 1800, q: 0.6, vol: 0.12, attack: 0.02 }); }
  dialogueOpen() { this._noiseHit({ dur: 0.18, type: 'lowpass', freq: 900, freqEnd: 300, q: 0.7, vol: 0.08, attack: 0.02 }); }
  choice() { this._noiseHit({ dur: 0.03, type: 'bandpass', freq: 2400, q: 3, vol: 0.12 }); }
  eat() {
    for (let i = 0; i < 3; i++) this._tone({ type: 'triangle', f0: 180, f1: 120, dur: 0.06, vol: 0.08, delay: i * 0.14 });
    this._noiseHit({ dur: 0.4, type: 'lowpass', freq: 800, q: 0.6, vol: 0.08, attack: 0.03 });
  }
  hurt() { // error recipe: descending, dark
    this._tone({ type: 'sawtooth', f0: 220, f1: 110, dur: 0.22, vol: 0.12 });
    this._noiseHit({ dur: 0.12, type: 'lowpass', freq: 300, q: 0.7, vol: 0.3 });
  }
  cooked() { this._noiseHit({ dur: 0.5, type: 'highpass', freq: 4000, freqEnd: 2500, q: 0.7, vol: 0.12, attack: 0.02 }); }

  // --- room tone, locks, ladders ------------------------------------------------------
  setRoomTone(droneFreq) {
    if (!this.ctx) return;
    this.beds.drone.filter.frequency.setTargetAtTime(droneFreq, this.ctx.currentTime, 1.2);
  }
  lockOpen() {
    if (this._clip('latch', { vol: 0.5 })) { this._clip('lock', { vol: 0.35, delay: 0.08 }); return; }
    this._tone({ type: 'square', f0: 1900, f1: 1500, dur: 0.03, vol: 0.08 });
    this._tone({ type: 'square', f0: 1300, f1: 900, dur: 0.05, vol: 0.1, delay: 0.09 });
    this._noiseHit({ dur: 0.12, type: 'bandpass', freq: 2600, q: 3, vol: 0.18, attack: 0.002 });
    this._tone({ type: 'triangle', f0: 220, f1: 140, dur: 0.18, vol: 0.12, delay: 0.12 });
  }
  lockRattle() {
    if (this._clip('lock', { vol: 0.28, rate: 1.25 })) return;
    for (let i = 0; i < 3; i++) this._noiseHit({ dur: 0.03, type: 'bandpass', freq: 3200 + i * 300, q: 4, vol: 0.12 });
  }
  pickTick() { this._noiseHit({ dur: 0.015, type: 'bandpass', freq: 4200 + Math.random() * 1500, q: 6, vol: 0.07 }); }
  ladderCreak() { this._tone({ type: 'triangle', f0: 180 + Math.random() * 60, f1: 120, dur: 0.16, vol: 0.06 }); }

  // --- spells -----------------------------------------------------------------------------
  runeStroke() { this._tone({ f0: 900 + Math.random() * 300, f1: 1400, dur: 0.12, vol: 0.025 }); }
  fizzle() { this._noiseHit({ dur: 0.35, type: 'bandpass', freq: 2400, freqEnd: 300, q: 1.2, vol: 0.14, attack: 0.01 }); }
  sparkCast() {
    this._noiseHit({ dur: 0.3, type: 'bandpass', freq: 600, freqEnd: 3500, q: 1, vol: 0.28, attack: 0.02 });
    this._tone({ type: 'sawtooth', f0: 220, f1: 660, dur: 0.18, vol: 0.06 });
  }
  sparkHit(pos) {
    this._noiseHit({ dur: 0.35, type: 'lowpass', freq: 1800, freqEnd: 300, q: 0.7, vol: 0.4, pos });
    this._tone({ f0: 110, f1: 50, dur: 0.25, vol: 0.18, pos });
  }
  ignite(pos) {
    this._noiseHit({ dur: 0.9, type: 'lowpass', freq: 400, freqEnd: 1800, q: 0.6, vol: 0.45, attack: 0.08, pos, rolloff: 0.25 });
    this._tone({ f0: 70, f1: 45, dur: 0.6, vol: 0.2, pos, rolloff: 0.25 });
  }
  crackle(pos) { this._noiseHit({ dur: 0.02, type: 'bandpass', freq: 2000 + Math.random() * 3000, q: 2, vol: 0.3, pos, rolloff: 0.4 }); }
  shove(pull = false) {
    this._tone({ f0: pull ? 60 : 140, f1: pull ? 140 : 55, dur: 0.3, vol: 0.3 });
    this._noiseHit({ dur: 0.35, type: 'bandpass', freq: pull ? 300 : 1200, freqEnd: pull ? 1200 : 250, q: 0.8, vol: 0.3, attack: 0.02 });
  }
  unbind() {
    this._bell({ f: 523, ratio: 2.01, depth: 120, dur: 0.9, vol: 0.12 });
    this._bell({ f: 784, ratio: 2.01, depth: 90, dur: 1.1, vol: 0.09, delay: 0.08 });
    this._bell({ f: 1046, ratio: 2.01, depth: 60, dur: 1.3, vol: 0.06, delay: 0.16 });
  }
  douse(pos) { this._noiseHit({ dur: 1.4, type: 'highpass', freq: 2500, freqEnd: 900, q: 0.6, vol: 0.4, attack: 0.03, pos, rolloff: 0.25 }); }
  acidHiss(pos) { this._noiseHit({ dur: 0.6, type: 'bandpass', freq: 5200, freqEnd: 3000, q: 0.8, vol: 0.22, attack: 0.05, pos }); }

  // --- creatures and the watch ---------------------------------------------------------
  chitter(pos) {
    const n = 3 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) this._noiseHit({ dur: 0.012, type: 'bandpass', freq: 3800 + Math.random() * 1800, q: 5, vol: 0.22, pos, rolloff: 0.45 });
  }
  bite() { this._noiseHit({ dur: 0.06, type: 'bandpass', freq: 1800, q: 2, vol: 0.3 }); this._tone({ type: 'sawtooth', f0: 300, f1: 140, dur: 0.12, vol: 0.08 }); }
  crossbow(pos) {
    this._tone({ type: 'triangle', f0: 190, f1: 120, dur: 0.25, vol: 0.3, pos, rolloff: 0.2 });
    this._noiseHit({ dur: 0.05, type: 'bandpass', freq: 1500, q: 2, vol: 0.3, pos, rolloff: 0.2 });
  }
  boltHit(pos) { this._noiseHit({ dur: 0.08, type: 'lowpass', freq: 900, q: 1, vol: 0.4, pos }); this._tone({ type: 'square', f0: 260, f1: 90, dur: 0.1, vol: 0.06, pos }); }
  boltWhiz() { this._noiseHit({ dur: 0.18, type: 'bandpass', freq: 3000, freqEnd: 900, q: 2, vol: 0.18, attack: 0.02 }); }
  alertSting() { this._tone({ type: 'sawtooth', f0: 98, dur: 0.6, vol: 0.06 }); this._tone({ type: 'sawtooth', f0: 104, dur: 0.6, vol: 0.06 }); }
  /** Doors and hinged things: 'open' | 'close' | 'gate' (heavy, creaking) | 'lid'. */
  door(pos, kind = 'open') {
    if (kind === 'gate') { if (this._clip('doorOpen', { pos, vol: 0.6, rate: 0.85 })) { this._clip('creak', { pos, vol: 0.45, rate: 0.8, delay: 0.2 }); return; } return this.gateCreak(pos); }
    if (kind === 'lid') { if (this._clip('creak', { pos, vol: 0.45 })) { this._clip('latch', { pos, vol: 0.3 }); return; } return this.lockOpen(); }
    if (this._clip(kind === 'close' ? 'doorClose' : 'doorOpen', { pos, vol: 0.55 })) return;
    if (kind === 'close') this.thud(pos); else this.gateCreak(pos);
  }
  gateCreak(pos) { this._tone({ type: 'sawtooth', f0: 70, f1: 140, dur: 1.4, vol: 0.06, pos, attack: 0.2 }); this._noiseHit({ dur: 1.2, type: 'bandpass', freq: 700, freqEnd: 400, q: 6, vol: 0.12, attack: 0.2, pos }); }
  winch() {
    for (let i = 0; i < 6; i++) this._tone({ type: 'square', f0: 120, f1: 80, dur: 0.08, vol: 0.06, delay: i * 0.22 });
    this._noiseHit({ dur: 1.6, type: 'lowpass', freq: 300, q: 0.6, vol: 0.2, attack: 0.2 });
  }
  thud(pos) { this._noiseHit({ dur: 0.3, type: 'lowpass', freq: 220, q: 0.7, vol: 0.5, pos }); this._tone({ f0: 70, f1: 40, dur: 0.3, vol: 0.3, pos }); }

  // --- per-frame ambience ------------------------------------------------------------
  update(dt, { camera, firePos, pumpPos, pumpSurge = 0, torchLit, cookingCount = 0, drips = [] }) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    // Listener follows the camera (position + forward/up).
    const L = this.ctx.listener, now = this.ctx.currentTime;
    camera.getWorldPosition(this._p);
    camera.getWorldDirection(this._f);
    if (L.positionX) {
      L.positionX.setTargetAtTime(this._p.x, now, 0.02); L.positionY.setTargetAtTime(this._p.y, now, 0.02); L.positionZ.setTargetAtTime(this._p.z, now, 0.02);
      L.forwardX.setTargetAtTime(this._f.x, now, 0.02); L.forwardY.setTargetAtTime(this._f.y, now, 0.02); L.forwardZ.setTargetAtTime(this._f.z, now, 0.02);
      L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0;
    } else { L.setPosition(this._p.x, this._p.y, this._p.z); L.setOrientation(this._f.x, this._f.y, this._f.z, 0, 1, 0); }

    this._setBed('fire', 0.9, firePos);
    // Flood trickle grows as you near the south wall of the lowest tier.
    const wd = Math.hypot(8.2 - this._p.z, this._p.y) ;
    this._setBed('water', 0.22 / (1 + wd * 0.5));
    this._setBed('torch', torchLit ? 0.07 : 0.001);
    this._setBed('sizzle', cookingCount > 0 ? 0.2 : 0.001, firePos);
    this._setBed('draft', 0.03 + 0.02 * Math.sin(now * 0.13));

    // Fire crackles.
    this.timers.crackle -= dt;
    if (this.timers.crackle <= 0) {
      this.timers.crackle = 0.04 + Math.random() * 0.35;
      this._noiseHit({ dur: 0.012 + Math.random() * 0.02, type: 'bandpass', freq: 1800 + Math.random() * 2600, q: 2, vol: 0.5 * Math.random() + 0.05, pos: firePos, key: 'crackle' });
    }
    // Water drips: pitched pops from random seep points.
    this.timers.drip -= dt;
    if (this.timers.drip <= 0 && drips.length) {
      this.timers.drip = 0.6 + Math.random() * 2.8;
      const d = drips[Math.floor(Math.random() * drips.length)];
      const f = 1100 + Math.random() * 900;
      this._tone({ f0: f, f1: f * 0.45, dur: 0.07, vol: 0.22, pos: d, rolloff: 0.3 });
      this._tone({ f0: f * 1.6, f1: f * 0.9, dur: 0.05, vol: 0.06, pos: d, rolloff: 0.3, delay: 0.02 });
    }
    // Pump: a metallic clank each time the flywheel surges.
    if (pumpPos && pumpSurge > 0.6 && this.lastSurge <= 0.6) {
      const sp = { pos: pumpPos, rolloff: 0.3 };
      this._tone({ type: 'square', f0: 140, f1: 70, dur: 0.18, vol: 0.12, ...sp });
      this._noiseHit({ dur: 0.1, type: 'bandpass', freq: 2600, q: 4, vol: 0.2, ...sp });
      this._tone({ type: 'sine', f0: 1720, f1: 1600, dur: 0.4, vol: 0.04, ...sp });
    }
    this.lastSurge = pumpSurge;
  }
}
