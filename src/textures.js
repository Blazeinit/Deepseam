// Deepseam — procedural canvas textures (no image files). Tileable value-noise
// stone and timber give surfaces grit under the warm torchlight.

import * as THREE from 'three';

function makeNoise(seed) {
  // Integer hash of a lattice point -> [0,1). Periodic so textures tile.
  const lat = (ix, iy, period) => {
    ix = ((ix % period) + period) % period; iy = ((iy % period) + period) % period;
    let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(period + seed, 2246822519);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  return (x, y, period) => {
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const fx = x - x0, fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = lat(x0, y0, period), b = lat(x0 + 1, y0, period);
    const c = lat(x0, y0 + 1, period), d = lat(x0 + 1, y0 + 1, period);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  };
}

function fbm(noise, u, v, octaves, base) {
  let sum = 0, amp = 0.5, freq = base;
  for (let o = 0; o < octaves; o++) {
    sum += amp * noise(u * freq, v * freq, freq);
    amp *= 0.5; freq *= 2;
  }
  return sum;
}

function canvasTexture(size, paint, { color = true } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  paint(img.data, size);
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  if (color) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Rough cave stone. Returns { map, bump }. `tint` = [r,g,b] 0-255. */
export function stoneTextures(seed = 1, tint = [112, 100, 88]) {
  const noise = makeNoise(seed);
  const size = 256;
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      const n = fbm(noise, u, v, 5, 4);
      // Ridged layer -> crack-like seams.
      const r = 1 - Math.abs(fbm(noise, u + 0.37, v + 0.11, 3, 3) * 2 - 1);
      const crack = Math.pow(r, 10);
      heights[y * size + x] = n - crack * 0.45;
    }
  }
  const map = canvasTexture(size, (d) => {
    for (let i = 0; i < size * size; i++) {
      const h = heights[i];
      const k = 0.55 + h * 0.75;
      d[i * 4] = Math.min(255, tint[0] * k);
      d[i * 4 + 1] = Math.min(255, tint[1] * k);
      d[i * 4 + 2] = Math.min(255, tint[2] * k);
      d[i * 4 + 3] = 255;
    }
  });
  const bump = canvasTexture(size, (d) => {
    for (let i = 0; i < size * size; i++) {
      const g = Math.max(0, Math.min(255, heights[i] * 255));
      d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = g;
      d[i * 4 + 3] = 255;
    }
  }, { color: false });
  return { map, bump };
}

/** Weathered planks running along U. */
export function woodTexture(seed = 3, tint = [140, 104, 66]) {
  const noise = makeNoise(seed);
  const size = 256;
  return canvasTexture(size, (d) => {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = x / size, v = y / size;
        const plank = Math.floor(v * 4);
        const seam = (v * 4) % 1 < 0.04 ? 0.45 : 1;
        const grain = 0.75 + 0.25 * Math.sin((v * 60 + fbm(noise, u, v + plank, 4, 2) * 8) * 2);
        const blotch = 0.8 + 0.35 * fbm(noise, u + plank * 0.3, v, 4, 6);
        const k = grain * blotch * seam * (0.85 + (plank % 2) * 0.12);
        const i = (y * size + x) * 4;
        d[i] = Math.min(255, tint[0] * k);
        d[i + 1] = Math.min(255, tint[1] * k);
        d[i + 2] = Math.min(255, tint[2] * k);
        d[i + 3] = 255;
      }
    }
  });
}

/**
 * Rescale a BoxGeometry's UVs so a texture tiles at `metresPerTile` instead of
 * stretching across each face.
 */
export function worldScaleBoxUVs(geo, w, h, d, metresPerTile = 2) {
  const uv = geo.attributes.uv;
  // BoxGeometry face order: +x, -x, +y, -y, +z, -z (4 verts each).
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, uv.getX(i) * dims[f][0] / metresPerTile, uv.getY(i) * dims[f][1] / metresPerTile);
    }
  }
  uv.needsUpdate = true;
  return geo;
}
