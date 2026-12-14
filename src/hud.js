// Deepseam — HUD and DOM overlays.
// Live HUD: one primary cluster (HP, torch, pack) + one objective chip.
// Deeper surfaces (skills, knowledge, notes, world clocks) live in the journal.

import { ITEMS, SKILLS, SKILL_NAMES } from './data/questState.js';
import { KNOWLEDGE, OBJECTIVES, CLOCKS } from './data/lore.js';
import { NOTES } from './data/notes.js';
import { touchKey, touchText } from './input/touch.js';
import { knownTopics, linkTopics } from './dialogueTopics.js';

const $ = (id) => document.getElementById(id);

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

/** "[E] Grab crate   [LMB] Throw" -> key-cap HTML. Text outside [..] is escaped. */
export function formatPrompt(text) {
  return esc(text).replace(/\[(Hold )?(E|F|Q|R|H)\]/g, (m, h, k) => `[${h ? 'Hold ' : ''}${touchKey(k)}]`).replace(/\[([^\]]+)\]/g, '<kbd>$1</kbd>').replace(/ {3}/g, '<span class="gap"></span>');
}

const TOAST_GLYPH = { skill: '✦', item: '+', warn: '!', '': '•' };

export function currentObjective(quest) {
  for (const o of OBJECTIVES) if (quest.check(o.when)) return o.text;
  return '';
}

export class HUD {
  constructor() {
    this.el = {
      hud: $('hud'), hpFill: $('hp-fill'), hpText: $('hp-text'), torch: $('torch-state'),
      crosshair: $('crosshair'), prompt: $('prompt'), toasts: $('toasts'), damage: $('damage'),
      objective: $('objective-text'), pack: $('pack'),
      title: $('title'), pause: $('pause'),
      journal: $('journal'), jObjective: $('j-objective'), jSkills: $('j-skills'), jPack: $('j-pack'),
      jKnowledge: $('j-knowledge'), jNotes: $('j-notes'), jClocks: $('j-clocks'),
      dialogue: $('dialogue'), dlgName: $('dlg-name'), dlgRole: $('dlg-role'), dlgLines: $('dlg-lines'), dlgChoices: $('dlg-choices'),
      note: $('note'), noteCard: $('note-card'), noteTitle: $('note-title'), noteBody: $('note-body'), noteSig: $('note-sig'),
      message: $('message'), msgTitle: $('message-title'), msgText: $('message-text'), msgHint: $('message-hint'),
      ending: $('ending'), endingTag: $('ending-tag'), endingTitle: $('ending-title'), endingText: $('ending-text'),
      cinema: $('cinema'), caption: $('caption'), fade: $('fade'),
    };
    this._lastPrompt = null;
    this._hp = -1;
    this._torch = null;
    this._objective = null;
    this.onNoteClick = null;
    this.el.vitals = $('vitals');
    this.el.objBox = $('objective');
    this.el.ghost = $('hp-ghost');
    this.el.vis = $('vis');
    this.el.visText = $('vis-text');
    // Contextual visibility: clusters rest (dim) until something changes.
    this._vitalsQuiet = 0;
    this._objectiveQuiet = 0;
    this._vis = null;
  }

  setFocus(v, max = 100) {
    const pct = Math.round((v / max) * 100);
    if (pct === this._focus) return;
    if (this._focus !== undefined && Math.abs(pct - this._focus) > 3) this._vitalsQuiet = 0;
    this._focus = pct;
    this.el.focusFill = this.el.focusFill || $('focus-fill');
    this.el.focusFill.style.width = `${pct}%`;
    this.el.vitals.classList.toggle('low-focus', pct < 25);
  }

  setStamina(v, max) {
    const pct = Math.round((v / max) * 100);
    if (pct === this._stam) return;
    if (this._stam !== undefined && pct < this._stam - 3) this._vitalsQuiet = 0;
    this._stam = pct;
    this.el.stamFill = this.el.stamFill || $('stam-fill');
    this.el.stamFill.style.width = `${pct}%`;
    this.el.vitals.classList.toggle('low-stam', pct < 20);
  }

  /** Big carved title card for a room's first visit. */
  roomCard(title, sub = '') {
    const card = $('roomcard');
    $('rc-title').textContent = title;
    $('rc-sub').textContent = sub;
    card.classList.add('show');
    clearTimeout(this._rcTimer);
    this._rcTimer = setTimeout(() => card.classList.remove('show'), 3800);
  }

