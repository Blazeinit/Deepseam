// Deepseam — walkable floors authored in Blender, baked into the same height-grid interface the
// Deeps' cave fields expose (deeps/field.js): active, contains(x, z), floorAt, ceilAt, sdfAt.
// The player controller, physics props and creatures all walk it without knowing it came from
// Blender (physics.terrainFor picks it like any cave field).
//
// Bake (load time only, never per frame):
//   1. rasterise every WALK triangle (projected on XZ) into a grid of nodes; each node keeps the
//      highest surface over it -> floor height. Nodes no triangle covers are "outside".
//   2. blockers (COL boxes too tall to step onto) carve their footprint out of the walkable mask,
//      so creatures path around walls and line of sight stops at them.
//   3. chamfer distance transform of the walkable mask -> signed distance to its edge
//      (negative inside, positive outside): the edge of a floor behaves like a cave wall.
//   4. ceiling: optional CEIL meshes rasterised the same way (lowest surface), else open.
//
// Limits: one floor height per (x, z) per field (stack floors by using several fields, i.e.
// WALK layers); walls are where the floor ends or a blocker stands.

import * as THREE from 'three';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
const STEP = 0.35;   // a blocker whose top is within this of the floor is a step (player.js STEP_HEIGHT), not a wall
const HEAD = 1.7;    // a blocker starting this far above the floor is an overhang, not a wall

export class WalkField {
  /**
   * @param {THREE.Mesh[]} walkMeshes  floor meshes (world matrices must be current)
   * @param {object} [o] { cell = 0.25 m, ceilMeshes = [], blockers = [{min, max}] }
   */
  constructor(walkMeshes, { cell = 0.25, ceilMeshes = [], blockers = [] } = {}) {
    this.active = true;
    this.cell = cell;
    const box = new THREE.Box3();
    for (const m of walkMeshes) box.expandByObject(m);
    if (box.isEmpty()) throw new Error('WalkField: no walkable geometry');
    // A metre of margin all round, so past the floor's edge the field still answers "wall"
    // (sdf > 0.8, where physics.terrainFor lets go) before contains() turns false.
    const pad = Math.ceil(1 / cell) * cell;
    this.x0 = box.min.x - pad; this.z0 = box.min.z - pad;
    this.nx = Math.ceil((box.max.x - box.min.x + 2 * pad) / cell) + 2;
    this.nz = Math.ceil((box.max.z - box.min.z + 2 * pad) / cell) + 2;
    const n = this.nx * this.nz;
    this.floor = new Float32Array(n).fill(-Infinity);
    this.ceil = new Float32Array(n).fill(Infinity);
    this.sdf = new Float32Array(n);
    this.inside = new Uint8Array(n);
    for (const m of walkMeshes) this._raster(m, this.floor, true);
    for (const m of ceilMeshes) this._raster(m, this.ceil, false);
    for (let k = 0; k < n; k++) this.inside[k] = this.floor[k] > -Infinity ? 1 : 0;
    for (const b of blockers) this._carve(b);
    this._distance();
    // Outside nodes take the nearest floor height so _lerp near the edge doesn't dive to -Infinity.
    this._fillHoles();
    this.minY = this.yMin = box.min.y; this.maxY = this.yMax = box.max.y;
    this.x1 = this.x0 + (this.nx - 1) * cell; this.z1 = this.z0 + (this.nz - 1) * cell;
  }

  _raster(mesh, out, keepHighest) {
    const g = mesh.geometry, pos = g.attributes.position, idx = g.index;
    const tris = idx ? idx.count / 3 : pos.count / 3;
    const mw = mesh.matrixWorld, c = this.cell, nx = this.nx, nz = this.nz;
    for (let t = 0; t < tris; t++) {
      const i0 = idx ? idx.getX(t * 3) : t * 3, i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      _a.fromBufferAttribute(pos, i0).applyMatrix4(mw);
      _b.fromBufferAttribute(pos, i1).applyMatrix4(mw);
      _c.fromBufferAttribute(pos, i2).applyMatrix4(mw);
      const minX = Math.min(_a.x, _b.x, _c.x), maxX = Math.max(_a.x, _b.x, _c.x);
      const minZ = Math.min(_a.z, _b.z, _c.z), maxZ = Math.max(_a.z, _b.z, _c.z);
      const ix0 = Math.max(0, Math.floor((minX - this.x0) / c)), ix1 = Math.min(nx - 1, Math.ceil((maxX - this.x0) / c));
      const iz0 = Math.max(0, Math.floor((minZ - this.z0) / c)), iz1 = Math.min(nz - 1, Math.ceil((maxZ - this.z0) / c));
      // Barycentric setup on XZ.
      const d = (_b.z - _c.z) * (_a.x - _c.x) + (_c.x - _b.x) * (_a.z - _c.z);
      if (Math.abs(d) < 1e-9) continue; // vertical (wall) triangle: not a floor
      for (let iz = iz0; iz <= iz1; iz++) {
        const pz = this.z0 + iz * c;
        for (let ix = ix0; ix <= ix1; ix++) {
          const px = this.x0 + ix * c;
          const w0 = ((_b.z - _c.z) * (px - _c.x) + (_c.x - _b.x) * (pz - _c.z)) / d;
          const w1 = ((_c.z - _a.z) * (px - _c.x) + (_a.x - _c.x) * (pz - _c.z)) / d;
          const w2 = 1 - w0 - w1;
          if (w0 < -1e-4 || w1 < -1e-4 || w2 < -1e-4) continue;
          const y = w0 * _a.y + w1 * _b.y + w2 * _c.y;
          const k = iz * nx + ix;
          if (keepHighest ? y > out[k] : y < out[k]) out[k] = y;
        }
      }
    }
  }

