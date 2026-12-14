// Deepseam — the Deeps' world streamer (subterranean-open-world skill).
//
// The world is cut into 64 m stream cells. Each region's cave mesh is built in 32 m mesh
// chunks (surfaceNets.js) and its repeated decor (stalactites, glowcaps, crystals, rubble) as
// one InstancedMesh per kind per cell. Everything within a 2-cell radius of you is loaded;
// beyond 3 cells it is disposed (geometry + instance buffers; shared materials stay). Building
// is time-sliced (a few ms a frame, nearest first) so walking into new cave doesn't hitch,
// and S-bend tunnels between regions hide the moment a chunk appears.
//
// Regions also gate their simulation: a region's terrain (physics) and its update() run only
// while you're within its bounds + 40 m.

import * as THREE from 'three';
import { CaveField } from './field.js';
import { meshChunk } from './surfaceNets.js';
import { deepsRockMaterial } from './rockMaterial.js';
import { G } from '../game.js';

export const STREAM_CELL = 64;
const MESH_CHUNK = 32;
const LOAD_R = 2, UNLOAD_R = 3;
const BUDGET_MS = 6;

const cellOf = (v) => Math.floor(v / STREAM_CELL);

export class Region {
  /** spec: see regions/*.js. */
  constructor(spec) {
    this.spec = spec;
    this.id = spec.id;
    const t0 = performance.now();
    this.field = new CaveField(spec);
    this.field.active = false;
    this.bakeMs = performance.now() - t0;
    const s = spec.voxel || 1.0;
    const [x0, z0, x1, z1] = spec.bounds;
    const oy = Math.floor(this.field.yMin) - 3;
    this.lat = { ox: x0, oy, oz: z0, s, ny: Math.ceil((this.field.yMax + 3 - oy) / s) + 1 };
    this.group = new THREE.Group();
    this.group.name = 'region:' + spec.id;
    this.content = new THREE.Group(); // populate() puts hand-placed things here (always kept)
    this.group.add(this.content);
    this.bounds = spec.bounds;
    this.lights = spec.bakedLights || [];
    this.chunks = [];
    const NI = Math.ceil((x1 - x0) / s), NK = Math.ceil((z1 - z0) / s);
    const step = Math.round((spec.meshChunk || MESH_CHUNK) / s);
    for (let i = 0; i < NI; i += step) {
      for (let k = 0; k < NK; k += step) {
        const cx = x0 + (i + step / 2) * s, cz = z0 + (k + step / 2) * s;
        // Skip chunks that are solid rock all the way through.
        let open = false;
        for (let a = 0; a <= step && !open; a += 2) for (let b = 0; b <= step && !open; b += 2) {
          if (this.field.sdfAt(x0 + (i + a) * s, z0 + (k + b) * s) < this.field.crag + 2) open = true;
        }
        if (!open) continue;
        this.chunks.push({ i0: i, i1: Math.min(NI, i + step), k0: k, k1: Math.min(NK, k + step), cx, cz, cell: [cellOf(cx), cellOf(cz)], mesh: null, state: 'idle' });
      }
    }
    this.decorCells = new Map(); // "cx,cz" -> [InstancedMesh]
    this.active = false;
    this.updaters = [];
  }

