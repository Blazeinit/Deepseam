const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' | ')));
  page.on('console', m => { if ((m.type() === 'error') && !/GPU stall|GL Driver/.test(m.text())) errs.push(m.text().slice(0, 200)); });
  await page.goto((process.env.DEEPSEAM_URL || 'http://localhost:5173/'));
  await page.waitForTimeout(9000);
  await page.evaluate(() => { const d = window.deepseam; d.play(); const p = d.G.player; p.maxHp = 9999; p.hp = 9999; window.__hits = []; const orig = d.G.hurtPlayer; d.G.hurtPlayer = (h) => { window.__hits.push(h.source); return {}; }; });
  const counts = await page.evaluate(() => window.deepseam.G.creatureManagers.map((m) => [m.region.id, m.list.map((c) => c.type).join(',')]));
  console.log(JSON.stringify(counts));
  // Look at the bandit camp from a distance, everyone calm.
  const shot = async (name, fn) => { await page.evaluate(fn); await page.waitForTimeout(1600); await page.screenshot({ path: `en_${name}.png` }); };
  await shot('camp', () => { const d = window.deepseam, G = d.G; d.tp(90, G.deeps.regions[0].field.floorAt(90, -48), -48, 0, -0.05); G.deeps.warm(G.player.feet); G.quest.state.torchLit = true; for (const m of G.creatureManagers) for (const c of m.list) { c.aware = false; c.state = 'idle'; c.t = 99; } });
  // Crossbow fight: let the camp see you, wait, count bolts.
  const fight = await page.evaluate(async () => {
    const d = window.deepseam, G = d.G, cm = G.deeps.regions[0].creatures;
    for (const c of cm.list) if (c.T.faction) { c.aware = true; c.state = 'chase'; c.t = 0; }
    d.tp(90, G.deeps.regions[0].field.floorAt(90, -46), -46, 0, 0);
    await new Promise((r) => setTimeout(r, 9000));
    return { hits: window.__hits.slice(), states: cm.list.filter((c) => c.T.faction).map((c) => c.state) };
  });
  console.log('fight', JSON.stringify(fight));
  await page.screenshot({ path: 'en_fight.png' });
  // Skeletons: blade kill -> collapses then rises; blunt kill -> stays.
  const skel = await page.evaluate(async () => {
    const G = window.deepseam.G;
    const reg = G.deeps.regions.find((q) => q.id === 'barrow');
    const [a, b] = reg.creatures.list.filter((c) => c.type === 'skeleton');
    G.inventory.weapon = () => ({ weapon: { type: 'blade' } });
    a.hit({ dmg: 100, heavy: true });
    const s1 = a.state;
    a.t = 0.01; a.update(0.05, G.player.feet);
    const s2 = a.state, hp2 = a.hp;
    G.inventory.weapon = () => ({ weapon: { type: 'blunt' } });
    b.hit({ dmg: 100, heavy: true });
    const s3 = b.state;
    // Bandit block: light hits from the front.
    const bandit = G.deeps.regions[0].creatures.list.find((c) => c.type === 'bandit' && c.state !== 'dead');
    G.inventory.weapon = () => ({ weapon: { type: 'blade' } });
    bandit.aware = true; bandit.state = 'chase'; bandit.yaw = Math.atan2(G.player.feet.x - bandit.pos.x, G.player.feet.z - bandit.pos.z);
    let blocks = 0; for (let i = 0; i < 20; i++) { bandit.hp = 999; const r = bandit.hit({ dmg: 1 }); if (r.blocked) blocks++; bandit.state = 'chase'; bandit.blockT = 0; }
    return { blade: [s1, s2, Math.round(hp2)], blunt: s3, banditBlocks: blocks };
  });
  console.log('skel', JSON.stringify(skel));
  await shot('skeleton', () => { const d = window.deepseam, G = d.G; const reg = G.deeps.regions.find((q) => q.id === 'barrow'); const c = reg.creatures.list.filter((q) => q.type === 'skeleton')[2]; c.aware = false; c.state = 'idle'; c.t = 99; c.yaw = 0; d.tp(c.pos.x, c.pos.y, c.pos.z + 2.4, 0, -0.06); G.deeps.warm(G.player.feet); });
  await shot('bat', () => { const d = window.deepseam, G = d.G; const c = G.deeps.regions[0].creatures.list.find((q) => q.type === 'bat'); c.aware = false; c.state = 'idle'; c.t = 99; c.yaw = 0; d.tp(c.pos.x, c.pos.y, c.pos.z + 2.0, 0, 0.45); G.deeps.warm(G.player.feet); });
  await shot('bandit', () => { const d = window.deepseam, G = d.G; for (const m of G.creatureManagers) for (const c of m.list) { c.aware = false; if (c.state !== 'dead') c.state = 'idle'; c.t = 99; } const c = G.deeps.regions[0].creatures.list.find((q) => q.type === 'crossbow'); c.yaw = 0; d.tp(c.pos.x, c.pos.y, c.pos.z + 2.6, 0, -0.04); });
  console.log('ERRORS', JSON.stringify(errs));
  await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 5000))]); process.exit(process.exitCode || 0);
})();
