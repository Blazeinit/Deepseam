const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' | ')));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await page.goto((process.env.DEEPSEAM_URL || 'http://localhost:5173/'));
  await page.waitForTimeout(6000);
  // Change the world.
  const before = await page.evaluate(() => {
    const d = window.deepseam, G = d.G, q = d.quest;
    d.play();
    q.state.playerName = 'Wren';
    q.giveItem('iron_lockpick'); q.giveItem('rusty_shortblade');
    G.inventory.run(G.inventory.equip('rusty_shortblade'));
    q.setFlag('bramFed', true); q.setFlag('metBram', true);
    q.state.topicsHeard.push('garrick');
    G.locks[0].open = true; G.locks[0].onOpen && G.locks[0].onOpen('test');          // floodgate box
    const bar = G.flammables[0]; bar.ignite();                                          // shaft barricade
    q.setFlag('ventGrateRemoved', true);
    const crate = G.props.props.find((p) => p.type === 'crate'); crate.body.teleport(-6, 0.5, 2);
    d.tp(-6.5, 9, -23.6, 1.0, 0);
    G.player.hp = 37;
    return { locks: G.locks.map((l) => l.open), flams: G.flammables.length, props: G.props.props.length };
  });
  await page.waitForFunction(() => window.deepseam.G.flammables[0].burned, null, { timeout: 60000 });
  const saved = await page.evaluate(() => { const d = window.deepseam; d.G.player.vel.y = 0; d.G.player.grounded = true; return !!d.saves.save('quick'); });
  const snap = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('deepseam_save_quick')); return { burned: s.world.burned, locks: s.world.locks, room: s.room, hp: s.player.hp, props: s.props.length }; });
  // Reload and Continue from the title.
  await page.reload();
  await page.waitForTimeout(6000);
  const contText = await page.evaluate(() => document.getElementById('continue-btn').textContent);
  await page.click('#continue-btn');
  await page.waitForTimeout(3000);
  const after = await page.evaluate(() => {
    const d = window.deepseam, G = d.G, q = d.quest;
    return {
      mode: d.mode(), name: q.state.playerName, hp: Math.round(G.player.hp), pos: [G.player.feet.x, G.player.feet.y, G.player.feet.z].map((v) => +v.toFixed(1)),
      lock0: G.locks[0].open, barricadeBurned: G.flammables[0].burned, grateGone: q.flag('ventGrateRemoved'),
      inv: q.state.inventory, equipped: q.state.equipped.weapon, bramFed: q.flag('bramFed'), heard: q.state.topicsHeard,
      props: G.props.props.length, crateAt: (() => { const c = G.props.props.find((p) => p.type === 'crate'); return [c.body.pos.x, c.body.pos.z].map((v) => +v.toFixed(1)); })(),
      marenCampBurned: q.flag('marenCampBurned'),
    };
  });
  console.log(JSON.stringify({ before, saved, snap, contText, after }), 'ERRORS', JSON.stringify(errs));
  await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 5000))]); process.exit(process.exitCode || 0);
})();