  /** Vertex shading: rock tint + baked light from static landmark lights. */
  _shade(x, y, z, nx, ny, nz, out) {
    const sp = this.spec;
    const t = sp.tint || [0.78, 0.74, 0.7];
    const n = Math.sin(x * 0.11 + z * 0.07) * 0.5 + Math.sin(y * 0.6 + x * 0.05) * 0.5;
    out[0] = t[0] * (0.9 + n * 0.08); out[1] = t[1] * (0.9 + n * 0.08); out[2] = t[2] * (0.9 + n * 0.07);
    if (ny > 0.55) { // floors: darker, damper, a little moss
      const m = sp.moss ?? 0.25;
      out[0] *= 0.78; out[1] *= 0.8 + m * 0.15; out[2] *= 0.76;
    } else if (ny < -0.6) { out[0] *= 0.82; out[1] *= 0.82; out[2] *= 0.84; } // soot-dark roofs
    const amb = sp.bakedAmbient || [0, 0, 0];
    out[3] = amb[0]; out[4] = amb[1]; out[5] = amb[2];
    for (const L of this._chunkLights) {
      const dx = L.x - x, dy = L.y - y, dz = L.z - z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > L.range * L.range) continue;
      const d = Math.sqrt(d2) || 1;
      const lam = Math.max(0, (dx * nx + dy * ny + dz * nz) / d) * 0.8 + 0.2;
      const fall = Math.max(0, 1 - d / L.range);
      const k = L.intensity * lam * fall * fall;
      out[3] += L.color[0] * k; out[4] += L.color[1] * k; out[5] += L.color[2] * k;
    }
    // Regions may add their own touches (river damp, soot above braziers, mineral veins).
    if (sp.shadeExtra) sp.shadeExtra(x, y, z, nx, ny, nz, out);
  }

  /** Give a hand-built geometry (world coordinates) the region's tint + baked light. */
  bakeGeometry(geo) {
    this._chunkLights = this.lights;
    const p = geo.attributes.position, n = geo.attributes.normal;
    const col = new Float32Array(p.count * 3), bk = new Float32Array(p.count * 3);
    const out = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < p.count; i++) {
      this._shade(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), out);
      col[i * 3] = out[0] * 1.15; col[i * 3 + 1] = out[1] * 1.15; col[i * 3 + 2] = out[2] * 1.15;
      bk[i * 3] = out[3]; bk[i * 3 + 1] = out[4]; bk[i * 3 + 2] = out[5];
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('baked', new THREE.BufferAttribute(bk, 3));
    return geo;
  }

  buildChunk(c) {
    const s = this.lat.s;
    const cx0 = this.bounds[0] + c.i0 * s - 4, cx1 = this.bounds[0] + c.i1 * s + 4;
    const cz0 = this.bounds[1] + c.k0 * s - 4, cz1 = this.bounds[1] + c.k1 * s + 4;
    this._chunkLights = this.lights.filter((L) => L.x + L.range > cx0 && L.x - L.range < cx1 && L.z + L.range > cz0 && L.z - L.range < cz1);
    const geo = meshChunk(this.field, this.lat, c.i0, c.i1, c.k0, c.k1, (x, y, z, nx, ny, nz, out) => this._shade(x, y, z, nx, ny, nz, out));
    c.state = 'built';
    if (!geo) return;
    const mesh = new THREE.Mesh(geo, deepsRockMaterial());
    mesh.receiveShadow = true;
    mesh.userData.wall = true;
    mesh.userData.deeps = true;
    mesh.name = `rock:${this.id}:${c.i0},${c.k0}`;
    this.group.add(mesh);
    c.mesh = mesh;
  }

  disposeChunk(c) {
    if (c.mesh) { this.group.remove(c.mesh); c.mesh.geometry.dispose(); c.mesh = null; }
    c.state = 'idle';
  }

  /** Decor for one stream cell: the spec's decor() returns [{ geo, mat, matrices: [Matrix4] }]. */
  buildDecor(cx, cz) {
    const key = cx + ',' + cz;
    if (this.decorCells.has(key) || !this.spec.decor) return;
    const sets = this.spec.decor(this, cx * STREAM_CELL, cz * STREAM_CELL, STREAM_CELL) || [];
    const meshes = [];
    for (const d of sets) {
      if (!d.matrices.length) continue;
      const im = new THREE.InstancedMesh(d.geo, d.mat, d.matrices.length);
      d.matrices.forEach((m, i) => im.setMatrixAt(i, m));
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      im.userData.noRay = d.noRay !== false;
      im.castShadow = false; im.receiveShadow = true;
      this.group.add(im);
      meshes.push(im);
    }
    this.decorCells.set(key, meshes);
  }

  disposeDecor(key) {
    const meshes = this.decorCells.get(key);
    if (!meshes) return;
    for (const im of meshes) { this.group.remove(im); im.dispose(); }
    this.decorCells.delete(key);
  }

  overlapsCell(cx, cz) {
    const [x0, z0, x1, z1] = this.bounds;
    return (cx + 1) * STREAM_CELL > x0 && cx * STREAM_CELL < x1 && (cz + 1) * STREAM_CELL > z0 && cz * STREAM_CELL < z1;
  }

  near(p, margin) {
    const [x0, z0, x1, z1] = this.bounds;
    return p.x > x0 - margin && p.x < x1 + margin && p.z > z0 - margin && p.z < z1 + margin
      && p.y > this.field.yMin - margin && p.y < this.field.yMax + margin;
  }
}

