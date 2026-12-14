// Deepseam — the Deeps' cave field: one region's caverns and tunnels as signed distance fields.
//
// A region is described by shapes in world metres (caves = noisy ellipses, tunnels = polylines
// with a floor height at every point). From them we bake three 2D maps on a 0.5 m grid:
//
//   sdf(x, z)    signed distance to open space (negative inside a cave or tunnel), metres
//   floor(x, z)  floor height, blended smoothly where shapes meet (ramps form on their own)
//   ceil(x, z)   ceiling height (domed over big caverns, low in tunnels)
//
// The 3D rock density the mesher contours is
//   f(x, y, z) = max(floor - y, y - ceil, sdf + crag(x, y, z))     (> 0 = rock)
// and the same 2D maps drive collision (physics.js terrain): you walk on `floor`, bump your
// head on `ceil`, and slide along walls where sdf > -radius. One source of truth, so what you
// see is (to within the crag noise) what you stand on.

const CELL = 0.5; // default bake resolution (spec.cell overrides)

// --- fast deterministic noise (no closures: this runs a few million times per region) ----------
function hash2(x, z, s) {
  let h = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(s, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function hash3(x, y, z, s) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440670441) ^ Math.imul(s, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** Smooth 2D value noise, [-1, 1]. */
export function vnoise2(x, z, s) {
  const x0 = Math.floor(x), z0 = Math.floor(z);
  let u = x - x0, v = z - z0;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const a = hash2(x0, z0, s), b = hash2(x0 + 1, z0, s), c = hash2(x0, z0 + 1, s), d = hash2(x0 + 1, z0 + 1, s);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}
/** Smooth 3D value noise, [-1, 1]. */
export function vnoise3(x, y, z, s) {
  const x0 = Math.floor(x), y0 = Math.floor(y), z0 = Math.floor(z);
  let u = x - x0, v = y - y0, w = z - z0;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const c000 = hash3(x0, y0, z0, s), c100 = hash3(x0 + 1, y0, z0, s);
  const c010 = hash3(x0, y0 + 1, z0, s), c110 = hash3(x0 + 1, y0 + 1, z0, s);
  const c001 = hash3(x0, y0, z0 + 1, s), c101 = hash3(x0 + 1, y0, z0 + 1, s);
  const c011 = hash3(x0, y0 + 1, z0 + 1, s), c111 = hash3(x0 + 1, y0 + 1, z0 + 1, s);
  const x00 = c000 + (c100 - c000) * u, x10 = c010 + (c110 - c010) * u;
  const x01 = c001 + (c101 - c001) * u, x11 = c011 + (c111 - c011) * u;
  const y0v = x00 + (x10 - x00) * v, y1v = x01 + (x11 - x01) * v;
  return (y0v + (y1v - y0v) * w) * 2 - 1;
}

// --- shapes -----------------------------------------------------------------------------------

/** Distance from p to segment ab and the parameter t along it. Writes into out[0..1]. */
function segDist(px, pz, ax, az, bx, bz, out) {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz || 1e-6;
  let t = ((px - ax) * dx + (pz - az) * dz) / l2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const qx = ax + dx * t - px, qz = az + dz * t - pz;
  out[0] = Math.sqrt(qx * qx + qz * qz); out[1] = t;
}

const _seg = [0, 0];

/**
 * Evaluate one shape at (x, z): returns signed distance (negative inside) and writes the
 * shape's own floor and ceiling at that point into res.
 */
function evalShape(s, x, z, seed, res) {
  if (s.kind === 'cave') {
    // Rotated ellipse with a noisy rim.
    const cx = x - s.x, cz = z - s.z;
    const c = Math.cos(s.rot || 0), sn = Math.sin(s.rot || 0);
    const lx = (cx * c + cz * sn) / s.rx, lz = (-cx * sn + cz * c) / s.rz;
    const rn = Math.sqrt(lx * lx + lz * lz);                // 1 at the (unwobbled) rim
    const ang = Math.atan2(lz, lx);
    const wob = 1 + (s.rough ?? 0.22) * (vnoise2(Math.cos(ang) * 2.2 + s.x * 0.1, Math.sin(ang) * 2.2 + s.z * 0.1, seed + 7) * 0.7
      + vnoise2(Math.cos(ang) * 5 + 3, Math.sin(ang) * 5 - 3, seed + 9) * 0.3);
    const rmin = Math.min(s.rx, s.rz);
    const d = (rn - wob) * rmin;
    // Floor: a shallow bowl plus lumps; ceiling: a dome, highest in the middle.
    const inner = Math.max(0, 1 - rn / wob);
    res.floor = s.floor - (s.bowl ?? 0.4) * inner + vnoise2(x * 0.18, z * 0.18, seed + 3) * (s.bumps ?? 0.35);
    res.ceil = s.floor + s.height * (0.5 + 0.5 * Math.sqrt(inner)) + vnoise2(x * 0.25, z * 0.25, seed + 5) * 0.8;
    return d;
  }
  if (s.kind === 'room') {
    // Dressed-stone room: a (rotated) rectangle with crisp walls and a barrel vault.
    const cx = x - s.x, cz = z - s.z;
    const c = Math.cos(s.rot || 0), sn = Math.sin(s.rot || 0);
    const lx = cx * c + cz * sn, lz = -cx * sn + cz * c;
    const qx = Math.abs(lx) - s.hx, qz = Math.abs(lz) - s.hz;
    const ox = Math.max(qx, 0), oz = Math.max(qz, 0);
    const d = Math.sqrt(ox * ox + oz * oz) + Math.min(Math.max(qx, qz), 0) + vnoise2(x * 0.7, z * 0.7, seed + 17) * 0.06;
    res.floor = s.floor;
    const across = s.hx < s.hz ? Math.min(1, Math.abs(lx) / s.hx) : Math.min(1, Math.abs(lz) / s.hz);
    res.ceil = s.floor + s.height + (s.vault ?? 2.5) * (1 - across * across);
    return d;
  }
  // Tunnel: polyline [[x, z, floor], ...], width w, height h (optionally per point: [x, z, floor, w]).
  let best = Infinity, fl = 0, wBest = s.w;
  const p = s.pts;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i], b = p[i + 1];
    segDist(x, z, a[0], a[1], b[0], b[1], _seg);
    const wa = a[3] ?? s.w, wb = b[3] ?? s.w;
    const w = wa + (wb - wa) * _seg[1];
    const d = _seg[0] - w * 0.5;
    if (d < best) { best = d; fl = a[2] + (b[2] - a[2]) * _seg[1]; wBest = w; }
  }
  const wig = vnoise2(x * 0.3, z * 0.3, seed + 11) * 0.45 * (s.rough ?? 1);
  res.floor = fl + vnoise2(x * 0.4, z * 0.4, seed + 13) * 0.08;
  res.ceil = fl + (s.h ?? 3.4) + vnoise2(x * 0.35, z * 0.35, seed + 15) * 0.35 + Math.max(0, wBest - 3) * 0.25;
  return best + wig;
}

