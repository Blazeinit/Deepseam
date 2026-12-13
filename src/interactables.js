// Deepseam — generic usable objects and locks.
//
// Any Object3D can become usable:
//   usable(mesh, { prompt: () => ({ text, sub }) | null, use: () => {}, hold: seconds })
// `prompt` decides what the look-prompt says (or null to ignore the object right
// now); `hold` > 0 makes it a hold-E action with a progress bar (picking a lock,
// pulling a spike, pouring acid). main.js handles the rest.
//
// Locks open two ways, matching the brief:
//   * Lockpicking (hold E, needs the Iron Lockpick): skill >= lock level
//   * Unbind (circle rune): Magic >= lock level, unless the lock is warded (noMagic)

import * as THREE from 'three';
import { G } from './game.js';
import { XP_RULES } from './data/questState.js';

/**
 * Invisible box that catches the look-ray for thin or barred objects (gates,
 * cages, ladders) so you can't aim "between the bars" and miss them.
 */
export function addHitbox(obj, w, h, d, x = 0, y = 0, z = 0) {
  const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
  box.position.set(x, y, z);
  box.userData.hitbox = true; // render metadata only: inspectors and icons skip it
  obj.add(box);
  return box;
}

export function usable(obj, { id = '', prompt, use, hold = 0 }) {
  obj.userData.interact = { kind: 'use', id, prompt, use, hold };
  return obj;
}

export class Lock {
  constructor({ name, level = 1, noMagic = false, pos, onOpen }) {
    this.name = name;
    this.level = level;
    this.noMagic = noMagic;
    this.open = false;
    this.pos = pos instanceof THREE.Vector3 ? pos : new THREE.Vector3(pos.x, pos.y, pos.z);
    this.onOpen = onOpen;
    G.locks.push(this);
  }

  canPick() { return G.quest.hasItem('iron_lockpick') && G.quest.skill('lockpicking') >= this.level; }

  /** Look-prompt for an object guarded by this lock. */
  prompt() {
    if (this.open) return null;
    const q = G.quest;
    const pick = q.skill('lockpicking');
    if (!q.hasItem('iron_lockpick')) {
      return { text: `${this.name} — locked`, sub: `Lock ${this.level}. You need a pick${this.noMagic ? '.' : ', or an Unbind rune (circle).'}` };
    }
    if (pick < this.level) {
      return { text: `${this.name} — locked`, sub: `Lock ${this.level}: too intricate for Lockpicking ${pick}${this.noMagic ? '' : '. Try Unbind'}` };
    }
    return { text: `[Hold E] Pick the lock`, sub: `${this.name} · Lock ${this.level} · your Lockpicking ${pick}` };
  }

  holdTime() { return this.canPick() ? 1.8 : 0; }

  /** Called when the hold completes (or E is tapped on an unpickable lock). */
  usePick() {
    if (this.open) return;
    if (!this.canPick()) { G.audio.lockRattle(); return; }
    G.quest.addXP('lockpicking', XP_RULES.lockpickPerLock);
    this._open('pick');
  }

  /** Unbind spell: returns true if it opened. */
  unbind() {
    if (this.open) return false;
    if (this.noMagic) { G.toast(`${this.name}: the iron is warded against runes.`, 'warn'); return false; }
    const magic = G.quest.skill('magic');
    if (magic < this.level) { G.toast(`${this.name}: the lock resists (needs Magic ${this.level}).`, 'warn'); return false; }
    this._open('magic');
    return true;
  }

  _open(method) {
    this.open = true;
    G.audio.lockOpen();
    G.toast(`${this.name} opens.`, 'item', 2200);
    if (this.onOpen) this.onOpen(method);
  }
}

/** Make `obj` a usable lock target. `then` runs extra prompt/use once it is open. */
export function lockedUsable(obj, lock, then = null) {
  return usable(obj, {
    prompt: () => (lock.open ? (then ? then.prompt() : null) : lock.prompt()),
    hold: () => (lock.open ? (then && then.hold ? (typeof then.hold === 'function' ? then.hold() : then.hold) : 0) : lock.holdTime()),
    use: () => (lock.open ? then && then.use() : lock.usePick()),
  });
}
