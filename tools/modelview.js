// Dev-only turntable for procedural models: http://localhost:5173/tools/modelview.html?set=people
import * as THREE from 'three';
import { buildFigure, triangleCount } from '../src/figure.js';
import { buildBeetle } from '../src/enemies/skitterers.js';
import { makeSword, makePick, makeShield, barrel, crate, potionShelf } from '../src/items/ItemMeshFactory.js';

const set = new URLSearchParams(location.search).get('set') || 'people';
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1d1813);
const cam = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, 0.05, 100);
scene.add(new THREE.HemisphereLight(0xbfd0e0, 0x2a2018, 0.9));
const key = new THREE.DirectionalLight(0xffe0c0, 2.4); key.position.set(3, 5, 4); key.castShadow = true; scene.add(key);
const rim = new THREE.DirectionalLight(0x80a0ff, 1.2); rim.position.set(-4, 3, -4); scene.add(rim);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: 0x3a3028, roughness: 1 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

const items = [];
const add = (obj, x) => { obj.position.x = x; obj.traverse((o) => { if (o.isMesh) o.castShadow = true; }); scene.add(obj); items.push(obj); };
const tris = [];
const fig = (o, x) => { const f = buildFigure(o); tris.push(`${o.kit || 'default'}:${triangleCount(f.root)}`); add(f.root, x); return f; };
if (set === 'people') {
  fig({ kit: 'miner' }, -4.2);
  fig({ kit: 'smelter', skin: 0xb98a6c, shirt: 0x5d5a52, trousers: 0x3a3631, beard: false, cap: false, female: true, hair: 0x2a1b14, bulk: 0.9, height: 0.97 }, -2.8);
  fig({ kit: 'watchCaptain', skin: 0xa77860, shirt: 0x2c3442, trousers: 0x2a2a2c, beard: true, cap: false }, -1.4);
  fig({ kit: 'watch', shirt: 0x3a3e46, trousers: 0x2a2b30, beard: false, cap: false, bulk: 1.1 }, 0);
  fig({ kit: 'merchant', shirt: 0x5a4632, vest: 0x3a2a1c, cap: false, beard: false, hair: 0x6a6056, female: true }, 1.4);
  fig({ kit: 'alchemist', shirt: 0x34404e, cap: false, beard: false, hair: 0x2a1a12, female: true, bulk: 0.9 }, 2.8);
  fig({ kit: 'husk', skin: 0x8f9089, shirt: 0x34302a, trousers: 0x2a2722, hair: 0x3a3a36, beard: true, cap: false, eyes: 0x9ff0ff }, 4.2);
  cam.position.set(0, 1.2, 10.5); cam.lookAt(0, 0.95, 0);
} else if (set === 'close') {
  key.intensity = 3.5;
  fig({ kit: 'miner' }, -1.3);
  fig({ kit: 'watchCaptain', skin: 0xa77860, shirt: 0x2c3442, trousers: 0x2a2a2c, beard: true, cap: false }, 0);
  fig({ kit: 'alchemist', shirt: 0x34404e, cap: false, beard: false, hair: 0x2a1a12, female: true, bulk: 0.9 }, 1.3);
  cam.position.set(0, 1.3, 4.2); cam.lookAt(0, 1.0, 0);
} else if (set === 'warden') {
  const w = fig({ kit: 'warden', skin: 0x6a6a64, shirt: 0x2a2a30, trousers: 0x22222a, beard: false, cap: false, bulk: 1.25, eyes: 0x9fd8ff }, 0);
  w.root.scale.setScalar(1.6);
  cam.position.set(0, 1.9, 6); cam.lookAt(0, 1.5, 0);
} else if (set === 'faces') {
  fig({ kit: 'miner' }, -0.5);
  fig({ kit: 'smelter', skin: 0xc89a7a, beard: false, cap: false, hair: 0x2a1a12, bulk: 0.9, female: true }, 0.5);
  cam.position.set(0, 1.62, 1.6); cam.lookAt(0, 1.58, 0);
} else if (set === 'items') {
  key.intensity = 3.2;
  ['shortblade', 'saber', 'longsword'].forEach((t, i) => { const sw = makeSword(t); sw.scale.setScalar(1.6); sw.position.y = 0.9; add(sw, -1.5 + i * 0.45); });
  const pk = makePick(); pk.scale.setScalar(1.3); pk.rotation.z = Math.PI / 2; pk.position.y = 0.6; add(pk, -0.05);
  const sh = makeShield(); sh.position.y = 0.7; sh.rotation.y = 0.35; add(sh, 0.75);
  const b = barrel(); add(b, 1.55); b.position.z = -0.4;
  const c = crate(0.55); add(c, 2.2); c.position.z = 0.2;
  cam.position.set(0.3, 1.1, 3.6); cam.lookAt(0.3, 0.7, 0);
} else if (set === 'sword') {
  key.intensity = 3.5;
  const sw = makeSword('longsword'); sw.rotation.z = -Math.PI / 2; sw.rotation.x = 0.5; sw.position.y = 1; add(sw, 0);
  cam.position.set(0.05, 1.15, 0.75); cam.lookAt(0.05, 1.0, 0);
} else if (set === 'beetle') {
  const b = buildBeetle(); b.root.scale.setScalar(3); add(b.root, -1);
  const c = buildBeetle(); c.root.scale.setScalar(3); c.root.rotation.y = Math.PI / 2; add(c.root, 1);
  cam.position.set(0, 1.4, 3.6); cam.lookAt(0, 0.4, 0);
}
let t = 0;
const spin = new URLSearchParams(location.search).get('spin');
function loop() {
  t += 0.016;
  if (spin) for (const o of items) o.rotation.y = t * 0.6;
  renderer.render(scene, cam);
  requestAnimationFrame(loop);
}
loop();
window.__ready = true;
window.__tris = tris;
window.__breakdown = (i) => { const out = []; items[i].traverse((m) => { if (m.isMesh) { const g = m.geometry; let t = (g.index ? g.index.count : g.attributes.position.count) / 3; if (m.isInstancedMesh) t *= m.count; out.push([m.parent && m.parent.parent ? (m.parent.name || m.parent.type) : '', g.type, Math.round(t)]); } }); return out.sort((a, b) => b[2] - a[2]).slice(0, 14); };
document.getElementById('l').textContent += '  ·  tris: ' + tris.join('  ');