  /** Rune result flash under the drawing. */
  runeHint(text, ok = true) {
    const h = $('rune-hint');
    h.textContent = text;
    h.classList.toggle('fail', !ok);
    h.classList.add('show');
    clearTimeout(this._rhTimer);
    this._rhTimer = setTimeout(() => h.classList.remove('show'), 900);
  }

  /** Per-frame: let quiet HUD elements settle to their resting opacity. */
  tick(dt) {
    this._vitalsQuiet += dt;
    this._objectiveQuiet += dt;
    this.el.vitals.classList.toggle('rest', this._vitalsQuiet > 5);
    this.el.objBox.classList.toggle('rest', this._objectiveQuiet > 7);
  }
  wake() { this._vitalsQuiet = 0; this._objectiveQuiet = 0; }

  setVisibility({ label, cls }) {
    if (cls === this._vis) return;
    this._vis = cls;
    this.el.vis.className = `medallion ${cls}`;
    this.el.visText.textContent = label;
    this._vitalsQuiet = 0;
  }

  show() { this.el.hud.classList.remove('hidden'); }
  hide() { this.el.hud.classList.add('hidden'); }

  // --- vitals --------------------------------------------------------------
  setHP(hp, max) {
    const v = Math.ceil(hp);
    if (v === this._hp) return;
    this._hp = v;
    const w = `${(hp / max) * 100}%`;
    this.el.hpFill.style.width = w;
    this.el.ghost.style.width = w; // the pale ghost trails behind, showing what was lost
    this.el.hpText.textContent = v;
    document.body.classList.toggle('low-hp', hp / max < 0.25 && hp > 0);
    this._vitalsQuiet = 0;
  }

  setTorch(lit) {
    if (lit === this._torch) return;
    this._torch = lit;
    this.el.torch.textContent = lit ? 'torch lit' : 'torch out';
    this._vitalsQuiet = 0;
  }

  setObjective(text) {
    if (text === this._objective) return;
    this._objective = text;
    this.el.objective.textContent = text;
    this._objectiveQuiet = 0;
  }

  flashDamage() {
    const d = this.el.damage;
    d.style.transition = 'none';
    d.style.opacity = '1';
    requestAnimationFrame(() => {
      d.style.transition = 'opacity 0.6s';
      d.style.opacity = '0';
    });
  }

  // --- prompt / crosshair -----------------------------------------------------
  setPrompt(text, sub = '', progress = -1) {
    const key = text ? text + '|' + sub + '|' + (progress >= 0 ? Math.round(progress * 40) : '') : null;
    if (key === this._lastPrompt) return;
    this._lastPrompt = key;
    const bar = progress >= 0 ? `<span class="hold"><i style="width:${Math.round(progress * 100)}%"></i></span>` : '';
    this.el.prompt.innerHTML = text ? `<span class="main">${formatPrompt(text)}</span>` + (sub ? `<span class="sub">${esc(sub)}</span>` : '') + bar : '';
    this.el.crosshair.classList.toggle('active', !!text);
  }

  // --- pack (compact line in the vitals cluster) -------------------------------
  renderPack(quest) {
    const inv = quest.state.inventory;
    this.el.pack.innerHTML = Object.keys(inv).map((id) => {
      const it = ITEMS[id] || { name: id };
      const hint = id === 'cooked_meat' ? '<kbd>H</kbd>' : '';
      return `<span class="pill">${esc(it.name)}${inv[id] > 1 ? `<span class="count">×${inv[id]}</span>` : ''}${hint}</span>`;
    }).join('');
    this._vitalsQuiet = 0;
  }

