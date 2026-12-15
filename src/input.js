// Deepseam — keyboard / mouse state and pointer lock.

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();   // keys pressed since last frame
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.leftClicked = false;
    this.leftDown = false;
    this.leftReleased = false;
    this.rightDown = false;
    this.rightPressed = false;
    this.rightReleased = false;
    this.locked = false;
    this.onLockChange = null;
    // Touch (src/input/touch.js): analog stick + no pointer lock. iOS also synthesises mouse
    // events after a tap; those are ignored for a moment after any touch.
    this.touch = false;
    this.analog = false;
    this.moveX = 0;
    this.moveZ = 0;
    this._touchAt = -1e9;
    this._selfUnlock = false;   // the game (not the player's Esc) asked for the current release

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (this.fallback && this.locked && e.code === 'Escape') { this.locked = false; if (this.onLockChange) this.onLockChange(false); }
      this.keys.add(e.code);
      this.pressed.add(e.code);
      if (e.code === 'Tab') e.preventDefault(); // Tab opens the journal, never moves focus
      if (e.code === 'F5' || e.code === 'F9') e.preventDefault(); // quick-save / quick-load, never reload the page
      if (this.locked && (e.code === 'Space' || e.code.startsWith('Arrow'))) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    document.addEventListener('mousemove', (e) => {
      if (!this.locked || this._synthetic()) return;
      this.mouseDX += e.movementX;
      this.mouseDY += e.movementY;
    });
    document.addEventListener('mousedown', (e) => {
      if (this._synthetic()) return;
      if (this.locked && e.button === 0) { this.leftClicked = true; this.leftDown = true; }
      if (this.locked && e.button === 2) { this.rightDown = true; this.rightPressed = true; }
    });
    document.addEventListener('mouseup', (e) => {
      if (e.button === 0 && this.leftDown) { this.leftDown = false; this.leftReleased = true; }
      if (e.button === 2 && this.rightDown) { this.rightDown = false; this.rightReleased = true; }
    });
    // Right mouse draws runes (spells.js).
    document.addEventListener('contextmenu', (e) => e.preventDefault());

    // Safari (and sandboxed iframes) may refuse pointer lock with only this event, no rejected
    // promise: fall back to plain mouse-look so clicks still reach the game.
    document.addEventListener('pointerlockerror', () => { if (this._wantLock) this._fallbackLock(); });
    document.addEventListener('pointerlockchange', () => {
      this._wantLock = false;
      this.locked = document.pointerLockElement === this.canvas;
      if (!this.locked) { this.keys.clear(); this.rightDown = false; this.leftDown = false; }
      // A release the game asked for (opening a window) is told apart from the player pressing Esc:
      // if the window closed again before the browser confirmed the release, the game re-captures.
      const self = !this.locked && this._selfUnlock;
      this._selfUnlock = false;
      if (this.onLockChange) this.onLockChange(this.locked, self);
    });
  }

  noteTouch() { this._touchAt = performance.now(); }
  _synthetic() { return this.touch && performance.now() - this._touchAt < 900; }

  _fallbackLock() {
    this._wantLock = false;
    if (this.locked) return;
    this.fallback = true;
    this.locked = true;
    if (this.onLockChange) this.onLockChange(true);
  }

  lock() {
    // Some embedded pages refuse pointer lock: fall back to plain mouse-look
    // (movementX/Y still arrive) rather than leaving the player stuck on pause.
    const fallback = () => this._fallbackLock();
    if (this.touch) { fallback(); return; } // phones: no pointer to lock
    this._wantLock = true;
    try {
      const p = this.canvas.requestPointerLock();
      if (p && p.catch) p.catch(fallback);
    } catch { fallback(); }
  }

  unlock() {
    if (this.fallback && this.locked) { this.locked = false; if (this.onLockChange) this.onLockChange(false); return; }
    if (document.pointerLockElement) { this._selfUnlock = true; document.exitPointerLock(); }
  }

  down(code) { return this.keys.has(code); }
  wasPressed(code) { return this.pressed.has(code); }

  /** Call at the end of every frame. */
  endFrame() {
    this.pressed.clear();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.leftClicked = false;
    this.leftReleased = false;
    this.rightPressed = false;
    this.rightReleased = false;
  }
}
