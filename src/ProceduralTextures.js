// Deepseam — procedural canvas materials: dungeon stone brick, aged timber planks,
// hammered dark iron. Colour + bump + roughness from 2D canvases, no image files.
//
// Changes from the original snippet, for this project:
//   * seeded randomness (mulberry32), so a wall looks the same on every load
//   * a cached library (one GPU texture/material per kind), never one per mesh
//   * textures default to RepeatWrapping so world-scale UVs (worldScaleBoxUVs) tile them
//
// Used by: the Foundry hall and hearths and the Guard Post walls (brick), barricades,
// timbers and crates (timber), gates, cages, lintels and sword fittings (hammered iron).

import * as THREE from 'three';

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return { canvas, ctx: canvas.getContext('2d'), size };
}

function toTexture(canvas, repeatX = 1, repeatY = 1, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 1. Dungeon stone brick (colour + bump; mortar reads darker and lower).
export function createStoneBrickMaterial(repeatX = 1, repeatY = 1, { seed = 7, tint = [52, 54, 58] } = {}) {
  const R = rng(seed);
  const { canvas: colC, ctx: col, size } = makeCanvas(512);
  const { canvas: bmpC, ctx: bmp } = makeCanvas(512);
  col.fillStyle = '#1b1d21'; col.fillRect(0, 0, size, size);
  bmp.fillStyle = '#111111'; bmp.fillRect(0, 0, size, size);
  const rows = 8, cols = 4, rowH = size / rows, colW = size / cols, mortar = 5;
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset + mortar * 0.5, y = r * rowH + mortar * 0.5;
      const w = colW - mortar, h = rowH - mortar;
      const shade = Math.floor(R() * 26);
      col.fillStyle = `rgb(${tint[0] + shade}, ${tint[1] + shade + 2}, ${tint[2] + shade + 4})`;
      col.fillRect(x, y, w, h);
      const heightVal = 160 + Math.floor(R() * 75);
      bmp.fillStyle = `rgb(${heightVal}, ${heightVal}, ${heightVal})`;
      bmp.fillRect(x, y, w, h);
      bmp.strokeStyle = '#666666'; bmp.lineWidth = 2;
      bmp.strokeRect(x + 1, y + 1, w - 2, h - 2);
      // An occasional chipped corner.
      if (R() < 0.18) { bmp.fillStyle = '#222'; bmp.beginPath(); bmp.arc(x + (R() < 0.5 ? 0 : w), y + (R() < 0.5 ? 0 : h), 6 + R() * 8, 0, Math.PI * 2); bmp.fill(); }
    }
  }
  // Grit, cracks and damp speckle.
  for (let i = 0; i < 4500; i++) {
    const px = R() * size, py = R() * size;
    col.fillStyle = R() > 0.5 ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.06)';
    col.fillRect(px, py, 2, 2);
    bmp.fillStyle = R() > 0.5 ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.15)';
    bmp.fillRect(px, py, 2, 2);
  }
  // Soot rising up the courses, and a seep stain running down from the mortar.
  const soot = col.createLinearGradient(0, size, 0, 0);
  soot.addColorStop(0, 'rgba(10,8,6,0)'); soot.addColorStop(1, 'rgba(10,8,6,0.35)');
  col.fillStyle = soot; col.fillRect(0, 0, size, size);
  return new THREE.MeshStandardMaterial({
    map: toTexture(colC, repeatX, repeatY, true),
    bumpMap: toTexture(bmpC, repeatX, repeatY, false),
    bumpScale: 4, roughness: 0.88, metalness: 0.05,
  });
}

