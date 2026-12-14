// Deepseam — the windowed character menu (Tab / I / J).
//
// Draggable iron-framed windows over the paused, dimmed scene (pointer released):
//   Character  vitals, level, attributes, skills with progress and governing attribute
//   Inventory  paper-doll with equipment slots (main hand, off hand: torch, hands, body),
//              quick slots 1-4, filter tabs, carry-weight bar, item grid with real 3D icons,
//              tooltips with stat comparison; click = equip/use/read, right-click = drop
//   Map        top-down schematic of every tier you've visited, drawn from the colliders
//   Runes      the three marks, their Focus cost and current cast chance
//   Journal    clues (what you know) / chronological log, notes to re-read
//
// Everything reads from game state by id (items.js, questState, lore) — the menu holds
// no gameplay data of its own.

import { G } from '../game.js';
import { ITEMS, KIND_TABS, SLOTS } from '../data/items.js';
import { SKILLS, SKILL_NAMES } from '../data/questState.js';
import { KNOWLEDGE, CLOCKS } from '../data/lore.js';
import { NOTES } from '../data/notes.js';
import { iconFor } from '../icons.js';
import { inventory } from '../inventory.js';
import { ATTRS, ATTR_NAMES, GOVERNS, derived, castChance, canLevel, multiplier, levelUp } from '../progression.js';
import { ROOMS } from '../rooms/rooms.js';
import { currentObjective } from '../hud.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const RUNES = [
  { id: 'spark', name: 'Spark', shape: 'Triangle', cost: 25, desc: 'A bolt of fire. Lights braziers, burns timber, ignites oil, scatters beetles.', glyph: '<path d="M20 4 L36 34 L4 34 Z"/>' },
  { id: 'shove', name: 'Shove', shape: 'Line', cost: 20, desc: 'A wave of force. Draw away from you to push, toward you to pull.', glyph: '<path d="M20 36 L20 4"/><path d="M13 11 L20 4 L27 11"/>' },
  { id: 'unbind', name: 'Unbind', shape: 'Circle', cost: 30, desc: 'Opens a lock no harder than your Magic. Warded iron resists.', glyph: '<circle cx="20" cy="20" r="15"/>' },
];

