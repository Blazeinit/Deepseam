// Deepseam — NPC placement and animation. Session 1 places Bram by the
// firepit; Maren and Garrick reuse buildFigure() from figure.js later.

import * as THREE from 'three';
import { makeBox, GROUP } from './physics.js';
import { buildFigure, poseSeated } from './figure.js';
import { woodTexture } from './textures.js';
import { NpcLipSync } from './lipSync.js';
import { dress, setRole } from './characters/dress.js';

export class NPCManager {
  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;
    this.group = new THREE.Group();   // raycast target
    this.group.name = 'npcs';
    scene.add(this.group);
    this.npcs = [];
    this.time = 0;
    this.talkingTo = null;            // npc id currently in dialogue
  }

  /** Bram: seated on a driftwood log beside the firepit, splinted leg stretched out. */
  spawnBram(x, z, faceYaw) {
    const fig = buildFigure({
      skin: 0xa8765a, shirt: 0x7a6a52, vest: 0x4c3524, trousers: 0x40392e, boots: 0x2b1e14,
      hair: 0x5a4a3a, beard: true, cap: true, capColor: 0x3d2f22, bulk: 1.08,
    });
    poseSeated(fig, 0.4);
    const root = fig.root;
    root.position.set(x, 0, z);
    root.rotation.y = faceYaw;

    // Pinned leg: right leg (index 1) straight out, splinted and bandaged.
    const right = fig.legs[1];
    right.hip.rotation.x = -Math.PI / 2 + 0.12;
    right.knee.rotation.x = 0;
    const splintMat = new THREE.MeshStandardMaterial({ map: woodTexture(31), color: 0x9a7a5a, roughness: 0.9 });
    for (const sx of [-1, 1]) {
      const splint = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.42, 0.035), splintMat);
      splint.position.set(sx * 0.072, -0.2, 0);
      right.knee.add(splint);
    }
    const bandMat = new THREE.MeshStandardMaterial({ color: 0xcdbf9f, roughness: 1 });
    for (const y of [-0.08, -0.2, -0.32]) {
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.05, 12), bandMat);
      band.position.y = y;
      right.knee.add(band);
    }
    // A dark stain on the bandage.
    const stain = new THREE.Mesh(new THREE.CylinderGeometry(0.087, 0.087, 0.03, 12, 1, true, 0, 1.6), new THREE.MeshStandardMaterial({ color: 0x5a1f16, roughness: 1 }));
    stain.position.y = -0.2;
    right.knee.add(stain);

    // Driftwood log seat (bark-textured, a few knots).
    const logMat = new THREE.MeshStandardMaterial({ map: woodTexture(13, [120, 108, 92]), roughness: 1 });
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.23, 1.3, 12), logMat);
    log.rotation.z = Math.PI / 2;
    log.position.set(0, 0.2, -0.05);
    log.castShadow = true;
    root.add(log);
    // Canteen and a rolled blanket beside him.
    const canteen = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 16), new THREE.MeshStandardMaterial({ color: 0x5a5d58, metalness: 0.6, roughness: 0.45 }));
    canteen.rotation.x = Math.PI / 2;
    canteen.position.set(-0.55, 0.08, 0.3);
    canteen.rotation.z = 0.4;
    root.add(canteen);
    const blanket = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.5, 4, 10), new THREE.MeshStandardMaterial({ color: 0x5a3c34, roughness: 1 }));
    blanket.rotation.z = Math.PI / 2;
    blanket.position.set(0.1, 0.12, -0.45);
    root.add(blanket);

    root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    // Invisible, generous interaction hitbox so the look-ray can't slip between limbs.
    const hitbox = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.35, 1.3), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    hitbox.position.set(0, 0.68, 0.25);
    hitbox.castShadow = false;
    root.add(hitbox);
    root.userData.interact = { kind: 'npc', id: 'bram' };
    this.group.add(root);

    // Solid footprint (body + log), tall enough that you can't mantle onto him.
    this.physics.addStatic(makeBox(x - 0.55, 0, z - 0.55, x + 0.55, 1.9, z + 0.55, 'npc', GROUP.ENTITY));

    const npc = { id: 'bram', name: 'Bram', fig, root, lip: new NpcLipSync(fig.head, { jaw: fig.jaw }), routine: { wait: 9 + Math.random() * 8, t: -1, fired: false } };
    // Quaternius person on top (characters/dress.js): seated on the log, talks with his hands.
    npc.dressed = dress(fig, { sex: 'male', outfit: 'peasant', hair: 'short', beard: true, tints: { skin: '#b07a5a', hair: '#6a5a4a', outfit: '#d8c8a8' } }, { role: 'sit', yOffset: -0.06, shadows: true });
    this.npcs.push(npc);
    return npc;
  }

  /** Maren: standing, soot-streaked, poker in hand. Returned npc has .retreat(x, z). */
  spawnMaren(x, y, z, faceYaw) {
    const fig = buildFigure({
      skin: 0xb98a6c, shirt: 0x5d5a52, vest: 0x3a2e26, trousers: 0x3a3631, boots: 0x261b13,
      hair: 0x2a1b14, beard: false, cap: false, bulk: 0.9, height: 0.97, kit: 'smelter', female: true,
    });
    const root = fig.root;
    root.position.set(x, y, z);
    root.rotation.y = faceYaw;
    // Hair tied back and a leather apron come with the smelter kit (CharacterBuilder).
    // Poker in the right hand.
    const poker = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.0, 6), new THREE.MeshStandardMaterial({ color: 0x2b2b2b, metalness: 0.8, roughness: 0.4 }));
    poker.position.set(0, -0.12, 0.25);
    poker.rotation.x = 1.2;
    fig.arms[1].hand.add(poker);
    const pokerHeld = poker;
    fig.arms[1].shoulder.rotation.set(-0.5, 0, 0.15);
    fig.arms[1].elbow.rotation.set(-0.9, 0, 0);
    root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    const hitbox = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.7, 0.7), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    hitbox.position.y = 0.85;
    root.add(hitbox);
    root.userData.interact = { kind: 'npc', id: 'maren' };
    this.group.add(root);
    const collider = this.physics.addStatic(makeBox(x - 0.35, y, z - 0.35, x + 0.35, y + 1.8, z + 0.35, 'npc', GROUP.ENTITY));
    const npc = { id: 'maren', name: 'Maren', fig, root, collider, standing: true, lip: new NpcLipSync(fig.head, { jaw: fig.jaw }), routine: { wait: 14 + Math.random() * 10, t: -1, fired: false } };
    // Quaternius person: soot-darkened peasant clothes, hair tied up, the poker in her right hand.
    pokerHeld.geometry.translate(0, 0.38, 0); pokerHeld.position.set(0, 0, 0); pokerHeld.rotation.set(0, 0, 0);
    npc.dressed = dress(fig, { sex: 'female', outfit: 'peasant', hair: 'bun', tints: { skin: '#c49474', hair: '#2a1b14', outfit: '#9a8a7a' } }, { role: 'idle', shadows: true, hold: [{ obj: pokerHeld, hand: 'R', dir: new THREE.Vector3(0.15, -1, 0.35) }] });
    npc.moveTo = (nx, nz) => {
      root.position.x = nx; root.position.z = nz;
      const c = collider; c.min.x = nx - 0.35; c.max.x = nx + 0.35; c.min.z = nz - 0.35; c.max.z = nz + 0.35;
    };
    this.npcs.push(npc);
    return npc;
  }

  /**
   * Idle routines (npc-schedules-ai): small things people do when nobody is talking to them.
   * Bram leans in and pokes the fire (embers burst at the bottom of the stroke); Maren taps her
   * poker against the floor. Offsets sit on top of the pose the rest of update() sets.
   */
  _routine(n, dt, talking) {
    const r = n.routine;
    if (!r || !n.root.visible) return;
    if (r.t < 0) {
      if (talking) return;
      r.wait -= dt;
      if (r.wait <= 0) { r.t = 0; r.fired = false; }
      return;
    }
    const DUR = n.standing ? 1.3 : 1.8;
    r.t += dt;
    const u = Math.min(1, r.t / DUR);
    // Anticipation -> strike -> settle: a smooth hump that peaks just past the middle.
    const p = Math.sin(Math.PI * Math.pow(u, 0.8));
    const f = n.fig;
    if (n.standing) {
      f.arms[1].shoulder.rotation.x += -0.45 * p;
      f.arms[1].elbow.rotation.x = -0.9 + 0.35 * p;
      f.neck.rotation.x = 0.25 * p;
    } else {
      f.spine.rotation.x = 0.12 + 0.28 * p;
      f.arms[1].shoulder.rotation.x = -0.55 - 0.7 * p;
      f.arms[1].elbow.rotation.x = -0.9 + 0.6 * p;
    }
    if (!r.fired && u > 0.55) { r.fired = true; if (this.onRoutine) this.onRoutine(n); }
    if (u >= 1) {
      r.t = -1;
      r.wait = (n.standing ? 22 : 16) + Math.random() * 16;
      if (n.standing) f.neck.rotation.x = 0;
      else { f.spine.rotation.x = 0.12; f.arms[1].shoulder.rotation.x = -0.55; f.arms[1].elbow.rotation.x = -0.9; }
    }
  }

  /** Lip-sync driver for an NPC id (Garrick lives in enemies/garrick.js). */
  lipFor(id) { const n = this.npcs.find((x) => x.id === id); return n ? n.lip : null; }

  update(dt, playerPos) {
    this.time += dt;
    const t = this.time;
    for (const n of this.npcs) {
      const f = n.fig;
      // Breathing, and a pained shift of weight now and then.
      f.chest.scale.set(1 + Math.sin(t * 1.6) * 0.012, 1 + Math.sin(t * 1.6) * 0.01, 1);
      f.spine.rotation.z = Math.sin(t * 0.23) * 0.03;
      // Turn the head (and a little of the spine) toward the player when close.
      const dx = playerPos.x - n.root.position.x;
      const dz = playerPos.z - n.root.position.z;
      let target = 0;
      if (Math.hypot(dx, dz) < 6 && Math.abs(playerPos.y - n.root.position.y) < 3) {
        target = Math.atan2(dx, dz) - n.root.rotation.y;
        target = Math.atan2(Math.sin(target), Math.cos(target));
        target = Math.max(-1.2, Math.min(1.2, target));
      }
      const k = Math.min(1, dt * 4);
      f.neck.rotation.y += (target * 0.75 - f.neck.rotation.y) * k;
      f.spine.rotation.y += (target * 0.25 - f.spine.rotation.y) * k;
      // Jaw moves while he's talking.
      const talking = this.talkingTo === n.id;
      n.lip.update(dt);
      // Hands: rub together slowly over the fire when idle.
      if (!n.standing) {
        const rub = talking ? 0 : Math.sin(t * 2.2) * 0.08;
        f.arms[0].elbow.rotation.y = rub;
        f.arms[1].elbow.rotation.y = -rub;
      } else {
        // Weight shifts and a wary grip on the poker.
        f.pelvis.position.x = Math.sin(t * 0.7) * 0.012;
        f.arms[1].shoulder.rotation.x = -0.5 + Math.sin(t * 1.3) * 0.04;
      }
      this._routine(n, dt, talking);
      if (n.dressed) {
        n.dressed.look = f.neck.rotation.y;
        setRole(n.dressed, n.standing ? (talking ? 'talk' : 'idle') : (talking ? 'sitTalk' : 'sit'));
      }
    }
  }
}
