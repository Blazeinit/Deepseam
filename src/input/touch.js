// Deepseam — touch controls (phones / tablets; tuned for an iPhone 15 Pro in landscape).
//
// Everything feeds the ordinary Input object, so no gameplay module knows touch exists:
//   left thumb   floating stick        -> input.moveX / moveZ (analog) + KeyW/S for ladders
//   right thumb  drag anywhere free    -> mouseDX / mouseDY (look), or the rune cursor while drawing
//   buttons      Attack / Guard-Rune / Jump / Use (+ Torch, Sword, Crouch, Carry, Bag, Pause)
// Modal screens get a "Back" button (Escape) and cutscenes a "Skip" button (Space).
// Mouse events that iOS synthesises after a touch are ignored by Input (see input.js).

import { G } from '../game.js';

export const IS_TOUCH = typeof window !== 'undefined' && (
  /[?&]touch=1/.test(location.search) ||
  (!/[?&]touch=0/.test(location.search) && (matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 1) && !matchMedia('(pointer: fine)').matches)
);

const STICK_R = 58;          // px: full deflection
const DEAD = 0.14;

const ICON = {
  attack: '<svg viewBox="0 0 32 32"><path d="M6 26 L22 10 L25 4 L28 7 L22 10" /><path d="M9 20 L12 23 M5 27 L8 24" /></svg>',
  guard: '<svg viewBox="0 0 32 32"><path d="M16 4 L26 8 V15 C26 22 21 26 16 28 C11 26 6 22 6 15 V8 Z" /></svg>',
  rune: '<svg viewBox="0 0 32 32"><path d="M8 24 L16 6 L24 24 M11 17 H21" /></svg>',
  jump: '<svg viewBox="0 0 32 32"><path d="M8 18 L16 9 L24 18 M16 9 V27" /></svg>',
  use: '<svg viewBox="0 0 32 32"><path d="M11 17 V9 a2 2 0 0 1 4 0 V15 V7 a2 2 0 0 1 4 0 V15 V9 a2 2 0 0 1 4 0 V19 C23 24 20 27 16 27 C12 27 9 24 8 21 L6 16 a2 2 0 0 1 3.5 -1.6 L11 17" /></svg>',
  torch: '<svg viewBox="0 0 32 32"><path d="M14 14 H18 L17 28 H15 Z" /><path d="M16 3 C20 7 20 11 16 13 C12 11 12 7 16 3 Z" /></svg>',
  sword: '<svg viewBox="0 0 32 32"><path d="M16 3 V20 M11 20 H21 M16 20 V28" /></svg>',
  crouch: '<svg viewBox="0 0 32 32"><circle cx="16" cy="8" r="3" /><path d="M16 12 L12 19 L18 22 L14 28 M12 19 L20 17" /></svg>',
  carry: '<svg viewBox="0 0 32 32"><rect x="8" y="12" width="16" height="13" rx="1" /><path d="M12 12 V8 H20 V12" /></svg>',
  bag: '<svg viewBox="0 0 32 32"><path d="M9 12 H23 L25 27 H7 Z" /><path d="M12 12 C12 6 20 6 20 12" /></svg>',
  pause: '<svg viewBox="0 0 32 32"><path d="M11 8 V24 M21 8 V24" /></svg>',
  back: '<svg viewBox="0 0 32 32"><path d="M20 7 L11 16 L20 25" /></svg>',
};

export class TouchControls {
  constructor(input) {
    this.input = input;
    this.enabled = IS_TOUCH;
    this.lookSpeed = 1.6;          // multiplier on mouse sensitivity (settings: touchLook)
    this.crouchOn = false;
    this.stick = null;             // { id, ox, oy }
    this.look = null;              // { id, x, y, moved }
    this.rune = false;             // rune drawing armed by the Rune button
    this.btnPtr = new Map();       // pointerId -> button name
    if (!this.enabled) return;
    input.touch = true;
    document.body.classList.add('touch');
    this._build();
  }

