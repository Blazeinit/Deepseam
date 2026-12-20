const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' | ')));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await page.goto((process.env.DEEPSEAM_URL || 'http://localhost:5173/'));
  await page.waitForTimeout(8000);
  const before = await page.evaluate(() => {
    const d = window.deepseam, G = d.G; d.play();
    const mgr = G.creatureManagers[0]; const c = mgr.list[0]; c.die();
    const b = G.bosses[0]; b.begin(); for (let i = 0; i < 60 && b.state !== 'defeated'; i++) { b.state = 'fight'; if (b.wardUp !== undefined) b.wardUp = false; b.damage({ dmg: 20 }); }
    d.saves.save('quick');
    // now mutate after save: kill a second one, then load
    const c2 = mgr.list[1]; c2.die();
    return { c: c.id, c2: c2.id, boss: b.id, bstate: b.state };
  });
  const after = await page.evaluate(async () => {
    const d = window.deepseam, G = d.G; d.saves.load('quick');
    await new Promise((r) => setTimeout(r, 1500));
    const mgr = G.creatureManagers[0];
    return { c: mgr.list[0].state, c2: mgr.list[1].state, boss: G.bosses[0].state, boss2: G.bosses[1].state };
  });
  console.log(JSON.stringify({ before, after }), 'ERRORS', JSON.stringify(errs));
  await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 5000))]); process.exit(process.exitCode || 0);
})();
