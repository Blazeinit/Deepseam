// Deepseam — a live 3D model of you: the character creator's mirror and the Pack paper doll.
//
// One small WebGL renderer of its own (its own canvas), so the main scene, its composer and
// its light pool are untouched. The canvas moves between hosts (creator, inventory doll);
// it renders only while it is in the document, at the host's size. Drag to turn the figure;
// left alone it turns slowly. focus('face') frames the head for the look editor.
//
// The figure is rebuilt only when the look or the equipment changes (a JSON key compare);
// geometry is disposed, materials are MaterialLibrary-cached and shared, so they stay.

import * as THREE from 'three';
import { buildCharacter } from '../characters/CharacterBuilder.js';
import { lookOptions, defaultLook } from '../characters/playerLook.js';
import { makeSword } from '../swords.js';
import { buildModel } from '../models.js';
import { ITEMS } from '../data/items.js';

const SWORDS = new Set(['shortblade', 'saber', 'longsword']);
const _target = new THREE.Vector3();
const _q = new THREE.Quaternion(), _qh = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0), _dir = new THREE.Vector3();

/** Hold `obj` (long axis +Y, grip at its origin) in `hand` so it points along figure-space `dir`. */
function holdAlong(hand, obj, dir, twist = 0) {
  hand.updateWorldMatrix(true, false);
  hand.getWorldQuaternion(_qh);
  _q.setFromUnitVectors(_up, _dir.copy(dir).normalize());
  if (twist) _q.multiply(new THREE.Quaternion().setFromAxisAngle(_up, twist));
  obj.quaternion.copy(_qh.invert().multiply(_q));
  hand.add(obj);
}

export class CharacterPreview {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'char-preview';
    this.renderer = null;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(26, 1, 0.05, 20);
    this.fig = null;
    this.key = '';
    this.yaw = 0.5;
    this.autoSpin = true;
    this.idleT = 0;
    this.t = 0;
    this.framing = 'body';
    this.camY = 0.98; this.camD = 4.2; this.lookY = 0.92;
    this.running = false;
    this._last = 0;

