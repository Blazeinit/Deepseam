const { chromium } = require('playwright');
async function run(browser, name, script) {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' | ')));
  await page.goto((process.env.DEEPSEAM_URL || 'http://localhost:5173/'));
  await page.waitForFunction(() => window.deepseam && window.deepseam.validate, null, { timeout: 60000 });
  await page.evaluate(() => { deepseam.play(); deepseam.alwaysCast(true); });
  await page.waitForTimeout(600);
  const h = {
    page, ev: (f, a) => page.evaluate(f, a), wait: (ms) => page.waitForTimeout(ms),
    until: (f, t = 60000) => page.waitForFunction(f, null, { timeout: t, polling: 200 }),
    log: (...a) => console.log(`[${name}]`, ...a),
    holdE: async (cond, t = 90000) => { await page.keyboard.down('KeyE'); await page.waitForFunction(cond, null, { timeout: t, polling: 200 }).catch(() => {}); await page.keyboard.up('KeyE'); },
  };
  await script(h);
  await page.waitForFunction(() => !document.getElementById('ending').classList.contains('hidden'), null, { timeout: 180000, polling: 300 }).catch(() => {});
  h.log('ENDING:', (await h.ev(() => document.getElementById('ending').innerText)).replace(/\n+/g, ' / '));
  await page.screenshot({ path: `end_${name}.png` });
  h.log('flags', await h.ev(() => JSON.stringify({ seen: deepseam.quest.flag('seenByGarrick'), method: deepseam.quest.flag('escapeMethod'), hostile: deepseam.quest.flag('garrickHostile') })));
  h.log('ERRORS', JSON.stringify(errs));
  await page.close();
}
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const which = process.argv[2] || 'ABC';

  if (which.includes('A')) await run(browser, 'A', async (h) => {
    // Ledger + Bram fed + Maren allied, then out-talk Garrick (Magic 3) for the key.
    await h.ev(() => { const q = deepseam.quest; q.giveItem('vanes_ledger'); q.setFlag('bramFed'); q.setFlag('marenAllied'); q.giveItem('iron_lockpick'); q.addXP('magic', 10); });
    await h.ev(() => { deepseam.tp(1.5, 18, -60.5); deepseam.look(5.6, 19.4, -70.2); });
    await h.until(() => !document.getElementById('dialogue').classList.contains('hidden'), 90000);
    h.log('garrick:', (await h.ev(() => document.getElementById('dlg-lines').innerText)).slice(0, 120).replace(/\n/g, ' '));
    await h.page.keyboard.press('Digit2'); await h.wait(700);  // [Vane's Ledger]
    h.log('choices:', (await h.ev(() => document.getElementById('dlg-choices').innerText)).replace(/\n/g, ' | '));
    await h.page.keyboard.press('Digit1'); await h.wait(700);  // spike call-out
    await h.page.keyboard.press('Digit1'); await h.wait(700);  // leave
    h.log('key', await h.ev(() => deepseam.quest.hasItem('gate_key')), 'fled', await h.ev(() => deepseam.quest.flag('garrickFled')));
    await h.wait(3000);
    await h.ev(() => { deepseam.tp(4, 18, -72.6); deepseam.look(4, 19.3, -74.5); });
    await h.until(() => document.querySelector('#prompt').textContent.includes('key'), 30000).catch(() => {});
    await h.page.keyboard.press('KeyE'); await h.wait(2500);
    await h.ev(() => { deepseam.tp(5.0, 18, -77.0); deepseam.look(6.2, 19.4, -78.2); });
    await h.until(() => document.querySelector('#prompt').textContent.includes('spike'), 30000).catch(() => {});
    await h.holdE(() => deepseam.quest.flag('spikePulled'));
    await h.wait(600);
    await h.page.keyboard.press('KeyE');
  });

  if (which.includes('B')) await run(browser, 'B', async (h) => {
    // Douse the brazier with a Shove from the dark stairs, torch out, sneak in through the gate vent.
    await h.ev(() => { deepseam.G.setTorch(false); deepseam.tp(1.0, 18, -63.0, 0, 0); deepseam.player.crouched = true; deepseam.look(2.7, 19.0, -69.4); });
    await h.wait(800);
    await h.ev(() => deepseam.cast('line-up'));
    await h.until(() => !deepseam.quest.flag('garrickBrazierLit'), 30000).catch(() => {});
    h.log('brazier out', !(await h.ev(() => deepseam.quest.flag('garrickBrazierLit'))), 'awareness', await h.ev(() => deepseam.G.garrick.awareness.toFixed(2)));
    // Through the vent above the gate (as if from stacked crates) and into the lift.
    await h.ev(() => { deepseam.tp(4, 21.25, -74.6, 0, 0); });
    await h.wait(1500);
    await h.ev(() => { deepseam.tp(5.0, 18, -77.0); deepseam.look(6.2, 19.4, -78.2); });
    await h.until(() => document.querySelector('#prompt').textContent.includes('spike'), 30000).catch(() => {});
    await h.holdE(() => deepseam.quest.flag('spikePulled'));
    await h.wait(600);
    await h.page.keyboard.press('KeyE');
  });

  if (which.includes('C')) await run(browser, 'C', async (h) => {
    // Burn Maren's barricade, leave Bram hungry, brew vitriol yourself, melt the hinges under fire.
    await h.ev(() => { deepseam.tp(-6, 9, -24.5); deepseam.look(-2, 10, -24.5); });
    await h.wait(700);
    await h.ev(() => deepseam.cast('triangle'));
    await h.until(() => deepseam.quest.flag('marenCampBurned'), 60000).catch(() => {});
    h.log('camp burned', await h.ev(() => deepseam.quest.flag('marenCampBurned')));
    await h.ev(() => { const q = deepseam.quest; q.giveItem('vitriol_flask'); q.setFlag('garrickHostile'); q.setFlag('seenByGarrick'); deepseam.player.hp = 100; });
    await h.ev(() => { deepseam.tp(4, 18, -72.6); deepseam.look(4, 19.3, -74.5); });
    await h.until(() => document.querySelector('#prompt').textContent.includes('vitriol'), 30000).catch(() => {});
    await h.holdE(() => deepseam.quest.flag('gateHingesMelted'), 120000);
    h.log('hinges melted', await h.ev(() => deepseam.quest.flag('gateHingesMelted')), 'hp', await h.ev(() => Math.round(deepseam.player.hp)));
    await h.ev(() => { deepseam.player.hp = 100; deepseam.tp(5.0, 18, -77.0); deepseam.look(6.2, 19.4, -78.2); });
    await h.until(() => document.querySelector('#prompt').textContent.includes('spike'), 30000).catch(() => {});
    await h.holdE(() => deepseam.quest.flag('spikePulled'));
    await h.wait(600);
    await h.ev(() => { deepseam.player.hp = 100; });
    await h.page.keyboard.press('KeyE');
  });
  await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 5000))]); process.exit(process.exitCode || 0);
})();