export class Menu {
  constructor() {
    this.open = false;
    this.tab = 'all';
    this.journalTab = 'clues';
    this.z = 10;
    this.quick = [null, null, null, null];
    this.root = document.createElement('div');
    this.root.id = 'menu';
    this.root.className = 'hidden';
    document.body.appendChild(this.root);
    this.tip = document.createElement('div');
    this.tip.id = 'item-tip';
    this.tip.className = 'hidden';
    document.body.appendChild(this.tip);
    this.wins = {};
    const vw = window.innerWidth, vh = window.innerHeight;
    this._win('character', 'Character', 18, 24, 330);
    this._win('inventory', 'Inventory', Math.max(360, vw * 0.3), Math.max(250, vh * 0.34), 600);
    this._win('map', 'Map', Math.max(370, vw - 430), 24, 400);
    this._win('runes', 'Runes', Math.max(370, vw - 430), Math.max(330, vh * 0.48), 400);
    this._win('journal', 'Journal', Math.max(360, vw * 0.3), 24, 560);
    this.wins.journal.el.classList.add('parchment');
    const hint = document.createElement('div');
    hint.className = 'menu-hint';
    hint.innerHTML = '<kbd>Tab</kbd> <kbd>Esc</kbd> close · click an item to use / equip · right-click to inspect, <kbd>Shift</kbd>+right-click to drop · hover an item and press <kbd>1</kbd>–<kbd>4</kbd> for a quick slot';
    this.root.appendChild(hint);
    // Compact layout (phones, short windows): one full-screen window at a time + a tab bar.
    this.bar = document.createElement('nav');
    this.bar.className = 'menu-tabs';
    this.bar.innerHTML = [['character', 'Character'], ['inventory', 'Pack'], ['journal', 'Journal'], ['map', 'Map'], ['runes', 'Runes']]
      .map(([id, label]) => `<button data-w="${id}">${label}</button>`).join('') + '<button class="mt-close" aria-label="Close">×</button>';
    this.root.appendChild(this.bar);
    this.bar.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.classList.contains('mt-close')) { if (G.closeMenu) G.closeMenu(); return; }
      G.audio.uiTab(); this.active = b.dataset.w; this.lastTab = this.active; this._applyActive(); this.render();
    });
    // Item sheet: tap an item (touch) to see it with its actions as buttons.
    this.sheet = document.createElement('div');
    this.sheet.id = 'item-sheet';
    this.sheet.className = 'hidden';
    this.root.appendChild(this.sheet);
    this.sheet.addEventListener('click', (e) => this._sheetAction(e));
    this.active = 'inventory';
    window.addEventListener('keydown', (e) => this._quickAssign(e));
    // Clicking the dimmed world behind the windows closes the menu.
    this.root.addEventListener('contextmenu', (e) => e.preventDefault());
    this.root.addEventListener('pointerdown', (e) => { if (e.target === this.root && G.closeMenu) G.closeMenu(); });
  }

  _win(id, title, x, y, w) {
    const el = document.createElement('section');
    el.className = 'win';
    el.style.left = `${x}px`; el.style.top = `${y}px`; el.style.width = `${w}px`;
    el.dataset.w = id;
    el.innerHTML = `<header><span class="wt">${title}</span><button class="wx" aria-label="Close ${title}">×</button></header><div class="wb"></div>`;
    this.root.appendChild(el);
    const head = el.querySelector('header');
    head.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.wx') || this.compact) return;
      el.style.zIndex = ++this.z;
      const ox = e.clientX - el.offsetLeft, oy = e.clientY - el.offsetTop;
      const move = (ev) => { el.style.left = `${Math.max(0, Math.min(window.innerWidth - 80, ev.clientX - ox))}px`; el.style.top = `${Math.max(0, Math.min(window.innerHeight - 40, ev.clientY - oy))}px`; };
      const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
    });
    el.addEventListener('pointerdown', () => (el.style.zIndex = ++this.z));
    el.querySelector('.wx').addEventListener('click', () => {
      G.audio.uiClick();
      if (this.compact && id !== 'levelup') { if (G.closeMenu) G.closeMenu(); return; }
      el.classList.add('closed');
    });
    this.wins[id] = { el, body: el.querySelector('.wb') };
  }

  /** One tabbed panel everywhere (centred on desktop, full screen on phones). */
  isCompact() { return true; }

  _applyActive() {
    for (const b of this.bar.querySelectorAll('[data-w]')) b.classList.toggle('on', b.dataset.w === this.active);
    for (const [k, w] of Object.entries(this.wins)) w.el.classList.toggle('active', k === this.active);
    this.sheet.classList.add('hidden');
  }

  show(focus = 'inventory') {
    this.open = true;
    this.compact = this.isCompact();
    this.root.classList.toggle('compact', this.compact);
    this.active = focus === 'levelup' ? 'character' : focus;
    this.lastTab = this.active;
    this._applyActive();
    this.root.classList.remove('hidden');
    for (const [k, w] of Object.entries(this.wins)) if (k !== 'levelup') w.el.classList.remove('closed');
    this.wins[focus].el.style.zIndex = ++this.z;
    G.audio.uiOpen();
    this.render();
  }

  hide() {
    this.open = false;
    this.root.classList.add('hidden');
    this.tip.classList.add('hidden');
    this.sheet.classList.add('hidden');
    if (this.wins.levelup) this.wins.levelup.el.classList.add('closed');
  }

  // --- Level up (after resting with three skill-ups) -------------------------------------------
  showLevelUp() {
    if (!canLevel()) return;
    if (!this.wins.levelup) {
      this._win('levelup', 'Reflection', Math.max(20, window.innerWidth / 2 - 210), Math.max(20, window.innerHeight / 2 - 220), 420);
      this.wins.levelup.el.classList.add('parchment');
    }
    const w = this.wins.levelup;
    w.el.classList.remove('closed');
    w.el.style.zIndex = ++this.z;
    const chosen = new Set();
    const draw = () => {
      w.body.innerHTML = `<p class="objective-ink">You turn over what the dark has taught you. Choose three attributes to raise.</p>` +
        ATTRS.map((a) => `<button class="lvl-attr ${chosen.has(a) ? 'on' : ''}" data-a="${a}"><span>${ATTR_NAMES[a]}</span><b>${G.quest.state.attributes[a]}</b><em>+${multiplier(a)}</em></button>`).join('') +
        `<button class="btn lvl-go" ${chosen.size === 3 ? '' : 'disabled'}>Rise to level ${G.quest.state.level + 1}</button>`;
      w.body.querySelectorAll('.lvl-attr').forEach((b) => b.addEventListener('click', () => {
        const a = b.dataset.a;
        if (chosen.has(a)) chosen.delete(a); else if (chosen.size < 3) chosen.add(a);
        G.audio.uiClick(); draw();
      }));
      w.body.querySelector('.lvl-go').addEventListener('click', () => {
        if (chosen.size !== 3) return;
        levelUp([...chosen]);
        w.el.classList.add('closed');
        this.render();
      });
    };
    draw();
  }

  render() {
    if (!this.open) return;
    this._character();
    this._inventory();
    this._map(this.wins.map.body, false);
    this._runes();
    this._journal();
  }

  // --- Character ---------------------------------------------------------------------------
  _character() {
    const q = G.quest, p = G.player, s = q.state;
    const bar = (label, v, max, cls) => `<div class="cbar ${cls}"><span>${label}</span><div class="track"><i style="width:${Math.round((v / max) * 100)}%"></i></div><b>${Math.round(v)}/${Math.round(max)}</b></div>`;
    const attrs = ATTRS.map((a) => {
      const ups = s.attrUps[a];
      return `<div class="row"><span>${ATTR_NAMES[a]}</span><b>${s.attributes[a]}</b>${ups ? `<em class="ups" title="Skill-ups toward this attribute">×${multiplier(a)}</em>` : ''}</div>`;
    }).join('');
    const skills = SKILLS.map((k) => {
      const base = q.baseSkill(k), eff = q.skill(k);
      return `<div class="row skill"><span>${SKILL_NAMES[k]}<small>${ATTR_NAMES[GOVERNS[k]]}</small></span><b>${eff}${eff > base ? `<sup>+${eff - base}</sup>` : ''}</b><div class="xp"><i style="width:${Math.round(q.skillProgress(k) * 100)}%"></i></div></div>`;
    }).join('');
    const d = derived();
    this.wins.character.body.innerHTML = `
      <div class="who"><b>${esc(s.playerName || 'Night-shift labourer')}</b><span>Debt-labourer Nº 0417 · ${esc(s.background ? `${s.background.heritageName ? s.background.heritageName + ' ' : ''}${s.background.tradeName} · born under ${s.background.omenName}` : "former apothecary's apprentice")}</span></div>
      ${bar('Health', p.hp, p.maxHp, 'hp')}${bar('Focus', q.state.focus, 100, 'focus')}${bar('Stamina', p.stamina, p.maxStamina, 'stam')}
      <div class="split">
        <div class="col"><h4>Level ${s.level}</h4>${attrs}<p class="fine">Carry ${d.carry} kg · melee ×${d.meleeMul.toFixed(2)}</p></div>
        <div class="col"><h4>Skills</h4>${skills}
          <p class="fine">${canLevel() ? '<span class="ready">Rest at a bedroll to advance.</span>' : `${s.levelUps}/3 skill-ups toward level ${s.level + 1}`}</p></div>
      </div>`;
  }

  // --- Inventory ---------------------------------------------------------------------------
  _inventory() {
    const q = G.quest, inv = q.state.inventory, eq = q.state.equipped;
    const weight = q.carryWeight(), cap = derived().carry;
    const tabs = KIND_TABS.map((t) => `<button class="tab ${this.tab === t.id ? 'on' : ''}" data-tab="${t.id}">${t.label}</button>`).join('');
    const match = (def) => this.tab === 'all' || (KIND_TABS.find((t) => t.id === this.tab).kinds || [this.tab]).includes(def.kind);
    const ids = Object.keys(inv).filter((id) => ITEMS[id] && match(ITEMS[id]));
    const tiles = ids.map((id) => `<div class="tile ${inventory.isEquipped(id) ? 'eq' : ''}" data-id="${id}"><img src="${iconFor(id)}" alt=""><span class="n">${inv[id] > 1 ? inv[id] : ''}</span></div>`).join('')
      + Array.from({ length: Math.max(0, 24 - ids.length) }, () => '<div class="tile empty"></div>').join('');
    const slot = (slotId, label) => {
      const id = slotId === 'offhand' ? null : eq[slotId];
      const inner = slotId === 'offhand'
        ? `<div class="torchslot ${G.torch.lit ? 'lit' : ''}"><svg viewBox="0 0 20 40"><rect x="8" y="14" width="4" height="24" fill="#6a4428"/><path d="M10 2 C14 8 14 12 10 15 C6 12 6 8 10 2Z" fill="${G.torch.lit ? '#f0a34a' : '#555'}"/></svg></div>`
        : id ? `<img src="${iconFor(id)}" alt="">` : '';
      return `<div class="eqslot s-${slotId}" data-slot="${slotId}" title="${label}">${inner}<em>${label}</em></div>`;
    };
    const quick = this.quick.map((id, i) => `<div class="qslot" data-q="${i}"><kbd>${i + 1}</kbd>${id && q.hasItem(id) ? `<img src="${iconFor(id)}" alt="">` : ''}</div>`).join('');
    const pct = Math.min(100, (weight / cap) * 100);
    this.wins.inventory.body.innerHTML = `
      <div class="invtop"><div class="tabs">${tabs}</div>
        <div class="weight ${pct > 75 ? 'heavy' : ''}"><div class="track"><i style="width:${pct}%"></i></div><span>${weight.toFixed(1)} / ${cap} kg</span></div></div>
      <div class="invbody">
        <div class="doll">
<div class="doll-3d" title="Drag to turn"></div>
          ${slot('weapon', 'Main hand')}${slot('offhand', 'Off hand')}${slot('hands', 'Hands')}${slot('body', 'Body')}
          <div class="armor">Armor ${inventory.armor()}</div>
          <div class="quick">${quick}</div>
        </div>
        <div class="grid">${tiles}</div>
      </div>`;
    const body = this.wins.inventory.body;
    // The live 3D you, wearing what you have equipped (ui/CharacterPreview.js).
    if (G.charPreview) {
      G.charPreview.set(q.state.look, eq, G.torch && G.torch.lit ? 'lit' : 'unlit');
      G.charPreview.focus('body');
      G.charPreview.mount(body.querySelector('.doll-3d'));
    }
    body.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => { this.tab = b.dataset.tab; G.audio.uiTab(); this._inventory(); }));
    body.querySelectorAll('.tile[data-id]').forEach((t) => {
      const id = t.dataset.id;
      t.addEventListener('pointerenter', (e) => { if (e.pointerType === 'touch') return; this.hover = id; this._showTip(id, e); });
      t.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') this._moveTip(e); });
      t.addEventListener('pointerleave', () => { this.hover = null; this.tip.classList.add('hidden'); });
      t.addEventListener('click', () => { if (document.body.classList.contains('touch')) this._showSheet(id); else this.activate(id); });
      t.addEventListener('contextmenu', (e) => {
        e.preventDefault(); G.audio.uiClick();
        this.tip.classList.add('hidden');
        if (e.shiftKey) { inventory.run(inventory.drop(id)); this.render(); }
        else G.inspectItem(id);
      });
    });
    body.querySelectorAll('.eqslot').forEach((s) => s.addEventListener('click', () => {
      G.audio.uiClick();
      if (s.dataset.slot === 'offhand') { G.setTorch(!G.torch.lit); }
      else inventory.unequip(s.dataset.slot);
      this.render();
    }));
  }

  /** Click on an item: equip/unequip, use, or read. */
  activate(id) {
    const def = ITEMS[id];
    G.audio.uiClick();
    if (def.slot) {
      if (inventory.isEquipped(id)) inventory.unequip(def.slot); else inventory.run(inventory.equip(id));
    } else if (def.use) inventory.run(inventory.consume(id));
    else if (def.note) { this.hide(); G.readNote(def.note, true); return; }
    else if (def.kind === 'readable' || def.clue) { G.inspectItem(id); return; }
    else G.toast(def.desc, '', 2500);
    this.render();
  }

  /** Touch / compact: an item card with its actions as real buttons. */
  _showSheet(id) {
    const def = ITEMS[id];
    if (!def) return;
    G.audio.uiClick();
    this.sheetId = id;
    this.tip.classList.add('hidden');
    this._showTip(id, { clientX: 0, clientY: 0 });
    this.tip.classList.add('hidden');
    const info = this.tip.innerHTML.replace(/<div class="act">[\s\S]*$/, '');
    const primary = def.slot ? (inventory.isEquipped(id) ? 'Unequip' : 'Equip') : def.use ? 'Use' : def.note ? 'Read' : (def.kind === 'readable' || def.clue) ? 'Read' : null;
    const canDrop = !(def.kind === 'readable' || def.kind === 'key');
    const quick = (def.slot || def.use) ? `<div class="sh-quick"><span>Quick slot</span>${[1, 2, 3, 4].map((n) => `<button data-a="q${n}" class="${this.quick[n - 1] === id ? 'on' : ''}">${n}</button>`).join('')}</div>` : '';
    this.sheet.innerHTML = `<div class="sh-info">${info}</div><div class="sh-acts">${primary ? `<button class="btn" data-a="use">${primary}</button>` : ''}<button class="btn ghost" data-a="inspect">Inspect</button>${canDrop ? '<button class="btn ghost" data-a="drop">Drop</button>' : ''}</div>${quick}<button class="sh-x" data-a="close" aria-label="Close">×</button>`;
    this.sheet.classList.remove('hidden');
  }

  _sheetAction(e) {
    const b = e.target.closest('[data-a]'); if (!b) return;
    const id = this.sheetId, a = b.dataset.a;
    if (a === 'close') { this.sheet.classList.add('hidden'); G.audio.uiClick(); return; }
    if (a === 'use') { this.sheet.classList.add('hidden'); this.activate(id); return; }
    if (a === 'inspect') { this.sheet.classList.add('hidden'); G.audio.uiClick(); G.inspectItem(id); return; }
    if (a === 'drop') { this.sheet.classList.add('hidden'); G.audio.uiClick(); inventory.run(inventory.drop(id)); this.render(); return; }
    if (a[0] === 'q') { const n = +a.slice(1); this.quick[n - 1] = id; G.audio.uiClick(); G.toast(`${ITEMS[id].name} → quick slot ${n}`, '', 1400); this.render(); this._showSheet(id); }
  }

  _quickAssign(e) {
    if (!this.open) return;
    // Number keys switch tabs (1 Character ... 5 Runes) unless you're pointing at an item.
    if (!this.hover) {
      const order = ['character', 'inventory', 'journal', 'map', 'runes'];
      const n = Number(e.key);
      if (n >= 1 && n <= order.length) { this.active = order[n - 1]; this.lastTab = this.active; G.audio.uiTab(); this._applyActive(); this.render(); }
      return;
    }
    const n = Number(e.key);
    if (n >= 1 && n <= 4) { this.quick[n - 1] = this.hover; G.audio.uiClick(); G.toast(`${ITEMS[this.hover].name} → quick slot ${n}`, '', 1400); this.render(); }
  }

  /** Quick-use slot n (1-4) during play. */
  useQuick(n) {
    const id = this.quick[n - 1];
    if (!id || !G.quest.hasItem(id)) { G.toast(`Quick slot ${n} is empty.`, '', 1200); return; }
    const def = ITEMS[id];
    if (def.slot) { inventory.run(inventory.equip(id)); if (def.slot === 'weapon' && !G.combat.drawn) G.combat.toggleDrawn(); }
    else if (def.use) inventory.run(inventory.consume(id));
  }

  _showTip(id, e) {
    const def = ITEMS[id];
    const lines = [];
    if (def.weapon) {
      const w = def.weapon, avg = (w.dmg[0] + w.dmg[1]) / 2;
      const cur = inventory.weapon();
      const cmp = cur && cur.id !== id ? avg - (cur.weapon.dmg[0] + cur.weapon.dmg[1]) / 2 : null;
      lines.push(`${w.type === 'blade' ? 'Blade' : 'Blunt'} · damage ${w.dmg[0]}–${w.dmg[1]}${cmp != null ? ` <em class="${cmp >= 0 ? 'up' : 'down'}">${cmp >= 0 ? '+' : ''}${cmp.toFixed(1)}</em>` : ''}`);
      lines.push(`Reach ${w.reach} m · speed ×${w.speed} · stamina ${w.stamina}`);
    }
    if (def.armor) {
      const curId = G.quest.state.equipped[def.slot];
      const cmp = curId && curId !== id ? def.armor - (ITEMS[curId].armor || 0) : null;
      lines.push(`Armor ${def.armor}${cmp != null ? ` <em class="${cmp >= 0 ? 'up' : 'down'}">${cmp >= 0 ? '+' : ''}${cmp}</em>` : ''}`);
    }
    if (def.use) lines.push(Object.entries(def.use).filter(([k]) => k !== 'over').map(([k, v]) => `+${v} ${k === 'heal' ? 'health' : k}`).join(' · ') + (def.use.over ? ` over ${def.use.over}s` : ''));
    const action = def.slot ? (inventory.isEquipped(id) ? 'Click: unequip' : 'Click: equip') : def.use ? 'Click: use' : def.note ? 'Click: read' : '';
    this.tip.innerHTML = `<b>${esc(def.name)}</b><small>${def.kind}</small>${lines.map((l) => `<div>${l}</div>`).join('')}<p>${esc(def.desc)}</p><div class="meta">${def.weight} kg · value ${def.value}</div><div class="act">${action}${action ? ' · ' : ''}Right-click: inspect${def.kind === 'readable' || def.kind === 'key' ? '' : ' · Shift+right-click: drop'}${def.clue && !G.quest.flag(def.clue.flag) ? '<br><em class="up">Something is scratched on it.</em>' : ''}</div>`;
    this.tip.classList.remove('hidden');
    this._moveTip(e);
  }

  _moveTip(e) {
    const r = this.tip.getBoundingClientRect();
    this.tip.style.left = `${Math.min(window.innerWidth - r.width - 8, e.clientX + 16)}px`;
    this.tip.style.top = `${Math.min(window.innerHeight - r.height - 8, e.clientY + 12)}px`;
  }

  // --- Map -------------------------------------------------------------------------------------
  /** Draw visited rooms (or just the current one for the minimap) from collider footprints. */
  _map(container, mini) {
    let c = container.querySelector('canvas');
    if (!c) { c = document.createElement('canvas'); container.innerHTML = ''; container.appendChild(c); if (!mini) { const leg = document.createElement('div'); leg.className = 'maplegend'; container.appendChild(leg); } }
    drawMap(c, mini ? 'mini' : 'full');
    if (!mini) {
      const visited = ROOMS.filter((r) => G.rooms.visited.has(r.id) && r.title);
      container.querySelector('.maplegend').innerHTML = visited.map((r) => `<span class="${G.rooms.current === r ? 'here' : ''}">${r.title}</span>`).join(' · ') || 'Nowhere yet.';
    }
  }

  // --- Runes -------------------------------------------------------------------------------------
  _runes() {
    const q = G.quest;
    this.wins.runes.body.innerHTML = `<p class="fine">Hold <kbd>RMB</kbd> (weapon sheathed) and draw. Magic ${q.skill('magic')} · Focus ${Math.round(q.state.focus)}/100</p>` +
      RUNES.map((r) => `<div class="rune"><svg viewBox="0 0 40 40">${r.glyph}</svg><div><b>${r.name}</b> <small>${r.shape} · ${r.cost} focus · ${Math.round(castChance(r.cost) * 100)}% chance</small><p>${r.desc}</p></div></div>`).join('');
  }

  // --- Journal -----------------------------------------------------------------------------------
  _journal() {
    const q = G.quest;
    const byId = Object.fromEntries(KNOWLEDGE.map((k) => [k.id, k]));
    const stamp = (sec) => `${String(Math.floor(sec / 3600)).padStart(2, '0')}:${String(Math.floor(sec / 60) % 60).padStart(2, '0')}`;
    const tabs = `<div class="tabs"><button class="tab ${this.journalTab === 'clues' ? 'on' : ''}" data-j="clues">Clues</button><button class="tab ${this.journalTab === 'log' ? 'on' : ''}" data-j="log">Full log</button></div>`;
    let body;
    if (this.journalTab === 'clues') {
      body = q.state.journalLog.filter((l) => byId[l.id] && byId[l.id].quality !== 'firsthand' || ['vitriol_lore', 'runes'].includes(l.id))
        .map((l) => byId[l.id]).filter(Boolean)
        .map((k) => `<div class="k-entry"><b>${esc(k.title)}</b><span class="q ${k.quality}">${k.quality}</span><br>${esc(k.text)}</div>`).join('');
    } else {
      body = [...q.state.journalLog].reverse().filter((l) => byId[l.id]).map((l) => `<div class="k-entry"><span class="when">${stamp(l.at)}</span> <b>${esc(byId[l.id].title)}</b> — ${esc(byId[l.id].text)}</div>`).join('');
    }
    const notes = q.state.notesRead.map((id) => `<button class="note-link" data-note="${id}">${esc(NOTES[id].title)}</button>`).join('') || '<p class="empty">Nothing read yet.</p>';
    const clocks = Object.keys(CLOCKS).map((k) => {
      const c = CLOCKS[k], p = q.clock(k);
      return `<div class="clock"><b>${esc(c.name)}</b><div class="ink-bar"><i style="width:${Math.round(p * 100)}%"></i></div></div>`;
    }).join('');
    this.wins.journal.body.innerHTML = `<p class="objective-ink">${esc(currentObjective(q))}</p>${tabs}<div class="jscroll">${body || '<p class="empty">Nothing yet.</p>'}</div><div class="two-col"><div><h4>Notes</h4>${notes}</div><div><h4>The mine</h4>${clocks}</div></div>`;
    const b = this.wins.journal.body;
    b.querySelectorAll('[data-j]').forEach((t) => t.addEventListener('click', () => { this.journalTab = t.dataset.j; G.audio.uiTab(); this._journal(); }));
    b.querySelectorAll('.note-link').forEach((n) => n.addEventListener('click', () => { this.hide(); G.readNote(n.dataset.note, true); }));
  }
}

