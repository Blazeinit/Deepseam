// Deepseam — character creation (Morrowind-shaped, four steps, original content).
//
//   1 The Reflection   name, sex, heritage, and your face in the black water (skin, hair, beard,
//                      face, height, build, shirt) — with a live 3D figure you can turn
//   2 The Calling      six callings (classes) or "Your own way": specialization, two favoured
//                      attributes, a major and a minor skill
//   3 The Sign         six birth signs (constellations of the Deeps)
//   4 The Tally        review: every choice with a Change link, final attributes, skills,
//                      health / stamina / focus; "Match your thumb to the print" finishes
//
// The fiction holds: you remember none of this. You read it off your own face, your hands,
// and the run-ink card in your pocket. Pure UI: it returns a plain result object to onDone.

import { G } from '../game.js';
import {
  HERITAGES, CLASSES, BIRTHSIGNS, SPECIALIZATIONS, SKIN_TONES, HAIR_COLORS, HAIR_STYLES, SHIRT_COLORS, EYE_COLORS,
  defaultLook, computeStats, BASE_ATTRS,
} from '../characters/playerLook.js';
import { ATTRS, ATTR_NAMES } from '../progression.js';
import { SKILLS, SKILL_NAMES } from '../data/questState.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hex = (n) => `#${n.toString(16).padStart(6, '0')}`;
const STEPS = [['look', 'The Reflection'], ['calling', 'The Calling'], ['sign', 'The Sign'], ['tally', 'The Tally']];
const SHORT = { strength: 'Str', endurance: 'End', agility: 'Agi', willpower: 'Wil', personality: 'Per' };
const LEVEL_XP = [0, 0, 4, 10, 18, 28];
const lvlOf = (xp) => { let l = 1; for (let i = 2; i < LEVEL_XP.length; i++) if (xp >= LEVEL_XP[i]) l = i; return l; };

export class CharacterCreator {
  constructor(root, preview) {
    this.root = root;
    this.preview = preview;
    this.onDone = null;
  }

  open(onDone) {
    this.onDone = onDone;
    this.step = 0;
    this.name = '';
    this.look = defaultLook('deepborn');
    this.classId = 'runewright';
    this.custom = { name: 'Wanderer', spec: 'combat', favored: ['strength', 'agility'], major: 'blade', minor: 'sneak' };
    this.signId = 'lantern';
    this.root.innerHTML = `
      <div class="cc">
        <section class="cc-stage">
          <div class="cc-mirror"></div>
          <div class="cc-view"><button type="button" data-f="body" class="on">Body</button><button type="button" data-f="face">Face</button></div>
          <div class="cc-turn">Drag to turn</div>
          <div class="cc-stats"></div>
        </section>
        <section class="cc-panel">
          <nav class="cc-steps">${STEPS.map(([id, t], i) => `<button type="button" data-s="${i}"><b>${i + 1}</b><span>${t}</span></button>`).join('')}</nav>
          <div class="cc-body"></div>
          <footer class="cc-foot"><button type="button" class="btn ghost cc-back">Back</button><span class="cc-where"></span><button type="button" class="btn cc-next">Next</button></footer>
        </section>
      </div>`;
    this.root.classList.remove('hidden');
    this.body = this.root.querySelector('.cc-body');
    this.preview.mount(this.root.querySelector('.cc-mirror'));
    this.preview.autoSpin = false; this.preview.idleT = 2; this.preview.yaw = 0.3;
    this.root.querySelector('.cc-view').addEventListener('click', (e) => {
      const b = e.target.closest('[data-f]'); if (!b) return;
      this.preview.focus(b.dataset.f);
      for (const x of this.root.querySelectorAll('.cc-view button')) x.classList.toggle('on', x === b);
      G.audio.uiTab();
    });
    this.root.querySelector('.cc-steps').addEventListener('click', (e) => {
      const b = e.target.closest('[data-s]'); if (!b) return;
      const i = +b.dataset.s;
      if (i > this.step && !this._valid()) return;
      this._go(i);
    });
    this.root.querySelector('.cc-back').addEventListener('click', () => { if (this.step > 0) this._go(this.step - 1); });
    this.root.querySelector('.cc-next').addEventListener('click', () => {
      if (!this._valid()) return;
      if (this.step < STEPS.length - 1) this._go(this.step + 1); else this._finish();
    });
    this._go(0);
  }