  // --- journal -------------------------------------------------------------------
  renderJournal(quest) {
    const e = this.el;
    e.jObjective.textContent = currentObjective(quest);
    e.jSkills.innerHTML = SKILLS.map((s) => {
      const base = quest.baseSkill(s), eff = quest.skill(s);
      const bonus = eff > base ? ` <span class="bonus">+${eff - base} item</span>` : '';
      return `<div class="sk-row"><span class="nm">${SKILL_NAMES[s]}</span><span class="lv">${eff}${bonus}</span><span class="ink-bar"><i style="width:${Math.round(quest.skillProgress(s) * 100)}%"></i></span></div>`;
    }).join('') + '<p class="empty">They grow with use: sneaking unseen, casting, picking locks.</p>';
    const inv = quest.state.inventory;
    const ids = Object.keys(inv);
    e.jPack.innerHTML = ids.length
      ? ids.map((id) => `<div class="k-entry"><b>${esc(ITEMS[id].name)}</b>${inv[id] > 1 ? ` ×${inv[id]}` : ''}<br>${esc(ITEMS[id].desc)}</div>`).join('')
      : '<p class="empty">Empty pockets.</p>';
    // Entries in the order learned, stamped with when (night 3, hh:mm since waking).
    const byId = Object.fromEntries(KNOWLEDGE.map((k) => [k.id, k]));
    const stamp = (sec) => `${String(Math.floor(sec / 3600)).padStart(2, '0')}:${String(Math.floor(sec / 60) % 60).padStart(2, '0')}`;
    e.jKnowledge.innerHTML = quest.state.journalLog.filter((l) => byId[l.id]).map((l) => {
      const k = byId[l.id];
      return `<div class="k-entry"><b>${esc(k.title)}</b><span class="q ${k.quality}">${k.quality}</span> <span class="empty">${stamp(l.at)}</span><br>${esc(k.text)}</div>`;
    }).join('');
    const read = quest.state.notesRead;
    e.jNotes.innerHTML = read.length
      ? read.map((id) => `<button class="note-link" data-note="${id}">${esc(NOTES[id].title)}</button>`).join('')
      : '<p class="empty">Nothing read yet.</p>';
    e.jNotes.querySelectorAll('.note-link').forEach((b) => b.addEventListener('click', () => this.onNoteClick && this.onNoteClick(b.dataset.note)));
    e.jClocks.innerHTML = Object.keys(CLOCKS).map((k) => {
      const c = CLOCKS[k], p = quest.clock(k);
      const stage = [...c.stages].reverse().find((s) => p >= s.at);
      return `<div class="clock"><b>${esc(c.name)}</b><div class="ink-bar"><i style="width:${Math.round(p * 100)}%"></i></div><span class="hint">${esc(stage ? stage.text : '')}</span></div>`;
    }).join('');
  }
  showJournal(quest) { this.renderJournal(quest); this.el.journal.classList.remove('hidden'); }
  hideJournal() { this.el.journal.classList.add('hidden'); }

  // --- toasts ----------------------------------------------------------------
  toast(text, kind = '', ms = 3200) {
    text = touchText(text);
    const d = document.createElement('div');
    d.className = `toast ${kind}`;
    const g = document.createElement('span');
    g.className = 'g';
    g.textContent = TOAST_GLYPH[kind] || '•';
    const t = document.createElement('span');
    t.textContent = text;
    d.append(g, t);
    this.el.toasts.appendChild(d);
    while (this.el.toasts.children.length > 3) this.el.toasts.firstChild.remove();
    setTimeout(() => d.classList.add('fade'), ms);
    setTimeout(() => d.remove(), ms + 700);
  }

  // --- overlays ----------------------------------------------------------------
  hideTitle() { this.el.title.classList.add('hidden'); }
  setPaused(p) { this.el.pause.classList.toggle('hidden', !p); }

  showDialogue(view) {
    const e = this.el;
    e.dialogue.classList.remove('hidden');
    e.dlgName.textContent = view.name;
    e.dlgRole.textContent = view.role || '';
    e.dlgLines.innerHTML = view.lines.map((l) => l.who === 'topic'
      ? `<h5 class="topic-head">${esc(l.text)}</h5>`
      : `<p class="${l.who}">${l.who === 'npc' ? linkTopics(l.text) : esc(l.text)}</p>`).join('');
    e.dlgChoices.innerHTML = view.choices.map((c, i) =>
      `<li class="${c.locked ? 'locked' : ''}" data-i="${i}"><kbd class="num">${i + 1}</kbd><span>${esc(c.text)}${c.locked ? '<span class="lock">— your skill is too low</span>' : ''}</span></li>`).join('');
    const topics = document.getElementById('dlg-topics');
    topics.innerHTML = `<h6>Topics</h6>` + knownTopics().map((t) => `<button class="topic" data-topic="${t.id}">${esc(t.title)}</button>`).join('');
    const disp = view.disposition ?? 50;
    document.getElementById('dlg-disp').innerHTML = `<span>Disposition</span><i><b style="width:${disp}%"></b></i><em>${disp}</em>`;
    const pick = (id) => this.onTopic && this.onTopic(id);
    topics.querySelectorAll('.topic').forEach((b) => b.addEventListener('click', () => pick(b.dataset.topic)));
    e.dlgLines.querySelectorAll('.kw').forEach((a) => a.addEventListener('click', () => pick(a.dataset.topic)));
    e.dlgChoices.querySelectorAll('li').forEach((li) => li.addEventListener('click', () => this.onChoice && this.onChoice(+li.dataset.i)));
  }
  hideDialogue() { this.el.dialogue.classList.add('hidden'); }

