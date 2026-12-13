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

const PREFIX = 'deepseam_save_';
const VERSION = 1;

export class SaveManager {
  constructor() {
    this.slots = ['quick', 'slot1', 'slot2', 'slot3'];
  }

  canSave() {
    const p = G.player, m = G.mode();
    if (m !== 'play' && m !== 'menu') return 'You can only save while exploring.';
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
      props: G.props.props.filter((x) => !x.body.held).map((x) => ({
        type: x.type, itemId: x.itemId || null, cooked: !!x.cooked,
        pos: [x.body.pos.x, x.body.pos.y - x.body.half.y, x.body.pos.z],
      })),
      enemies: {
        skitterers: G.enemies ? G.enemies.list.map((b) => !!b.dead) : [],
        burrowers: (G.burrowers || []).map((b) => b.state === 'dead'),
        garrick: G.garrick ? G.garrick.state : null,
      },
    };
  }

  save(slot = 'quick') {
    const why = this.canSave();
    if (why) { G.toast(why, 'warn', 1800); return null; }
    const data = this.snapshot();
    try { localStorage.setItem(PREFIX + slot, JSON.stringify(data)); } catch { G.toast('Could not write the save (storage full or blocked).', 'warn', 2400); return null; }
    G.toast(slot === 'quick' ? 'Quick-saved.' : `Saved to ${slot}.`, 'skill', 1600);
    return data;
  }

  info(slot) {
    try {
      const d = JSON.parse(localStorage.getItem(PREFIX + slot));
      return d ? { savedAt: d.savedAt, room: d.roomTitle || d.room, name: d.quest && d.quest.playerName } : null;
    } catch { return null; }
  }

  hasAny() { return this.slots.some((s) => this.info(s)); }

  load(slot = 'quick') {
    let data = null;
    try { data = JSON.parse(localStorage.getItem(PREFIX + slot)); } catch { data = null; }
    if (!data || data.version !== VERSION) { G.toast('No save in that slot.', 'warn', 1600); return false; }
    this.apply(data);
    G.toast('Loaded.', 'skill', 1400);
    return true;
  }

  apply(d) {
    const q = G.quest, p = G.player;
    // 1. Quest state wholesale (new keys from newer builds keep their defaults).
    const fresh = q.state;
    q.state = Object.assign(fresh, d.quest, { flags: Object.assign(fresh.flags, d.quest.flags) });
    // 2. World mechanisms follow the flags.
    for (const r of G.restorers) { try { r(q.state.flags); } catch (e) { console.warn('[save] restorer failed', e); } }
    // 3. Props: clear and respawn.
    if (G.props.held) G.props.drop();
    for (const x of [...G.props.props]) G.props.remove(x);
    for (const x of d.props) {
      const [px, py, pz] = x.pos;
      if (x.type === 'crate') G.props.spawnCrate(px, py, pz);
      else if (x.type === 'meat') { const m = G.props.spawnMeat(px, py, pz); if (x.cooked && m && G.props.cookNow) G.props.cookNow(m); }
      else if (x.type === 'item' && x.itemId) G.props.spawnItem(x.itemId, px, py, pz);
    }
    // 4. Enemies.
    if (G.enemies) d.enemies.skitterers.forEach((dead, i) => { if (dead && G.enemies.list[i] && !G.enemies.list[i].dead) G.enemies.kill(i, true); });
    (G.burrowers || []).forEach((b, i) => { if (d.enemies.burrowers[i] && b.state !== 'dead') b.killSilently(); });
    if (G.garrick && d.enemies.garrick) G.garrick.restore(d.enemies.garrick);
    // 5. Player.
    const [x, y, z] = d.player.pos;
    p.spawn({ x, y, z, yaw: d.player.yaw });
    p.pitch = d.player.pitch || 0;
    p.hp = d.player.hp; p.maxHp = d.player.maxHp; p.stamina = d.player.stamina;
    G.applyDerived && G.applyDerived();
    G.setTorch(!!d.player.torch);
    G.quest.emitChange('loaded', {});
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
