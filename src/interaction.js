// Deepseam — what is the player looking at? A short raycast from the camera
// that respects walls (the first thing hit wins, interactable or not).

import * as THREE from 'three';

export const REACH = 3.0;

export class Interaction {
  constructor(camera, targets) {
    this.camera = camera;
    this.targets = targets;          // Object3D groups to test (world, props, npcs)
    this.ray = new THREE.Raycaster();
    this.ray.far = REACH;
    this._center = new THREE.Vector2(0, 0);
    this.current = null;             // { kind, ...userData.interact, object, distance }
  }

  /** `ignore` = an Object3D (e.g. the held prop) the ray should pass through. */
  update(ignore = null) {
    this.ray.setFromCamera(this._center, this.camera);
    const hits = this.ray.intersectObjects(this.targets, true);
    this.current = null;
    let inspect = null;
    for (const h of hits) {
      if (!h.object.visible || h.object.userData.noRay) continue;
      let o = h.object;
      let info = null;
      let skip = false;
      while (o) {
        if (ignore && o === ignore) { skip = true; break; }
        if (o.userData.interact) { info = o.userData.interact; break; }
        o = o.parent;
      }
      if (skip) continue;
      if (!info) break; // a plain wall/floor blocks everything behind it
      const found = { ...info, object: o, distance: h.distance };
      // A generic "inspect" surface (firepit stones, rubble) shouldn't hide a
      // usable item lying just behind it — keep looking a little further.
      if (info.kind === 'inspect') {
        if (!inspect) inspect = found;
        if (h.distance - inspect.distance < 0.8) continue;
        break;
      }
      this.current = found;
      break;
    }
    if (!this.current) this.current = inspect;
    return this.current;
  }
}