  /** Mark nodes under a wall-like box (too tall to step onto, reaching down to the floor) as outside. */
  _carve(b) {
    const c = this.cell, nx = this.nx, nz = this.nz;
    const ix0 = Math.max(0, Math.ceil((b.min.x - this.x0) / c)), ix1 = Math.min(nx - 1, Math.floor((b.max.x - this.x0) / c));
    const iz0 = Math.max(0, Math.ceil((b.min.z - this.z0) / c)), iz1 = Math.min(nz - 1, Math.floor((b.max.z - this.z0) / c));
    for (let iz = iz0; iz <= iz1; iz++) for (let ix = ix0; ix <= ix1; ix++) {
      const k = iz * nx + ix, fl = this.floor[k];
      if (!this.inside[k]) continue;
      if (b.max.y > fl + STEP && b.min.y < fl + HEAD) this.inside[k] = 0;
    }
  }

  _distance() {
    // Two-pass chamfer on both the inside and outside masks, in metres.
    const { nx, nz, inside } = this, n = nx * nz, BIG = 1e9;
    const pass = (target) => {
      const d = new Float32Array(n);
      for (let k = 0; k < n; k++) d[k] = inside[k] === target ? BIG : 0;
      const a = 1, b = Math.SQRT2;
      for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
        const k = z * nx + x; if (!d[k]) continue;
        let v = d[k];
        if (x > 0) v = Math.min(v, d[k - 1] + a);
        if (z > 0) { v = Math.min(v, d[k - nx] + a); if (x > 0) v = Math.min(v, d[k - nx - 1] + b); if (x < nx - 1) v = Math.min(v, d[k - nx + 1] + b); }
        d[k] = v;
      }
      for (let z = nz - 1; z >= 0; z--) for (let x = nx - 1; x >= 0; x--) {
        const k = z * nx + x; if (!d[k]) continue;
        let v = d[k];
        if (x < nx - 1) v = Math.min(v, d[k + 1] + a);
        if (z < nz - 1) { v = Math.min(v, d[k + nx] + a); if (x < nx - 1) v = Math.min(v, d[k + nx + 1] + b); if (x > 0) v = Math.min(v, d[k + nx - 1] + b); }
        d[k] = v;
      }
      return d;
    };
    const din = pass(1), dout = pass(0);
    // Half a cell bias puts the zero crossing between the last inside and first outside node.
    for (let k = 0; k < n; k++) this.sdf[k] = inside[k] ? -(din[k] - 0.5) * this.cell : (dout[k] - 0.5) * this.cell;
  }

  _fillHoles() {
    const { nx, nz, floor } = this;
    let lo = Infinity; for (let k = 0; k < floor.length; k++) if (floor[k] > -Infinity && floor[k] < lo) lo = floor[k];
    const next = new Float32Array(floor);
    for (let it = 0; it < 4; it++) {
      for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
        const k = z * nx + x; if (floor[k] > -Infinity) continue;
        let s = 0, c = 0;
        if (x > 0 && floor[k - 1] > -Infinity) { s += floor[k - 1]; c++; }
        if (x < nx - 1 && floor[k + 1] > -Infinity) { s += floor[k + 1]; c++; }
        if (z > 0 && floor[k - nx] > -Infinity) { s += floor[k - nx]; c++; }
        if (z < nz - 1 && floor[k + nx] > -Infinity) { s += floor[k + nx]; c++; }
        if (c) next[k] = s / c;
      }
      floor.set(next);
    }
    for (let k = 0; k < floor.length; k++) if (floor[k] === -Infinity) floor[k] = lo;
  }

  _lerp(arr, x, z) {
    let fx = (x - this.x0) / this.cell, fz = (z - this.z0) / this.cell;
    if (fx < 0) fx = 0; else if (fx > this.nx - 1.001) fx = this.nx - 1.001;
    if (fz < 0) fz = 0; else if (fz > this.nz - 1.001) fz = this.nz - 1.001;
    const ix = fx | 0, iz = fz | 0, u = fx - ix, v = fz - iz;
    const i = iz * this.nx + ix;
    const a = arr[i], b = arr[i + 1], c = arr[i + this.nx], d = arr[i + this.nx + 1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }

  contains(x, z) { return x >= this.x0 && z >= this.z0 && x <= this.x1 && z <= this.z1; }
  sdfAt(x, z) { return this._lerp(this.sdf, x, z); }
  floorAt(x, z) { return this._lerp(this.floor, x, z); }
  ceilAt(x, z) { const v = this._lerp(this.ceil, x, z); return Number.isFinite(v) ? v : 1e6; }
  /** Is (x, z) on walkable floor (not off the edge or inside a blocker)? */
  walkable(x, z) { return this.contains(x, z) && this.sdfAt(x, z) < 0; }
}
