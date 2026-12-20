// Full phone flow at iPhone 15 Pro size (touch): new game -> skip -> card -> play, then every UI screen.
const { chromium } = require('playwright');
const P = process.argv[2] || 'p2';
const portrait = process.argv[3] === 'portrait';
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: portrait ? { width: 393, height: 852 } : { width: 852, height: 393 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' | ')));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await page.goto((process.env.DEEPSEAM_URL || 'http://localhost:5173/'));
  await page.waitForTimeout(7000);
  const cdp = await ctx.newCDPSession(page);
  const tp = (id, x, y) => ({ x, y, id, radiusX: 5, radiusY: 5, force: 1 });
  const tapAt = async (x, y) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [tp(7, x, y)] }); await page.waitForTimeout(60); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await page.waitForTimeout(300); };
  const tap = async (sel) => { const r = await page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const q = e.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }, sel); if (!r) { console.log('missing', sel); return; } await tapAt(r[0], r[1]); };
  const mode = () => page.evaluate(() => (window.deepseam ? window.deepseam.mode() : 'NO-DS ' + location.href + ' ' + document.readyState));
  const shot = (n) => page.screenshot({ path: `${P}_${n}.png` });
  await tap('#title-controls'); await shot('controls'); await tap('#title-controls');
  await tap('#start-btn'); await page.waitForTimeout(1500);
  console.log('after start', await mode()); await shot('cutscene');
  await tap('#touch [data-b="skip"]'); await page.waitForTimeout(1500);
  console.log('after skip1', await mode());
  await tap('#touch [data-b="skip"]');
  await page.waitForFunction(() => window.deepseam.mode() === 'register', null, { timeout: 20000 }); await page.waitForTimeout(800);
  console.log('after skip2', await mode()); await shot('card');
  for (let k = 0; k < 4; k++) { await tap('#register .cc-next'); await page.waitForTimeout(500); }
  await page.waitForFunction(() => ['play', 'paused'].includes(window.deepseam.mode()), null, { timeout: 25000 }).catch(() => {}); await page.waitForTimeout(800);
  console.log('after sign', await mode()); await shot('play');
  // Inventory with items + an item sheet
  await page.evaluate(() => { const q = window.deepseam.G.quest; ['rusty_shortblade', 'iron_lockpick', 'cooked_meat'].forEach((i) => q.giveItem(i)); });
  await tap('#touch [data-b="bag"]'); await page.waitForTimeout(500); await shot('menu_inv');
  await tap('#menu .tile[data-id="rusty_shortblade"]'); await shot('menu_sheet');
  await tap('#item-sheet [data-a="q1"]'); await tap('#item-sheet [data-a="use"]'); await shot('menu_equipped');
  for (const w of ['character', 'journal', 'map', 'runes']) { await tap(`#menu .menu-tabs [data-w="${w}"]`); await page.waitForTimeout(200); await shot('menu_' + w); }
  await tap('#menu .mt-close'); console.log('after close', await mode());
  await shot('play_quick');
  await page.evaluate(() => window.deepseam.talk('bram')); await page.waitForTimeout(1200); await shot('dialogue');
  await tap('#touch [data-b="back"]'); console.log('after dlg back', await mode());
  await page.evaluate(() => window.deepseam.G.openTrade('quartermaster')); await page.waitForTimeout(600); await shot('trade');
  await tap('#trade .wx'); console.log('after trade back', await mode());
  await page.evaluate(() => window.deepseam.G.openNote(Object.keys(window.deepseam.G.quest ? {} : {})[0] || 'bram_scrap')); await page.waitForTimeout(500); await shot('note');
  await tap('#touch [data-b="back"]'); console.log('after note back', await mode());
  await tap('#touch [data-b="pause"]'); await shot('pause'); console.log('pause', await mode());
  await tap('#resume-btn'); console.log('resume', await mode());
  await page.evaluate(() => window.deepseam.G.die('test')); await page.waitForTimeout(1200); await shot('dead');
  await tap('#touch [data-b="respawn"]'); await page.waitForTimeout(600); console.log('after respawn', await mode());
  console.log('ERRORS', JSON.stringify(errs));
  await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 5000))]); process.exit(process.exitCode || 0);
})();
