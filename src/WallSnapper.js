// Deepseam — snap wall-mounted props flush against the wall they hang on.
//
// Convention for every wall prop (sconces, lamps, boards, notes, plaques, racks): the mounting
// bracket / back face sits at local z = 0 and the prop faces local +Z (out of the wall).
// snapToWall casts from an approximate position toward the wall, puts the prop on the hit
// point plus a small inset along the surface normal, and turns its +Z to that normal, so
// nothing floats off sculpted rock or brick.
//
// Build-time helper (called while rooms are built): scratch objects are module-level, so it
// allocates nothing per call. Walls are the meshes World.solid() tags with userData.wall.

import * as THREE from 'three';

const _raycaster = new THREE.Raycaster();
const _forward = new THREE.Vector3(0, 0, 1);
const _dir = new THREE.Vector3();
const _normal = new THREE.Vector3();
const _normalMatrix = new THREE.Matrix3();

/**
 * @param {THREE.Object3D} prop  bracket at local z = 0, facing local +Z
 * @param {THREE.Vector3} originPos  roughly where it should go (inside the room)
 * @param {THREE.Vector3} searchDir  direction toward the wall, e.g. (1, 0, 0)
 * @param {THREE.Object3D[]} wallMeshes  wall meshes to hit
 * @param {number} insetOffset  stand-off from the surface so the plate sits flush, not inside
 * @param {object} [opts] { upright: true } keeps the prop vertical (yaw only) on uneven rock
 * @returns {boolean} true if a wall was found within 6 m
 */
export function snapToWall(prop, originPos, searchDir, wallMeshes, insetOffset = 0.02, { upright = true } = {}) {
  _dir.copy(searchDir).normalize();
  _raycaster.set(originPos, _dir);
  _raycaster.far = 6.0;
  const hits = _raycaster.intersectObjects(wallMeshes, false);
  const hit = hits[0];
  if (!hit || !hit.face) return false;
  // Face normal to world space.
  _normalMatrix.getNormalMatrix(hit.object.matrixWorld);
  _normal.copy(hit.face.normal).applyMatrix3(_normalMatrix).normalize();
  if (_normal.dot(_dir) > 0) _normal.negate(); // face toward the caster, whatever the winding
  if (upright) { _normal.y = 0; if (_normal.lengthSq() < 1e-6) _normal.copy(_dir).negate(); _normal.normalize(); }
  prop.position.copy(hit.point).addScaledVector(_normal, insetOffset);
  prop.quaternion.setFromUnitVectors(_forward, _normal);
  return true;
}

const _o = new THREE.Vector3();
/**
 * Slide `obj` (its parent must have an identity world transform) along `dir` until its back,
 * `back` metres from its origin along `dir`, meets the first wall surface, then push `embed`
 * metres into it (negative leaves a gap). Rotation is kept. Build-time only.
 * @returns {number|null} distance moved, or null if nothing was hit within `far`
 */
export function pushToSurface(obj, dir, walls, { back = 0, embed = 0.01, far = 4 } = {}) {
  _dir.copy(dir).normalize();
  obj.updateMatrixWorld(true);
  _raycaster.set(obj.getWorldPosition(_o), _dir);
  _raycaster.far = far;
  const hit = _raycaster.intersectObjects(walls, false)[0];
  if (!hit) return null;
  const move = hit.distance - back + embed;
  obj.position.addScaledVector(_dir, move);
  obj.updateMatrixWorld(true);
  return move;
}

/** Every wall mesh currently in the world group (rooms are built in order, so look each time). */
export function wallMeshes(worldGroup) {
  worldGroup.updateMatrixWorld(true);
  const out = [];
  worldGroup.traverse((o) => { if (o.isMesh && o.userData.wall) out.push(o); });
  return out;
}
