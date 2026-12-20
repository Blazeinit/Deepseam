const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' | ')));
  page.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !/GPU stall|GL Driver/.test(m.text())) errs.push(m.type() + ': ' + m.text().slice(0, 200)); });
  await page.goto((process.env.DEEPSEAM_URL || 'http://localhost:5173/'));
  await page.waitForTimeout(8000);
  const info = await page.evaluate(() => {
    const d = window.deepseam, G = d.G;
    d.play(); const p = G.player; p.maxHp = 9999; p.hp = 9999;
    return G.deeps.regions.map((r) => ({ id: r.id, bakeMs: Math.round(r.bakeMs), chunks: r.chunks.length, y: [Math.round(r.field.yMin), Math.round(r.field.yMax)], creatures: r.creatures ? r.creatures.list.length : 0, boss: r.boss ? r.boss.state : null }));
  });
  console.log(JSON.stringify(info));
  const at = async (name, regionId, x, z, yaw, pitch, extra = 0) => {
    const r = await page.evaluate(async ([regionId, x, z, yaw, pitch, extra]) => {
      const d = window.deepseam, G = d.G;
      const reg = G.deeps.regions.find((q) => q.id === regionId);
      const fy = reg.field.floorAt(x, z);
      d.tp(x, fy + 0.05 + extra, z, yaw, pitch);
      G.player.hp = 9999;
      G.deeps.warm(G.player.feet);
      await new Promise((res) => setTimeout(res, 1500));
      const f = G.player.feet;
      return { pos: [f.x, f.y, f.z].map((v) => +v.toFixed(1)), sdf: +reg.field.sdfAt(x, z).toFixed(2), grounded: G.player.grounded, room: G.rooms.current && G.rooms.current.id };
    }, [regionId, x, z, yaw, pitch, extra]);
    console.log(name, JSON.stringify(r));
    await page.screenshot({ path: `reg_${name}.png` });
  };
  await at('grotto_hall', 'glowcap_grotto', 96, 186, Math.PI, 0);
  await at('grotto_pool', 'glowcap_grotto', 142, 216, -Math.PI / 2 - 0.4, -0.1);
  await at('nest', 'glowcap_grotto', 104, 300, Math.PI, 0);
  const mine = await page.evaluate(() => { const r = window.deepseam.G.deeps.regions.find((q) => q.id === 'hollowdeep'); return r.spec.shapes.filter((s) => s.kind === 'tunnel').map((s) => s.pts[1] || s.pts[0]).slice(0, 4); });
  console.log('mine pts', JSON.stringify(mine));
  await at('mine_gallery', 'hollowdeep', mine[1][0], mine[1][1], -Math.PI / 2, 0);
  const barrow = await page.evaluate(() => { const r = window.deepseam.G.deeps.regions.find((q) => q.id === 'barrow'); return r.spec.shapes.filter((s) => s.kind === 'room').map((s) => [s.x, s.z, s.floor]); });
  console.log('barrow rooms', JSON.stringify(barrow.map((b) => b.map((v) => Math.round(v)))));
  await at('barrow_room', 'barrow', barrow[1][0], barrow[1][1] - 3, Math.PI, 0);
  await at('warden_hall', 'barrow', barrow[7][0], barrow[7][1] - 9, Math.PI, 0.05);
  // Boss lifecycles: begin, damage to death, rewards.
  const bosses = await page.evaluate(async () => {
    const G = window.deepseam.G, out = [];
    for (const b of G.bosses) {
      const before = G.quest.state.scrip;
      b.begin();
      const gateClosed = !!b.gate;
      for (let i = 0; i < 60 && b.state !== 'defeated'; i++) { b.state = 'fight'; if (b.wardUp !== undefined) b.wardUp = false; b.damage({ dmg: 20 }); }
      out.push({ id: b.id, state: b.state, scrip: G.quest.state.scrip - before, world: G.quest.state.world[b.id] });
    }
    return out;
  });
  console.log('bosses', JSON.stringify(bosses));
  console.log('ERRORS', JSON.stringify(errs.slice(0, 12)));
  await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 5000))]); process.exit(process.exitCode || 0);
})();
