// Deepseam — F3 debug HUD: FPS, frame time, draw calls, triangles, the Deeps streamer (chunks,
// decor, build time, active regions), live creatures, physics statics and the light pool.
// renderer.info is accumulated across the composer's passes (autoReset off, reset per frame).

import { G } from '../game.js';

export class PerfOverlay {
  constructor(renderer) {
    this.renderer = renderer;
    renderer.info.autoReset = false;
    this.el = document.createElement('pre');
    this.el.id = 'perf';
    this.el.style.cssText = 'position:fixed;right:8px;top:8px;margin:0;padding:8px 10px;background:rgba(8,6,4,0.78);border:1px solid #6d5634;color:#e9d6ae;font:11px/1.45 ui-monospace,Menlo,monospace;z-index:60;pointer-events:none;display:none;white-space:pre';
    document.body.appendChild(this.el);
    this.visible = false;
    this.fps = 60; this.ms = 16; this.t = 0;
  }
  setVisible(v) { this.visible = v; this.el.style.display = v ? 'block' : 'none'; }
  beginFrame() { this.renderer.info.reset(); }
  endFrame(dt) {
    if (!this.visible) return;
    this.fps += ((1 / Math.max(dt, 1e-4)) - this.fps) * 0.08;
    this.ms += (dt * 1000 - this.ms) * 0.08;
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.25;
    const i = this.renderer.info, d = G.deeps, s = d ? d.stats : null;
    const active = d ? d.regions.filter((r) => r.active).map((r) => r.id).join(', ') || '—' : '—';
    let creatures = 0;
    for (const m of G.creatureManagers || []) if (m.region.active) for (const c of m.list) if (c.state !== 'dead') creatures++;
    const p = G.player.feet;
    this.el.textContent = [
      `FPS ${this.fps.toFixed(0).padStart(3)}   ${this.ms.toFixed(1)} ms`,
      `draw calls ${i.render.calls}   tris ${(i.render.triangles / 1000).toFixed(1)}k`,
      `geometries ${i.memory.geometries}   textures ${i.memory.textures}`,
      s ? `deeps: ${s.chunks} chunks, ${s.decor} decor, built ${s.built}, disposed ${s.disposed}` : '',
      `active regions: ${active}`,
      `creatures awake ${creatures}   statics ${G.physics.statics.length}   bodies ${G.physics.bodies.length}`,
      `room: ${(G.rooms.current && G.rooms.current.id) || '—'}   pos ${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)}`,
      'F3: stats → stats + colliders → off',
    ].filter(Boolean).join('\n');
  }
}
