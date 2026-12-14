// Deepseam — save / load (save-load-persistence skill).
//
// A save is a JSON snapshot, never a mesh dump:
//   quest      the whole quest state (flags, inventory, equipment, skills, attributes,
//              journal, notes, disposition, clocks, name and background)
//   player     position, yaw/pitch, hp, stamina, torch
//   props      every physics prop as { type, itemId?, cooked?, pos } (crates you stacked,
//              meat by the fire, items you dropped) — respawned on load
//   enemies    which beetles and burrowers are dead; whether Garrick is dead or gone
// World mechanisms (burned barricades, opened locks, removed grates, the open gate, the
// doused brazier...) are restored from the quest flags by restorers that each room module
// registers in G.restorers: (flags) => void, applied silently on load.
//
// F5 quick-save · F9 quick-load · three named slots + export/import in the menu (System).
// Saving is refused in combat or mid-air; the toast is the only UI noise.

import { G } from './game.js';
import { burnOutSilently } from './fire.js';
import { setTallyName } from './models.js';

const PREFIX = 'deepseam_save_';
const VERSION = 1;

export class SaveManager {
  constructor() {
    this.slots = ['quick', 'slot1', 'slot2', 'slot3'];
  }

  canSave() {
    const p = G.player, m = G.mode();
    if (m !== 'play' && m !== 'menu' && m !== 'paused') return 'You can only save while exploring.';
    if (!p.grounded) return 'Not while falling.';
    if (G.combat && G.combat.state !== 'idle' && G.combat.state !== 'block') return 'Not mid-swing.';
    if (G.enemies && G.enemies.threatNear && G.enemies.threatNear(8)) return 'Not with Skitterers on you.';
    if (G.garrick && G.garrick.state === 'hostile') return 'Not while Garrick is shooting at you.';
    return null;
  }

  snapshot() {
    const p = G.player;
    return {
      version: VERSION,
      savedAt: new Date().toISOString(),
      room: G.rooms.current ? G.rooms.current.id : null,
      roomTitle: G.rooms.current && G.rooms.current.title,
      quest: JSON.parse(JSON.stringify(G.quest.state)),
      player: {
        pos: [p.feet.x, p.feet.y, p.feet.z], yaw: p.yaw, pitch: p.pitch,
        hp: p.hp, maxHp: p.maxHp, stamina: p.stamina, torch: G.torch.lit,
      },
      world: {
        locks: G.locks.map((l) => !!l.open),
        burned: G.flammables.map((f) => !!f.burned),
        braziers: G.braziers.map((b) => !!b.lit),
        visited: [...G.rooms.visited],
        liftEntry: G.liftEntry || null,
        quick: G.menu ? [...G.menu.quick] : [],
      },
      props: G.props.props.filter((x) => !x.body.held).map((x) => ({
        type: x.type, itemId: x.itemId || null, cooked: !!x.cooked,
        pos: [x.body.pos.x, x.body.pos.y - x.body.half.y, x.body.pos.z],
      })),
      enemies: {
        burrowers: (G.burrowers || []).map((b) => ({ dead: b.state === 'dead', pos: [b.pos.x, b.pos.z] })),
        garrick: G.garrick ? G.garrick.state : null,
      },
    };
  }

  save(slot = 'quick') {
    const why = this.canSave();
    if (why) { G.toast(why, 'warn', 1800); return null; }
    const data = this.snapshot();
    try { localStorage.setItem(PREFIX + slot, JSON.stringify(data)); } catch { G.toast('Could not write the save (storage full or blocked).', 'warn', 2400); return null; }
    G.toast(slot === 'quick' ? 'Quick-saved.  (F9 to load)' : `Saved to ${slot}.`, 'skill', 1800);
    return data;
  }

  info(slot) {
    try {
      const d = JSON.parse(localStorage.getItem(PREFIX + slot));
      return d ? { savedAt: d.savedAt, room: d.roomTitle || d.room, name: d.quest && d.quest.playerName } : null;
    } catch { return null; }
  }

  hasAny() { return this.slots.some((s) => this.info(s)); }
  latest() {
    let best = null;
    for (const s of this.slots) { const i = this.info(s); if (i && (!best || i.savedAt > best.info.savedAt)) best = { slot: s, info: i }; }
    return best;
  }

  load(slot = 'quick') {
    let data = null;
    try { data = JSON.parse(localStorage.getItem(PREFIX + slot)); } catch { data = null; }
    if (!data || data.version !== VERSION) { G.toast('No save in that slot.', 'warn', 1600); return false; }
    this.apply(data);
    G.toast(`Loaded — ${data.roomTitle || 'the Deeps'}.`, 'skill', 1800);
    return true;
  }

