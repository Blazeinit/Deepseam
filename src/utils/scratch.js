// Deepseam — shared scratch objects for per-frame math.
// Rule: never allocate THREE.Vector3 / Quaternion / Matrix4 / Raycaster inside update()
// or render(). Borrow one of these instead; each is only valid until the next call that
// borrows the same slot, so never keep a reference across frames.

import * as THREE from 'three';

export const _v1 = new THREE.Vector3();
export const _v2 = new THREE.Vector3();
export const _v3 = new THREE.Vector3();
export const _q1 = new THREE.Quaternion();
export const _m1 = new THREE.Matrix4();
/** Plain AABB in the shape combat targets fill: { min: {x,y,z}, max: {x,y,z} }. */
export const _box = { min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 0, z: 0 } };