  _build() {
    const root = (this.root = document.createElement('div'));
    root.id = 'touch';
    root.innerHTML = `
      <div class="t-zone" data-z="pad"></div>
      <div class="t-stick hidden"><div class="t-ring"></div><div class="t-nub"></div></div>
      <div class="t-cluster">
        <button class="tb big" data-b="attack" aria-label="Attack">${ICON.attack}<span>Strike</span></button>
        <button class="tb" data-b="guard" aria-label="Guard or rune">${ICON.rune}<span>Rune</span></button>
        <button class="tb" data-b="jump" aria-label="Jump">${ICON.jump}<span>Jump</span></button>
        <button class="tb use" data-b="use" aria-label="Use">${ICON.use}<span>Use</span></button>
      </div>
      <div class="t-row">
        <button class="ts" data-b="torch" aria-label="Torch">${ICON.torch}</button>
        <button class="ts" data-b="sword" aria-label="Ready weapon">${ICON.sword}</button>
        <button class="ts" data-b="crouch" aria-label="Crouch">${ICON.crouch}</button>
        <button class="ts" data-b="carry" aria-label="Carry">${ICON.carry}</button>
      </div>
      <div class="t-top">
        <div class="t-quick"></div>
        <button class="ts" data-b="bag" aria-label="Inventory">${ICON.bag}</button>
        <button class="ts" data-b="pause" aria-label="Pause">${ICON.pause}</button>
      </div>
      <button class="t-back" data-b="back" aria-label="Back">${ICON.back}<span>Back</span></button>
      <button class="t-skip" data-b="skip">Skip ›</button>
      <button class="t-respawn" data-b="respawn">Try again</button>
      <div class="t-rune-tip">Draw the rune with your finger</div>`;
    document.body.appendChild(root);
    this.stickEl = root.querySelector('.t-stick');
    this.nub = root.querySelector('.t-nub');
    this.guardBtn = root.querySelector('[data-b="guard"]');
    this.attackBtn = root.querySelector('[data-b="attack"]');
    this.useBtn = root.querySelector('[data-b="use"]');
    this.crouchBtn = root.querySelector('[data-b="crouch"]');
    this.carryBtn = root.querySelector('[data-b="carry"]');
    this.quickEl = root.querySelector('.t-quick');
    this.quickEl.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('[data-q]'); if (!b) return;
      e.preventDefault(); e.stopPropagation();
      if (G.menu) G.menu.useQuick(+b.dataset.q);
    });

    const opts = { passive: false };
    // Buttons: pointer capture so a thumb sliding off still releases the right button.
    for (const b of root.querySelectorAll('[data-b]')) {
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        try { b.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
        this.btnPtr.set(e.pointerId, b.dataset.b);
        b.classList.add('on');
        this._press(b.dataset.b);
      }, opts);
      const up = (e) => {
        if (!this.btnPtr.has(e.pointerId)) return;
        this.btnPtr.delete(e.pointerId);
        b.classList.remove('on');
        this._release(b.dataset.b);
      };
      b.addEventListener('pointerup', up);
      b.addEventListener('pointercancel', up);
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    // Free screen: left part = stick, the rest = look / rune drawing.
    root.addEventListener('pointerdown', (e) => this._down(e), opts);
    window.addEventListener('pointermove', (e) => this._move(e), opts);
    window.addEventListener('pointerup', (e) => this._up(e));
    window.addEventListener('pointercancel', (e) => this._up(e));
    // iOS: no pinch zoom, no double-tap zoom, no rubber-band scrolling over the game.
    // preventDefault on touchstart also stops iOS from synthesising a click afterwards (a
    // late click on the pause screen would otherwise resume the game at once).
    root.addEventListener('touchstart', (e) => e.preventDefault(), opts);
    document.addEventListener('gesturestart', (e) => e.preventDefault(), opts);
    document.addEventListener('touchmove', (e) => { const t = e.target; if (t && (t.tagName === 'CANVAS' || (t.closest && t.closest('#touch')))) e.preventDefault(); }, opts);
    document.addEventListener('touchend', () => this.input.noteTouch(), { passive: true });
    document.addEventListener('touchstart', () => this.input.noteTouch(), { passive: true });
  }

  // --- free-screen gestures ---------------------------------------------------------------
  _down(e) {
    if (e.pointerType === 'mouse' && !/[?&]touch=1/.test(location.search)) return;
    if (e.target.closest('[data-b]')) return;
    e.preventDefault();
    this.input.noteTouch();
    const mode = G.mode && G.mode();
    if (mode !== 'play') return;
    const leftSide = e.clientX < window.innerWidth * 0.42;
    if (leftSide && !this.stick && !this.rune) {
      this.stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY };
      this.stickEl.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
      this.stickEl.classList.remove('hidden');
      this.nub.style.transform = 'translate(-50%, -50%)';
    } else if (!this.look) {
      this.look = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 };
    }
  }

  _move(e) {
    if (this.stick && e.pointerId === this.stick.id) {
      e.preventDefault();
      let dx = e.clientX - this.stick.ox, dy = e.clientY - this.stick.oy;
      const d = Math.hypot(dx, dy);
      // A thumb that runs past the ring drags the ring along (no dead stops).
      if (d > STICK_R) {
        const k = (d - STICK_R) / d;
        this.stick.ox += dx * k; this.stick.oy += dy * k;
        dx = e.clientX - this.stick.ox; dy = e.clientY - this.stick.oy;
        this.stickEl.style.transform = `translate(${this.stick.ox}px, ${this.stick.oy}px)`;
      }
      this.nub.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      this._setMove(dx / STICK_R, dy / STICK_R);
    } else if (this.look && e.pointerId === this.look.id) {
      e.preventDefault();
      const dx = e.clientX - this.look.x, dy = e.clientY - this.look.y;
      this.look.x = e.clientX; this.look.y = e.clientY;
      this.look.moved += Math.abs(dx) + Math.abs(dy);
      if (this.rune) { this.input.mouseDX += dx; this.input.mouseDY += dy; }  // the rune cursor is 1:1 with the finger
      else { this.input.mouseDX += dx * this.lookSpeed; this.input.mouseDY += dy * this.lookSpeed; }
    }
  }

  _up(e) {
    if (this.stick && e.pointerId === this.stick.id) {
      this.stick = null;
      this.stickEl.classList.add('hidden');
      this._setMove(0, 0);
    } else if (this.look && e.pointerId === this.look.id) {
      const moved = this.look.moved;
      this.look = null;
      if (this.rune && moved > 12) this._endRune();
    }
  }

  _setMove(x, y) {
    const inp = this.input;
    const m = Math.hypot(x, y);
    if (m < DEAD) { x = 0; y = 0; } else if (m > 1) { x /= m; y /= m; }
    inp.moveX = x; inp.moveZ = y;
    inp.analog = x !== 0 || y !== 0;
    // Ladders and a few scripted checks read the keys directly.
    this._key('KeyW', y < -0.5); this._key('KeyS', y > 0.5);
  }

  _key(code, on) {
    const k = this.input.keys;
    if (on && !k.has(code)) { k.add(code); this.input.pressed.add(code); }
    else if (!on && k.has(code)) k.delete(code);
  }

  _tap(code) { this.input.keys.add(code); this.input.pressed.add(code); }
  _untap(code) { this.input.keys.delete(code); }

  // --- buttons -------------------------------------------------------------------------------
  _press(b) {
    const inp = this.input;
    inp.noteTouch();
    if (G.audio) G.audio.init();
    switch (b) {
      case 'attack': {
        const melee = G.combat;
        // Sheathed with nothing in hand: the first tap readies your weapon.
        if (melee && !melee.drawn && !(G.props && G.props.held) && G.quest.state.equipped.weapon) { this._tap('KeyR'); return; }
        inp.leftClicked = true; inp.leftDown = true; return;
      }
      case 'guard':
        if (G.combat && G.combat.drawn) { inp.rightDown = true; inp.rightPressed = true; return; }
        if (this.rune) { this._endRune(); return; }
        this.rune = true; inp.rightDown = true; inp.rightPressed = true;
        this.root.classList.add('drawing');
        return;
      case 'jump': this._tap('Space'); return;
      case 'use': this._tap('KeyE'); return;
      case 'torch': this._tap('KeyF'); return;
      case 'sword': this._tap('KeyR'); return;
      case 'carry': this._tap('KeyQ'); return;
      case 'crouch':
        this.crouchOn = !this.crouchOn;
        if (this.crouchOn) inp.keys.add('ShiftLeft'); else inp.keys.delete('ShiftLeft');
        this.crouchBtn.classList.toggle('latched', this.crouchOn);
        return;
      case 'bag': this._tap('Tab'); return;
      case 'pause': inp.unlock(); return;
      case 'back': this._tap('Escape'); return;
      case 'skip': this._tap('Space'); return;
      case 'respawn': this._tap('KeyE'); return;
    }
  }

  _release(b) {
    const inp = this.input;
    switch (b) {
      case 'attack': if (inp.leftDown) { inp.leftDown = false; inp.leftReleased = true; } this._untap('KeyR'); return;
      case 'guard': if (!this.rune && inp.rightDown) { inp.rightDown = false; inp.rightReleased = true; } return;
      case 'jump': this._untap('Space'); return;
      case 'use': this._untap('KeyE'); return;
      case 'torch': this._untap('KeyF'); return;
      case 'sword': this._untap('KeyR'); return;
      case 'carry': this._untap('KeyQ'); return;
      case 'bag': this._untap('Tab'); return;
      case 'back': this._untap('Escape'); return;
      case 'skip': this._untap('Space'); return;
      case 'respawn': this._untap('KeyE'); return;
    }
  }

  _endRune() {
    this.rune = false;
    this.root.classList.remove('drawing');
    if (this.input.rightDown) { this.input.rightDown = false; this.input.rightReleased = true; }
  }

  /** Drop every held control (pause, menus, death): nothing stays stuck down. */
  reset() {
    if (!this.enabled) return;
    this.stick = null; this.look = null;
    this.stickEl.classList.add('hidden');
    this._setMove(0, 0);
    if (this.rune) this._endRune();
    this.input.leftDown = false; this.input.rightDown = false;
    for (const b of this.root.querySelectorAll('.on')) b.classList.remove('on');
    this.btnPtr.clear();
  }

  /** Per frame: contextual labels (Strike/Ready, Guard/Rune, Use glow). Cheap: class toggles only. */
  update() {
    if (!this.enabled) return;
    const mode = G.mode ? G.mode() : 'title';
    if (mode !== this._mode) {
      this._mode = mode;
      this.root.dataset.mode = mode;
      if (mode !== 'play') this.reset();
    }
    if (mode !== 'play') return;
    const drawn = !!(G.combat && G.combat.drawn);
    const held = !!(G.props && G.props.held);
    const attackLabel = held ? 'Throw' : drawn ? 'Strike' : (G.quest.state.equipped.weapon ? 'Ready' : 'Strike');
    if (attackLabel !== this._attackLabel) { this._attackLabel = attackLabel; this.attackBtn.querySelector('span').textContent = attackLabel; }
    if (drawn !== this._drawn) {
      this._drawn = drawn;
      this.guardBtn.innerHTML = (drawn ? ICON.guard : ICON.rune) + `<span>${drawn ? 'Guard' : 'Rune'}</span>`;
      if (drawn && this.rune) this._endRune();
    }
    const canUse = !!(G.interaction && G.interaction.current);
    if (canUse !== this._canUse) { this._canUse = canUse; this.useBtn.classList.toggle('ready', canUse); }
    if (held !== this._held) { this._held = held; this.carryBtn.classList.toggle('latched', held); }
    // Quick slots assigned in the bag appear as buttons (rebuilt only when they change).
    const menu = G.menu;
    if (menu) {
      let key = '';
      for (let i = 0; i < 4; i++) { const id = menu.quick[i]; key += (id && G.quest.hasItem(id) ? id : '') + '|'; }
      if (key !== this._quickKey) {
        this._quickKey = key;
        this.quickEl.innerHTML = menu.quick.map((id, i) => (id && G.quest.hasItem(id) ? `<button class="ts tq" data-q="${i + 1}" aria-label="Quick slot ${i + 1}"><img src="${G.iconFor ? G.iconFor(id) : ''}" alt=""></button>` : '')).join('');
      }
    }
    // A slide or a low ceiling can change crouch under us; keep the latch honest.
    if (this.crouchOn && !this.input.keys.has('ShiftLeft')) this.input.keys.add('ShiftLeft');
  }
}

/** Swap keyboard words in prompts / hints for the touch buttons. */
const KEYMAP = { E: 'Use', 'Hold E': 'Hold Use', F: 'Torch', Q: 'Carry', R: 'Ready', H: 'Eat', Shift: 'Crouch', Tab: 'Bag', LMB: 'Strike', RMB: 'Guard', Space: 'Jump', W: 'Stick ↑', S: 'Stick ↓' };
export function touchKey(k) { return IS_TOUCH && KEYMAP[k] ? KEYMAP[k] : k; }
export function touchText(s) {
  if (!IS_TOUCH || !s) return s;
  return s
    .replace(/\b(Hold|hold|Press|press|Tap|tap) (E|R|F|Q|H|Shift|Tab|LMB|RMB|W|S)\b/g, (_, v, k) => { const up = v[0] === v[0].toUpperCase(); return `${/hold/i.test(v) ? (up ? 'Hold' : 'hold') : (up ? 'Tap' : 'tap')} ${KEYMAP[k]}`; });
}
