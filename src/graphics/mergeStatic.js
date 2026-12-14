// Deepseam — merge static, non-interactive meshes that share a material into one draw call.
// Only direct Mesh children of `group` are touched; anything usable (userData.interact), instanced,
// with children, or flagged userData.keep stays as it is. Geometries must share attribute layouts.

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as THREE from 'three';

export function mergeStatic(group) {
  const buckets = new Map();
  for (const c of group.children) {
    if (!c.isMesh || c.isInstancedMesh || c.children.length || c.userData.interact || c.userData.keep || !c.visible) continue;
    const g = c.geometry;
    const key = c.material.uuid + '|' + Object.keys(g.attributes).sort().join(',') + '|' + (g.index ? 'i' : 'n') + '|' + (c.castShadow ? 's' : '') + (c.receiveShadow ? 'r' : '');
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(c);
  }
  let saved = 0;
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const geos = list.map((m) => { m.updateMatrix(); return m.geometry.clone().applyMatrix4(m.matrix); });
    const merged = mergeGeometries(geos, false);
    if (!merged) continue;
    merged.computeBoundingSphere();
    const m = new THREE.Mesh(merged, list[0].material);
    m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow;
    m.userData.wall = list.some((x) => x.userData.wall);
    m.userData.noRay = list.every((x) => x.userData.noRay);
    for (const old of list) group.remove(old);
    group.add(m);
    saved += list.length - 1;
  }
  return saved;
}

/**
 * Flatten a static prop: every descendant mesh (any depth) baked into the group's own space and
 * merged per material, so a crate of 30 planks or a rack of swords draws in a handful of calls.
 * Instanced meshes are kept. Returns a new Group with the same transform.
 */
export function flatten(group) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const buckets = new Map(), keep = [];
  group.traverse((o) => {
    if (!o.isMesh || o === group) return;
    if (o.isInstancedMesh) { keep.push(o); return; }
    let g = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    if (g.index) g = g.toNonIndexed();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!g.attributes.normal) g.computeVertexNormals();
    const key = o.material.uuid;
    if (!buckets.has(key)) buckets.set(key, { mat: o.material, geos: [], cast: o.castShadow });
    buckets.get(key).geos.push(g);
  });
  const out = new THREE.Group();
  out.position.copy(group.position); out.quaternion.copy(group.quaternion); out.scale.copy(group.scale);
  for (const b of buckets.values()) {
    const merged = mergeGeometries(b.geos, false);
    if (!merged) continue;
    const m = new THREE.Mesh(merged, b.mat);
    m.castShadow = b.cast; m.receiveShadow = true;
    out.add(m);
  }
  for (const k of keep) { k.updateMatrixWorld(true); k.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, k.matrixWorld).multiply(new THREE.Matrix4().copy(k.matrix).invert())); out.add(k); }
  out.userData = { ...group.userData };
  return out;
}