  close() { this.root.classList.add('hidden'); this.root.innerHTML = ''; }

  // --- state helpers ---------------------------------------------------------------------------
  cls() { return this.classId === 'custom' ? { id: 'custom', ...this.custom } : CLASSES.find((c) => c.id === this.classId); }
  sign() { return BIRTHSIGNS.find((s) => s.id === this.signId); }
  heritage() { return HERITAGES.find((h) => h.id === this.look.heritage); }
  stats() { return computeStats({ heritage: this.look.heritage, cls: this.cls(), sign: this.sign() }); }

  _valid() {
    if (this.step === 1 && this.classId === 'custom') {
      const c = this.custom;
      if (c.favored.length !== 2) { G.toast('Choose two favoured attributes.', 'warn', 1800); return false; }
      if (c.major === c.minor) { G.toast('Your major and minor skills must differ.', 'warn', 1800); return false; }
    }
    return true;
  }

  _go(i) {
    this.step = i;
    G.audio.uiTab();
    for (const b of this.root.querySelectorAll('.cc-steps button')) {
      const n = +b.dataset.s;
      b.classList.toggle('on', n === i);
      b.classList.toggle('done', n < i);
    }
    this.root.querySelector('.cc-back').style.visibility = i === 0 ? 'hidden' : 'visible';
    const next = this.root.querySelector('.cc-next');
    next.innerHTML = i === STEPS.length - 1 ? '<span class="long">Match your thumb to the print</span><span class="short">Sign the tally</span>' : `<span class="long">Next · ${STEPS[i + 1][1]}</span><span class="short">Next</span>`;
    next.classList.toggle('seal', i === STEPS.length - 1);
    this.root.querySelector('.cc-where').textContent = `${i + 1} / ${STEPS.length}`;
    // The mirror shows your face while you shape it, then the whole of you.
    if (i !== 0) { this.preview.focus('body'); for (const x of this.root.querySelectorAll('.cc-view button')) x.classList.toggle('on', x.dataset.f === 'body'); }
    this.render();
    this.body.scrollTop = 0;
  }

  render() {
    const step = STEPS[this.step][0];
    if (step === 'look') this._look();
    else if (step === 'calling') this._calling();
    else if (step === 'sign') this._sign();
    else this._tally();
    this._updatePreview();
  }

