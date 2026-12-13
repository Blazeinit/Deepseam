// Deepseam — inventory transactions (build-game-inventory skill).
//
// Every transfer validates first, computes the next state, then commits once or
// rejects with a reason — an item is never removed before its destination is
// confirmed. Item identity is conserved except for explicit consumption.
//   pickup(prop)   world -> pack (removes the world prop only after the pack accepts)
//   drop(id)       pack -> world (unequips first if it was the last one)
//   equip(id) / unequip(slot)
//   consume(id)    applies use effects, then removes one

import * as THREE from 'three';
import { G } from './game.js';
import { ITEMS, SLOTS } from './data/items.js';

const _v = new THREE.Vector3();

export const inventory = {
  equipped() { return G.quest.state.equipped; },
  isEquipped(id) { const e = this.equipped(); return SLOTS.some((s) => e[s] === id); },

  /** Armor from worn apparel. */
  armor() {
    const e = this.equipped();
    let a = 0;
    for (const s of SLOTS) if (e[s] && ITEMS[e[s]].armor) a += ITEMS[e[s]].armor;
    return a;
  },

  weapon() { const id = this.equipped().weapon; return id ? { id, ...ITEMS[id] } : null; },

  pickup(prop) {
    const id = prop.itemId;
    if (!id || !ITEMS[id]) return { ok: false, reason: 'Nothing to take.' };
    if (!G.props.props.includes(prop)) return { ok: false, reason: 'Already taken.' };  // duplicate dispatch
    if (G.props.held === prop) G.props.drop();
    G.quest.giveItem(id, 1);        // commit to the pack...
    G.props.remove(prop);           // ...then remove from the world
    G.audio.pickup();
    // Auto-equip a first weapon / apparel into an empty slot.
    const def = ITEMS[id];
    if (def.slot && !this.equipped()[def.slot]) this.equip(id, true);
    return { ok: true };
  },

  drop(id) {
    const q = G.quest;
    if (!q.hasItem(id)) return { ok: false, reason: 'You are not carrying that.' };
    if (ITEMS[id].kind === 'readable' || ITEMS[id].kind === 'key') {
      // Story-critical items can't be lost in a crevice.
      return { ok: false, reason: 'You hold on to that. You might need it.' };
    }
    // Destination: a point in front of the player, not inside a wall.
    const cam = G.camera;
    cam.getWorldDirection(_v);
    const spot = { x: cam.position.x + _v.x * 0.8, y: cam.position.y - 0.3, z: cam.position.z + _v.z * 0.8 };
    // Commit: unequip if this was the last one, take from the pack, spawn in the world.
    if (q.count(id) === 1 && this.isEquipped(id)) for (const s of SLOTS) if (this.equipped()[s] === id) this.unequip(s, true);
    q.takeItem(id, 1);
    const prop = G.props.spawnItem(id, spot.x, spot.y, spot.z);
    prop.body.vel.x = _v.x * 1.5; prop.body.vel.z = _v.z * 1.5;
    G.audio.grab();
    return { ok: true };
  },

  equip(id, quiet = false) {
    const def = ITEMS[id];
    if (!def || !def.slot) return { ok: false, reason: 'That cannot be equipped.' };
    if (!G.quest.hasItem(id)) return { ok: false, reason: 'You are not carrying that.' };
    const e = this.equipped();
    e[def.slot] = id;
    G.quest.emitChange('equip', { slot: def.slot, id });
    if (!quiet) G.toast(`Equipped: ${def.name}`, 'item', 1600);
    return { ok: true };
  },

  unequip(slot, quiet = false) {
    const e = this.equipped();
    if (!e[slot]) return { ok: false };
    const id = e[slot];
    e[slot] = null;
    G.quest.emitChange('equip', { slot, id: null });
    if (!quiet) G.toast(`Unequipped: ${ITEMS[id].name}`, '', 1400);
    return { ok: true };
  },

  consume(id) {
    const def = ITEMS[id];
    if (!def || !def.use) return { ok: false, reason: 'You cannot use that.' };
    if (!G.quest.hasItem(id)) return { ok: false, reason: 'None left.' };
    const u = def.use;
    const p = G.player;
    if (u.heal && !u.stamina && !u.focus && p.hp >= p.maxHp) return { ok: false, reason: "You're not hurt." };
    G.quest.takeItem(id, 1);
    if (u.heal) { if (u.over) G.healOverTime(u.heal, u.over); else p.heal(u.heal); }
    if (u.stamina) p.stamina = Math.min(p.maxStamina, p.stamina + u.stamina);
    if (u.focus) G.quest.state.focus = Math.min(100, G.quest.state.focus + u.focus);
    G.audio.eat();
    G.toast(`${def.name}: ${def.desc}`, 'item', 2200);
    return { ok: true };
  },

  /** Run a transaction and surface its failure reason. */
  run(result) { if (!result.ok && result.reason) G.toast(result.reason, 'warn', 1800); return result; },
};
