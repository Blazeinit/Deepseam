// Deepseam — wall-mounted props, built to the WallSnapper convention: the mounting plate's
// back sits at local z = 0 and the prop faces local +Z (out of the wall). Place them with
// mountOnWall(), which snaps them flush and then lights them.
//
//   makeSconce({ lit })   hammered-iron backplate, arm, cup and a pitch torch (lit or burnt out)
//   makeWallLamp()        a caged oil lamp on a bracket (the stairwell's guttering lamp)
//   makePlaque(lines)     a riveted brass plaque with stamped text
//
// procedural-3d-models: compound parts (Lathe cup, bevelled plate, rivets), metal trim against
// matte wood, small emissive focal points. Lights go through the shared pool.

import * as THREE from 'three';
import { G } from './game.js';
import { textureLibrary } from './ProceduralTextures.js';
import { snapToWall, wallMeshes } from './WallSnapper.js';
import { registerLight, flicker } from './lighting.js';
import { glowTexture } from './world.js';

const _p = new THREE.Vector3();
let flameTex = null;

function plate(w, h, mat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.02), mat);
  m.position.z = 0.01; // back face on the wall (z = 0)
  return m;
}

function rivets(group, w, h, mat) {
  const geo = new THREE.SphereGeometry(0.009, 6, 4);
  for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const r = new THREE.Mesh(geo, mat);
    r.position.set(x * (w / 2 - 0.02), y * (h / 2 - 0.02), 0.021);
    group.add(r);
  }
}

/** Torch sconce. `lit` adds a flame and (after mounting) a pooled flickering light. */
export function makeSconce({ lit = true } = {}) {
  const L = textureLibrary();
  const g = new THREE.Group();
  g.name = 'sconce';
  g.add(plate(0.12, 0.26, L.iron));
  rivets(g, 0.12, 0.26, L.rustIron);
  // Arm: out from the plate and up.
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 6), L.iron);
  arm.rotation.x = Math.PI / 2 - 0.5;
  arm.position.set(0, -0.04, 0.1);
  g.add(arm);
  // Cup: a lathed iron cup with a flared lip.
  const pts = [[0.012, 0], [0.03, 0.01], [0.034, 0.05], [0.042, 0.075], [0.038, 0.078]].map(([x, y]) => new THREE.Vector2(x, y));
  const cup = new THREE.Mesh(new THREE.LatheGeometry(pts, 12), L.iron);
  cup.position.set(0, 0.0, 0.19);
  g.add(cup);
  // The torch: a stick, tilted a little off the wall, wrapped head charred or burning.
  const torch = new THREE.Group();
  torch.position.set(0, 0.03, 0.19);
  torch.rotation.x = 0.18;
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.36, 7), L.timber);
  stick.position.y = 0.16;
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.024, 0.08, 8),
    new THREE.MeshStandardMaterial({ color: lit ? 0x2a1a10 : 0x141010, roughness: 1, emissive: lit ? 0x6a2400 : 0x000000, emissiveIntensity: lit ? 0.8 : 0 }));
  head.position.y = 0.36;
  torch.add(stick, head);
  g.add(torch);
  g.userData.flameLocal = new THREE.Vector3(0, 0.47, 0.27);
  g.userData.lit = lit;
  if (!lit) g.userData.interact = { kind: 'inspect', label: 'Inspect sconce', text: 'A burnt-out torch in an iron sconce. The watch let these go dark to save pitch.' };
  return g;
}

/** A caged oil lamp on a short wall bracket. */
export function makeWallLamp() {
  const L = textureLibrary();
  const g = new THREE.Group();
  g.name = 'wall-lamp';
  g.add(plate(0.1, 0.18, L.iron));
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.16), L.iron);
  arm.position.set(0, 0.05, 0.09);
  g.add(arm);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffd090, emissive: 0xff9a40, emissiveIntensity: 1.8 }));
  glass.position.set(0, -0.03, 0.17);
  g.add(glass);
  for (let i = 0; i < 4; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.16, 0.006), L.iron);
    const a = (i / 4) * Math.PI * 2;
    bar.position.set(Math.cos(a) * 0.072, -0.03, 0.17 + Math.sin(a) * 0.072);
    g.add(bar);
  }
  g.userData.flameLocal = new THREE.Vector3(0, -0.03, 0.4);
  g.userData.lit = true;
  return g;
}

/** A riveted brass plaque with stamped lines of text. */
export function makePlaque(lines, { w = 0.46, h = 0.22, label = 'Read the plaque', text = '' } = {}) {
  const L = textureLibrary();
  const c = document.createElement('canvas');
  c.width = 512; c.height = Math.round(512 * (h / w));
  const x = c.getContext('2d');
  const grd = x.createLinearGradient(0, 0, 0, c.height);
  grd.addColorStop(0, '#c9a35c'); grd.addColorStop(1, '#8a6a34');
  x.fillStyle = grd; x.fillRect(0, 0, c.width, c.height);
  x.strokeStyle = '#5a4020'; x.lineWidth = 8; x.strokeRect(10, 10, c.width - 20, c.height - 20);
  x.fillStyle = '#3a2810'; x.textAlign = 'center'; x.textBaseline = 'middle';
  lines.forEach((ln, i) => {
    x.font = `bold ${i === 0 ? 46 : 32}px Georgia, serif`;
    x.fillText(ln, c.width / 2, (c.height / (lines.length + 1)) * (i + 1));
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group();
  g.name = 'plaque';
  const face = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.012), [L.brassHammered, L.brassHammered, L.brassHammered, L.brassHammered,
    new THREE.MeshStandardMaterial({ map: tex, metalness: 0.75, roughness: 0.42 }), L.brassHammered]);
  face.position.z = 0.006;
  g.add(face);
  rivets(g, w, h, L.iron);
  g.userData.interact = { kind: 'inspect', label, text: text || lines.join(' · ') };
  return g;
}

/**
 * Snap `prop` onto the nearest wall in `dir` from `pos`, add it to the world, and, if it
 * carries a flame, light it (flame sprite + a pooled flickering point light).
 */
export function mountOnWall(prop, pos, dir, { inset = 0.004, light = 2.4, range = 7, color = 0xffa050 } = {}) {
  const w = G.world;
  if (!snapToWall(prop, pos, dir, wallMeshes(w.group), inset)) {
    prop.position.copy(pos);
    console.warn('[wall] no wall found for', prop.name, pos);
  }
  w.add(prop);
  prop.updateMatrixWorld(true);
  const fl = prop.userData.flameLocal;
  if (!fl || !prop.userData.lit) return prop;
  if (!flameTex) flameTex = glowTexture([[0, 'rgba(255,240,200,1)'], [0.3, 'rgba(255,150,50,0.7)'], [1, 'rgba(0,0,0,0)']]);
  const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  flame.userData.noRay = true;
  flame.scale.set(0.16, 0.26, 1);
  prop.add(flame);
  flame.position.copy(fl).add(_p.set(0, -0.05, -0.08));
  const lamp = new THREE.PointLight(color, light, range, 1.8);
  prop.localToWorld(lamp.position.copy(fl));
  registerLight(lamp, 0.6);
  G.lightAnchors.push({ pos: lamp.position.clone(), lit: () => true });
  const seed = Math.random() * 10;
  G.updaters.push(() => {
    const t = performance.now() / 1000;
    const f = flicker(t * 1.2, seed, 0.25);
    lamp.intensity = light * f;
    flame.scale.set(0.15 * (0.9 + 0.1 * f), 0.24 * (0.85 + 0.2 * f), 1);
  });
  return prop;
}
