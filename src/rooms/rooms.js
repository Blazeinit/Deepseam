// Deepseam — room zones: which tier you're in, its atmosphere, its checkpoint.
//
// Subterranean atmosphere rules (atmosphere-weather skill): no skylight, low
// hemisphere fill, exponential fog per space, local motivated lights. Each room
// blends its fog/ambient/drone in over ~2 s when you enter, shows a title card the
// first time, and only refreshes shadow maps for lights in the current room.

import * as THREE from 'three';
import { G } from '../game.js';

export const ROOMS = [
  {
    id: 'flooded_tunnel', title: 'The Flooded Tunnel', sub: 'Lower drainage gallery · 140 m below',
    box: [-11.5, -1, -10.5, 11.5, 8, 10.5],
    fog: 0x060403, density: 0.06, ambient: 0.6, drone: 160,
    checkpoint: { x: -7, y: 0, z: 7.3, yaw: 0 },
  },
  {
    id: 'shaft', title: null,
    box: [-9.5, 1, -23.5, -3.5, 8.6, -10.5],
    fog: 0x050403, density: 0.085, ambient: 0.4, drone: 140,
    checkpoint: { x: -6.5, y: 2.6, z: -11.5, yaw: 0 },
  },
  {
    id: 'old_foundry', title: 'The Old Foundry', sub: 'Sulfur works · 95 m below', flag: 'foundryReached',
    box: [-17, 8.5, -43, 5, 18, -19.5],
    fog: 0x0b0806, density: 0.035, ambient: 0.75, drone: 118,
    checkpoint: { x: -6.5, y: 9, z: -23.6, yaw: 0 },
  },
  {
    id: 'duct', title: null,
    box: [-21, 11.5, -75.5, -6, 23.5, -39],
    fog: 0x030303, density: 0.1, ambient: 0.3, drone: 210,
    checkpoint: { x: -14.5, y: 9, z: -38.5, yaw: Math.PI / 2 },
  },
  {
    id: 'stairwell', title: null,
    box: [-0.5, 8.5, -58.5, 3.5, 19.5, -42],
    fog: 0x060505, density: 0.07, ambient: 0.4, drone: 130,
    checkpoint: { x: 1.5, y: 9, z: -41, yaw: 0 },
  },
  {
    id: 'guard_post', title: 'The Guard Post', sub: 'Watch station at the foot of the winch · 50 m below', flag: 'guardPostReached',
    box: [-7, 17, -80, 13, 25, -57],
    fog: 0x07070a, density: 0.05, ambient: 0.42, drone: 100,
    checkpoint: { x: 1.5, y: 18, z: -59.2, yaw: 0 },
  },
];

export class RoomManager {
  constructor() {
    this.current = null;
    this.visited = new Set();
    this.fogColor = new THREE.Color(ROOMS[0].fog);
    this.targetColor = new THREE.Color(ROOMS[0].fog);
    this.density = ROOMS[0].density;
    this.ambient = ROOMS[0].ambient;
    this.shadowLights = new Map(); // roomId -> [PointLight]
    this.onEnter = null;
  }

  /** Lights whose shadow maps only need refreshing while you're in `roomId`. */
  addShadowLight(roomId, light) {
    if (!this.shadowLights.has(roomId)) this.shadowLights.set(roomId, []);
    this.shadowLights.get(roomId).push(light);
  }

  roomAt(p) {
    for (const r of ROOMS) {
      const [x0, y0, z0, x1, y1, z1] = r.box;
      if (p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1 && p.z >= z0 && p.z <= z1) return r;
    }
    return null;
  }

  get checkpoint() { return (this.current || ROOMS[0]).checkpoint; }

  update(dt, pos) {
    const room = this.roomAt(pos);
    if (room && room !== this.current) {
      this.current = room;
      this.targetColor.setHex(room.fog);
      G.audio.setRoomTone(room.drone);
      for (const [id, lights] of this.shadowLights) for (const l of lights) l.shadow.autoUpdate = id === room.id;
      if (!this.visited.has(room.id)) {
        this.visited.add(room.id);
        if (room.title) G.hud.roomCard(room.title, room.sub);
        if (room.flag) G.quest.setFlag(room.flag, true);
      }
      if (this.onEnter) this.onEnter(room);
    }
    // Blend atmosphere toward the current room.
    const r = this.current || ROOMS[0];
    const k = Math.min(1, dt * 0.8);
    this.fogColor.lerp(this.targetColor, k);
    this.density += (r.density - this.density) * k;
    this.ambient += (r.ambient - this.ambient) * k;
    G.scene.fog.color.copy(this.fogColor);
    G.scene.fog.density = this.density;
    G.scene.background.copy(this.fogColor).multiplyScalar(0.5);
    if (G.world.hemi) G.world.hemi.intensity = this.ambient;
  }
}