  /** Put the world back. Toasts are held and the mix muted for a moment while it happens. */
  apply(d) {
    const q = G.quest, p = G.player, a = G.audio;
    const toast = G.toast;
    G.restoring = true;
    G.toast = () => {};
    if (a && a.ctx && a.master) { const t = a.ctx.currentTime; a.master.gain.cancelScheduledValues(t); a.master.gain.setValueAtTime(0.0001, t); a.master.gain.setTargetAtTime(Math.min(0.8, a.volume), t + 0.6, 0.2); }
    try {
      // 1. Quest state wholesale (keys new in this build keep their defaults).
      const fresh = q.state;
      q.state = Object.assign(fresh, d.quest, { flags: Object.assign(fresh.flags, d.quest.flags) });
      // 2. Mechanisms that keep their own state: locks, fires, braziers.
      const w = d.world || {};
      (w.locks || []).forEach((open, i) => { const l = G.locks[i]; if (open && l && !l.open) { l.open = true; if (l.onOpen) l.onOpen('load'); } });
      (w.burned || []).forEach((burned, i) => { const f = G.flammables[i]; if (burned && f && !f.burned) burnOutSilently(f); });
      (w.braziers || []).forEach((lit, i) => { const b = G.braziers[i]; if (!b) return; if (lit && !b.lit) b.ignite(); else if (!lit && b.lit) b.douse(); });
      if (w.visited) for (const r of w.visited) G.rooms.visited.add(r);
      G.liftEntry = w.liftEntry || G.liftEntry;
      if (G.menu && w.quick) G.menu.quick = w.quick.slice(0, 4);
      // 3. Enemies (before props: Garrick's death must not drop a second key).
      (G.burrowers || []).forEach((b, i) => {
        const s = d.enemies.burrowers && d.enemies.burrowers[i];
        if (s && s.dead && b.state !== 'dead') { b.pos.x = s.pos[0]; b.pos.z = s.pos[1]; b.hp = 0; b.enter('dead'); }
      });
      if (G.garrick && d.enemies.garrick) G.garrick.restore(d.enemies.garrick);
      // 4. Flag-driven mechanisms (grate, gate, spike, Maren's boards, the chest's ledger).
      for (const r of G.restorers) { try { r(q.state.flags); } catch (e) { console.warn('[save] restorer failed', e); } }
      // 5. Props: clear and respawn exactly what was saved.
      if (G.props.held) G.props.drop();
      for (const x of [...G.props.props]) G.props.remove(x);
      for (const x of d.props) {
        const [px, py, pz] = x.pos;
        if (x.type === 'crate') G.props.spawnCrate(px, py, pz);
        else if (x.type === 'meat') { const m = G.props.spawnMeat(px, py, pz); if (x.cooked) G.props.cookNow(m); }
        else if (x.type === 'item' && x.itemId) G.props.spawnItem(x.itemId, px, py, pz);
        else if (x.type === 'jug') G.props.spawnJug(px, py, pz);
      }
      // 6. You.
      const [x, y, z] = d.player.pos;
      p.spawn({ x, y, z, yaw: d.player.yaw });
      p.pitch = d.player.pitch || 0;
      p.hp = d.player.hp; p.maxHp = d.player.maxHp;
      if (G.applyDerived) G.applyDerived();
      p.stamina = Math.min(p.maxStamina, d.player.stamina);
      G.setTorch(!!d.player.torch);
      if (q.state.playerName) setTallyName(q.state.playerName);
    } finally {
      G.toast = toast;
      G.restoring = false;
    }
    q.emitChange('loaded', {});
    G.hud.renderPack && G.hud.renderPack(q);
  }

  exportToFile(slot = 'quick') {
    const raw = localStorage.getItem(PREFIX + slot);
    if (!raw) { G.toast('Nothing to export in that slot.', 'warn', 1600); return; }
    const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `deepseam-${slot}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  importFromFile(file, slot = 'slot1') {
    return file.text().then((txt) => {
      const d = JSON.parse(txt);
      if (!d || d.version !== VERSION) throw new Error('not a Deepseam save');
      localStorage.setItem(PREFIX + slot, txt);
      G.toast(`Imported to ${slot}.`, 'skill', 1600);
    }).catch(() => G.toast('That file is not a Deepseam save.', 'warn', 2000));
  }
}