  _updatePreview() {
    const c = this.cls();
    // Your calling shows in what your body expects to hold.
    const weapon = c && (c.major === 'blade' ? 'rusty_shortblade' : null);
    this.preview.set(this.look, { weapon }, 'lit');
    const st = this.stats();
    this.root.querySelector('.cc-stats').innerHTML = ATTRS.map((a) => {
      const d = st.attrs[a] - BASE_ATTRS[a];
      return `<span><i>${SHORT[a]}</i><b>${st.attrs[a]}</b>${d ? `<em class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '+' : ''}${d}</em>` : ''}</span>`;
    }).join('') + `<span class="hp"><i>HP</i><b>${st.hp}</b></span>`;
  }

  // --- step 1: the reflection --------------------------------------------------------------------
  _look() {
    const L = this.look;
    const sw = (key, list, cur) => `<div class="cc-swatches" data-k="${key}">${list.map((c, i) => `<button type="button" class="sw ${i === cur ? 'on' : ''}" data-v="${i}" style="--c:${hex(c)}" aria-label="${key} ${i + 1}"></button>`).join('')}</div>`;
    const slider = (key, label, min, max, step, lo, hi) => `<label class="cc-slider"><span>${label}</span><small>${lo}</small><input type="range" data-k="${key}" min="${min}" max="${max}" step="${step}" value="${L[key]}"><small>${hi}</small></label>`;
    this.body.innerHTML = `
      <p class="cc-lede">You kneel at the black water. A stranger looks back — and you don't know the face. Read it.</p>
      <label class="cc-name"><span>Name</span><input type="text" maxlength="24" placeholder="The ink has run. What does it say?" value="${esc(this.name)}" autocomplete="off"></label>
      <h4>Sex</h4>
      <div class="cc-chips" data-k="sex">${[['male', 'Male'], ['female', 'Female']].map(([v, t]) => `<button type="button" class="chip ${L.sex === v ? 'on' : ''}" data-v="${v}">${t}</button>`).join('')}</div>
      <h4>Heritage</h4>
      <div class="cc-cards two">${HERITAGES.map((h) => `
        <button type="button" class="cc-card ${L.heritage === h.id ? 'on' : ''}" data-her="${h.id}">
          <b>${h.name}</b><i>${h.blurb}</i>
          <em>${Object.entries(h.attrs).map(([a, v]) => `${ATTR_NAMES[a]} ${v > 0 ? '+' : ''}${v}`).join(' · ')} · ${h.gift}</em>
        </button>`).join('')}</div>
      <h4>The face in the water</h4>
      <div class="cc-grid">
        <div><span class="cc-lab">Skin</span>${sw('skin', SKIN_TONES, L.skin)}</div>
        <div><span class="cc-lab">Hair</span>${sw('hair', HAIR_COLORS, L.hair)}</div>
        <div><span class="cc-lab">Hair worn</span><div class="cc-chips small" data-k="hairStyle">${HAIR_STYLES.map(([v, t]) => `<button type="button" class="chip ${L.hairStyle === v ? 'on' : ''}" data-v="${v}">${t}</button>`).join('')}</div></div>
        ${L.sex === 'male' ? `<div><span class="cc-lab">Beard</span><div class="cc-chips small" data-k="beard"><button type="button" class="chip ${L.beard ? 'on' : ''}" data-v="1">Beard</button><button type="button" class="chip ${!L.beard ? 'on' : ''}" data-v="0">Clean-shaven</button></div></div>` : ''}
        ${this.heritage().eyes ? '' : `<div><span class="cc-lab">Eyes</span>${sw('eyes', EYE_COLORS, L.eyes || 0)}</div>`}
        <div><span class="cc-lab">Shirt</span>${sw('shirt', SHIRT_COLORS, L.shirt)}</div>
      </div>
      ${slider('face', 'Face', 0, 0.9, 0.05, 'Full', 'Gaunt')}
      ${slider('height', 'Height', 0.92, 1.08, 0.01, 'Short', 'Tall')}
      ${slider('build', 'Build', 0.86, 1.18, 0.01, 'Lean', 'Heavy')}`;
    const b = this.body;
    const nameIn = b.querySelector('.cc-name input');
    nameIn.addEventListener('input', () => { this.name = nameIn.value; });
    nameIn.addEventListener('focus', () => { this.preview.focus('face'); this._viewOn('face'); });
    b.querySelectorAll('[data-her]').forEach((el) => el.addEventListener('click', () => {
      const h = HERITAGES.find((x) => x.id === el.dataset.her);
      this.look.heritage = h.id; this.look.skin = h.skin;
      G.audio.uiClick(); this.render();
    }));
    b.querySelectorAll('.cc-chips[data-k]').forEach((group) => group.addEventListener('click', (e) => {
      const c = e.target.closest('[data-v]'); if (!c) return;
      const k = group.dataset.k;
      let v = c.dataset.v;
      if (k === 'beard') v = v === '1';
      if (k === 'sex' && v !== this.look.sex) { this.look.hairStyle = v === 'female' ? 'long' : 'short'; this.look.beard = v === 'male'; }
      this.look[k] = v;
      if (k !== 'sex') { this.preview.focus('face'); this._viewOn('face'); }
      G.audio.uiClick(); this.render();
    }));
    b.querySelectorAll('.cc-swatches').forEach((group) => group.addEventListener('click', (e) => {
      const c = e.target.closest('[data-v]'); if (!c) return;
      const k = group.dataset.k;
      this.look[k] = +c.dataset.v;
      if (k !== 'shirt') { this.preview.focus('face'); this._viewOn('face'); } else { this.preview.focus('body'); this._viewOn('body'); }
      G.audio.uiClick(); this.render();
    }));
    b.querySelectorAll('input[type=range]').forEach((r) => r.addEventListener('input', () => {
      this.look[r.dataset.k] = +r.value;
      const f = r.dataset.k === 'face' ? 'face' : 'body';
      this.preview.focus(f); this._viewOn(f);
      this._updatePreview();
    }));
  }

  _viewOn(f) { for (const x of this.root.querySelectorAll('.cc-view button')) x.classList.toggle('on', x.dataset.f === f); }

  // --- step 2: the calling --------------------------------------------------------------------------
  _calling() {
    const card = (c) => `
      <button type="button" class="cc-card ${this.classId === c.id ? 'on' : ''}" data-cls="${c.id}">
        <b>${c.name}<small>${SPECIALIZATIONS[c.spec].name}</small></b><i>${c.blurb}</i>
        <em>Favours ${c.favored.map((a) => ATTR_NAMES[a]).join(' & ')} · Major ${SKILL_NAMES[c.major]} · Minor ${SKILL_NAMES[c.minor]}${c.give ? ' · starts with a lockpick' : ''}</em>
      </button>`;
    const C = this.custom;
    const custom = this.classId === 'custom' ? `
      <div class="cc-custom">
        <label class="cc-name"><span>Calling</span><input type="text" maxlength="20" value="${esc(C.name)}"></label>
        <span class="cc-lab">Specialization <small>skills of your specialization grow faster</small></span>
        <div class="cc-chips small" data-c="spec">${Object.entries(SPECIALIZATIONS).map(([k, v]) => `<button type="button" class="chip ${C.spec === k ? 'on' : ''}" data-v="${k}">${v.name}</button>`).join('')}</div>
        <span class="cc-lab">Favoured attributes <small>choose two · +10 each</small></span>
        <div class="cc-chips small" data-c="favored">${ATTRS.map((a) => `<button type="button" class="chip ${C.favored.includes(a) ? 'on' : ''}" data-v="${a}">${ATTR_NAMES[a]}</button>`).join('')}</div>
        <span class="cc-lab">Major skill <small>you start a level ahead</small></span>
        <div class="cc-chips small" data-c="major">${SKILLS.map((s) => `<button type="button" class="chip ${C.major === s ? 'on' : ''}" data-v="${s}">${SKILL_NAMES[s]}</button>`).join('')}</div>
        <span class="cc-lab">Minor skill <small>a head start</small></span>
        <div class="cc-chips small" data-c="minor">${SKILLS.map((s) => `<button type="button" class="chip ${C.minor === s ? 'on' : ''} ${C.major === s ? 'off' : ''}" data-v="${s}">${SKILL_NAMES[s]}</button>`).join('')}</div>
      </div>` : '';
    this.body.innerHTML = `
      <p class="cc-lede">Look at your hands. Calluses, stains, the way they close. What did they do, before?</p>
      <div class="cc-cards two">${CLASSES.map(card).join('')}
        <button type="button" class="cc-card ${this.classId === 'custom' ? 'on' : ''}" data-cls="custom"><b>Your own way<small>Custom</small></b><i>None of these. Decide for yourself what your hands remember.</i><em>Choose a specialization, two attributes, a major and a minor skill</em></button>
      </div>${custom}`;
    this.body.querySelectorAll('[data-cls]').forEach((el) => el.addEventListener('click', () => { this.classId = el.dataset.cls; G.audio.uiClick(); this.render(); }));
    const nameIn = this.body.querySelector('.cc-custom .cc-name input');
    if (nameIn) nameIn.addEventListener('input', () => { this.custom.name = nameIn.value.trim() || 'Wanderer'; });
    this.body.querySelectorAll('.cc-chips[data-c]').forEach((group) => group.addEventListener('click', (e) => {
      const c = e.target.closest('[data-v]'); if (!c) return;
      const k = group.dataset.c, v = c.dataset.v;
      if (k === 'favored') {
        const f = this.custom.favored;
        if (f.includes(v)) f.splice(f.indexOf(v), 1); else { f.push(v); if (f.length > 2) f.shift(); }
      } else {
        this.custom[k] = v;
        if (k === 'major' && this.custom.minor === v) this.custom.minor = SKILLS.find((s) => s !== v);
      }
      G.audio.uiClick(); this.render();
    }));
  }

  // --- step 3: the sign ----------------------------------------------------------------------------
  _sign() {
    const glyph = (s) => {
      const pts = s.stars;
      const lines = pts.slice(1).map((p, i) => `<line x1="${pts[i][0]}" y1="${pts[i][1]}" x2="${p[0]}" y2="${p[1]}"/>`).join('');
      return `<svg viewBox="0 0 40 40" aria-hidden="true">${lines}${pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.9"/>`).join('')}</svg>`;
    };
    this.body.innerHTML = `
      <p class="cc-lede">On the tally card in your pocket, under the run ink, a sign is stamped: the shift you were born on. Which one?</p>
      <div class="cc-cards three">${BIRTHSIGNS.map((s) => `
        <button type="button" class="cc-card sign ${this.signId === s.id ? 'on' : ''}" data-sign="${s.id}">
          ${glyph(s)}<b>${s.name}</b><i>${s.text}</i><em>${s.gift}</em>
        </button>`).join('')}</div>`;
    this.body.querySelectorAll('[data-sign]').forEach((el) => el.addEventListener('click', () => { this.signId = el.dataset.sign; G.audio.uiClick(); this.render(); }));
  }

  // --- step 4: the tally (review) -------------------------------------------------------------------
  _tally() {
    const st = this.stats(), c = this.cls(), s = this.sign(), h = this.heritage();
    const name = this.name.trim() || 'Ash';
    const attrs = ATTRS.map((a) => `<div class="cc-attr"><span>${ATTR_NAMES[a]}</span><div class="track"><i style="width:${st.attrs[a]}%"></i></div><b>${st.attrs[a]}</b></div>`).join('');
    const skills = SKILLS.map((k) => {
      const tag = c.major === k ? 'major' : c.minor === k ? 'minor' : SPECIALIZATIONS[c.spec].skills.includes(k) ? 'spec' : '';
      return `<div class="cc-skill"><span>${SKILL_NAMES[k]}${tag ? `<small class="${tag}">${tag === 'spec' ? 'specialization' : tag}</small>` : ''}</span><b>${lvlOf(st.xp[k])}</b></div>`;
    }).join('');
    this.body.innerHTML = `
      <div class="cc-tally">
        <header><span class="guild">Crown Trade Guild · Deepseam Works</span><h2>Debt-Labour Tally <span>Nº 0417</span></h2></header>
        <div class="cc-rows">
          <div><span>Name</span><b>${esc(name)}</b><button type="button" data-go="0">Change</button></div>
          <div><span>Heritage</span><b>${h.name} · ${this.look.sex === 'female' ? 'female' : 'male'}</b><button type="button" data-go="0">Change</button></div>
          <div><span>Calling</span><b>${esc(c.name)} <small>${SPECIALIZATIONS[c.spec].name}</small></b><button type="button" data-go="1">Change</button></div>
          <div><span>Sign</span><b>${s.name}</b><button type="button" data-go="2">Change</button></div>
        </div>
        <div class="cc-cols">
          <div><h4>Attributes</h4>${attrs}</div>
          <div><h4>Skills</h4>${skills}
            <h4>Vitals</h4>
            <div class="cc-vitals"><span class="hp">Health <b>${st.hp}</b></span><span class="st">Stamina <b>${st.stamina}</b></span><span class="fo">Focus <b>${st.focus}</b></span></div>
          </div>
        </div>
        <p class="cc-print">“${esc(name)}” — if that's what it says. The thumbprint at the bottom is yours. You don't remember pressing it.</p>
      </div>`;
    this.body.querySelectorAll('[data-go]').forEach((el) => el.addEventListener('click', () => this._go(+el.dataset.go)));
  }

  _finish() {
    const c = this.cls();
    const result = {
      name: (this.name.trim() || 'Ash').slice(0, 24),
      look: { ...this.look },
      heritage: this.heritage(),
      cls: { ...c, name: c.name || 'Wanderer' },
      sign: this.sign(),
      stats: this.stats(),
    };
    G.audio.uiSelect();
    const done = this.onDone;
    this.onDone = null;
    if (done) done(result);
  }
}
