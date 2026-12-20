const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  page.on('pageerror', e => errs.push('pageerror: ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' | ')));
  await page.goto((process.env.DEEPSEAM_URL || 'http://localhost:5173/'));
  await page.waitForFunction(() => window.deepseam && window.deepseam.validate, null, { timeout: 60000 });
  const ev = (f, a) => page.evaluate(f, a);
  const log = (...a) => console.log(...a);
  const until = (f, t = 60000) => page.waitForFunction(f, null, { timeout: t, polling: 200 });
  await ev(() => { deepseam.play(); deepseam.alwaysCast(true); });
  await page.waitForTimeout(800);

  // 1) Spark the barricade
  await ev(() => { deepseam.tp(-6.5, 2.6, -11); deepseam.look(-6.5, 3.6, -14); });
  await page.waitForTimeout(600);
  log('spark:', JSON.stringify(await ev(() => deepseam.cast('triangle'))));
  await until(() => deepseam.quest.flag('shaftBarricadeBurned'), 90000);
  log('barricade burned:', await ev(() => deepseam.quest.flag('shaftBarricadeBurned')), 'magic xp', await ev(() => deepseam.quest.state.skills.magic.xp));

  // 2) Ladder: walk north into the shaft and climb
  await ev(() => deepseam.tp(-6.5, 2.6, -18.5, 0, 0));
  await page.keyboard.down('KeyW');
  await until(() => deepseam.player.feet.y > 8.9 && deepseam.player.feet.z < -22.3, 120000).catch(() => {});
  await page.keyboard.up('KeyW');
  log('after ladder: y', await ev(() => deepseam.player.feet.y.toFixed(2)), 'z', await ev(() => deepseam.player.feet.z.toFixed(2)), 'room', await ev(() => deepseam.room()), 'foundryReached', await ev(() => deepseam.quest.flag('foundryReached')));

  // 3) Floodgate: Unbind, then hold E on the valve
  await ev(() => { deepseam.tp(8.2, 0, 2.6); deepseam.look(9.5, 1.25, 2.6); });
  await page.waitForTimeout(600);
  await ev(() => deepseam.cast('circle'));
  await page.waitForTimeout(400);
  log('floodgate lock open:', await ev(() => deepseam.G.locks.find(l => l.name.startsWith('Floodgate')).open));
  await until(() => document.querySelector('#prompt').textContent.includes('valve'), 20000).catch(() => {});
  await page.keyboard.down('KeyE');
  await until(() => deepseam.quest.flag('floodgateOpened'), 90000).catch(() => {});
  await page.keyboard.up('KeyE');
  log('floodgateOpened', await ev(() => deepseam.quest.flag('floodgateOpened')));

  // 4) Skitterers alive + states
  log('skitterers', await ev(() => deepseam.G.enemies.list.map(b => b.dead ? 'dead' : b.state).join(',')));

  // 5) Tool chest (Lock 2) with Bram's pick, take ledger
  await ev(() => { deepseam.quest.giveItem('iron_lockpick'); deepseam.tp(-13.6, 9, -34.4); deepseam.look(-15.1, 9.4, -34.4); });
  await until(() => document.querySelector('#prompt').textContent.includes('Pick the lock'), 20000).catch(() => {});
  log('chest prompt:', await ev(() => document.querySelector('#prompt').textContent));
  await page.keyboard.down('KeyE');
  await until(() => deepseam.quest.flag('toolChestOpened'), 90000).catch(() => {});
  await page.keyboard.up('KeyE');
  await page.waitForTimeout(500);
  await page.keyboard.press('KeyE'); // take ledger
  await page.waitForTimeout(1500);
  log('ledger:', await ev(() => deepseam.quest.hasItem('vanes_ledger')), 'lockpicking', await ev(() => deepseam.quest.skill('lockpicking')));
  await page.keyboard.press('KeyE'); // close note
  await page.waitForTimeout(500);

  // 6) Maren: talk through boards, show ledger
  await ev(() => { deepseam.tp(-4.6, 9, -24.5); deepseam.look(-2, 10.2, -24.5); });
  await until(() => document.querySelector('#prompt').textContent.includes('Call through'), 20000).catch(() => {});
  await page.keyboard.press('KeyE');
  await until(() => !document.getElementById('dialogue').classList.contains('hidden'), 20000).catch(() => {});
  log('maren:', (await ev(() => document.getElementById('dlg-choices').innerText)).replace(/\n/g, ' | '));
  await page.keyboard.press('Digit1'); await page.waitForTimeout(600); // show ledger
  await page.keyboard.press('Digit1'); await page.waitForTimeout(600); // now you believe me
  log('allied', await ev(() => deepseam.quest.flag('marenAllied')), 'vitriol', await ev(() => deepseam.quest.hasItem('vitriol_flask')));
  for (let i = 0; i < 4; i++) { if (await ev(() => !document.getElementById('dialogue').classList.contains('hidden'))) { const n = await ev(() => document.querySelectorAll('#dlg-choices li').length); await page.keyboard.press('Digit' + n); await page.waitForTimeout(500); } }

  // 7) Vent grate: pull with Shove from the floor
  await ev(() => { deepseam.tp(-12, 9, -40.5); deepseam.look(-16, 12.8, -40.5); });
  await page.waitForTimeout(500);
  await ev(() => deepseam.cast('line-down'));
  await page.waitForTimeout(800);
  log('grate removed', await ev(() => deepseam.quest.flag('ventGrateRemoved')));

  console.log('ERRORS', JSON.stringify(errs, null, 1));
  await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 5000))]); process.exit(process.exitCode || 0);
})();
