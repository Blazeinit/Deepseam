// Deepseam — world-space enemy health bars and floating damage numbers.
//
// Bars: the user's EnemyHealthBar design (a canvas texture on a Sprite, depth-tested so walls
// hide it, revealed only once an enemy has been hurt), pooled: four sprites follow whichever
// enemies you've hurt recently, at their headPos() (or the top of their box). A bar's canvas
// is redrawn only when its value changes.
//
// Numbers: the user's FloatingDamage, pooled the same way (eight sprites, canvases reused, no
// texture created per hit). They rise and fade over 0.85 s.
//
// Per-frame code borrows scratch vectors; no allocation in update().

import * as THREE from 'three';
import { G } from '../game.js';
import { _v1, _box } from '../utils/scratch.js';

const SHOW_FOR = 6;        // seconds a bar stays after the last hit

function makeSprite(w, h, scaleX, scaleY, depthTest) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest, depthWrite: false }));
  sprite.scale.set(scaleX, scaleY, 1);
  sprite.visible = false;
  sprite.renderOrder = 5;
  sprite.userData.noRay = true;
  return { canvas, ctx: canvas.getContext('2d'), tex, sprite };
}

export class HealthBars {
  constructor(scene) {
    this.bars = [];
    for (let i = 0; i < 4; i++) {
      const b = makeSprite(256, 48, 0.9, 0.17, true);
      b.target = null; b.until = 0; b.drawn = -1; b.name = '';
      scene.add(b.sprite);
      this.bars.push(b);
    }
    this.pops = [];
    for (let i = 0; i < 8; i++) {
      const p = makeSprite(256, 64, 0.62, 0.155, false);
      p.life = 0; p.max = 0.85;
      scene.add(p.sprite);
      this.pops.push(p);
    }
    this.time = 0;
  }

  /** A target (combat registry entry) was hurt: give it a bar. */
  track(target) {
    if (!target || target.friendly || !target.hpRatio) return;
    let bar = this.bars.find((b) => b.target === target);
    if (!bar) bar = this.bars.find((b) => !b.target) || this.bars.reduce((a, b) => (a.until < b.until ? a : b));
    if (bar.target !== target) { bar.target = target; bar.drawn = -1; bar.name = target.name || ''; }
    bar.until = this.time + SHOW_FOR;
  }

  /** Damage number at a world point. kind: 'hit' | 'crit' | 'blocked' | 'fire'. */
  pop(point, text, kind = 'hit') {
    const p = this.pops.find((x) => x.life <= 0) || this.pops.reduce((a, b) => (a.life < b.life ? a : b));
    const { ctx, canvas } = p;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = `bold ${kind === 'crit' ? 44 : 36}px Georgia, serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 6; ctx.strokeStyle = '#000';
    ctx.strokeText(String(text), 128, 32);
    ctx.fillStyle = { hit: '#f2e6cf', crit: '#ffcc55', blocked: '#9aa0a8', fire: '#ff8a3a' }[kind] || '#f2e6cf';
    ctx.fillText(String(text), 128, 32);
    p.tex.needsUpdate = true;
    p.sprite.position.set(point.x + (Math.random() - 0.5) * 0.25, point.y + 0.25, point.z + (Math.random() - 0.5) * 0.25);
    p.sprite.material.opacity = 1;
    p.sprite.visible = true;
    p.life = p.max;
  }

  _draw(bar, ratio) {
    const { ctx, canvas } = bar;
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    // Name plate (carved caps), then the bar: dark iron frame, crimson fill turning pale when low.
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.strokeText(bar.name.toUpperCase(), W / 2, 14);
    ctx.fillStyle = '#e0c088';
    ctx.fillText(bar.name.toUpperCase(), W / 2, 14);
    const y = 22, h = 20;
    ctx.fillStyle = 'rgba(15, 12, 10, 0.88)';
    ctx.fillRect(0, y, W, h);
    ctx.strokeStyle = '#6d5634'; ctx.lineWidth = 3;
    ctx.strokeRect(1.5, y + 1.5, W - 3, h - 3);
    ctx.fillStyle = ratio > 0.3 ? '#b8332a' : '#ff6b5b';
    ctx.fillRect(5, y + 5, (W - 10) * ratio, h - 10);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(5, y + 5, (W - 10) * ratio, 3);
    bar.tex.needsUpdate = true;
  }

  update(dt) {
    this.time += dt;
    for (const bar of this.bars) {
      const t = bar.target;
      if (!t) { bar.sprite.visible = false; continue; }
      const ratio = Math.max(0, Math.min(1, t.hpRatio()));
      if (!t.alive() || ratio <= 0 || this.time > bar.until) { bar.target = null; bar.sprite.visible = false; continue; }
      const q = Math.round(ratio * 100);
      if (q !== bar.drawn) { bar.drawn = q; this._draw(bar, ratio); }
      if (t.headPos) t.headPos(_v1);
      else { t.box(_box); _v1.set((_box.min.x + _box.max.x) / 2, _box.max.y + 0.35, (_box.min.z + _box.max.z) / 2); }
      bar.sprite.position.copy(_v1);
      bar.sprite.visible = true;
      // Fade the last second.
      bar.sprite.material.opacity = Math.min(1, bar.until - this.time);
    }
    for (const p of this.pops) {
      if (p.life <= 0) continue;
      p.life -= dt;
      p.sprite.position.y += dt * 0.95;
      p.sprite.material.opacity = Math.max(0, p.life / p.max);
      if (p.life <= 0) p.sprite.visible = false;
    }
  }
}
