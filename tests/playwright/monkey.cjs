// Monkey playtest: real keyboard/mouse inputs in many areas; watches for errors, falls, stuck, NaN, UI states.
const { chromium } = require('playwright');
const SPOTS = (process.argv[2] || 'cave,foundry,tunnel,cavern,castle,camp,grotto,mine,barrow').split(',');
const SECS = +(process.argv[3] || 25);
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage();
  const errs = [], warns = new Map();
  page.on('pageerror', e => errs.push('pageerror: ' + e.message + ' @ ' + (e.stack || '').split('\n').slice(1, 3).join(' | ')));
  page.on('console', m => {
    const t = m.text(); if (/GPU stall|GL Driver|Multiple instances/.test(t)) return;
    if (m.type() === 'error') errs.push(t.slice(0, 240));
    else if (m.type() === 'warning') warns.set(t.slice(0, 140), (warns.get(t.slice(0, 140)) || 0) + 1);
  });
  await page.goto((process.env.DEEPSEAM_URL || 'http://localhost:5173/')); await page.waitForTimeout(9000);
  await page.evaluate(() => {
    const d = window.deepseam, G = d.G; d.play();
    G.input.lock = function () { this.fallback = true; this.locked = true; if (this.onLockChange) this.onLockChange(true); };   // headless: no real pointer lock
    G.input.lock();
    window.__mk = { maxFall: 0, unstuck: 0, nan: 0, deaths: 0 };
    const gu = G.getUnstuck; G.getUnstuck = (a) => { window.__mk.unstuck++; return gu(a); };
  });
  const spots = {
    cave: [-2, 0.1, 5, 0.5], foundry: [-1, 9, -24, 0], tunnel: [2, 0.1, -8, 3.1], cavern: ['great_cavern', null, 0, 1.0], castle: [212, -4, -110, Math.PI],
    camp: [86, null, -50, 0.3], grotto: ['glowcap_grotto', null, 1, Math.PI], mine: ['hollowdeep', null, 2, 1.5], barrow: ['barrow', null, 3, 2.4],
  };
  const keys = ['KeyW', 'KeyA', 'KeyS', 'KeyD'];
  for (const name of SPOTS) {
    const s = spots[name]; if (!s) continue;
    const start = await page.evaluate(async ([x, y, z, yaw]) => {
      const d = window.deepseam, G = d.G;
      let yy = y;
      if (typeof x === 'string') {
        // A random open spot well inside the region's caves (deterministic per seed).
        const reg = G.deeps.regions.find((r) => r.id === x); const f = reg.field;
        let rs = 12345 + z * 777; const rnd = () => ((rs = (rs * 16807) % 2147483647) / 2147483647);
        for (let k = 0; k < 4000; k++) { const px = f.x0 + rnd() * (f.nx - 1) * f.cell, pz = f.z0 + rnd() * (f.nz - 1) * f.cell; if (f.sdfAt(px, pz) < -2.5) { x = px; z = pz; break; } }
        yy = f.floorAt(x, z) + 0.1;
      } else if (yy == null) { const reg = G.deeps.regions.find((r) => r.field.contains(x, z)); yy = reg ? reg.field.floorAt(x, z) + 0.1 : 0; }
      d.tp(x, yy, z, yaw, 0); G.deeps.warm(G.player.feet); G.player.hp = G.player.maxHp = 400;
      await new Promise((r) => setTimeout(r, 1500));
      return { y: G.player.feet.y, mode: d.mode() };
    }, s);
    const t0 = Date.now(); let i = 0;
    while (Date.now() - t0 < SECS * 1000) {
      i++;
      const k = keys[(Math.random() * 4) | 0];
      await page.keyboard.down(k);
      if (Math.random() < 0.3) await page.keyboard.down('KeyW');
      await page.mouse.move(480 + (Math.random() - 0.5) * 400, 270 + (Math.random() - 0.5) * 80);
      const r = Math.random();
      if (r < 0.15) await page.keyboard.press('Space');
      else if (r < 0.22) await page.keyboard.press('KeyE');
      else if (r < 0.27) await page.keyboard.press('KeyR');
      else if (r < 0.35) { await page.mouse.down(); await page.waitForTimeout(120); await page.mouse.up(); }
      else if (r < 0.38) await page.keyboard.press('KeyF');
      else if (r < 0.41) { await page.keyboard.press('Tab'); await page.waitForTimeout(200); await page.keyboard.press('Tab'); }
      else if (r < 0.43) { await page.keyboard.down('ShiftLeft'); await page.waitForTimeout(300); await page.keyboard.up('ShiftLeft'); }
      else if (r < 0.45) await page.keyboard.press('KeyQ');
      await page.waitForTimeout(250 + Math.random() * 500);
      await page.keyboard.up(k); await page.keyboard.up('KeyW');
      // Leave any modal UI we opened by accident.
      const st = await page.evaluate(() => {
        const d = window.deepseam, G = d.G, f = G.player.feet, m = d.mode();
        if (!isFinite(f.x + f.y + f.z)) window.__mk.nan++;
        if (m === 'dead') window.__mk.deaths++;
        return { m, y: f.y };
      });
      if (st.m !== 'play') {
        if (st.m === 'dead') await page.keyboard.press('KeyE');
        else if (st.m === 'paused') await page.evaluate(() => window.deepseam.G.input.lock());
        else await page.keyboard.press('Escape');
        await page.waitForTimeout(200);
        const m2 = await page.evaluate(() => window.deepseam.mode());
        if (m2 !== 'play' && m2 !== 'dead') { errs.push(`[${name}] stuck in mode '${st.m}' -> '${m2}' after Escape`); await page.evaluate(() => { const d = window.deepseam; d.G.closeMenu && d.G.closeMenu(); }); }
      }
      if (st.y < start.y - 25) { errs.push(`[${name}] fell far below start: y ${st.y.toFixed(1)} (start ${start.y.toFixed(1)})`); break; }
    }
    const res = await page.evaluate(() => { const d = window.deepseam, G = d.G, f = G.player.feet; return { pos: [f.x, f.y, f.z].map((v) => +v.toFixed(1)), room: G.rooms.current && G.rooms.current.id, mode: d.mode(), mk: window.__mk, calls: G.renderer.info.render.calls }; });
    console.log(name, 'steps', i, JSON.stringify(res));
    await page.screenshot({ path: `mk_${name}.png` });
  }
  console.log('WARNINGS', JSON.stringify([...warns.entries()].slice(0, 15)));
  console.log('ERRORS', JSON.stringify(errs.slice(0, 25)));
  await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 5000))]); process.exit(process.exitCode || 0);
})();