  showNote(note) {
    const e = this.el;
    e.noteCard.className = note.material || 'paper';
    e.noteTitle.textContent = note.title;
    let html = note.body.map((p) => `<p>${esc(p)}</p>`).join('');
    if (note.diagram) html += VENT_DIAGRAM;
    if (note.margin) html += `<div class="margin">${esc(note.margin)}</div>`;
    e.noteBody.innerHTML = html;
    e.noteSig.textContent = note.signature || '';
    e.note.classList.remove('hidden');
  }
  hideNote() { this.el.note.classList.add('hidden'); }

  showMessage(title, text, hint = '') {
    this.el.msgTitle.textContent = title;
    this.el.msgText.textContent = text;
    this.el.msgHint.textContent = touchText(hint);
    this.el.message.classList.remove('hidden');
  }
  hideMessage() { this.el.message.classList.add('hidden'); }

  showEnding(ending) {
    const e = this.el;
    e.endingTag.textContent = `ENDING ${ending.id}`;
    e.endingTitle.textContent = ending.title;
    e.endingText.innerHTML = ending.sentences.map((s) => `<p>${esc(s)}</p>`).join('');
    e.ending.classList.remove('hidden');
  }

  // --- cutscene layer ------------------------------------------------------------
  setCinema(on) { this.el.cinema.classList.toggle('hidden', !on); }
  setCaption(text) {
    const c = this.el.caption;
    if (text) c.textContent = text;
    c.classList.toggle('show', !!text);
  }
  /** Subtitle with the speaker's name (rpg-voice-audio: subtitles always on). */
  setSubtitle(name, text = '') {
    const c = this.el.caption;
    if (!name) { c.classList.remove('show'); return; }
    c.innerHTML = `<b class="speaker">${esc(name)}</b> ${esc(text)}`;
    c.classList.add('show');
  }
  setFade(alpha, white = false) {
    this.el.fade.style.opacity = String(alpha);
    this.el.fade.style.background = white ? '#f4f1ea' : '#000';
  }

  /** Garrick's awareness: a slim meter above the crosshair, glyph-coded by state. */
  setDetection(level, state) {
    const d = this.el.detect || (this.el.detect = $('detect'));
    const show = level > 0.02 || state === 'hostile';
    d.classList.toggle('show', show);
    if (!show) return;
    d.querySelector('i').style.width = `${Math.round(Math.min(1, level) * 100)}%`;
    const g = state === 'hostile' ? '!!' : state === 'confront' ? '!' : '?';
    d.dataset.state = state;
    d.querySelector('b').textContent = g;
  }
}

// A simple schematic for the Ventilation Blueprint note.
const VENT_DIAGRAM = `
<svg width="360" height="150" viewBox="0 0 360 150" fill="none" stroke="#d6e6ff" stroke-width="1.5" font-family="Courier New" font-size="10">
  <rect x="10" y="100" width="90" height="40"/><text x="16" y="134" fill="#d6e6ff" stroke="none">CRATE ALCOVE</text>
  <rect x="30" y="80" width="18" height="18"/><rect x="50" y="80" width="18" height="18"/><rect x="40" y="62" width="18" height="18"/>
  <rect x="230" y="10" width="120" height="58"/><text x="240" y="26" fill="#d6e6ff" stroke="none">GUARD POST</text>
  <rect x="300" y="44" width="34" height="20"/><text x="303" y="58" fill="#d6e6ff" stroke="none" font-size="8">BOOTH</text>
  <path d="M49 62 L49 40 L190 40 L190 34 L285 34 L285 50" stroke-dasharray="5 4"/>
  <circle cx="285" cy="50" r="3" fill="#d6e6ff"/>
  <text x="70" y="34" fill="#d6e6ff" stroke="none">RUSTED SHAFT</text>
</svg>`;
