// Deepseam — 3D item inspection (3d-item-inspection skill).
//
// A studio overlay drawn after the world: warm key + cool rim light in an isolated scene,
// the item auto-framed to 0.85 m. Drag to orbit (yaw free, pitch ±90°), wheel to zoom
// 0.75–2.8 m. Items with a `clue` in items.js hide a marking on their back face: turn the
// back toward you and lean in, and it is logged to the journal.
//
// Opened with [F] on a world item, or right-click in the inventory. The game enters mode
// 'inspect' (simulation paused, pointer released). Esc / E / click outside the item closes.

import * as THREE from 'three';

const TAU = Math.PI * 2;

export class ItemInspector {
  constructor(renderer) {
    this.renderer = renderer;
    this.active = false;
    this.isDragging = false;
    this.prevMouse = { x: 0, y: 0 };
    this.zoomDist = 1.6;
    this.onClueDiscovered = null;
    this.onClose = null;
    this._box = new THREE.Box3();
    this._v = new THREE.Vector3();
    this._c = new THREE.Vector3();

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.05, 20);
    this.camera.position.set(0, 0, this.zoomDist);
    const key = new THREE.PointLight(0xffdca8, 9, 10, 1.4);
    key.position.set(1.5, 1.8, 2.0);
    const rim = new THREE.PointLight(0x6688cc, 5, 10, 1.4);
    rim.position.set(-1.8, -1.0, -1.5);
    this.scene.add(key, rim, new THREE.HemisphereLight(0xfff0dd, 0x2a1d14, 0.9));
    this.pivot = new THREE.Group();
    this.scene.add(this.pivot);

    window.addEventListener('resize', () => { this.camera.aspect = window.innerWidth / window.innerHeight; this.camera.updateProjectionMatrix(); });
    this._createOverlay();
    this._bindEvents();
  }

  _createOverlay() {
    const o = document.createElement('div');
    o.id = 'inspector';
    o.className = 'hidden';
    o.innerHTML = `
      <div class="insp-title"><span class="insp-kind"></span><h2></h2></div>
      <div class="insp-foot"><div class="insp-desc plate"></div>
        <div class="insp-hint"><kbd>Drag</kbd> turn it over · <kbd>Wheel</kbd> lean closer · <kbd>Esc</kbd> <kbd>E</kbd> put it down</div></div>`;
    document.body.appendChild(o);
    this.overlay = o;
    this.titleEl = o.querySelector('h2');
    this.kindEl = o.querySelector('.insp-kind');
    this.descEl = o.querySelector('.insp-desc');
  }

  /** Clone `sourceMesh` into the studio. meta: { name, kind, description, hiddenClue, clueFound }. */
  open(sourceMesh, meta = {}, onClueDiscovered = null) {
    while (this.pivot.children.length) this.pivot.remove(this.pivot.children[0]);
    const clone = sourceMesh.clone(true);
    clone.position.set(0, 0, 0);
    clone.rotation.set(0, 0, 0);
    clone.scale.set(1, 1, 1);
    clone.traverse((m) => {
      if (!m.isMesh) return;
      if (m.userData && m.userData.hitbox) m.visible = false;        // invisible pickup boxes
      m.castShadow = false;
    });
    clone.updateMatrixWorld(true);
    this._box.makeEmpty();
    clone.traverse((m) => { if (m.isMesh && m.visible && m.geometry) { m.geometry.computeBoundingBox(); this._box.expandByObject(m); } });
    const size = this._box.getSize(this._v);
    const center = this._box.getCenter(this._c);
    const s = 0.85 / (Math.max(size.x, size.y, size.z) || 1);
    clone.scale.setScalar(s);
    clone.position.copy(center).multiplyScalar(-s);
    this.pivot.add(clone);
    this.pivot.rotation.set(0.15, -0.4, 0);
    this.zoomDist = 1.6;
    this.camera.position.z = this.zoomDist;

    this.meta = meta;
    this.clueFound = !!meta.clueFound;
    this.onClueDiscovered = onClueDiscovered;
    this.titleEl.textContent = meta.name || 'Unknown object';
    this.kindEl.textContent = meta.kind || '';
    this._setDesc();
    this.overlay.classList.remove('hidden');
    this.active = true;
  }

  _setDesc() {
    const d = this.meta.description || 'You turn it over in your hands.';
    this.descEl.innerHTML = '';
    const p = document.createElement('p');
    p.textContent = d;
    this.descEl.appendChild(p);
    if (this.meta.hiddenClue && this.clueFound) {
      const c = document.createElement('p');
      c.className = 'insp-clue';
      c.textContent = this.meta.hiddenClue;
      this.descEl.appendChild(c);
    } else if (this.meta.hiddenClue) {
      const c = document.createElement('p');
      c.className = 'insp-tease';
      c.textContent = 'Something is scratched on the other side.';
      this.descEl.appendChild(c);
    }
  }

  close() {
    if (!this.active) return;
    this.active = false;
    this.isDragging = false;
    this.overlay.classList.add('hidden');
    while (this.pivot.children.length) this.pivot.remove(this.pivot.children[0]);
    if (this.onClose) this.onClose();
  }

  _bindEvents() {
    window.addEventListener('pointerdown', (e) => {
      if (!this.active || e.button !== 0) return;
      this.isDragging = true;
      this.dragMoved = 0;
      this.prevMouse.x = e.clientX; this.prevMouse.y = e.clientY;
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.active || !this.isDragging) return;
      const dx = e.clientX - this.prevMouse.x, dy = e.clientY - this.prevMouse.y;
      this.prevMouse.x = e.clientX; this.prevMouse.y = e.clientY;
      this.dragMoved += Math.abs(dx) + Math.abs(dy);
      this.pivot.rotation.y += dx * 0.01;
      this.pivot.rotation.x = THREE.MathUtils.clamp(this.pivot.rotation.x + dy * 0.01, -Math.PI / 2, Math.PI / 2);
      this.checkHiddenClue();
    });
    window.addEventListener('pointerup', () => { this.isDragging = false; });
    window.addEventListener('wheel', (e) => {
      if (!this.active) return;
      this.zoomDist = THREE.MathUtils.clamp(this.zoomDist + e.deltaY * 0.001, 0.75, 2.8);
      this.checkHiddenClue();
    }, { passive: true });
  }

  /** The marking shows when the back faces you (yaw ~180°) and you've leaned in. */
  checkHiddenClue() {
    if (!this.meta || !this.meta.hiddenClue || this.clueFound) return;
    const y = ((this.pivot.rotation.y % TAU) + TAU) % TAU;
    if (y > 2.4 && y < 3.9 && this.zoomDist <= 1.25) {
      this.clueFound = true;
      this._setDesc();
      this.descEl.classList.add('found');
      if (this.onClueDiscovered) this.onClueDiscovered(this.meta);
    }
  }

  /** Call after the main composer has drawn the frame. */
  render(dt = 0.016) {
    if (!this.active) return;
    // Ease the zoom; idle items turn slowly so they read as solid objects.
    this.camera.position.z += (this.zoomDist - this.camera.position.z) * Math.min(1, dt * 12);
    if (!this.isDragging && !this.clueFound) this.pivot.rotation.y += dt * 0.12;
    const r = this.renderer;
    const prev = r.autoClear;
    r.autoClear = false;
    r.clearDepth();
    r.render(this.scene, this.camera);
    r.autoClear = prev;
  }
}
