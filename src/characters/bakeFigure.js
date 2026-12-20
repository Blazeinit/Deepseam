// Deepseam — bake a standing figure (townsfolk, merchants, guards) for cheap drawing.
//
// A CharacterBuilder figure is ~60 meshes (sculpted parts, clothing layers, buckles, eyes...),
// i.e. ~60 draw calls. People who only stand and turn their heads don't need that: merge the body
// into one mesh per material, and the head (everything under the neck joint) into another set
// that still rotates, so a figure costs ~10 draw calls. Keeps vertex colours (skin tint) where
// the material uses them; drops morph targets (only the player's hi-res head has those).
// threejs-performance: fewer draw calls via merging; build-time only, never per frame.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

function under(o, ancestor) { for (let p = o; p; p = p.parent) if (p === ancestor) return true; return false; }

function bucketize(from, inv, accept) {
  const buckets = new Map();
  const m4 = new THREE.Matrix4();
  from.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || !o.visible || !accept(o)) return;
    const mat = o.material;
    if (Array.isArray(mat)) return; // none in figures today
    let g = o.geometry.clone();
    g.morphAttributes = {};
    g.applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld));
    if (g.index) g = g.toNonIndexed();
    const keep = new Set(['position', 'normal', 'uv']);
    if (mat.vertexColors) keep.add('color');
    for (const k of Object.keys(g.attributes)) if (!keep.has(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!g.attributes.normal) g.computeVertexNormals();
    if (mat.vertexColors && !g.attributes.color) g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
    if (!buckets.has(mat.uuid)) buckets.set(mat.uuid, { mat, geos: [], cast: o.castShadow });
    buckets.get(mat.uuid).geos.push(g);
  });
  const out = [];
  for (const b of buckets.values()) {
    const merged = mergeGeometries(b.geos, false);
    if (!merged) continue;
    merged.computeBoundingSphere();
    const m = new THREE.Mesh(merged, b.mat);
    m.castShadow = b.cast;
    out.push(m);
  }
  return out;
}

/**
 * Merge `fig` in place. fig.root keeps its identity (callers hold it); fig.neck becomes the
 * merged head group (rotate it to look); fig.chest becomes a detached dummy (breathing is dropped).
 */
export function bakeStandingFigure(fig) {
  const root = fig.root, neck = fig.neck;
  root.updateMatrixWorld(true);
  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const neckInRoot = new THREE.Matrix4().multiplyMatrices(rootInv, neck.matrixWorld);
  const neckInv = new THREE.Matrix4().copy(neck.matrixWorld).invert();
  const body = bucketize(root, rootInv, (o) => !under(o, neck));
  const head = bucketize(neck, neckInv, () => true);
  for (const c of [...root.children]) root.remove(c);
  for (const m of body) root.add(m);
  const headGroup = new THREE.Group();
  neckInRoot.decompose(headGroup.position, headGroup.quaternion, headGroup.scale);
  for (const m of head) headGroup.add(m);
  root.add(headGroup);
  fig.neck = headGroup;
  fig.chest = new THREE.Object3D();
  fig.baked = true;
  return fig;
}
