// Deepseam — the ride up and the epilogue.
//
// A short in-engine cinematic (cinematic-cutscene skill: short shots, one camera
// move each, fades, no hard cut): you haul the winch, the cage lurches, the shaft
// walls slide past, cold light grows overhead, fade to white, then the three-
// sentence epilogue chosen by resolveEnding() from what you actually did.

import * as THREE from 'three';
import { G } from './game.js';
import { resolveEnding } from './data/questState.js';

export class EndingSequence {
  constructor() {
    this.active = false;
    this.t = 0;
    this.shown = false;
  }

  start(method) {
    if (this.active) return;
    const q = G.quest;
    q.setFlag('escapeMethod', method);
    q.setFlag('escaped', true);
    this.method = method;
    this.active = true;
    this.t = 0;
    this.startY = G.liftCage.position.y;
    G.props.drop();
    G.setMode('ending');
    G.hud.hide();
    G.hud.setCinema(true);
    G.torch.root.visible = false;
    G.audio.winch();
    this.ending = resolveEnding();
  }

  update(dt) {
    if (!this.active) return;
    this.t += dt;
    const t = this.t;
    const cage = G.liftCage;
    // Shot 1 (0–2.5 s): the cage lurches; camera inside, looking at the receding Guard Post.
    // Shot 2 (2.5–8 s): tilt up the shaft into the light while rising faster.
    const lift = t < 1 ? 0.15 * t * t : 0.15 + (t - 1) * (0.8 + Math.min(1, (t - 1) / 3) * 3.2);
    cage.position.y = this.startY + lift;
    const eye = new THREE.Vector3(cage.position.x - 0.6, cage.position.y + 1.55, cage.position.z + 0.6);
    G.camera.position.copy(eye);
    const up = Math.min(1, Math.max(0, (t - 2.5) / 3));
    const look = new THREE.Vector3(cage.position.x - 0.6, eye.y - 0.6 + up * 12, cage.position.z + 6 - up * 5.4);
    G.camera.lookAt(look);
    if (t > 0.3 && t < 1.2 && Math.random() < dt * 12) G.audio.winch();
    if (t < 2) G.hud.setCaption(this.method === 'vent' ? 'You came in through the dark, and nobody saw.' : 'The gears bite. The cage lurches upward.');
    else if (t < 5.5) G.hud.setCaption('Cold air. Real air. Light, somewhere far above.');
    else G.hud.setCaption('');
    // Fade to white for the last two seconds.
    const fade = Math.min(1, Math.max(0, (t - 6) / 2));
    G.hud.setFade(fade, true);
    if (t > 8.2 && !this.shown) {
      this.shown = true;
      G.hud.setCinema(false);
      G.hud.showEnding(this.ending);
      G.input.unlock();
    }
  }
}
