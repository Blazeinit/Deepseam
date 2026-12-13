// Deepseam — first-person traversal feel (fp-traversal-animations skill).
//
// Movement stays authoritative in player.js (swept-AABB: mantle reach, ladder trigger, the
// slide's velocity — so collisions always apply). This controller turns the player's
// traversal state into presentation, every frame:
//
//   MANTLING  physics lifts you onto the edge in one step; here the eye follows on a 0.48 s
//             ease-out arc with a pitch dip, both hands pressing down on the lip
//   CLIMBING  hand-over-hand on the rungs: the free hand and the torch hand reach and pull on
//             opposite sine phases (grip on the pull, open on the reach), ±0.025 rad roll
//   SLIDING   (run + C) roll tilts ~3.5°, the eye drops with the crouch, momentum decays 0.65 s
//   LANDING   hard drops (> 6.5 m/s) push a spring-damped knee-bend dip into the camera
//
// Output goes to player.trav { drop, pitch, roll } (read by Player.updateCamera) and to the
// viewmodel's scripted hand anchors. No allocation per frame.

import { G } from './game.js';

const MANTLE_TIME = 0.48;
const easeOut = (t) => 1 - Math.pow(1 - t, 3);

// Hand anchors (camera space, held-object frame — see viewmodel.js).
const R_REACH = [0.2, 0.06, -0.42, 1.55, 0.15, -0.3];
const R_PULL = [0.24, -0.34, -0.4, 1.35, 0.15, -0.3];
const L_REACH = [-0.22, 0.0, -0.44, 0.35, -0.15, 0.2];
const L_PULL = [-0.24, -0.34, -0.42, 0.25, -0.15, 0.2];
const R_MANTLE = [0.24, -0.4, -0.46, 2.15, 0.2, -0.35];
const L_MANTLE = [-0.24, -0.42, -0.46, 0.6, -0.2, 0.3];
const _r = [0, 0, 0, 0, 0, 0], _l = [0, 0, 0, 0, 0, 0];

function mix(out, a, b, t) { for (let i = 0; i < 6; i++) out[i] = a[i] + (b[i] - a[i]) * t; return out; }

export class TraversalController {
  constructor(player, viewmodel) {
    this.player = player;
    this.vm = viewmodel;
    this.mode = 'NONE';
    this.rung = 0;
    this.mantleT = 0;
    this.mantleRise = 0;
    this.dip = 0; this.dipVel = 0;
    this.roll = 0;
    this.owning = false;    // whether we set the viewmodel's scripted hands
    this.rScript = { anchor: _r, pose: 'grip' };
    this.lScript = { anchor: _l, pose: 'grip' };
    player.trav = { drop: 0, pitch: 0, roll: 0 };
    player.onMantle = (rise) => { this.mantleT = MANTLE_TIME; this.mantleRise = rise; };
  }

  /** Hard landings: a knee-bend dip proportional to impact speed. */
  land(speed) {
    if (speed > 6.5) this.dipVel -= Math.min(2.4, (speed - 6.5) * 0.35 + 0.6);
  }

  update(dt, playing) {
    const p = this.player, t = p.trav;
    // Spring-damped landing dip.
    this.dipVel += (-80 * this.dip - 12 * this.dipVel) * dt;
    this.dip += this.dipVel * dt;
    let drop = this.dip, pitch = 0, rollTarget = 0;
    this.mode = 'NONE';

    if (this.mantleT > 0) {
      this.mode = 'MANTLING';
      this.mantleT = Math.max(0, this.mantleT - dt);
      const k = 1 - this.mantleT / MANTLE_TIME;
      // The body is already up there; the eye catches up along an arc.
      drop += -this.mantleRise * (1 - easeOut(k)) + Math.sin(k * Math.PI) * 0.06;
      pitch -= Math.sin(k * Math.PI) * 0.14;
      const push = Math.sin(k * Math.PI);
      mix(_r, R_PULL, R_MANTLE, push); mix(_l, L_PULL, L_MANTLE, push);
      this.rScript.pose = 'claw'; this.lScript.pose = 'grip';
    } else if (p.climbing) {
      this.mode = 'CLIMBING';
      const v = Math.abs(p.vel.y);
      if (v > 0.05) this.rung += dt * 7.5 * Math.sign(p.vel.y || 1);
      const r = Math.sin(this.rung), l = Math.sin(this.rung + Math.PI);
      mix(_r, R_PULL, R_REACH, Math.max(0, r)); mix(_l, L_PULL, L_REACH, Math.max(0, l));
      this.rScript.pose = r > 0 ? 'claw' : 'grip';
      this.lScript.pose = 'grip'; // the torch stays in that fist
      rollTarget = v > 0.05 ? Math.sin(this.rung) * 0.025 : 0;
    } else if (p.slideT > 0) {
      this.mode = 'SLIDING';
      rollTarget = 0.06;
      pitch -= 0.04;
    }

    this.roll += (rollTarget - this.roll) * Math.min(1, dt * 12);
    t.drop = drop; t.pitch = pitch; t.roll = this.roll;

    // Hands: only while traversing in play, and never over another script (the awakening).
    const handsBusy = playing && (this.mode === 'MANTLING' || this.mode === 'CLIMBING') && !(G.combat && G.combat.drawn);
    if (handsBusy) {
      if (!this.owning && (this.vm.script || this.vm.scriptLeft)) return;
      this.owning = true;
      this.vm.script = this.rScript;
      this.vm.scriptLeft = this.lScript;
    } else if (this.owning) {
      this.owning = false;
      this.vm.script = null;
      this.vm.scriptLeft = null;
    }
  }
}
