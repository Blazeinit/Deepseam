// Deepseam Character Studio — the 3D stage (glb-character-creator + character-creator skills).
// A stone pedestal with an iron rim that turns with the figure, 3-point lighting (warm key with
// soft shadows, cool rim, hemisphere fill), drag-to-turn, scroll / pinch zoom from full body to
// portrait, and a render loop that updates the active rig. No per-frame allocations.

import * as THREE from 'three';
import { MaterialLibrary as ML } from '../graphics/MaterialLibrary.js';

const _look = new THREE.Vector3();

export class Studio {
  constructor(canvas) {
    this.canvas = canvas;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' }));
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.1;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c0907);
    this.scene.fog = new THREE.Fog(0x0c0907, 6, 14);
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.05, 40);
    this.zoom = 0;          // 0 full body .. 1 portrait
    this.zoomT = 0;
    this.yaw = 0.4; this.yawV = 0;
    this.headY = 1.62;

    // 3-point lighting.
    const key = new THREE.DirectionalLight(0xffc488, 2.6);
    key.position.set(-2.2, 3.4, 2.6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -1.5; key.shadow.camera.right = 1.5; key.shadow.camera.top = 2.4; key.shadow.camera.bottom = -0.4;
    key.shadow.camera.near = 0.5; key.shadow.camera.far = 10;
    key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02;
    const rim = new THREE.DirectionalLight(0x7fd8ff, 1.9);
    rim.position.set(2.4, 2.8, -3);
    const fill = new THREE.HemisphereLight(0x9a8a78, 0x1a120c, 0.9);
    const front = new THREE.DirectionalLight(0xffe6cc, 0.6);
    front.position.set(0.5, 1.6, 4);
    this.scene.add(key, key.target, rim, fill, front);

    // Pedestal: carved stone drum, iron rim with rivets, a worn top. It turns with the figure.
    this.turntable = new THREE.Group();
    this.scene.add(this.turntable);
    const stone = ML.get('stone', { color: 0x6a625a, repeat: [3, 1] });
    const iron = ML.get('steel', { color: 0x4a4440, repeat: [2, 2] });
    const prof = [[0.0, 0], [0.86, 0], [0.9, 0.03], [0.9, 0.16], [0.86, 0.19], [0.8, 0.2], [0.0, 0.2]].map(([x, y]) => new THREE.Vector2(x, y - 0.2));
    const drum = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), stone);
    drum.receiveShadow = true; drum.castShadow = true;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.905, 0.018, 8, 64).rotateX(Math.PI / 2), iron);
    ring.position.y = -0.1;
    const rivets = new THREE.InstancedMesh(new THREE.SphereGeometry(0.012, 6, 4), iron, 24);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; m4.makeTranslation(Math.cos(a) * 0.925, -0.1, Math.sin(a) * 0.925); rivets.setMatrixAt(i, m4); }
    this.turntable.add(drum, ring, rivets);
    // Floor beneath, catching the key light's pool.
    const floor = new THREE.Mesh(new THREE.CircleGeometry(8, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x15100c, roughness: 0.95 }));
    floor.position.y = -0.2; floor.receiveShadow = true;
    this.scene.add(floor);
    this.holder = new THREE.Group();
    this.turntable.add(this.holder);
    this.rig = null;

    this._controls();
    this.clock = new THREE.Clock();
    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  setRig(rig) {
    if (this.rig) { this.holder.remove(this.rig.root); this.rig.dispose && this.rig.dispose(); }
    this.rig = rig;
    if (rig) this.holder.add(rig.root);
  }

  _controls() {
    const c = this.canvas;
    const pts = new Map();
    let pinch0 = 0, zoom0 = 0;
    c.addEventListener('pointerdown', (e) => { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { c.setPointerCapture(e.pointerId); } catch { /* */ } if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); zoom0 = this.zoomT; } });
    c.addEventListener('pointermove', (e) => {
      const p = pts.get(e.pointerId); if (!p) return;
      if (pts.size === 1) { this.yawV = (e.clientX - p.x) * 0.012; this.yaw += this.yawV; }
      p.x = e.clientX; p.y = e.clientY;
      if (pts.size === 2) { const [a, b] = [...pts.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); this.zoomT = THREE.MathUtils.clamp(zoom0 + (d - pinch0) / 250, 0, 1); }
    });
    const up = (e) => pts.delete(e.pointerId);
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', (e) => { e.preventDefault(); this.zoomT = THREE.MathUtils.clamp(this.zoomT - e.deltaY * 0.0015, 0, 1); }, { passive: false });
    c.style.touchAction = 'none';
  }

  _loop() {
    requestAnimationFrame(this._loop);
    const dt = Math.min(0.05, this.clock.getDelta());
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    if (this._w !== w || this._h !== h) {
      this._w = w; this._h = h;
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
    // Turntable: momentum after a flick, a slow drift when idle.
    this.yawV *= Math.pow(0.04, dt);
    this.yaw += this.yawV * 0.2 + dt * 0.08;
    this.turntable.rotation.y = this.yaw;
    if (this.rig) this.rig.update(dt);
    // Camera: full body (fits the figure for the aspect) <-> portrait.
    this.zoom += (this.zoomT - this.zoom) * Math.min(1, dt * 6);
    const z = this.zoom * this.zoom * (3 - 2 * this.zoom);
    const aspect = w / h;
    const fullD = Math.max(5.6, 5.6 * 0.75 / Math.min(0.75, aspect));
    const hb = this.rig && this.rig.person && this.rig.person.bones.get('Head');
    const headY = hb ? hb.getWorldPosition(_look).y + 0.08 : this.headY * (this.rig && this.rig.body ? this.rig.body.height : 1);
    const dist = fullD + (1.75 - fullD) * z;
    // Full body sits high in the frame, clear of the action bar and Confirm button below it.
    const lookY = 0.62 + (headY - 0.62) * z;
    this.camera.position.set(0, lookY + 0.35 * (1 - z) + 0.03, dist);
    _look.set(0, lookY, 0);
    this.camera.lookAt(_look);
    this.renderer.render(this.scene, this.camera);
  }
}
