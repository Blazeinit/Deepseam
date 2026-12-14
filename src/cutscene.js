// Deepseam — in-engine cutscenes (real-time, using the live scene and NPCs).
//
// Craft rules borrowed from the cinematic-cutscene skill, applied in-engine:
//   * a shot list of short shots (each <= 10 s), never one long take
//   * one simple camera move per shot (dolly, truck, tilt)
//   * fade in from black and out to black; never hard-cut from gameplay
//   * gameplay paused underneath; always skippable

import * as THREE from 'three';
import { G } from './game.js';

const ease = (t) => t * t * (3 - 2 * t);

// One of the five blasts: a white flash, a body-blow of sound, the camera thrown.
function blast(i) {
  return () => {
    G.audio.rumble && G.audio.rumble(0.9 - i * 0.08);
    G.audio.impact && G.audio.impact('crate', 9 - i, { x: -7, y: 2, z: 4 });
    G.cutsceneKick = 1;
    G.hud.setFade(0.15, true);
  };
}

/**
 * Opening: a memory of the five blasts -> the culvert three nights on -> the fire and
 * Bram -> the way up. Each shot <= 10 s, one camera move, fades at the edges
 * (cinematic-cutscene skill). `events` fire once at their time; `dim` keeps a shot
 * mostly dark (memory); `shake` scales the camera kick from blasts.
 */
export const OPENING = [
  {
    dur: 7.5, move: 'push-in', dim: 0.72, shake: 1,
    from: { pos: [-6.9, 1.0, 9.2], look: [-6.5, 1.0, 2] },
    to: { pos: [-6.9, 1.0, 8.6], look: [-6.3, 1.4, 2] },
    caption: "Five blasts in the dark. It's the only thing you remember — and you're not sure it's yours.",
    events: [[1.2, blast(0)], [2.1, blast(1)], [2.9, blast(2)], [3.6, blast(3)], [4.2, blast(4)]],
  },
  {
    dur: 5.5, move: 'dolly',
    from: { pos: [-7, 0.9, 8.35], look: [-1, 0.7, 1.5] },
    to: { pos: [-6.8, 1.35, 6.6], look: [1, 0.8, 1.0] },
    caption: 'Three nights since the roof came down.',
  },
  {
    dur: 6.5, move: 'truck',
    from: { pos: [6.6, 1.35, 4.9], look: [4.4, 1.0, 2.7] },
    to: { pos: [5.2, 1.25, 5.3], look: [4.2, 1.0, 2.6] },
    caption: 'Bram, to the fire — "Three nights. Nobody\'s coming down for us, old man. Keep it lit anyway."',
    events: [[0.9, () => {
      if (G.voice) G.voice.say('bram', "Three nights. Nobody's coming down for us, old man. Keep it lit anyway.", { dist: 3, lip: G.npcs.lipFor('bram') });
      if (G.score) G.score.duck(true);
    }], [4.8, () => G.score && G.score.duck(false)]],
  },
  {
    dur: 5.0, move: 'tilt',
    from: { pos: [0.5, 1.6, -0.5], look: [-2, 0.4, -2.8] },
    to: { pos: [0.5, 1.6, -0.5], look: [-6.5, 3.8, -10] },
    caption: 'And the only way out is up.',
  },
];

export class Cutscene {
  constructor(camera, hud, shots) {
    this.camera = camera;
    this.hud = hud;
    this.shots = shots;
    this.t = 0;
    this.index = 0;
    this.done = false;
    this.onFinish = null;
    this._a = new THREE.Vector3();
    this._b = new THREE.Vector3();
    this._la = new THREE.Vector3();
    this._lb = new THREE.Vector3();
  }

  start() {
    this.t = 0; this.index = 0; this.done = false;
    for (const sh of this.shots) if (sh.events) for (const ev of sh.events) ev.done = false;
    this.hud.setCinema(true);
    this.hud.setFade(1);
  }

  skip() { if (!this.done) this._finish(); }

  update(dt) {
    if (this.done) return;
    const shot = this.shots[this.index];
    this.t += dt;
    const k = Math.min(1, this.t / shot.dur);
    const e = ease(k);
    this._a.fromArray(shot.from.pos); this._b.fromArray(shot.to.pos);
    this._la.fromArray(shot.from.look); this._lb.fromArray(shot.to.look);
    this.camera.position.lerpVectors(this._a, this._b, e);
    this.camera.lookAt(this._la.lerp(this._lb, e));

    // Timed events (once each).
    if (shot.events) for (const ev of shot.events) if (!ev.done && this.t >= ev[0]) { ev.done = true; ev[1](); }
    // Blast kick: a decaying shake on top of the authored move.
    if (shot.shake && G.cutsceneKick > 0) {
      const k = G.cutsceneKick * shot.shake;
      this.camera.position.x += (Math.random() - 0.5) * 0.12 * k;
      this.camera.position.y += (Math.random() - 0.5) * 0.1 * k;
      this.camera.rotation.z += (Math.random() - 0.5) * 0.06 * k;
      G.cutsceneKick = Math.max(0, G.cutsceneKick - dt * 2.4);
    }
    // Fade: in over the first 0.8 s of each shot, out over the last 0.5 s; memories stay dim.
    const fadeIn = Math.min(1, this.t / 0.8);
    const fadeOut = Math.min(1, (shot.dur - this.t) / 0.5);
    const flash = G.cutsceneKick > 0.6;
    this.hud.setFade(flash ? (G.cutsceneKick - 0.6) * 1.2 : Math.max(shot.dim || 0, 1 - Math.min(fadeIn, fadeOut)), flash);
    this.hud.setCaption(this.t > 0.6 && this.t < shot.dur - 0.6 ? shot.caption : '');

    if (this.t >= shot.dur) {
      this.index++;
      this.t = 0;
      if (this.index >= this.shots.length) this._finish();
    }
  }

  _finish() {
    this.done = true;
    this.hud.setCaption('');
    this.hud.setCinema(false);
    this.hud.setFade(0);
    if (this.onFinish) this.onFinish();
  }
}
