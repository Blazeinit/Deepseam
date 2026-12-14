// Deepseam — room-based visibility for the hand-built rooms (performance pass).
//
// Every top-level object in the world group is assigned to the room its bounding-box centre sits
// in. When you change rooms, only your room and its neighbours stay visible (you can't see the
// Foundry through solid rock from Bram's fire), and in the Deeps none of it draws at all except
// Bram's cave while you're still in the East Crack. Objects outside every room stay visible.

import * as THREE from 'three';
import { ROOMS } from './rooms.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const NEIGHBOURS = {
  flooded_tunnel: ['flooded_tunnel', 'shaft', 'east_crack'],
  shaft: ['flooded_tunnel', 'shaft', 'old_foundry'],
  old_foundry: ['shaft', 'old_foundry', 'duct', 'stairwell'],
  duct: ['old_foundry', 'duct', 'guard_post'],
  stairwell: ['old_foundry', 'stairwell', 'guard_post'],
  guard_post: ['stairwell', 'duct', 'guard_post'],
  east_crack: ['flooded_tunnel'],
};

const _b = new THREE.Box3(), _c = new THREE.Vector3();
const roomOf = (c) => ROOMS.find((r) => !r.deeps && c.x >= r.box[0] && c.x <= r.box[3] && c.y >= r.box[1] && c.y <= r.box[4] && c.z >= r.box[2] && c.z <= r.box[5]);

export class RoomCulling {
  constructor(groups) {
    this.items = [];
    for (const group of groups) {
      // Static walls/floors (World.solid meshes, never referenced again) merge per room + material.
      const buckets = new Map();
      for (const o of [...group.children]) {
        if (!o.isMesh || !o.userData.wall || o.userData.interact || o.children.length) continue;
        _b.setFromObject(o); _b.getCenter(_c);
        const room = roomOf(_c);
        if (!room) continue;
        const key = room.id + '|' + o.material.uuid + '|' + Object.keys(o.geometry.attributes).sort().join(',') + (o.geometry.index ? 'i' : 'n') + (o.castShadow ? 's' : '');
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key).push(o);
      }
      for (const list of buckets.values()) {
        if (list.length < 2) continue;
        const merged = mergeGeometries(list.map((m) => { m.updateMatrix(); return m.geometry.clone().applyMatrix4(m.matrix); }), false);
        if (!merged) continue;
        const m = new THREE.Mesh(merged, list[0].material);
        m.castShadow = list[0].castShadow; m.receiveShadow = true; m.userData.wall = true;
        for (const old of list) group.remove(old);
        group.add(m);
      }
      for (const o of group.children) {
        _b.setFromObject(o);
        if (_b.isEmpty()) continue;
        _b.getCenter(_c);
        const room = roomOf(_c);
        if (room) this.items.push({ o, room: room.id });
      }
    }
    this.current = undefined;
  }

  update(room) {
    const id = room ? room.id : null;
    if (id === this.current) return;
    this.current = id;
    const show = NEIGHBOURS[id] || (room && room.deeps ? [] : null);
    for (const it of this.items) it.o.visible = !show || show.includes(it.room);
  }
}
