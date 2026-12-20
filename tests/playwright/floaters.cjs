// Floating-object audit: for every placed, static object near each test spot, cast rays out of its
// bounding box along ±X, ±Y, ±Z and measure the gap to the nearest other surface. Anything that
// touches nothing (gap > GAP in every direction) is floating: a sconce off the wall, a crate above
// the floor, a lantern hanging from nothing. Instanced decor (mushrooms, crystals, rocks) is
// checked against the ground below it. Prints a table per area and fails on any floater.
//   node ../floaters.cjs [spots] [gap-metres]
const { chromium } = require('playwright');
const SPOTS = (process.argv[2] || 'cave,foundry,tunnel,guard,cavern,castle,camp,grotto,mine,barrow').split(',');
const GAP = +(process.argv[3] || 0.06);
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage();
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  await page.goto((process.env.DEEPSEAM_URL || 'http://localhost:5173/'));
  await page.waitForFunction(() => window.deepseam && window.deepseam.validate, null, { timeout: 60000 });
  await page.evaluate(() => window.deepseam.play());
  const spots = {
    cave: [-2, 0.1, 5], foundry: [-1, 9, -24], tunnel: [2, 0.1, -8], guard: [3, 18.05, -66], cavern: ['great_cavern', 0], castle: [212, -4, -110],
    camp: [86, null, -50], grotto: ['glowcap_grotto', 1], mine: ['hollowdeep', 2], barrow: ['barrow', 3],
  };
  const all = [];
  for (const name of SPOTS) {
    const s = spots[name]; if (!s) continue;
    const res = await page.evaluate(async ([name, s, GAP]) => {
      const d = window.deepseam, G = d.G;
      let [x, y, z] = s;
      if (typeof x === 'string') {
        const reg = G.deeps.regions.find((r) => r.id === x); const f = reg.field;
        let rs = 12345 + y * 777; const rnd = () => ((rs = (rs * 16807) % 2147483647) / 2147483647);
        for (let k = 0; k < 4000; k++) { const px = f.x0 + rnd() * (f.nx - 1) * f.cell, pz = f.z0 + rnd() * (f.nz - 1) * f.cell; if (f.sdfAt(px, pz) < -2.5) { x = px; z = pz; break; } }
        y = f.floorAt(x, z) + 0.1;
      } else if (y == null) { const reg = G.deeps.regions.find((r) => r.field.contains(x, z)); y = reg ? reg.field.floorAt(x, z) + 0.1 : 0; }
      d.tp(x, y, z, 0, 0); G.deeps.warm(G.player.feet);
      await new Promise((r) => setTimeout(r, 3000));
      const P = G.player.feet;
      return { P: [P.x, P.y, P.z].map((q) => +q.toFixed(1)), room: d.room() };
    }, [name, s, GAP]);
    // Do the heavy work in a second evaluate that imports three from the dev server (same module instance).
    const out = await page.evaluate(async ([GAP]) => {
      const THREE = await import('/node_modules/.vite/deps/three.js');
      const d = window.deepseam, G = d.G, P = G.player.feet, R = 45;
      const cam = G.camera;
      const isDyn = (o) => { for (let p = o; p; p = p.parent) { if (p === cam || p.userData.cullDynamic || (p.name || '').startsWith('character') || p.name === 'npcs' || p.name === 'enemies' || p.name === 'props' || p.name === 'rat') return true; } return false; };
      const env = [];
      G.scene.traverseVisible((o) => { if (o.isMesh && !o.isSkinnedMesh && !isDyn(o) && o.geometry) env.push(o); });
      // Candidates: direct children of the hand-built world and of every loaded region's content
      // (and one level into groups like the castle that hold many separate fixtures).
      const roots = [];
      const world = G.scene.children.find((c) => c.name === 'world'); if (world) roots.push(world);
      for (const r of G.deeps.regions) if (r.content && r.content.visible) roots.push(r.content);
      const cands = [];
      const box = new THREE.Box3(), size = new THREE.Vector3(), c = new THREE.Vector3();
      const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
      const consider = (o, depth) => {
        if (!shown(o) || isDyn(o) || o.isLight || o.isSprite || o.isPoints || o.isLine) return;
        box.setFromObject(o); if (box.isEmpty()) return;
        box.getSize(size); box.getCenter(c);
        if (c.distanceTo(P) > R) return;
        const big = Math.max(size.x, size.y, size.z);
        if (big > 5) { if (depth < 2 && o.children.length) for (const ch of o.children) consider(ch, depth + 1); return; }
        if (big < 0.04) return;
        if (o.isInstancedMesh) return; // handled below
        cands.push({ o, min: box.min.clone(), max: box.max.clone(), c: c.clone(), size: size.clone() });
      };
      for (const r of roots) for (const ch of r.children) consider(ch, 0);
      const ray = new THREE.Raycaster();
      const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map((a) => new THREE.Vector3(...a));
      const inside = (hitObj, root) => { for (let p = hitObj; p; p = p.parent) if (p === root) return true; return false; };
      const floaters = [], unmeasuredObj = [];
      const desc = (o) => {
        let m = o; if (!m.isMesh) m = o.children.find((c) => c.isMesh) || o; // first mesh tells what it is
        const g = m.geometry ? m.geometry.type.replace('Geometry', '') : o.type;
        const mat = m.material && !Array.isArray(m.material) ? m.material : null;
        const col = mat && mat.color ? '#' + mat.color.getHexString() : '';
        return `${g}${o.isGroup ? '(group of ' + o.children.length + ')' : ''} ${col}${mat && mat.map ? ' tex' : ''}${mat && mat.emissive && mat.emissive.getHex() ? ' glow' : ''}`;
      };
      const label = (o) => { const n = []; for (let p = o; p && p !== G.scene; p = p.parent) if (p.name) n.unshift(p.name); return (n.join('/') || '') + ' ' + desc(o) + (o.userData.interact ? ' interact:' + (o.userData.interact.id || o.userData.interact.kind) : ''); };
      // Boxes of thin static parts (beams, posts, pipes, planks): a fixture overlapping one is
      // attached to it (strap round a beam, flange on a pipe, bracket under a pipe).
      const thin = [];
      for (const e of env) { const b = new THREE.Box3().setFromObject(e); const sz = b.getSize(new THREE.Vector3()); if (Math.min(sz.x, sz.y, sz.z) < 1.5 && Math.max(sz.x, sz.y, sz.z) < 30) thin.push([e, b]); }
      const kb = new THREE.Box3();
      for (const k of cands) {
        kb.set(k.min, k.max).expandByScalar(GAP);
        if (thin.some(([e, b]) => !inside(e, k.o) && b.intersectsBox(kb))) continue;
        let best = 1e9, bestDir = '';
        for (let i = 0; i < 6; i++) {
          const dir = dirs[i]; const half = Math.abs(dir.x) * k.size.x / 2 + Math.abs(dir.y) * k.size.y / 2 + Math.abs(dir.z) * k.size.z / 2;
          ray.set(k.c, dir); ray.far = half + 4;
          const hits = ray.intersectObjects(env, false);
          for (const h of hits) { if (inside(h.object, k.o)) continue; const g = h.distance - half; if (g < best) { best = g; bestDir = ['+x', '-x', 'up', 'down', '+z', '-z'][i]; } break; }
        }
        if (best > 1e8) { unmeasuredObj.push(label(k.o)); continue; } // nothing near at all: its room is culled / not loaded
        if (best > GAP) floaters.push({ what: label(k.o), at: [k.c.x, k.c.y, k.c.z].map((q) => +q.toFixed(2)), size: [k.size.x, k.size.y, k.size.z].map((q) => +q.toFixed(2)), gap: best > 1e8 ? 'none within 4m' : +best.toFixed(2), nearest: bestDir });
      }
      // Instanced decor: gap below each instance.
      const m4 = new THREE.Matrix4(), ib = new THREE.Box3(), down = new THREE.Vector3(0, -1, 0), up = new THREE.Vector3(0, 1, 0);
      let inst = 0, unmeasured = 0;
      G.scene.traverseVisible((o) => {
        if (!o.isInstancedMesh || isDyn(o) || o.parent === G.scene) return; // scene-level instanced = moths (they fly)
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, m4); m4.premultiply(o.matrixWorld);
          ib.copy(o.geometry.boundingBox).applyMatrix4(m4); ib.getCenter(c);
          if (c.distanceTo(P) > R) continue;
          inst++;
          // From the centre, so pieces sunk into rock still find it; down for floor decor, up for
          // stalactites: whichever surface is nearer must be touched.
          let g = 1e9, dirName = 'down';
          for (const [dv, half, nm] of [[down, c.y - ib.min.y, 'down'], [up, ib.max.y - c.y, 'up']]) {
            ray.set(c, dv); ray.far = half + 3;
            const hits = ray.intersectObjects(env, false).filter((h) => h.object !== o);
            const gg = hits.length ? hits[0].distance - half : 1e9;
            if (gg < g) { g = gg; dirName = nm; }
          }
          if (g > 1e8) { unmeasured++; continue; } // rock around it not streamed in yet
          if (g > GAP * 2) floaters.push({ what: 'instanced ' + label(o), at: [c.x, c.y, c.z].map((q) => +q.toFixed(2)), size: null, gap: g > 1e8 ? 'none within 3m' : +g.toFixed(2), nearest: dirName });
        }
      });
      return { checked: cands.length, instances: inst, env: env.length, floaters, unmeasured: unmeasured + unmeasuredObj.length };
    }, [GAP]);
    console.log(`\n== ${name} ${JSON.stringify(res)} checked ${out.checked} objects + ${out.instances} decor instances, ${out.floaters.length} floating, ${out.unmeasured} not measurable (rock not loaded)`);
    for (const f of out.floaters.slice(0, 60)) console.log('  ', f.gap, f.nearest.padEnd(5), JSON.stringify(f.at), f.size ? JSON.stringify(f.size) : '', f.what);
    for (const f of out.floaters) all.push({ area: name, ...f });
  }
  // Intentional: things that hang in an opening or sit on thin supports the rays can't see.
  const ALLOW = [
    { at: [-15.95, 12.8, -40.5], why: 'foundry vent grate, set in the wall opening' },
    { at: [235, 6.03, -130.8], why: 'keep floor grate over the shortcut shaft' },
    { at: [197, -1.45, -119.05], why: 'stall awning on four poles' },
    { at: [209, -1.45, -119.05], why: 'stall awning on four poles' },
    { match: '#4a443c', why: 'spike trap: spikes hidden under the floor by design' },
  ];
  const allowed = (f) => ALLOW.find((a) => (a.match && f.what.includes(a.match)) || (a.at && a.at.every((v, i) => Math.abs(v - f.at[i]) < 0.5)));
  for (let i = all.length - 1; i >= 0; i--) if (allowed(all[i])) all.splice(i, 1);
  require('fs').writeFileSync('floaters.json', JSON.stringify(all, null, 1));
  console.log('\nTOTAL floating', all.length);
  console.log('ERRORS', JSON.stringify(errs.concat(all.length ? [`${all.length} floating objects (see floaters.json)`] : [])));
  await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 5000))]); process.exit(0);
})();
