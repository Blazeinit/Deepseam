const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await page.goto((process.env.DEEPSEAM_URL || 'http://localhost:5173/'));
  await page.waitForTimeout(9000);
  const r = await page.evaluate(() => {
    const d = window.deepseam, G = d.G; d.play();
    const hits = []; G.hurtPlayer = (h) => { hits.push(h.source); return {}; };
    const reg = G.deeps.regions[0], cm = reg.creatures;
    d.tp(90, reg.field.floorAt(90, -48), -48, 0, 0);
    G.deeps.warm(G.player.feet);
    reg.active = true; reg.field.active = true;
    for (const c of cm.list) if (c.T.faction) { c.aware = true; c.state = 'chase'; }
    let fired = 0; const orig = cm.fireBolt.bind(cm); cm.fireBolt = (c, y) => { fired++; orig(c, y); };
    for (let i = 0; i < 400; i++) for (const u of reg.updaters) u(0.033, G.player.feet);
    const dists = cm.list.filter((c) => c.T.faction).map((c) => [c.type, c.state, +c.pos.distanceTo(G.player.feet).toFixed(1)]);
    return { fired, hits, dists };
  });
  console.log(JSON.stringify(r), JSON.stringify(errs));
  await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 5000))]); process.exit(process.exitCode || 0);
})();