// --- map drawing (shared with the HUD minimap) ----------------------------------------------
export function drawMap(canvas, kind = 'full') {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = canvas.clientWidth || (kind === 'mini' ? 150 : 380), h = canvas.clientHeight || (kind === 'mini' ? 150 : 300);
  if (canvas.width !== w * dpr) { canvas.width = w * dpr; canvas.height = h * dpr; }
  const x = canvas.getContext('2d');
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  x.clearRect(0, 0, w, h);
  const p = G.player.feet;
  const cur = G.rooms.current;
  // World bounds to fit: the minimap centres on you (12 m radius); the full map fits all visited rooms.
  let minX, maxX, minZ, maxZ;
  const rooms = kind === 'mini' ? (cur ? [cur] : []) : ROOMS.filter((r) => G.rooms.visited.has(r.id));
  if (kind === 'mini') { minX = p.x - 12; maxX = p.x + 12; minZ = p.z - 12; maxZ = p.z + 12; }
  else {
    minX = Math.min(...rooms.map((r) => r.box[0]), p.x - 5); maxX = Math.max(...rooms.map((r) => r.box[3]), p.x + 5);
    minZ = Math.min(...rooms.map((r) => r.box[2]), p.z - 5); maxZ = Math.max(...rooms.map((r) => r.box[5]), p.z + 5);
  }
  const s = Math.min(w / (maxX - minX), h / (maxZ - minZ)) * 0.94;
  const ox = (w - (maxX - minX) * s) / 2, oz = (h - (maxZ - minZ) * s) / 2;
  const X = (vx) => ox + (vx - minX) * s, Z = (vz) => oz + (vz - minZ) * s;
  // Floors of rooms, then walls (tall colliders), then props.
  x.fillStyle = 'rgba(90, 70, 50, 0.35)';
  for (const r of rooms) { const [x0, , z0, x1, , z1] = r.box; x.fillRect(X(x0), Z(z0), (x1 - x0) * s, (z1 - z0) * s); }
  x.fillStyle = 'rgba(20, 14, 10, 0.92)';
  const fy = p.y;
  for (const b of G.physics.statics) {
    if (b.max.y - b.min.y < 0.8 || b.max.y < fy + 0.3 || b.min.y > fy + 2.2) continue;
    if (kind !== 'mini' && !rooms.some((r) => b.max.x > r.box[0] && b.min.x < r.box[3] && b.max.z > r.box[2] && b.min.z < r.box[5])) continue;
    x.fillRect(X(b.min.x), Z(b.min.z), Math.max(1, (b.max.x - b.min.x) * s), Math.max(1, (b.max.z - b.min.z) * s));
  }
  x.strokeStyle = 'rgba(176,138,74,0.6)';
  x.lineWidth = 1;
  for (const r of rooms) { const [x0, , z0, x1, , z1] = r.box; x.strokeRect(X(x0), Z(z0), (x1 - x0) * s, (z1 - z0) * s); }
  // You: an arrow pointing where you face.
  const yaw = G.player.yaw;
  x.save();
  x.translate(X(p.x), Z(p.z));
  x.rotate(-yaw + Math.PI);
  x.fillStyle = '#f0a34a';
  x.strokeStyle = '#000';
  x.beginPath(); x.moveTo(0, 7); x.lineTo(5, -5); x.lineTo(0, -2); x.lineTo(-5, -5); x.closePath();
  x.fill(); x.stroke();
  x.restore();
  if (kind === 'mini') {
    x.fillStyle = '#c8b48a'; x.font = '600 11px "Barlow Semi Condensed", sans-serif';
    x.fillText('N', w / 2 - 3, 12);
  }
}
