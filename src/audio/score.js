// Deepseam — the opening score (procedural, Web Audio).
//
// One cue for the title and the opening: a low, slowly breathing drone (two detuned
// saws through a moving low-pass) under a sparse D-minor bell motif with long reverb tails.
// Rules from ui-sound-design: one shared AudioContext (the engine's), exponential ramps,
// never ramp to exactly 0, conservative gain. Everything routes to the engine's ambient bus,
// so the master volume and the cave reverb apply.
//
//   score.start()   fade in over 4 s
//   score.duck(on)  dip under dialogue
//   score.stop(s)   fade out and free the voices

const MOTIF = [
  // [beat, semitones above D3, length in beats]
  [0, 12, 3], [3, 15, 1], [4, 14, 4], [8, 10, 2], [10, 12, 6],
  [16, 7, 3], [19, 10, 1], [20, 12, 4], [24, 15, 2], [26, 14, 6],
];
const D3 = 146.83;
const BEAT = 0.86; // seconds

export class OpeningScore {
  constructor(audio) {
    this.audio = audio;
    this.playing = false;
    this.nodes = [];
    this.timer = null;
  }

  start() {
    const a = this.audio;
    if (this.playing || !a || !a.ctx) return;
    this.playing = true;
    const ctx = a.ctx, now = ctx.currentTime;
    this.out = ctx.createGain();
    this.out.gain.setValueAtTime(0.0001, now);
    this.out.gain.exponentialRampToValueAtTime(0.5, now + 4);
    this.out.connect(a.ambient);
    if (a.reverbSend) this.out.connect(a.reverbSend);

    // Drone: D2 + A2, detuned saws, a low-pass that breathes every ~11 s.
    this.lp = ctx.createBiquadFilter();
    this.lp.type = 'lowpass';
    this.lp.frequency.setValueAtTime(220, now);
    this.lp.Q.value = 0.9;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.09;
    const lfoAmt = ctx.createGain();
    lfoAmt.gain.value = 140;
    lfo.connect(lfoAmt).connect(this.lp.frequency);
    lfo.start(now);
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.11;
    this.lp.connect(droneGain).connect(this.out);
    this.nodes.push(lfo);
    for (const [f, det] of [[73.42, -6], [73.42, 5], [110, -3], [110, 4], [36.71, 0]]) {
      const o = ctx.createOscillator();
      o.type = f < 50 ? 'sine' : 'sawtooth';
      o.frequency.value = f;
      o.detune.value = det;
      const g = ctx.createGain();
      g.gain.value = f < 50 ? 0.9 : 0.35;
      o.connect(g).connect(this.lp);
      o.start(now);
      this.nodes.push(o);
    }
    this.bar = 0;
    this._schedule(now + 2.5);
  }

  /** Schedule one pass of the motif, then queue the next a little before it ends. */
  _schedule(t0) {
    if (!this.playing) return;
    const a = this.audio, ctx = a.ctx;
    const transpose = [0, 0, -2, 0][this.bar++ % 4];
    for (const [beat, semi, len] of MOTIF) this._bell(t0 + beat * BEAT, D3 * Math.pow(2, (semi + transpose) / 12), len * BEAT);
    const passLen = 32 * BEAT;
    const wait = (t0 + passLen - ctx.currentTime - 1) * 1000;
    this.timer = setTimeout(() => this._schedule(t0 + passLen), Math.max(0, wait));
  }

  /** A soft struck tone: sine + quiet octave partial, slow exponential decay. */
  _bell(at, f, len) {
    const ctx = this.audio.ctx;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.07, at + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, at + Math.max(1.6, len * 1.4));
    g.connect(this.out);
    for (const [mul, v] of [[1, 1], [2.01, 0.18], [3.0, 0.05]]) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f * mul;
      const pg = ctx.createGain();
      pg.gain.value = v;
      o.connect(pg).connect(g);
      o.start(at);
      o.stop(at + Math.max(1.7, len * 1.45));
    }
  }

  duck(on) {
    if (!this.playing) return;
    const t = this.audio.ctx.currentTime;
    this.out.gain.cancelScheduledValues(t);
    this.out.gain.setTargetAtTime(on ? 0.18 : 0.5, t, 0.4);
  }

  stop(fade = 3) {
    if (!this.playing) return;
    this.playing = false;
    clearTimeout(this.timer);
    const ctx = this.audio.ctx, t = ctx.currentTime;
    this.out.gain.cancelScheduledValues(t);
    this.out.gain.setValueAtTime(Math.max(0.0001, this.out.gain.value), t);
    this.out.gain.exponentialRampToValueAtTime(0.0001, t + fade);
    for (const n of this.nodes) { try { n.stop(t + fade + 0.1); } catch { /* already stopped */ } }
    const out = this.out;
    setTimeout(() => out.disconnect(), (fade + 0.5) * 1000);
    this.nodes = [];
  }
}