    // Lights: a warm torch key from the front-left, a cold glowcap rim from behind, low fill.
    const key = new THREE.PointLight(0xffb060, 9, 10, 1.6); key.position.set(-1.1, 1.9, 1.6);
    const rim = new THREE.DirectionalLight(0x6fe0d0, 1.6); rim.position.set(1.5, 2.2, -2.5);
    const fill = new THREE.HemisphereLight(0x8a7a6a, 0x1a1410, 1.0);
    const front = new THREE.DirectionalLight(0xffe2c0, 1.5); front.position.set(0.9, 1.9, 2.6);
    this.scene.add(key, rim, fill, front);
    // A soft pool of light on the floor so the figure stands on something.
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,190,120,0.22)'); grd.addColorStop(0.5, 'rgba(120,80,40,0.12)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = 0.002;
    this.scene.add(floor);
    this.holder = new THREE.Group();
    this.scene.add(this.holder);
    // Torch flame (only when you carry it lit).
    this.flameLight = new THREE.PointLight(0xff9a40, 0, 3, 1.5);
    this.scene.add(this.flameLight);

    // Drag to turn.
    let dragging = false, lx = 0;
    this.canvas.addEventListener('pointerdown', (e) => { dragging = true; lx = e.clientX; this.autoSpin = false; this.idleT = 0; try { this.canvas.setPointerCapture(e.pointerId); } catch { /* */ } e.preventDefault(); });
    this.canvas.addEventListener('pointermove', (e) => { if (!dragging) return; this.yaw += (e.clientX - lx) * 0.012; lx = e.clientX; });
    const end = () => { dragging = false; };
    this.canvas.addEventListener('pointerup', end);
    this.canvas.addEventListener('pointercancel', end);
    this.canvas.style.touchAction = 'none';
  }

  _ensureRenderer() {
    if (this.renderer) return;
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
  }

  /** Put the canvas inside `host` (it fills it) and start rendering. */
  mount(host) {
    this._ensureRenderer();
    if (this.canvas.parentNode !== host) host.appendChild(this.canvas);
    if (!this.running) { this.running = true; this._last = performance.now(); requestAnimationFrame((t) => this._frame(t)); }
  }

  /** Show this look wearing this equipment ({ weapon, hands, body }), torch lit or not. */
  set(look, equipped = {}, torch = 'unlit') {
    const key = JSON.stringify([look, equipped.weapon, equipped.hands, equipped.body, torch]);
    if (key === this.key) return;
    this.key = key;
    this._rebuild(look || defaultLook(), equipped, torch);
  }

  focus(which) { this.framing = which; }

  _rebuild(look, eq, torch) {
    if (this.fig) {
      this.holder.remove(this.fig.root);
      this.fig.root.traverse((o) => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
    }
    const fig = buildCharacter(lookOptions(look, eq));
    this.fig = fig;
    this.height = (look.height || 1);
    // Relaxed stance: arms a little out, weapon hand low and forward.
    const [right, left] = fig.arms; // arms[0] sits at -X: the figure's right (it faces +Z)
    right.shoulder.rotation.set(-0.12, 0, -0.1);
    right.elbow.rotation.x = -0.5;
    left.shoulder.rotation.set(-0.05, 0, 0.1);
    left.elbow.rotation.x = -0.2;
    fig.root.updateMatrixWorld(true);
    const def = eq.weapon && ITEMS[eq.weapon];
    if (def) {
      let w;
      if (SWORDS.has(def.model)) w = makeSword(def.model);
      else {
        // Props lie along +X: stand them up, grip end at the origin.
        w = new THREE.Group();
        const m = buildModel(def.model); m.rotation.z = Math.PI / 2; m.position.y = 0.3; w.add(m);
      }
      w.position.set(0, -0.085, 0.015);
      holdAlong(right.hand, w, new THREE.Vector3(0.05, -0.55, 1), Math.PI / 2); // low guard: point forward-down, edge vertical
    }
    this.flameLight.intensity = 0;
    if (torch !== 'none') {
      // The torch: held up in the left hand, forearm forward.
      left.shoulder.rotation.set(-0.3, 0, 0.04);
      left.elbow.rotation.x = -1.2;
      fig.root.updateMatrixWorld(true);
      const t = new THREE.Group();
      const wood = new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.85 });
      const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.46, 8), wood); stick.position.y = 0.08;
      const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.024, 0.09, 10), new THREE.MeshStandardMaterial({ color: torch === 'lit' ? 0x3a2414 : 0x2a1c12, roughness: 0.9 })); wrap.position.y = 0.33;
      t.add(stick, wrap);
      if (torch === 'lit') {
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.14, 10), new THREE.MeshBasicMaterial({ color: 0xffb04a, transparent: true, opacity: 0.9 }));
        flame.position.y = 0.44; t.add(flame); this.flame = flame;
        this.flameLight.intensity = 2.2;
      } else this.flame = null;
      t.position.set(0, -0.08, 0.01);
      holdAlong(left.hand, t, new THREE.Vector3(0.08, 1, 0.25));
      this.torchObj = t;
    } else { this.torchObj = null; this.flame = null; }
    fig.root.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; } });
    this.holder.add(fig.root);
  }

  _frame(now) {
    if (!this.canvas.isConnected) { this.running = false; return; }
    requestAnimationFrame((t) => this._frame(t));
    const dt = Math.min(0.05, (now - this._last) / 1000);
    this._last = now;
    this.t += dt;
    const host = this.canvas.parentNode;
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (this._w !== w || this._h !== h || this._dpr !== dpr) {
      this._w = w; this._h = h; this._dpr = dpr;
      this.renderer.setPixelRatio(dpr);
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
    // Turn: drag, or a slow spin after a few seconds alone.
    if (!this.autoSpin) { this.idleT += dt; if (this.idleT > 4) this.autoSpin = true; }
    if (this.autoSpin) this.yaw += dt * 0.35;
    this.holder.rotation.y = this.yaw;
    // Breathing and a little weight shift.
    if (this.fig) {
      const b = Math.sin(this.t * 1.7);
      this.fig.chest.rotation.x = b * 0.018;
      this.fig.spine.rotation.z = Math.sin(this.t * 0.45) * 0.015;
      this.fig.head.rotation.y = Math.sin(this.t * 0.3) * 0.12;
      if (this.flame) {
        this.flame.scale.set(1, 0.85 + Math.sin(this.t * 13) * 0.12 + Math.sin(this.t * 7.3) * 0.08, 1);
        this.flame.getWorldPosition(this.flameLight.position);
        this.flameLight.intensity = 2.0 + Math.sin(this.t * 11) * 0.3;
      }
    }
    // Framing: whole body, or the face for the look editor. Narrow hosts pull back.
    const H = this.height || 1;
    const aspect = w / h;
    const face = this.framing === 'face';
    const tY = face ? 1.6 * H : 0.9 * H, tD = face ? (this._fixD || 0.95) : Math.max(4.0, 4.0 * (0.55 / Math.min(0.55, aspect))) * H;
    const k = Math.min(1, dt * 5);
    this.lookY += (tY - this.lookY) * k;
    this.camD += (tD - this.camD) * k;
    this.camera.position.set(0, this.lookY + (face ? 0.02 : 0.12), this.camD);
    _target.set(0, this.lookY, 0);
    this.camera.lookAt(_target);
    this.renderer.render(this.scene, this.camera);
  }
}
