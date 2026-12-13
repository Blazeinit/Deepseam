// Deepseam — rune recognizer. Deterministic geometry, no learning:
//
//   line     : open stroke whose sideways wobble is < 16% of its length
//   triangle : closed stroke with three sharp corners
//   circle   : closed stroke with no sharp corners and an even radius
//
// Points are screen-space {x, y}. Returns { rune: 'spark'|'shove'|'unbind'|null,
// shape, reason, dir } where dir is the line's direction for push/pull.

const N = 64;

function pathLength(pts) {
  let d = 0;
  for (let i = 1; i < pts.length; i++) d += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  return d;
}

/** Resample to n evenly spaced points along the stroke. */
export function resample(pts, n = N) {
  const total = pathLength(pts);
  const step = total / (n - 1);
  const out = [{ x: pts[0].x, y: pts[0].y }];
  let acc = 0;
  const src = pts.map((p) => ({ x: p.x, y: p.y }));
  for (let i = 1; i < src.length; i++) {
    const a = src[i - 1], b = src[i];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    if (acc + d >= step && d > 0) {
      const t = (step - acc) / d;
      const q = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      out.push(q);
      src.splice(i, 0, q);
      acc = 0;
    } else acc += d;
  }
  while (out.length < n) out.push({ ...src[src.length - 1] });
  return out.slice(0, n);
}

/** Count sharp corners on a closed, resampled stroke (cyclic, with non-max suppression). */
function countCorners(p, k = 4, minAngleDeg = 55) {
  const n = p.length;
  const angles = new Array(n);
  for (let i = 0; i < n; i++) {
    const a = p[(i - k + n) % n], b = p[i], c = p[(i + k) % n];
    const v1x = b.x - a.x, v1y = b.y - a.y, v2x = c.x - b.x, v2y = c.y - b.y;
    const l1 = Math.hypot(v1x, v1y), l2 = Math.hypot(v2x, v2y);
    angles[i] = l1 && l2 ? Math.acos(Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (l1 * l2)))) : 0;
  }
  const min = (minAngleDeg * Math.PI) / 180;
  let corners = 0;
  for (let i = 0; i < n; i++) {
    if (angles[i] < min) continue;
    let isMax = true;
    for (let j = -5; j <= 5; j++) if (j && angles[(i + j + n) % n] > angles[i]) { isMax = false; break; }
    if (isMax) corners++;
  }
  return corners;
}

export function recognize(raw) {
  if (!raw || raw.length < 6) return { rune: null, reason: 'too short' };
  const len = pathLength(raw);
  if (len < 70) return { rune: null, reason: 'too small' };
  const p = resample(raw);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const q of p) { minX = Math.min(minX, q.x); maxX = Math.max(maxX, q.x); minY = Math.min(minY, q.y); maxY = Math.max(maxY, q.y); }
  const size = Math.max(maxX - minX, maxY - minY);
  const first = p[0], last = p[p.length - 1];
  const chord = Math.hypot(last.x - first.x, last.y - first.y);

  // Line: open and straight (max sideways wobble is small relative to its length).
  let maxDev = 0;
  if (chord > 0) {
    const ux = (last.x - first.x) / chord, uy = (last.y - first.y) / chord;
    for (const q of p) maxDev = Math.max(maxDev, Math.abs((q.x - first.x) * uy - (q.y - first.y) * ux));
  }
  if (chord > 60 && maxDev / chord < 0.16) {
    return { rune: 'shove', shape: 'line', dir: { x: (last.x - first.x) / chord, y: (last.y - first.y) / chord } };
  }
  // Everything else must be (roughly) closed.
  if (chord > size * 0.35) return { rune: null, reason: 'open shape' };

  const corners = countCorners(p);
  let cx = 0, cy = 0;
  for (const q of p) { cx += q.x; cy += q.y; }
  cx /= p.length; cy /= p.length;
  const radii = p.map((q) => Math.hypot(q.x - cx, q.y - cy));
  const mean = radii.reduce((a, b) => a + b, 0) / radii.length;
  const cv = Math.sqrt(radii.reduce((a, r) => a + (r - mean) ** 2, 0) / radii.length) / mean;

  if (corners >= 3 && corners <= 4 && cv > 0.12) return { rune: 'spark', shape: 'triangle', corners, cv };
  if (corners <= 1 && cv < 0.24) return { rune: 'unbind', shape: 'circle', corners, cv };
  if (corners === 2 && cv < 0.16) return { rune: 'unbind', shape: 'circle', corners, cv };
  return { rune: null, reason: `unclear (${corners} corners)`, corners, cv };
}

// --- synthetic strokes for tests / the dev console ---------------------------------
export function sampleShape(shape, cx = 400, cy = 300, r = 110) {
  const pts = [];
  if (shape === 'circle') {
    for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2; pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r }); }
  } else if (shape === 'triangle') {
    const v = [0, 1, 2, 0].map((i) => ({ x: cx + Math.cos(-Math.PI / 2 + (i * 2 * Math.PI) / 3) * r, y: cy + Math.sin(-Math.PI / 2 + (i * 2 * Math.PI) / 3) * r }));
    for (let s = 0; s < 3; s++) for (let i = 0; i < 16; i++) { const t = i / 16; pts.push({ x: v[s].x + (v[s + 1].x - v[s].x) * t, y: v[s].y + (v[s + 1].y - v[s].y) * t }); }
    pts.push(v[3]);
  } else if (shape === 'line-up') {
    for (let i = 0; i <= 30; i++) pts.push({ x: cx + i * 0.5, y: cy + r - (i / 30) * 2 * r });
  } else if (shape === 'line-down') {
    for (let i = 0; i <= 30; i++) pts.push({ x: cx, y: cy - r + (i / 30) * 2 * r });
  }
  return pts;
}