// --- the region field -------------------------------------------------------------------------

export class CaveField {
  /**
   * spec: { bounds: [x0, z0, x1, z1], seed, shapes, pillars: [[x, z, r]], crag: metres }
   */
  constructor(spec) {
    const [x0, z0, x1, z1] = spec.bounds;
    this.x0 = x0; this.z0 = z0;
    this.cell = spec.cell || CELL;
    this.nx = Math.ceil((x1 - x0) / this.cell) + 1;
    this.nz = Math.ceil((z1 - z0) / this.cell) + 1;
    this.seed = spec.seed || 1;
    this.crag = spec.crag ?? 0.55;
    const n = this.nx * this.nz;
    this.sdf = new Float32Array(n);
    this.floor = new Float32Array(n);
    this.ceil = new Float32Array(n);
    this.yMin = Infinity; this.yMax = -Infinity;
    this._bake(spec);
  }

  _bake(spec) {
    const res = { floor: 0, ceil: 0 };
    const shapes = spec.shapes;
    const pillars = spec.pillars || [];
    const seed = this.seed;
    // Bounding boxes (plus a 10 m blend margin): most columns only test a few nearby shapes.
    const M = 10;
    for (const sh of shapes) {
      if (sh.kind === 'room') {
        const r = Math.hypot(sh.hx, sh.hz) + M;
        sh._bb = [sh.x - r, sh.z - r, sh.x + r, sh.z + r];
      } else if (sh.kind === 'cave') {
        const r = Math.max(sh.rx, sh.rz) * (1 + (sh.rough ?? 0.22)) + M;
        sh._bb = [sh.x - r, sh.z - r, sh.x + r, sh.z + r];
      } else {
        let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity, w = sh.w;
        for (const p of sh.pts) { a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]); w = Math.max(w, p[3] || 0); }
        sh._bb = [a - w - M, b - w - M, c + w + M, d + w + M];
      }
    }
    for (let iz = 0; iz < this.nz; iz++) {
      const z = this.z0 + iz * this.cell;
      for (let ix = 0; ix < this.nx; ix++) {
        const x = this.x0 + ix * this.cell;
        let dMin = Infinity, wSum = 0, fSum = 0, cSum = 0;
        for (const s of shapes) {
          const bb = s._bb;
          if (x < bb[0] || x > bb[2] || z < bb[1] || z > bb[3]) continue;
          const d = evalShape(s, x, z, seed + (s.seed || 0), res);
          if (d < dMin) dMin = d;
          // Soft weights: shapes you're deep inside dominate; neighbours blend across a junction.
          const w = Math.exp(-1.6 * Math.max(-6, Math.min(12, d)));
          wSum += w; fSum += w * res.floor; cSum += w * res.ceil;
        }
        let sd = dMin;
        // Pillars: rock columns standing in the open (stalagmite meets stalactite).
        for (const [px, pz, pr] of pillars) {
          const dd = Math.hypot(x - px, z - pz) - pr * (1 + vnoise2(x * 0.9, z * 0.9, seed + 21) * 0.18);
          if (-dd > sd) sd = -dd;
        }
        const i = iz * this.nx + ix;
        this.sdf[i] = sd;
        if (wSum === 0) { sd = 12; fSum = 0; cSum = 3; wSum = 1; }
        let f = fSum / wSum, c = cSum / wSum;
        if (spec.floorMod) f = spec.floorMod(x, z, f, sd);
        if (spec.sdfMod) sd = spec.sdfMod(x, z, sd);
        c = Math.max(f + 2.2, c);
        this.floor[i] = f;
        this.ceil[i] = c;
        if (sd < 1.5) { if (f < this.yMin) this.yMin = f; if (c > this.yMax) this.yMax = c; }
      }
    }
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

  contains(x, z) {
    return x >= this.x0 && z >= this.z0 && x <= this.x0 + (this.nx - 1) * this.cell && z <= this.z0 + (this.nz - 1) * this.cell;
  }
  sdfAt(x, z) { return this._lerp(this.sdf, x, z); }
  floorAt(x, z) { return this._lerp(this.floor, x, z); }
  ceilAt(x, z) { return this._lerp(this.ceil, x, z); }

  /** Rock density: > 0 is rock. */
  density(x, y, z) {
    const fl = this._lerp(this.floor, x, z), cl = this._lerp(this.ceil, x, z), sd = this._lerp(this.sdf, x, z);
    const s = this.seed;
    // Crags: strongest on the walls, softer on floor and roof (so the walking surface matches).
    const crag = this.crag * (vnoise3(x * 0.42, y * 0.55, z * 0.42, s + 31) * 0.65 + vnoise3(x * 1.1, y * 1.3, z * 1.1, s + 37) * 0.35);
    const floorTerm = fl - y + vnoise3(x * 0.8, y * 0.8, z * 0.8, s + 41) * 0.06;
    const ceilTerm = y - cl + crag * 0.8;
    const wallTerm = sd + crag;
    let f = floorTerm > ceilTerm ? floorTerm : ceilTerm;
    if (wallTerm > f) f = wallTerm;
    return f;
  }
}

export const FIELD_CELL = CELL;
