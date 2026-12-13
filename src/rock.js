// Deepseam — sculpted rock. Turns an axis-aligned box into an organic, noisy
// rock mass. Surfaces only ever recede *into* the box, so the visible rock
// never pokes out past its collider (you won't clip into a bulge).

import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { fbm3 } from './noise.js';

/**
 * @param {number[]} box   [x0, y0, z0, x1, y1, z1] in world space
 * @param {object} opts
 *   amp     – how far side faces / ceilings recede (m)
 *   topAmp  – how far upward faces (floors, ledge tops) recede; keep small
 *   seg     – target vertex spacing (m)
 *   scale   – noise frequency
 *   tile    – metres per texture repeat
 */
export function sculptedBoxGeometry([x0, y0, z0, x1, y1, z1], { amp = 0.3, topAmp = 0.05, seg = 0.4, scale = 0.7, tile = 2.5, seed = 3 } = {}) {
  const w = x1 - x0, h = y1 - y0, d = z1 - z0;
  let geo = new THREE.BoxGeometry(
    w, h, d,
    Math.max(1, Math.ceil(w / seg)), Math.max(1, Math.ceil(h / seg)), Math.max(1, Math.ceil(d / seg)),
  );
  geo.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); // noise in world space -> seamless between boxes
  geo.deleteAttribute('normal');
  geo.deleteAttribute('uv');
  geo = mergeVertices(geo, 1e-4);
  geo.computeVertexNormals();

  const pos = geo.attributes.position;
  const nrm = geo.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
    const nx = nrm.getX(i), ny = nrm.getY(i), nz = nrm.getZ(i);
    const up = Math.max(0, ny);
    const a = amp * (1 - up) + topAmp * up;
    // Ridged-ish fbm: sharper crests read as fractured stone.
    const n = fbm3(px * scale, py * scale * 1.3, pz * scale, 4, seed);
    const s = Math.pow(Math.min(1, n * 1.35), 1.6);
    pos.setXYZ(i, px - nx * s * a, py - ny * s * a, pz - nz * s * a);
  }
  geo.computeVertexNormals();

  // Planar UVs projected along each vertex's dominant axis.
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const ax = Math.abs(nrm.getX(i)), ay = Math.abs(nrm.getY(i)), az = Math.abs(nrm.getZ(i));
    const px = pos.getX(i), py = pos.getY(i), pz = pos.getZ(i);
    let u, v;
    if (ay >= ax && ay >= az) { u = px; v = pz; }
    else if (ax >= az) { u = pz; v = py; }
    else { u = px; v = py; }
    uv[i * 2] = u / tile;
    uv[i * 2 + 1] = v / tile;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

/** A lumpy boulder: a noise-displaced icosphere. */
export function boulderGeometry(radius = 0.5, { detail = 2, roughness = 0.35, seed = 1, squash = 1 } = {}) {
  let geo = new THREE.IcosahedronGeometry(radius, detail);
  geo.deleteAttribute('normal');
  geo.deleteAttribute('uv');
  geo = mergeVertices(geo);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = fbm3(v.x * 2.2 / radius + seed, v.y * 2.2 / radius, v.z * 2.2 / radius, 3, seed);
    v.multiplyScalar(1 + (n - 0.5) * 2 * roughness);
    v.y *= squash;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  // Simple spherical UVs for the stone texture.
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    uv[i * 2] = Math.atan2(v.z, v.x) / (Math.PI * 2) + 0.5;
    uv[i * 2 + 1] = v.y * 0.5 + 0.5;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}