// 2. Aged timber planks (barricades, crates, floors, doors).
export function createTimberMaterial(repeatX = 1, repeatY = 1, { seed = 11 } = {}) {
  const R = rng(seed);
  const { canvas: colC, ctx: col, size } = makeCanvas(512);
  const { canvas: bmpC, ctx: bmp } = makeCanvas(512);
  col.fillStyle = '#3b2614'; col.fillRect(0, 0, size, size);
  bmp.fillStyle = '#808080'; bmp.fillRect(0, 0, size, size);
  const planks = 6, plankW = size / planks;
  for (let p = 0; p < planks; p++) {
    const x = p * plankW;
    const tone = 48 + Math.floor(R() * 22);
    col.fillStyle = `rgb(${tone + 18}, ${tone}, ${Math.floor(tone * 0.55)})`;
    col.fillRect(x + 2, 0, plankW - 4, size);
    col.fillStyle = '#140c05'; col.fillRect(x, 0, 3, size);
    bmp.fillStyle = '#151515'; bmp.fillRect(x, 0, 4, size);
    for (let g = 0; g < 45; g++) {
      const gx = x + 4 + R() * (plankW - 8);
      col.fillStyle = 'rgba(15, 8, 2, 0.25)'; col.fillRect(gx, 0, 1 + R() * 2, size);
      bmp.fillStyle = 'rgba(40, 40, 40, 0.3)'; bmp.fillRect(gx, 0, 1.5, size);
    }
    // A knot and two nail heads per plank.
    const ky = R() * size;
    col.fillStyle = 'rgba(20,10,3,0.55)'; col.beginPath(); col.ellipse(x + plankW / 2, ky, 6, 11, 0, 0, Math.PI * 2); col.fill();
    for (const ny of [24, size - 24]) { col.fillStyle = '#2a2a2a'; col.beginPath(); col.arc(x + plankW / 2, ny, 4, 0, Math.PI * 2); col.fill(); bmp.fillStyle = '#e0e0e0'; bmp.beginPath(); bmp.arc(x + plankW / 2, ny, 4, 0, Math.PI * 2); bmp.fill(); }
  }
  return new THREE.MeshStandardMaterial({
    map: toTexture(colC, repeatX, repeatY, true),
    bumpMap: toTexture(bmpC, repeatX, repeatY, false),
    bumpScale: 2.5, roughness: 0.82,
  });
}

// 3. Hammered dark iron / rusted steel (weapons fittings, gates, armour).
export function createHammeredMetalMaterial(rustAmount = 0.25, { seed = 23, base = '#2d3138', metalness = 0.82, roughness = 0.38 } = {}) {
  const R = rng(seed);
  const { canvas: colC, ctx: col, size } = makeCanvas(256);
  const { canvas: bmpC, ctx: bmp } = makeCanvas(256);
  col.fillStyle = base; col.fillRect(0, 0, size, size);
  bmp.fillStyle = '#888888'; bmp.fillRect(0, 0, size, size);
  for (let i = 0; i < 400; i++) {
    const cx = R() * size, cy = R() * size, r = 4 + R() * 10;
    bmp.fillStyle = 'rgba(30, 30, 30, 0.22)';
    bmp.beginPath(); bmp.arc(cx, cy, r, 0, Math.PI * 2); bmp.fill();
  }
  const rustCount = Math.floor(rustAmount * 120);
  for (let i = 0; i < rustCount; i++) {
    col.fillStyle = 'rgba(115, 48, 20, 0.28)';
    col.beginPath(); col.arc(R() * size, R() * size, 3 + R() * 12, 0, Math.PI * 2); col.fill();
  }
  return new THREE.MeshStandardMaterial({
    map: toTexture(colC, 1, 1, true),
    bumpMap: toTexture(bmpC, 1, 1, false),
    bumpScale: 1.2, metalness, roughness,
  });
}

// --- shared library: build once, reuse everywhere --------------------------------------------
let lib = null;
export function textureLibrary() {
  if (lib) return lib;
  lib = {
    brick: createStoneBrickMaterial(1, 1, { seed: 7 }),
    brickWarm: createStoneBrickMaterial(1, 1, { seed: 19, tint: [70, 48, 38] }),  // fired hearth brick
    timber: createTimberMaterial(1, 1, { seed: 11 }),
    iron: createHammeredMetalMaterial(0.15, { seed: 23 }),
    rustIron: createHammeredMetalMaterial(0.7, { seed: 29, base: '#3a2c24', metalness: 0.55, roughness: 0.62 }),
    brassHammered: createHammeredMetalMaterial(0.05, { seed: 31, base: '#9a7840', metalness: 0.88, roughness: 0.34 }),
  };
  return lib;
}
