// Deepseam — in-engine cutscenes (real-time, using the live scene and NPCs).
//
// Craft rules borrowed from the cinematic-cutscene skill, applied in-engine:
//   * a shot list of short shots (each <= 10 s), never one long take
//   * one simple camera move per shot (dolly, truck, tilt)
//   * fade in from black and out to black; never hard-cut from gameplay
//   * gameplay paused underneath; always skippable

import * as THREE from 'three';

const ease = (t) => t * t * (3 - 2 * t);

/** Opening: wake in the culvert -> the fire and Bram -> the way up. */
export const OPENING = [
  {
    dur: 5.5, move: 'dolly',
    from: { pos: [-7, 0.9, 8.35], look: [-1, 0.7, 1.5] },
    to: { pos: [-6.8, 1.35, 6.6], look: [1, 0.8, 1.0] },
    caption: 'Three nights since the roof came down.',
  },
  {
    dur: 5.0, move: 'truck',
    from: { pos: [6.6, 1.35, 4.9], look: [4.4, 1.0, 2.7] },
    to: { pos: [5.2, 1.25, 5.3], look: [4.2, 1.0, 2.6] },
    caption: 'Someone has kept a fire alive down here.',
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

    // Fade: in over the first 0.8 s of each shot, out over the last 0.5 s.
    const fadeIn = Math.min(1, this.t / 0.8);
    const fadeOut = Math.min(1, (shot.dur - this.t) / 0.5);
    this.hud.setFade(1 - Math.min(fadeIn, fadeOut));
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
