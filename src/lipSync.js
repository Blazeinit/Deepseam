// Deepseam — NPC lip sync (rpg-voice-audio skill).
//
// Drives a jaw pivot from speech: a two-frequency syllable wave (~4.5 syllables/s) plus a
// kick on every spoken word boundary (SpeechSynthesisUtterance.onboundary), damped so it
// never snaps. When speech synthesis is unavailable the dialogue window still calls
// startTalking()/stopTalking() and the syllable wave alone carries it.
//
// figure.js heads already have a jaw group (with the beard parented to it); pass it as
// `jaw` and only the dark mouth cavity is added. Without one, a jaw is built here.

import * as THREE from 'three';

export class NpcLipSync {
  constructor(headGroup, { jaw = null, skinColor = 0xc68e6b, hasBeard = false, headR = 0.112 } = {}) {
    this.headGroup = headGroup;
    this.isTalking = false;
    this.targetOpen = 0;
    this.currentOpen = 0;
    this.cadenceTimer = 0;
    this.syllableBoost = 0;

    // Dark inner mouth so an open jaw never looks hollow.
    const cavity = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.02, 0.03), new THREE.MeshBasicMaterial({ color: 0x1a0808 }));
    cavity.position.set(0, -0.05, headR * 0.62);
    headGroup.add(cavity);

    if (jaw) {
      this.jawPivot = jaw;
    } else {
      // Pivot at the temporomandibular joint, just below the ears.
      this.jawPivot = new THREE.Group();
      this.jawPivot.position.set(0, -0.055, -0.01);
      headGroup.add(this.jawPivot);
      const jawMesh = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.11), new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.75 }));
      jawMesh.position.set(0, -0.025, 0.052);
      this.jawPivot.add(jawMesh);
      if (hasBeard) {
        const beard = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.14, 6), new THREE.MeshStandardMaterial({ color: 0x3b2a1d, roughness: 0.9 }));
        beard.rotation.x = Math.PI;
        beard.position.set(0, -0.085, 0.075);
        this.jawPivot.add(beard);
      }
    }
  }

  startTalking() { this.isTalking = true; this.cadenceTimer = 0; }

  stopTalking() { this.isTalking = false; this.targetOpen = 0; this.syllableBoost = 0; }

  /** Drive the jaw from a recorded voice's loudness (0..1); null hands control back. */
  drive(level) { this.level = level; }

  /** A spoken word boundary: kick the jaw open. */
  pulseWord() { this.syllableBoost = 0.28 + Math.random() * 0.12; }

  update(dt) {
    if (this.level != null) {
      this.targetOpen = Math.min(0.42, this.level * 2.2);
    } else if (this.isTalking) {
      this.cadenceTimer += dt;
      this.syllableBoost = Math.max(0, this.syllableBoost - dt * 1.9);
      const wave = Math.abs(Math.sin(this.cadenceTimer * 13.5)) * 0.16 + Math.abs(Math.sin(this.cadenceTimer * 7.2)) * 0.08;
      this.targetOpen = Math.min(0.42, wave + this.syllableBoost);
    } else this.targetOpen = 0;
    this.currentOpen = THREE.MathUtils.damp(this.currentOpen, this.targetOpen, 22, dt);
    this.jawPivot.rotation.x = this.currentOpen * 0.55; // figure jaws carry a beard: keep it subtle
  }
}
