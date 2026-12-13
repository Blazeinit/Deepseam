// Deepseam — F3 physics debug view: every collider as a wireframe box.
//   yellow = static world, magenta = NPC/entity, green = awake prop,
//   grey = sleeping prop, cyan = sensor trigger, white = player.

import * as THREE from 'three';
import { GROUP } from './physics.js';

const COLORS = { world: 0xffd040, entity: 0xff40c0, awake: 0x40ff60, asleep: 0x808080, trigger: 0x40e0ff, player: 0xffffff };

export class PhysicsDebug {
  constructor(scene, physics, player) {
    this.scene = scene;
    this.physics = physics;
    this.player = player;
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);
    this.dynamic = [];
    this.built = false;
  }

  _helper(box, color) {
    const b3 = new THREE.Box3(new THREE.Vector3(box.min.x, box.min.y, box.min.z), new THREE.Vector3(box.max.x, box.max.y, box.max.z));
    const h = new THREE.Box3Helper(b3, color);
    h.material.depthTest = false;
    h.renderOrder = 20;
    this.group.add(h);
    return h;
  }

  _build() {
    for (const s of this.physics.statics) this._helper(s, s.group & GROUP.ENTITY ? COLORS.entity : COLORS.world);
    this.built = true;
  }

  toggle() {
    this.group.visible = !this.group.visible;
    if (this.group.visible && !this.built) this._build();
    return this.group.visible;
  }

  update() {
    if (!this.group.visible) return;
    // Bodies, triggers and the player move every frame: rebuild their helpers.
    for (const h of this.dynamic) { this.group.remove(h); h.geometry.dispose(); }
    this.dynamic.length = 0;
    for (const b of this.physics.bodies) this.dynamic.push(this._helper(b.box, b.sleeping ? COLORS.asleep : COLORS.awake));
    for (const t of this.physics.triggers) this.dynamic.push(this._helper(t.box, COLORS.trigger));
    this.dynamic.push(this._helper(this.player.box, COLORS.player));
  }
}
