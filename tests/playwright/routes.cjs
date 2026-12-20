// Route traversal: walk critical routes with the real W key (no teleport mid-route) and fail if the
// player doesn't arrive. Routes: every Great Cavern bridge, both directions, desktop.
//   node ../routes.cjs
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: { width: 640, height: 400 } })).newPage();
  const errs = [], fails = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  await page.goto((process.env.DEEPSEAM_URL || 'http://localhost:5173/'));
  await page.waitForFunction(() => window.deepseam && window.deepseam.validate, null, { timeout: 60000 });
  await page.evaluate(() => { const d = window.deepseam; d.play(); d.G.player.hp = d.G.player.maxHp = 1e6; d.G.creatures && (d.G.creatures.frozen = true); });
  await page.mouse.click(320, 200); await page.waitForTimeout(500);
  const routes = await page.evaluate(() => {
    const G = window.deepseam.G, reg = G.deeps.regions.find((r) => r.id === 'great_cavern');
    return reg.bridges.map((b, i) => ({ i, first: b.ends[0], last: b.ends[1] }));
  });
  console.log('bridges', JSON.stringify(routes));
  for (const r of routes) {
    if (!r.first) { console.log('no collider data for bridge', r.i); continue; }
    for (const [from, to, name] of [[r.first, r.last, `bridge${r.i} west->east`], [r.last, r.first, `bridge${r.i} east->west`]]) {
      // Start 4 m before the end on the ground, walk 4 m past the other end.
      const res = await page.evaluate(async ([from, to]) => {
        const d = window.deepseam, G = d.G, f = G.deeps.regions.find((q) => q.id === 'great_cavern').field;
        const dx = to[0] - from[0], dz = to[2] - from[2], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L;
        const sx = from[0] - ux * 4, sz = from[2] - uz * 4;
        d.tp(sx, f.floorAt(sx, sz) + 0.2, sz, Math.atan2(-ux, -uz), 0); G.deeps.warm(G.player.feet);
        await new Promise((r) => setTimeout(r, 1500));
        return { start: [sx, sz], goal: [to[0] + ux * 4, to[2] + uz * 4], yaw: Math.atan2(-ux, -uz), L: L + 8 };
      }, [from, to]);
      await page.keyboard.down('KeyW');
      const track = []; let best = 1e9, stuck = 0, last = null;
      for (let k = 0; k < 140; k++) {
        await page.waitForTimeout(500);
        const p = await page.evaluate(([yaw]) => { const G = window.deepseam.G; G.player.yaw = yaw; G.player.pitch = 0; const f = G.player.feet; return [f.x, f.y, f.z]; }, [res.yaw]);
        const dist = Math.hypot(p[0] - res.goal[0], p[2] - res.goal[1]);
        track.push(p.map((v) => +v.toFixed(2)));
        if (dist < 1.2) break;
        if (last && Math.hypot(p[0] - last[0], p[2] - last[2]) < 0.05) stuck++; else stuck = 0;
        if (stuck >= 6) break;
        last = p; best = Math.min(best, dist);
      }
      await page.keyboard.up('KeyW');
      const end = track[track.length - 1];
      const arrived = Math.hypot(end[0] - res.goal[0], end[2] - res.goal[1]) < 1.2;
      console.log(arrived ? 'OK  ' : 'FAIL', name, 'end', JSON.stringify(end), 'goal', JSON.stringify(res.goal.map((v) => +v.toFixed(1))));
      if (!arrived) { console.log('   track', JSON.stringify(track.slice(-8))); fails.push(name + ' stopped at ' + JSON.stringify(end)); await page.screenshot({ path: `route_${name.replace(/\W+/g, '_')}.png` }); }
    }
  }
  // Enemies: a chaser on the far bank, off to one side of the bridge, must find the crossing and
  // reach you (you stand still past the other end).
  for (const [type, bi, side] of [['crawler', 1, 1], ['bandit', 0, -1], ['crawler', 2, -1]]) {
    const r = await page.evaluate(async ([type, bi, side]) => {
      const d = window.deepseam, G = d.G, reg = G.deeps.regions.find((q) => q.id === 'great_cavern'), f = reg.field;
      const [e0, e1] = reg.bridges[bi].ends;
      const ux = Math.sign(e1[0] - e0[0]);
      const px = e1[0] + ux * 3, pz = e1[2];
      d.tp(px, f.floorAt(px, pz) + 0.2, pz); G.deeps.warm(G.player.feet);
      const cx = e0[0] - ux * 5, cz = e0[2] + side * 7;
      const c = reg.creatures.spawn(type, cx, cz, 'routetest' + bi + type);
      c.home.set((e0[0] + e1[0]) / 2, 0, e0[2]); // keep the leash out of this test
      c.T = { ...c.T, sense: 40 }; // perception isn't under test: routing is
      c.aware = true; c.state = 'chase';
      const t0 = performance.now(); let best = 1e9;
      const path = [];
      while (performance.now() - t0 < 150000) {
        if (path.length < 400) path.push([+c.pos.x.toFixed(1), +c.pos.z.toFixed(1), c.via0 ? 1 : 0]);
        await new Promise((res) => setTimeout(res, 250));
        const dd = Math.hypot(c.pos.x - G.player.feet.x, c.pos.z - G.player.feet.z);
        best = Math.min(best, dd);
        if (dd < 3) break;
      }
      const out = { path: path.filter((_, i) => i % 20 === 0), type, bridge: bi, reached: best < 3, best: +best.toFixed(1), at: [c.pos.x, c.pos.y, c.pos.z].map((v) => +v.toFixed(1)), state: c.state, via: !!c.via0 };
      c.state = 'dead'; c.root.visible = false; // tidy up
      return out;
    }, [type, bi, side]);
    console.log(r.reached ? 'OK  ' : 'FAIL', `enemy ${r.type} crosses bridge${r.bridge}`, JSON.stringify(r));
    if (!r.reached) fails.push(`${r.type} could not cross bridge${r.bridge}: stopped at ${JSON.stringify(r.at)}`);
  }
  console.log('ERRORS', JSON.stringify(errs.concat(fails)));
  await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 5000))]); process.exit(0);
})();
