// Deepseam — the first-person viewmodel (fp-hands-viewmodel skill).
//
//   LEFT hand   holds the torch (grip pose); lowers when the torch is out.
//   RIGHT hand  sword drawn -> mounted on the hilt (grip), moves with every swing;
//               drawing a rune -> raised, fingers splayed, then a curled recoil on release;
//               carrying a prop -> reaches out in a claw / pinch;
//               E on something -> a quick reach-and-press (anticipation, snap, recovery);
//               otherwise lowered out of view.
//
// Rendering: every viewmodel mesh is drawn after the world (transparent queue, renderOrder
// 10+) right after a depth clear, so hands never slice into walls yet still occlude
// themselves correctly. They receive world light and shadow, but cast none.
//
// Secondary motion on the whole rig: figure-eight walk bob scaled by ground speed, a
// look-sway spring (stiffness 120, damping 14, clamped to ±0.06 rad), slow breathing.
//
// Debug: window.DEBUG_HANDS = true, then F4 cycles the right hand through
// idle / grip / pinch / cast / claw / fist with joint axes shown.

import * as THREE from 'three';
import { G } from '../game.js';
import { Hand, POSES, makeHandMaterials } from './hands.js';

const DEBUG_POSES = ['idle', 'grip', 'pinch', 'cast', 'claw', 'fist'];

// Anchor poses for each arm, in camera space, expressed as the held object's frame
// (+Y along the held axis, +Z back toward the forearm). [x, y, z, rx, ry, rz]
const LEFT = {
  lit: [-0.22, -0.21, -0.52, 0.18, -0.12, 0.16],
  low: [-0.25, -0.36, -0.48, 0.5, -0.2, 0.3],
};
const LEFT_JAB_BACK = [-0.24, -0.27, -0.45, 0.3, -0.2, 0.25];
const LEFT_JAB = [-0.1, -0.18, -0.78, -0.25, 0.05, 0.1];
const RIGHT = {
  hidden: [0.34, -0.78, -0.42, 0.9, 0.1, -0.2],
  cast: [0.17, -0.2, -0.46, 1.45, 0.25, -0.35],
  carry: [0.22, -0.3, -0.52, 1.05, 0.2, -0.3],
  press: [0.16, -0.22, -0.66, 1.2, 0.2, -0.25],
};

/** Viewmodel material: drawn in the late transparent queue so it lands after the depth clear. */
export function prepViewmodelMesh(o, order = 10) {
  if (!o.isMesh && !o.isSprite) return;
  o.renderOrder = order;
  o.castShadow = false;
  o.receiveShadow = !o.isSprite;
  o.frustumCulled = false;
  const m = o.material;
  if (!m) return;
  if (!o.isSprite) { m.transparent = true; m.depthWrite = true; m.opacity = 1; }
  m.depthTest = true;
}

function dampPose(cur, tgt, k) { for (let i = 0; i < 6; i++) cur[i] += (tgt[i] - cur[i]) * k; }
function setAnchor(obj, p) { obj.position.set(p[0], p[1], p[2]); obj.rotation.set(p[3], p[4], p[5]); }

