// Deepseam — voices (rpg-voice-audio skill).
//
// NPC lines use the browser's speech synthesis with a per-character profile (pitch, rate,
// preferred voice) and distance attenuation; subtitles are always on (the dialogue window
// and bark captions). Grunts, growls and hisses are synthesised on the game's own
// AudioContext (AudioEngine.sfx bus), so there is one context and one volume chain.
// If speech synthesis is missing (some browsers, headless tests) speaking is a no-op.
//
// Recorded voices: lines generated offline with Kokoro-82M (tools/voices/generate.py) live in
// public/audio/voices/<voiceKey>.mp3 with an index.json. say()/speakLines() play recordings in
// order on the engine's AudioContext — the jaw follows each clip's loudness through an
// AnalyserNode — and fall back to speech synthesis for any line not (yet) recorded.

import * as THREE from 'three';
import { voiceKey } from './voiceKey.js';

const _wave = new Float32Array(512);

export const VOICE_PROFILES = {
  warden: { pitch: 0.72, rate: 0.9, hint: 'male' },     // deep, clipped: Captain Garrick
  miner: { pitch: 0.8, rate: 0.88, hint: 'male' },      // old timberman, tired: Bram
  smelter: { pitch: 1.08, rate: 1.04, hint: 'female' }, // quick, sharp: Maren
  scholar: { pitch: 1.05, rate: 0.96, hint: 'uk' },
  spirit: { pitch: 0.58, rate: 0.78, hint: 'male' },
};
export const NPC_VOICE = { bram: 'miner', maren: 'smelter', garrick: 'warden', quartermaster: 'smelter', alchemist: 'scholar', fence: 'miner', tollguard: 'warden' };

export class VoiceActing {
  constructor(audio) {
    this.audio = audio;                       // AudioEngine (for ctx + sfx bus)
    this.synth = typeof window !== 'undefined' && window.speechSynthesis ? window.speechSynthesis : null;
    this.enabled = true;
    this.volume = 0.85;
    this.voices = [];
    if (this.synth) {
      const load = () => { try { this.voices = this.synth.getVoices(); } catch { this.voices = []; } };
      load();
      this.synth.onvoiceschanged = load;
    }
  }

  setEnabled(on) { this.enabled = on; if (!on) this.stop(); }

  /** Fetch the recordings index (once; missing index = speech synthesis only). */
  loadRecordings() {
    if (this._indexReq) return this._indexReq;
    this.recorded = {};
    this.buffers = new Map();
    this._indexReq = fetch(`${import.meta.env.BASE_URL}audio/voices/index.json`)
      .then((r) => (r.ok ? r.json() : {})).then((j) => { this.recorded = j || {}; })
      .catch(() => { this.recorded = {}; });
    return this._indexReq;
  }

  _buffer(id) {
    if (this.buffers.has(id)) return this.buffers.get(id);
    const ctx = this.audio && this.audio.ctx;
    if (!ctx) return Promise.resolve(null);
    THREE.AudioContext.setContext(ctx);
    const p = new THREE.AudioLoader().loadAsync(`${import.meta.env.BASE_URL}audio/voices/${id}.mp3`).catch(() => null);
    this.buffers.set(id, p);
    if (this.buffers.size > 40) this.buffers.delete(this.buffers.keys().next().value); // small LRU
    return p;
  }

  /** One line from one NPC (barks, the opening). opts: { dist, maxRange, lip, pos } */
  /** Is anyone (recording or speech synthesis) talking right now? Barks wait for silence. */
  get busy() { return !!this._src || !!(this.synth && this.synth.speaking); }

  say(npc, text, opts = {}) { return this.speakLines(npc, [text], opts); }

  /**
   * Speak several lines in order. Recorded lines play from the Kokoro clips; if any line has
   * no recording, the whole set goes to speech synthesis so the delivery stays consistent.
   */
  async speakLines(npc, lines, { dist = 0, maxRange = 14, lip = null, pos = null } = {}) {
    this.stop();
    const token = (this._token = (this._token || 0) + 1);
    lines = lines.filter(Boolean);
    if (!lines.length) return;
    await this.loadRecordings();
    const ids = lines.map((t) => voiceKey(npc, t));
    const atten = Math.max(0, 1 - dist / maxRange);
    const a = this.audio;
    if (!this.enabled || !a || !a.ctx || !ids.every((id) => this.recorded[id]) || atten <= 0.05) {
      return this.speak(lines.join(' '), NPC_VOICE[npc] || 'warden', dist, maxRange, lip);
    }
    if (lip) { lip.startTalking(); this._lip = lip; }
    if (globalThis.__deepseamScore) globalThis.__deepseamScore.duck(true);
    for (const id of ids) {
      const buf = await this._buffer(id);
      if (token !== this._token) return;          // interrupted by a newer line
      if (!buf) continue;
      await this._play(buf, atten, pos, lip, token);
      if (token !== this._token) return;
    }
    if (lip) { lip.drive(null); lip.stopTalking(); }
    if (globalThis.__deepseamScore) globalThis.__deepseamScore.duck(false);
  }

