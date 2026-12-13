// Deepseam — pooled contact particles: sparks (metal/stone), ichor (beetles),
// blood (people), wood chips, dust. One Points object, a fixed pool, no
// per-hit allocation. Particles fly along the hit direction and fall.

import * as THREE from 'three';
import { G } from '../game.js';

const N = 220;
const COLORS = {
  spark: [1.0, 0.75, 0.35], ichor: [0.45, 0.75, 0.25], blood: [0.55, 0.06, 0.04],
  wood: [0.55, 0.38, 0.2], dust: [0.55, 0.5, 0.45], slag: [1.0, 0.45, 0.1],
};

export class HitFX {
  constructor() {
    this.pos = new Float32Array(N * 3);
    this.col = new Float32Array(N * 3);
    this.vel = new Float32Array(N * 3);
    this.life = new Float32Array(N);
    this.glow = new Uint8Array(N);
    this.next = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    const c = document.createElement('canvas');
    c.width = c.height = 16;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(8, 8, 0, 8, 8, 8);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 16, 16);
    this.points = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 0.045, vertexColors: true, map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.points.frustumCulled = false;
    this.points.userData.noRay = true;
    for (let i = 0; i < N; i++) this.pos[i * 3 + 1] = -999;
    G.scene.add(this.points);
  }

  /** Spray `count` particles of `kind` at p, biased along dir (Vector3) if given. */
  burst(p, kind = 'spark', count = 8, dir = null) {
    const c = COLORS[kind] || COLORS.spark;
    for (let n = 0; n < count; n++) {
      const i = this.next;
      this.next = (this.next + 1) % N;
      this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
      const s = kind === 'spark' ? 4 : 2.2;
      this.vel[i * 3] = (Math.random() - 0.5) * s + (dir ? dir.x * 2 : 0);
      this.vel[i * 3 + 1] = Math.random() * s * 0.7 + (dir ? dir.y : 0);
      this.vel[i * 3 + 2] = (Math.random() - 0.5) * s + (dir ? dir.z * 2 : 0);
      this.life[i] = (kind === 'spark' ? 0.35 : 0.6) + Math.random() * 0.3;
      this.glow[i] = kind === 'spark' || kind === 'slag' ? 1 : 0;
      this.col[i * 3] = c[0]; this.col[i * 3 + 1] = c[1]; this.col[i * 3 + 2] = c[2];
    }
  }

  update(dt) {
    for (let i = 0; i < N; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.pos[i * 3 + 1] = -999; continue; }
      this.vel[i * 3 + 1] -= 9.8 * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      if (this.glow[i]) { const k = Math.min(1, this.life[i] * 3); this.col[i * 3 + 1] *= 0.985; this.col[i * 3 + 2] *= 0.95; this.col[i * 3] = Math.max(0.3, k); }
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }
}