export class Viewmodel {
  constructor(camera) {
    this.camera = camera;
    this.root = new THREE.Group();
    this.root.name = 'viewmodelRoot';
    camera.add(this.root);

    // A tiny invisible mesh that clears depth just before the viewmodel draws.
    const clearer = new THREE.Mesh(new THREE.PlaneGeometry(0.001, 0.001), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, transparent: true }));
    clearer.renderOrder = 9;
    clearer.frustumCulled = false;
    clearer.position.z = -0.5;
    clearer.onBeforeRender = (renderer) => renderer.clearDepth();
    this.root.add(clearer);

    const mats = makeHandMaterials();
    this.mats = mats;
    this.left = new Hand('left', mats);
    this.right = new Hand('right', mats);
    this.leftAnchor = new THREE.Group();
    this.rightAnchor = new THREE.Group();
    this.root.add(this.leftAnchor, this.rightAnchor);
    this.left.mountTo(this.leftAnchor);
    this.left.setPose('grip');
    this.left.apply(POSES.grip, true);
    this.right.unmount(this.rightAnchor);
    this.right.mountTo(this.rightAnchor);
    this.lp = [...LEFT.lit];
    this.rp = [...RIGHT.hidden];
    setAnchor(this.leftAnchor, this.lp);
    setAnchor(this.rightAnchor, this.rp);

    // The torch moves into the left fist (its grip point sits 0.1 m below its origin).
    const torch = G.torch;
    this.left.gripSocket.add(torch.root);
    torch.root.position.set(0, 0.14, 0);
    torch.root.rotation.set(0, 0, 0);
    torch.viewmodel = this;

    this.root.traverse((o) => prepViewmodelMesh(o));
    torch.root.traverse((o) => prepViewmodelMesh(o, o.isSprite ? 11 : 10));

    // Rune scorch: faint blue burns on the casting hand's knuckles once Magic reaches 2.
    this.scorch = new THREE.Group();
    const burn = new THREE.MeshBasicMaterial({ color: 0x5fb8ff, transparent: true, opacity: 0.85 });
    for (let i = 0; i < 3; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 6, 4), burn);
      b.position.set(-0.026 + i * 0.02, 0.08 - i * 0.003, 0.016);
      prepViewmodelMesh(b, 11);
      this.scorch.add(b);
    }
    this.scorch.visible = false;
    this.right.wrist.add(this.scorch);

    // Casting glow at the fingertips while a rune is drawn.
    this.castLight = new THREE.PointLight(0x5fe6cd, 0, 1.2, 2);
    this.right.wrist.add(this.castLight);
    this.castLight.position.set(0, 0.14, -0.03);

    // Secondary motion state.
    this.t = 0;
    this.swayX = 0; this.swayY = 0; this.swayVX = 0; this.swayVY = 0;
    this.mode = 'hidden';
    this.press = -1;          // interact animation timer (s), -1 = idle
    this.recoil = 0;          // spell release recoil (s)
    this.swordMounted = false;
    this.debugIndex = 0;
    this.hidden = false;
    this.scriptLeft = null;   // same, for the left hand
    this.script = null;       // { anchor: [x,y,z,rx,ry,rz], pose } — scripted right hand (awakening)
  }

  setScorched(on) {
    this.scorch.visible = on;
    this.mats.skin.emissive.setHex(on ? 0x061826 : 0x000000);
  }

  /** E pressed on something: a quick reach-and-press with the free hand. */
  interact() { if (!this.swordMounted) this.press = 0; }
  /** Bash: the left hand jabs (torch first when lit). */
  jab() { this.jabT = 0.32; }

  /** A rune was released: curled recoil. */
  castRelease() { this.recoil = 0.32; }

  update(dt) {
    const melee = G.combat, spells = G.spells, player = G.player, input = G.input;
    this.t += dt;
    // Cutscenes hide everything; while the torch is put away (waking, the ending) only a
    // scripted right hand may show.
    this.root.visible = !this.hidden && (G.torch.root.visible || !!this.script || !!this.scriptLeft);
    this.left.root.visible = G.torch.root.visible || !!this.scriptLeft;
    if (!this.root.visible) return;

    // ---- right hand: which job? ----------------------------------------------------------
    const swordUp = !!(melee && melee.drawn && melee.blade);
    if (swordUp && this.right.root.parent !== melee.root) {
      this.right.mountTo(melee.root);
      this.swordMounted = true;
      this.right.setPose('grip');
    } else if (!swordUp && this.right.root.parent !== this.rightAnchor) {
      this.right.mountTo(this.rightAnchor);
      this.swordMounted = false;
      this.rp = [...RIGHT.hidden];
    }
    const debug = typeof window !== 'undefined' && window.DEBUG_HANDS;
    if (debug && input.wasPressed('F4')) {
      this.debugIndex = (this.debugIndex + 1) % DEBUG_POSES.length;
      G.toast(`Right hand pose: ${DEBUG_POSES[this.debugIndex]}`, '', 1200);
    }
    this.right.showAxes(!!debug); this.left.showAxes(!!debug);

    let rTarget = RIGHT.hidden, rPose = 'idle';
    if (!this.swordMounted) {
      if (this.script) { rTarget = this.script.anchor; rPose = this.script.pose; }
      else if (debug) { rTarget = RIGHT.cast; rPose = DEBUG_POSES[this.debugIndex]; }
      else if (spells && spells.drawing) { rTarget = RIGHT.cast; rPose = 'cast'; }
      else if (this.recoil > 0) { rTarget = RIGHT.cast; rPose = 'fist'; }
      else if (G.props.held) { rTarget = RIGHT.carry; rPose = G.props.held.type === 'crate' ? 'claw' : 'pinch'; }
      else if (this.press >= 0) { rTarget = RIGHT.press; rPose = 'pinch'; }
      this.right.setPose(rPose);
      // Action curve for the press: 0.12 s anticipation, 0.08 s snap, 0.28 s ease-out.
      let k = 1 - Math.exp(-12 * dt);
      if (this.press >= 0) {
        this.press += dt;
        const p = this.press;
        if (p < 0.12) { rTarget = RIGHT.carry; k = 1 - Math.exp(-18 * dt); }
        else if (p < 0.2) { rTarget = RIGHT.press; k = 1 - Math.exp(-40 * dt); }
        else if (p < 0.48) { rTarget = RIGHT.carry; k = 1 - Math.exp(-9 * dt); }
        else this.press = -1;
      }
      dampPose(this.rp, rTarget, k);
      setAnchor(this.rightAnchor, this.rp);
      this.right.root.visible = this.rp[1] > -0.7 || rTarget !== RIGHT.hidden;
    } else this.right.root.visible = true;
    if (this.recoil > 0) this.recoil -= dt;
    this.castLight.intensity = spells && spells.drawing && !this.swordMounted ? 0.6 + 0.25 * Math.sin(this.t * 20) : 0;
    this.right.update(dt, rPose === 'fist' ? 30 : 14);

    // ---- left hand: the torch -------------------------------------------------------------
    let lt = this.scriptLeft ? this.scriptLeft.anchor : G.torch.lit ? LEFT.lit : LEFT.low;
    if (this.jabT > 0) { this.jabT -= dt; lt = this.jabT > 0.2 ? LEFT_JAB_BACK : LEFT_JAB; }
    this.left.setPose(this.scriptLeft ? this.scriptLeft.pose : 'grip');
    dampPose(this.lp, lt, 1 - Math.exp(-(this.jabT > 0 ? 30 : this.scriptLeft ? 10 : 8) * dt));
    setAnchor(this.leftAnchor, this.lp);
    this.left.update(dt);

    // ---- secondary motion on the whole rig -------------------------------------------------
    // Look sway: a spring driven by mouse velocity, clamped to ±0.06 rad.
    const fx = -input.mouseDX * 0.0009, fy = -input.mouseDY * 0.0009;
    const STIFF = 120, DAMP = 14;
    this.swayVX += (fx / Math.max(dt, 1e-3) * 0.016 - STIFF * this.swayX - DAMP * this.swayVX) * dt;
    this.swayVY += (fy / Math.max(dt, 1e-3) * 0.016 - STIFF * this.swayY - DAMP * this.swayVY) * dt;
    this.swayX = Math.max(-0.06, Math.min(0.06, this.swayX + this.swayVX * dt));
    this.swayY = Math.max(-0.06, Math.min(0.06, this.swayY + this.swayVY * dt));
    // Walk bob: figure-eight Lissajous, scaled by ground speed.
    const sp = player.grounded ? Math.min(1, Math.hypot(player.vel.x, player.vel.z) / 4) : 0;
    this.phase = (this.phase || 0) + dt * (4 + sp * 6);
    const bx = Math.cos(this.phase) * 0.012 * sp;
    const by = -Math.abs(Math.sin(this.phase)) * 0.014 * sp;
    // Breathing when still.
    const br = Math.sin(this.t * Math.PI * 2 * 0.35) * 0.0025 * (1 - sp);
    this.root.position.set(bx + this.swayX * 0.25, by + br + this.swayY * 0.25 + (player.crouched ? -0.015 : 0), 0);
    this.root.rotation.set(this.swayY, this.swayX, -this.swayX * 0.5);
  }
}
