const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' | ')));
  await page.goto((process.env.DEEPSEAM_URL || 'http://localhost:5173/'));
  await page.waitForFunction(() => window.deepseam && window.deepseam.validate, null, { timeout: 60000 });
  const ev = (f) => page.evaluate(f);
  const log = (...a) => console.log(...a);
  await ev(() => deepseam.play());
  await page.waitForTimeout(800);
  // Pick up the rusted shortblade by the culvert with E (real interaction).
  await ev(() => { deepseam.tp(-5.6, 0, 5.4); deepseam.look(-5.6, 0.05, 6.4); });
  await page.waitForFunction(() => document.querySelector('#prompt').textContent.includes('Take'), null, { timeout: 20000 }).catch(() => {});
  log('prompt:', await ev(() => document.querySelector('#prompt').textContent));
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(600);
  log('inv:', await ev(() => JSON.stringify(deepseam.quest.state.inventory)), 'equipped:', await ev(() => JSON.stringify(deepseam.quest.state.equipped)));
  // Ready it and swing at a beetle (simulate input flags since headless has no pointer lock).
  await page.keyboard.press('KeyR');
  await page.waitForTimeout(500);
  log('drawn:', await ev(() => deepseam.G.combat.drawn));
  const res = await ev(async () => {
    const G = deepseam.G; const b = G.enemies.list[0];
    b.pos.x = -2; b.pos.z = 4.0; b.stun = 50; b.vel.x = b.vel.z = 0; b.state = 'wander';
    deepseam.tp(-2, 0, 5.2); deepseam.look(-2, 0.2, 4.0);
    const hp0 = b.hp;
    // Light attack: press, release after windup.
    const inp = G.input; inp.locked = true;
    inp.leftClicked = true; inp.leftDown = true;
    await new Promise(r => setTimeout(r, 120));
    inp.leftDown = false;
    await new Promise(r => setTimeout(r, 1500));
    return { hp0, hp1: b.hp, dead: b.dead, state: G.combat.state, bladeXP: deepseam.quest.state.skills.blade.xp, stamina: Math.round(deepseam.player.stamina) };
  });
  log('swing:', JSON.stringify(res));
  // Burrower engages, attacks; block-parry check
  const res2 = await ev(async () => {
    const G = deepseam.G; const br = G.burrowers[0];
    deepseam.tp(-12.2, 9, -27.2); deepseam.look(-12.2, 9.3, -29.5);
    br.enter('chase');
    await new Promise(r => setTimeout(r, 6000));
    return { state: br.state, phase: br.phase, hp: Math.round(deepseam.player.hp) };
  });
  log('burrower:', JSON.stringify(res2));
  await page.screenshot({ path: 'combat.png' });
  log('ERRORS', JSON.stringify(errs));
  await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 5000))]); process.exit(process.exitCode || 0);
})();