export class DeepsStreamer {
  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;
    this.regions = [];
    this.cell = [NaN, NaN];
    this.queue = [];
    this.stats = { chunks: 0, decor: 0, built: 0, disposed: 0, buildMs: 0 };
  }

  add(region) {
    this.regions.push(region);
    this.scene.add(region.group);
    this.physics.addTerrain(region.field);
    if (region.spec.populate) region.spec.populate(region);
    return region;
  }

  /** Build everything within the load radius right now (loading screen / tests). */
  warm(p) {
    this._retarget(p, true);
    const t = performance.now();
    while (this.queue.length) this._buildNext();
    this.stats.buildMs += performance.now() - t;
  }

  _retarget(p, force = false) {
    const cx = cellOf(p.x), cz = cellOf(p.z);
    if (!force && cx === this.cell[0] && cz === this.cell[1]) return;
    this.cell[0] = cx; this.cell[1] = cz;
    this.queue.length = 0;
    for (const r of this.regions) {
      for (const c of r.chunks) {
        const d = Math.max(Math.abs(c.cell[0] - cx), Math.abs(c.cell[1] - cz));
        if (d <= LOAD_R && c.state === 'idle') this.queue.push({ r, c, d2: (c.cx - p.x) ** 2 + (c.cz - p.z) ** 2 });
        else if (d > UNLOAD_R && c.state === 'built') { r.disposeChunk(c); this.stats.disposed++; }
      }
      // Decor cells.
      for (let a = cx - LOAD_R; a <= cx + LOAD_R; a++) for (let b = cz - LOAD_R; b <= cz + LOAD_R; b++) {
        if (r.overlapsCell(a, b) && !r.decorCells.has(a + ',' + b)) this.queue.push({ r, decor: [a, b], d2: ((a + 0.5) * STREAM_CELL - p.x) ** 2 + ((b + 0.5) * STREAM_CELL - p.z) ** 2 + 1 });
      }
      for (const key of [...r.decorCells.keys()]) {
        const [a, b] = key.split(',').map(Number);
        if (Math.max(Math.abs(a - cx), Math.abs(b - cz)) > UNLOAD_R) r.disposeDecor(key);
      }
    }
    this.queue.sort((a, b) => b.d2 - a.d2); // pop() takes the nearest
  }

  _buildNext() {
    const job = this.queue.pop();
    if (!job) return;
    if (job.decor) job.r.buildDecor(job.decor[0], job.decor[1]);
    else if (job.c.state === 'idle') { job.r.buildChunk(job.c); this.stats.built++; }
  }

  update(dt, p) {
    this._retarget(p);
    const t0 = performance.now();
    while (this.queue.length && performance.now() - t0 < BUDGET_MS) this._buildNext();
    this.stats.buildMs += performance.now() - t0;
    let chunks = 0, decor = 0;
    for (const r of this.regions) {
      const act = r.near(p, 40);
      if (act !== r.active) {
        r.active = act;
        r.field.active = act;
        r.content.visible = act || r.near(p, 120);
        if (r.spec.onActive) r.spec.onActive(r, act);
        if (!act) for (const fn of r.onDeactivate || []) fn();
      }
      // Inside the hand-built rooms (Bram's cave, the Foundry, the Guard Post) you can see at most
      // a few metres into the East Crack: hide the Deeps' content and every far chunk/decor cell.
      const legacy = !!(G.rooms && G.rooms.current && !G.rooms.current.deeps);
      r.content.visible = !legacy && r.near(p, 140);
      if (r.active) for (const u of r.updaters) u(dt, p);
      for (const c of r.chunks) {
        if (!c.mesh) continue;
        chunks++;
        c.mesh.visible = !legacy || (c.cx - p.x) ** 2 + (c.cz - p.z) ** 2 < 75 * 75;
      }
      if (legacy !== r._legacy) { r._legacy = legacy; for (const ms of r.decorCells.values()) for (const m of ms) m.visible = !legacy; }
      for (const m of r.decorCells.values()) decor += m.length;
    }
    // Fog-distance culling of region content (castle, camps, creatures, bosses): anything past the
    // point where the current fog has swallowed it is not drawn. Re-checked 4x a second.
    this._cullT = (this._cullT || 0) - dt;
    if (this._cullT <= 0) { this._cullT = 0.25; this._cullContent(p); }
    this.stats.chunks = chunks;
    this.stats.decor = decor;
  }

  _cullContent(p) {
    const fog = G.scene && G.scene.fog;
    const reach = Math.min(420, fog && fog.density ? 2.1 / fog.density : 300);
    for (const r of this.regions) {
      if (!r.content.visible) continue;
      for (const child of r.content.children) {
        const ud = child.userData;
        // Creatures / bosses in the active region cull themselves every frame.
        if (ud.cullDynamic && r.active) continue;
        let cx, cy, cz, rad;
        if (ud.cullDynamic) { cx = child.position.x; cy = child.position.y; cz = child.position.z; rad = ud.cullRadius || 3; }
        else {
          if (!ud._cullSphere) {
            child.updateMatrixWorld(true);
            const box = new THREE.Box3().setFromObject(child);
            if (box.isEmpty()) { ud._cullSphere = [0, 0, 0, -1]; } else {
              const c = box.getCenter(new THREE.Vector3());
              ud._cullSphere = [c.x, c.y, c.z, box.getSize(new THREE.Vector3()).length() / 2];
            }
          }
          const sp = ud._cullSphere; cx = sp[0]; cy = sp[1]; cz = sp[2]; rad = sp[3];
          if (rad < 0) continue;
        }
        const vis = Math.hypot(cx - p.x, cy - p.y, cz - p.z) - rad < reach;
        // Only ever re-show what this culler hid: other systems hide things on purpose
        // (broken walls, the dead, opened gates) and those stay hidden.
        if (!vis && child.visible) { child.visible = false; ud._culled = true; }
        else if (vis && ud._culled) { child.visible = true; ud._culled = false; }
      }
    }
  }
}

export { G };
