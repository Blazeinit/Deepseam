// Deepseam — ambient particles: embers rising from the firepit and dust motes
// drifting through the cavern air.

import * as THREE from 'three';

function dotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.4, 'rgba(255,255,255,0.5)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class AmbientFX {
  constructor(scene, firePos) {
    const tex = dotTexture();
    this.firePos = firePos;

    // --- embers ---
    this.emberCount = 60;
    const ePos = new Float32Array(this.emberCount * 3);
    this.emberVel = new Float32Array(this.emberCount * 3);
    this.emberLife = new Float32Array(this.emberCount);
    const eGeo = new THREE.BufferGeometry();
    eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
    this.embers = new THREE.Points(eGeo, new THREE.PointsMaterial({
      map: tex, color: 0xffa040, size: 0.06, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.embers.frustumCulled = false;
    scene.add(this.embers);
    for (let i = 0; i < this.emberCount; i++) this._resetEmber(i, Math.random() * 2.5);

    // --- dust motes ---
    this.dustCount = 400;
    const dPos = new Float32Array(this.dustCount * 3);
    for (let i = 0; i < this.dustCount; i++) {
      dPos[i * 3] = -9.5 + Math.random() * 19;
      dPos[i * 3 + 1] = 0.2 + Math.random() * 6.5;
      dPos[i * 3 + 2] = -8.5 + Math.random() * 17;
    }
    this.dustBase = Float32Array.from(dPos);
    const dGeo = new THREE.BufferGeometry();
    dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
    this.dust = new THREE.Points(dGeo, new THREE.PointsMaterial({
      map: tex, color: 0xc8b8a0, size: 0.025, transparent: true, opacity: 0.55, depthWrite: false,
    }));
    this.dust.frustumCulled = false;
    scene.add(this.dust);
    this.time = 0;
  }

  _resetEmber(i, life = 0) {
    const p = this.embers.geometry.attributes.position.array;
    p[i * 3] = this.firePos.x + (Math.random() - 0.5) * 0.5;
    p[i * 3 + 1] = this.firePos.y + 0.3 + Math.random() * 0.3;
    p[i * 3 + 2] = this.firePos.z + (Math.random() - 0.5) * 0.5;
    this.emberVel[i * 3] = (Math.random() - 0.5) * 0.3;
    this.emberVel[i * 3 + 1] = 0.6 + Math.random() * 1.0;
    this.emberVel[i * 3 + 2] = (Math.random() - 0.5) * 0.3;
    this.emberLife[i] = life || 1.2 + Math.random() * 1.8;
  }

  /** A poke at the fire: a handful of embers leap higher and faster than usual. */
  burst(count = 14) {
    for (let k = 0; k < count; k++) {
      const i = (this._burstI = ((this._burstI || 0) + 1) % this.emberCount);
      this._resetEmber(i, 0.9 + Math.random() * 1.2);
      this.emberVel[i * 3] *= 3;
      this.emberVel[i * 3 + 1] = 1.6 + Math.random() * 1.8;
      this.emberVel[i * 3 + 2] *= 3;
    }
  }

  update(dt) {
    this.time += dt;
    const t = this.time;
    const p = this.embers.geometry.attributes.position.array;
    for (let i = 0; i < this.emberCount; i++) {
      this.emberLife[i] -= dt;
      if (this.emberLife[i] <= 0) { this._resetEmber(i); continue; }
      p[i * 3] += (this.emberVel[i * 3] + Math.sin(t * 3 + i) * 0.25) * dt;
      p[i * 3 + 1] += this.emberVel[i * 3 + 1] * dt;
      p[i * 3 + 2] += (this.emberVel[i * 3 + 2] + Math.cos(t * 2.6 + i) * 0.25) * dt;
    }
    this.embers.geometry.attributes.position.needsUpdate = true;
    this.embers.material.size = 0.05 + 0.015 * Math.sin(t * 20);

    const d = this.dust.geometry.attributes.position.array;
    const b = this.dustBase;
    for (let i = 0; i < this.dustCount; i++) {
      d[i * 3] = b[i * 3] + Math.sin(t * 0.13 + i * 1.7) * 0.4;
      d[i * 3 + 1] = b[i * 3 + 1] + Math.sin(t * 0.09 + i * 0.7) * 0.3;
      d[i * 3 + 2] = b[i * 3 + 2] + Math.cos(t * 0.11 + i * 2.3) * 0.4;
    }
    this.dust.geometry.attributes.position.needsUpdate = true;
  }
}