  _play(buf, atten, pos, lip, token) {
    const a = this.audio, ctx = a.ctx;
    return new Promise((resolve) => {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const g = ctx.createGain();
      g.gain.value = this.volume * atten;
      const an = ctx.createAnalyser();
      an.fftSize = 1024;
      const out = a._out(pos, a.master);
      src.connect(g).connect(an).connect(out.node);
      this._src = src;
      this._analyser = an;
      this._drive = lip;
      src.onended = () => { src.disconnect(); g.disconnect(); an.disconnect(); out.done(); if (this._src === src) { this._src = null; this._analyser = null; } resolve(); };
      src.start();
      if (token !== this._token) { try { src.stop(); } catch { /* not started */ } }
    });
  }

  /** Per frame: the speaking jaw follows the recording's loudness. */
  update() {
    if (!this._analyser || !this._drive) return;
    this._analyser.getFloatTimeDomainData(_wave);
    let sum = 0;
    for (let i = 0; i < _wave.length; i++) sum += _wave[i] * _wave[i];
    this._drive.drive(Math.sqrt(sum / _wave.length));
  }

  /** Speak a line. Brackets ([topic]) are stripped; quiet or silent with distance. */
  speak(text, profileName = 'warden', distanceMeters = 0, maxRange = 14, lipSync = null) {
    if (!text) return;
    if (this._lip) this._lip.stopTalking();
    clearTimeout(this._lipTimer);
    const clean = String(text).replace(/[[\]]/g, '').replace(/^"|"$/g, '');
    const atten = Math.max(0, 1 - distanceMeters / maxRange);
    // No speech (muted, unsupported, out of range): the jaw still moves for the subtitle.
    if (!this.enabled || !this.synth || atten <= 0.05) {
      if (lipSync) {
        this._lip = lipSync;
        lipSync.startTalking();
        this._lipTimer = setTimeout(() => lipSync.stopTalking(), Math.min(9000, 400 + clean.split(/\s+/).length * 280));
      }
      return;
    }
    this.synth.cancel();
    const prof = VOICE_PROFILES[profileName] || VOICE_PROFILES.warden;
    const u = new SpeechSynthesisUtterance(clean);
    u.pitch = prof.pitch; u.rate = prof.rate; u.volume = this.volume * atten * (this.audio ? this.audio.volume ?? 1 : 1);
    if (this.voices.length) {
      const en = this.voices.filter((v) => v.lang && v.lang.startsWith('en'));
      u.voice = en.find((v) => v.name.toLowerCase().includes(prof.hint)) || en[0] || null;
    }
    if (lipSync) {
      this._lip = lipSync;
      u.onstart = () => lipSync.startTalking();
      u.onboundary = () => lipSync.pulseWord();
      u.onend = () => lipSync.stopTalking();
      u.onerror = () => lipSync.stopTalking();
    }
    try { this.synth.speak(u); } catch { if (lipSync) lipSync.stopTalking(); }
  }

  stop() {
    this._token = (this._token || 0) + 1;
    if (this._src) { try { this._src.stop(); } catch { /* already stopped */ } this._src = null; }
    if (this._drive) { this._drive.drive(null); this._drive = null; }
    this._analyser = null;
    clearTimeout(this._lipTimer);
    if (this._lip) { this._lip.stopTalking(); this._lip = null; }
    if (this.synth) { try { this.synth.cancel(); } catch { /* ignore */ } }
  }

  /** Procedural vocalisation: 'human_hit' | 'power_attack' | 'monster_growl' | 'spider_hiss'. */
  playGrunt(type = 'human_hit', distanceMeters = 0) {
    const a = this.audio;
    if (!this.enabled || !a || !a.ctx) return;
    const atten = Math.max(0, 1 - distanceMeters / 16);
    if (atten <= 0.05) return;
    const ctx = a.ctx, now = ctx.currentTime;
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    filter.connect(gain).connect(a.sfx);
    if (type === 'spider_hiss') {
      const len = Math.floor(ctx.sampleRate * 0.25);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buf;
      filter.type = 'bandpass'; filter.frequency.setValueAtTime(3400, now); filter.Q.value = 3;
      gain.gain.setValueAtTime(0.22 * this.volume * atten, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      noise.connect(filter);
      noise.start(now);
      return;
    }
    const osc = ctx.createOscillator();
    if (type === 'monster_growl') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(95, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.45);
      filter.type = 'lowpass'; filter.frequency.setValueAtTime(320, now);
      gain.gain.setValueAtTime(0.28 * this.volume * atten, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(type === 'power_attack' ? 145 : 120, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.18);
      filter.type = 'lowpass'; filter.frequency.setValueAtTime(480, now);
      gain.gain.setValueAtTime(0.25 * this.volume * atten, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    }
    osc.connect(filter);
    osc.start(now);
    osc.stop(now + 0.5);
  }
}
