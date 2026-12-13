// Deepseam — recorded sound clips (public/audio/, CC0: Kenney and the "80 CC0 RPG SFX" pack;
// see public/audio/CREDITS.txt).
//
// Loaded with THREE.AudioLoader once the engine's AudioContext exists (first user gesture).
// THREE's loader decodes on THREE.AudioContext, which we point at the engine's context first,
// so there is still exactly one AudioContext and every clip plays through the engine's buses
// (master volume, compressor and cave reverb apply). Positional clips use the engine's panner.
//
// play(set, opts) picks a random variant (never the same one twice running), jitters the pitch
// a little and returns true; it returns false while the set hasn't loaded, so every caller
// keeps its procedural sound as the fallback.

import * as THREE from 'three';

const SETS = {
  swing: ['sword/swing1', 'sword/swing2', 'sword/swing3'],
  draw: ['sword/draw1', 'sword/draw2', 'sword/draw3'],
  hit: ['sword/hit1', 'sword/hit2'],
  clang: ['sword/clang1', 'sword/clang2', 'sword/clang3'],
  step: ['steps/step0', 'steps/step1', 'steps/step2', 'steps/step3', 'steps/step4', 'steps/step5', 'steps/step6', 'steps/step7', 'steps/step8', 'steps/step9'],
  doorOpen: ['doors/open1', 'doors/open2'],
  doorClose: ['doors/close1', 'doors/close2', 'doors/close3', 'doors/close4'],
  creak: ['doors/creak1', 'doors/creak2', 'doors/creak3'],
  lock: ['doors/lock1', 'doors/lock2', 'doors/lock3'],
  latch: ['doors/latch'],
  click: ['ui/click1', 'ui/click2', 'ui/click3'],
  hover: ['ui/hover1', 'ui/hover2'],
  select: ['ui/select'],
  tab: ['ui/tab'],
  bookOpen: ['ui/book_open'],
  bookClose: ['ui/book_close'],
  page: ['ui/page'],
};

export class SampleBank {
  constructor(engine) {
    this.engine = engine;
    this.buffers = {};       // set -> AudioBuffer[]
    this.last = {};          // set -> last index played
    this.loading = false;
  }

  /** Start loading every clip (call once the engine's AudioContext exists). */
  load() {
    const ctx = this.engine.ctx;
    if (this.loading || !ctx) return;
    this.loading = true;
    THREE.AudioContext.setContext(ctx); // THREE.AudioLoader decodes on the engine's context
    const loader = new THREE.AudioLoader();
    const base = `${import.meta.env.BASE_URL}audio/`;
    for (const [set, files] of Object.entries(SETS)) {
      this.buffers[set] = [];
      for (const f of files) {
        loader.load(`${base}${f}.mp3`, (buf) => this.buffers[set].push(buf), undefined,
          () => console.warn(`[audio] could not load ${f}.mp3 (procedural sound stays in use)`));
      }
    }
  }

  has(set) { const b = this.buffers[set]; return !!(b && b.length); }

  /**
   * Play a clip from `set`. opts: bus ('sfx' | 'ui' | 'ambient'), vol, rate, jitter (pitch
   * spread), pos (world position for a panned emitter), delay (s).
   */
  play(set, { bus = 'sfx', vol = 0.6, rate = 1, jitter = 0.06, pos = null, delay = 0 } = {}) {
    const e = this.engine, list = this.buffers[set];
    if (!e.ctx || !list || !list.length) return false;
    let i = Math.floor(Math.random() * list.length);
    if (list.length > 1 && i === this.last[set]) i = (i + 1) % list.length;
    this.last[set] = i;
    const ctx = e.ctx, now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = list[i];
    src.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * jitter);
    const g = ctx.createGain();
    g.gain.value = Math.min(0.8, vol);
    const out = e._out(pos, e[bus] || e.sfx);
    src.connect(g).connect(out.node);
    src.start(now);
    src.onended = () => { src.disconnect(); g.disconnect(); out.done(); };
    return true;
  }
}
