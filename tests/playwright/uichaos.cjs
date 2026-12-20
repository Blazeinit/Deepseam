const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  const errs = []; page.on('pageerror', e => errs.push('pageerror: ' + e.message + ' @ ' + (e.stack || '').split('\n').slice(1, 3).join(' | ')));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await page.goto((process.env.DEEPSEAM_URL || 'http://localhost:5173/')); await page.waitForTimeout(9000);
  await page.evaluate(() => { const d = window.deepseam, G = d.G; d.play(); G.input.lock = function () { this.fallback = true; this.locked = true; if (this.onLockChange) this.onLockChange(true); }; G.input.lock(); G.quest.giveItem('rusty_shortblade'); G.quest.giveItem('cooked_meat'); G.quest.giveItem('iron_lockpick'); });
  const openers = [
    () => page.keyboard.press('Tab'), () => page.keyboard.press('KeyJ'), () => page.keyboard.press('KeyI'), () => page.keyboard.press('Escape'),
    () => page.evaluate(() => window.deepseam.talk('bram')), () => page.evaluate(() => window.deepseam.G.openTrade('quartermaster')),
    () => page.evaluate(() => window.deepseam.G.openNote && window.deepseam.G.openNote(Object.keys(window.deepseam.G.quest.state.notesRead || {})[0] || 'memory_lift')),
    () => page.evaluate(() => window.deepseam.G.inspectItem('rusty_shortblade')), () => page.keyboard.press('KeyE'), () => page.keyboard.press('Digit1'),
    () => page.keyboard.press('F5'), () => page.mouse.click(640, 360), () => page.keyboard.press('KeyR'), () => page.keyboard.press('KeyH'),
    () => page.evaluate(() => window.deepseam.G.die('chaos')),
  ];
  const modes = new Map(); let bad = [];
  for (let i = 0; i < 160; i++) {
    const f = openers[(Math.random() * openers.length) | 0];
    await f().catch((e) => errs.push('action: ' + e.message));
    await page.waitForTimeout(120 + Math.random() * 200);
    const st = await page.evaluate(() => {
      const d = window.deepseam, G = d.G, m = d.mode();
      // Visible overlays vs mode: catch UI left open in the wrong mode.
      const vis = (id) => { const e = document.getElementById(id); return !!(e && !e.classList.contains('hidden') && getComputedStyle(e).display !== 'none'); };
      return { m, locked: G.input.locked, menu: vis('menu'), dialogue: vis('dialogue'), trade: !!document.querySelector('#trade:not(.closed)'), pause: vis('pause'), note: vis('note'), message: vis('message') };
    });
    modes.set(st.m, (modes.get(st.m) || 0) + 1);
    const wrong = (st.menu && st.m !== 'menu') || (st.dialogue && st.m !== 'dialogue') || (st.pause && st.m !== 'paused' && st.m !== 'title') || (st.note && st.m !== 'note') || (st.trade && st.m !== 'trade') || (st.message && st.m !== 'dead') || (st.m === 'play' && !st.locked);
    if (wrong) bad.push({ i, ...st });
    if (st.m === 'dead') { await page.keyboard.press('KeyE'); await page.waitForTimeout(400); }
    if (st.m === 'paused') { await page.evaluate(() => window.deepseam.G.input.lock()); }
  }
  // Return to play from wherever we are.
  for (let k = 0; k < 6; k++) { const m = await page.evaluate(() => window.deepseam.mode()); if (m === 'play') break; await page.keyboard.press('Escape'); await page.waitForTimeout(250); if (m === 'paused') await page.evaluate(() => window.deepseam.G.input.lock()); if (m === 'dead') await page.keyboard.press('KeyE'); }
  const end = await page.evaluate(() => ({ mode: window.deepseam.mode(), locked: window.deepseam.G.input.locked }));
  console.log('modes', JSON.stringify([...modes]), 'end', JSON.stringify(end));
  console.log('MISMATCHES', JSON.stringify(bad.slice(0, 10)), bad.length);
  console.log('ERRORS', JSON.stringify(errs.slice(0, 12)));
  await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 5000))]); process.exit(process.exitCode || 0);
})();
