// Deepseam — Surface Nets mesher for the Deeps' cave fields.
//
// Contours CaveField density (> 0 rock) over one chunk's slice of a global lattice. Chunks
// share lattice samples on their borders and each lattice edge belongs to exactly one chunk,
// so neighbouring chunks stitch without cracks. Normals come from the lattice gradient (same
// samples on both sides of a seam -> no lighting seams). Build-time only: allocation is fine.
//
// Speed: each lattice column's 2D terms (floor, ceiling, wall distance) are read once; the 3D
// crag noise is evaluated only for samples within reach of the surface.

import * as THREE from 'three';
import { vnoise3 } from './field.js';

/**
 * field: CaveField; lat: { ox, oy, oz, s, ny } global lattice; i0..i1, k0..k1: this chunk's
 * owned lattice points (half-open). shade(x, y, z, nx, ny, nz, out) fills out[0..5] with
 * albedo tint rgb and baked light rgb.
 */
export function meshChunk(field, lat, i0, i1, k0, k1, shade) {
  const { ox, oy, oz, s, ny } = lat;
  const nI = i1 - i0 + 2, nK = k1 - k0 + 2; // points from i0-1 .. i1 (inclusive)
  const NY = ny;
  const vals = new Float32Array(nI * NY * nK);
  const idx = (i, j, k) => (k * NY + j) * nI + i;
  const seed = field.seed, crag = field.crag;
  let anyIn = false, anyOut = false;

  for (let k = 0; k < nK; k++) {
    const z = oz + (k0 - 1 + k) * s;
    for (let i = 0; i < nI; i++) {
      const x = ox + (i0 - 1 + i) * s;
      const fl = field.floorAt(x, z), cl = field.ceilAt(x, z), sd = field.sdfAt(x, z);
      const reach = crag + s * 1.8;
      for (let j = 0; j < NY; j++) {
        const y = oy + j * s;
        let f;
        // Far from every surface: skip the noise.
        if (sd > reach) f = sd;
        else {
          const ft = fl - y, ct = y - cl;
          if (sd < -reach && ft < -reach && ct < -reach) f = Math.max(sd, ft, ct);
          else if (ft > reach) f = ft;
          else if (ct > reach) f = ct;
          else {
            const cr = crag * (vnoise3(x * 0.42, y * 0.55, z * 0.42, seed + 31) * 0.65 + vnoise3(x * 1.1, y * 1.3, z * 1.1, seed + 37) * 0.35);
            const floorTerm = ft + vnoise3(x * 0.8, y * 0.8, z * 0.8, seed + 41) * 0.06;
            const ceilTerm = ct + cr * 0.8;
            const wallTerm = sd + cr;
            f = floorTerm > ceilTerm ? floorTerm : ceilTerm;
            if (wallTerm > f) f = wallTerm;
          }
        }
        vals[idx(i, j, k)] = f;
        if (f > 0) anyIn = true; else anyOut = true;
      }
    }
  }
  if (!anyIn || !anyOut) return null;

  // --- one vertex per sign-changing cube ------------------------------------------------------
  const cI = nI - 1, cJ = NY - 1, cK = nK - 1;
  const cubeVert = new Int32Array(cI * cJ * cK).fill(-1);
  const cidx = (i, j, k) => (k * cJ + j) * cI + i;
  const pos = [], nor = [], col = [], baked = [];
  const out = [0, 0, 0, 0, 0, 0];
  const c = new Float32Array(8);
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const CO = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  for (let k = 0; k < cK; k++) for (let j = 0; j < cJ; j++) for (let i = 0; i < cI; i++) {
    let mask = 0;
    for (let q = 0; q < 8; q++) {
      const o = CO[q];
      const v = vals[idx(i + o[0], j + o[1], k + o[2])];
      c[q] = v;
      if (v > 0) mask |= 1 << q;
    }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of E) {
      const va = c[a], vb = c[b];
      if ((va > 0) === (vb > 0)) continue;
      const t = va / (va - vb);
      const A = CO[a], B = CO[b];
      sx += A[0] + (B[0] - A[0]) * t; sy += A[1] + (B[1] - A[1]) * t; sz += A[2] + (B[2] - A[2]) * t;
      n++;
    }
    const px = ox + (i0 - 1 + i + sx / n) * s, py = oy + (j + sy / n) * s, pz = oz + (k0 - 1 + k + sz / n) * s;
    // Gradient from the cube's corners; the normal points into open space.
    let gx = (c[1] + c[3] + c[5] + c[7]) - (c[0] + c[2] + c[4] + c[6]);
    let gy = (c[2] + c[3] + c[6] + c[7]) - (c[0] + c[1] + c[4] + c[5]);
    let gz = (c[4] + c[5] + c[6] + c[7]) - (c[0] + c[1] + c[2] + c[3]);
    const gl = Math.hypot(gx, gy, gz) || 1;
    gx = -gx / gl; gy = -gy / gl; gz = -gz / gl;
    cubeVert[cidx(i, j, k)] = pos.length / 3;
    pos.push(px, py, pz);
    nor.push(gx, gy, gz);
    shade(px, py, pz, gx, gy, gz, out);
    col.push(out[0], out[1], out[2]);
    baked.push(out[3], out[4], out[5]);
  }

  // --- quads across sign-changing lattice edges this chunk owns ---------------------------------
  const ind = [];
  const quad = (a, b, cc, d, flip) => {
    if (a < 0 || b < 0 || cc < 0 || d < 0) return;
    if (flip) ind.push(a, d, cc, a, cc, b);
    else ind.push(a, b, cc, a, cc, d);
  };
  for (let k = 1; k < nK - 1; k++) for (let j = 1; j < NY - 1; j++) for (let i = 1; i < nI - 1; i++) {
    const v0 = vals[idx(i, j, k)] > 0;
    // +x edge (point i -> i+1): cubes (i, j-1..j, k-1..k)
    if (i < nI - 1 && (vals[idx(i + 1, j, k)] > 0) !== v0) {
      quad(cubeVert[cidx(i, j - 1, k - 1)], cubeVert[cidx(i, j, k - 1)], cubeVert[cidx(i, j, k)], cubeVert[cidx(i, j - 1, k)], !v0);
    }
    // +y edge: cubes (i-1..i, j, k-1..k)
    if ((vals[idx(i, j + 1, k)] > 0) !== v0) {
      quad(cubeVert[cidx(i - 1, j, k - 1)], cubeVert[cidx(i, j, k - 1)], cubeVert[cidx(i, j, k)], cubeVert[cidx(i - 1, j, k)], v0);
    }
    // +z edge: cubes (i-1..i, j-1..j, k)
    if (k < nK - 1 && (vals[idx(i, j, k + 1)] > 0) !== v0) {
      quad(cubeVert[cidx(i - 1, j - 1, k)], cubeVert[cidx(i, j - 1, k)], cubeVert[cidx(i, j, k)], cubeVert[cidx(i - 1, j, k)], !v0);
    }
  }
  if (!ind.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('baked', new THREE.Float32BufferAttribute(baked, 3));
  g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(ind, 1) : new THREE.Uint16BufferAttribute(ind, 1));
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}
