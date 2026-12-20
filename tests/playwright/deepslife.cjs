const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage();
  const errs = []; page.on('pageerror', e => errs.push('pageerror: ' + e.message + ' @ ' + (e.stack || '').split('\n')[1]));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await page.goto((process.env.DEEPSEAM_URL || 'http://localhost:5173/')); await page.waitForTimeout(9000);
  const r1 = await page.evaluate(async () => {
    const d = window.deepseam, G = d.G; d.play();
    G.input.lock = function () { this.fallback = true; this.locked = true; if (this.onLockChange) this.onLockChange(true); }; G.input.lock();
    const reg = G.deeps.regions.find((r) => r.id === 'hollowdeep'); const f = reg.field;
    let x = 420, z = 20; d.tp(x, f.floorAt(x, z) + 0.1, z, 1.5, 0); G.deeps.warm(G.player.feet);
    await new Promise((r) => setTimeout(r, 2500));
    const at = [G.player.feet.x, G.player.feet.y, G.player.feet.z].map((v) => +v.toFixed(1));
    const room = G.rooms.current && G.rooms.current.id;
    const cp = G.rooms.checkpoint && [G.rooms.checkpoint.x, G.rooms.checkpoint.y, G.rooms.checkpoint.z].map((v) => +(+v).toFixed(1));
    G.die('test');
    await new Promise((r) => setTimeout(r, 1200));
    return { at, room, checkpoint: cp, mode: d.mode() };
  });
  await page.keyboard.press('KeyE'); await page.waitForTimeout(2500);
  const r2 = await page.evaluate(() => { const d = window.deepseam, G = d.G, f = G.player.feet; return { mode: d.mode(), pos: [f.x, f.y, f.z].map((v) => +v.toFixed(1)), room: G.rooms.current && G.rooms.current.id, grounded: G.player.grounded, hp: Math.round(G.player.hp), npcsVisible: G.npcs.group.visible, calls: G.renderer.info.render.calls }; });
  // Save in the Deeps, reload, continue.
  await page.evaluate(() => window.deepseam.saves.save('quick'));
  await page.reload(); await page.waitForTimeout(9000);
  await page.click('#continue-btn'); await page.waitForTimeout(4000);
  const r3 = await page.evaluate(() => { const d = window.deepseam, G = d.G, f = G.player.feet; return { mode: d.mode(), pos: [f.x, f.y, f.z].map((v) => +v.toFixed(1)), room: G.rooms.current && G.rooms.current.id, grounded: G.player.grounded, npcsVisible: G.npcs.group.visible, chunks: G.deeps.stats.chunks }; });
  console.log(JSON.stringify({ r1, r2, r3 }), 'ERRORS', JSON.stringify(errs));
  await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 5000))]); process.exit(process.exitCode || 0);
})();
