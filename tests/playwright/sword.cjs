// Sword usability: with real keyboard + mouse, can the player ready the blade and swing it after
// every situation a session goes through? Prints one line per situation and fails on any miss.
//   node ../sword.cjs            (desktop)      node ../sword.cjs touch   (iPhone landscape, Strike button)
const { chromium } = require('playwright');
const TOUCH = process.argv[2] === 'touch';
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext(TOUCH
    ? { viewport: { width: 852, height: 393 }, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' }
    : { viewport: { width: 960, height: 540 } });
  const page = await ctx.newPage();
  const errs = [], fails = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  await page.goto((process.env.DEEPSEAM_URL || 'http://localhost:5173/') + (TOUCH ? '?touch=1' : ''));
  await page.waitForFunction(() => window.deepseam && window.deepseam.validate, null, { timeout: 60000 });
  const ev = (f, a) => page.evaluate(f, a);
  const wait = (ms) => page.waitForTimeout(ms);
  const cdp = TOUCH ? await ctx.newCDPSession(page) : null;
  const touchBtn = async (b, hold = 80) => {
    const r = await ev((s) => { const e = document.querySelector(`#touch [data-b="${s}"]`); if (!e) return null; const q = e.getBoundingClientRect(); return [q.x + q.width / 2, q.y + q.height / 2]; }, b);
    if (!r) return false;
    const pt = [{ x: r[0], y: r[1], id: 3, radiusX: 5, radiusY: 5, force: 1 }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt }); await wait(hold);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await wait(150);
    return true;
  };
  await ev(() => { const d = window.deepseam; d.play(); d.G.combat._swings = 0; const m = d.G.combat; const rel = m._release.bind(m); m._release = function () { this._swings++; return rel(); }; });
  // Capture the pointer the way a player does: click the game.
  if (!TOUCH) { await page.mouse.click(480, 270); await wait(400); }
  const st = () => ev(() => { const d = window.deepseam, G = d.G, c = G.combat; return { mode: d.mode(), locked: G.input.locked, drawn: c.drawn, state: c.state, swings: c._swings, weapon: G.quest.state.equipped.weapon || null, stamina: Math.round(G.player.stamina), held: !!G.props.held }; });
  const regain = async () => {
    if (TOUCH) return;
    const s0 = await st();
    if (s0.mode === 'paused') {
      // The game may still be re-capturing the pointer: let it settle before clicking Resume.
      await wait(1500);
      if ((await st()).mode === 'paused') { await page.click('#resume-btn', { timeout: 5000 }).catch(() => {}); await wait(400); }
    }
    else if (s0.mode === 'play' && !s0.locked) { await page.mouse.click(480, 270); await wait(400); }
  };
  const ready = async () => { if (!(await st()).drawn) { if (TOUCH) await touchBtn('attack'); else await page.keyboard.press('KeyR'); await wait(300); } };
  const strike = async () => {
    if (TOUCH) await touchBtn('attack', 90);
    else { await page.mouse.move(480, 270); await page.mouse.down(); await wait(90); await page.mouse.up(); }
    await wait(1200);
  };
  const check = async (name, { readyFirst = true } = {}) => {
    // Let any previous swing finish (the sim runs slowly under SwiftShader).
    await page.waitForFunction(() => ['idle', 'block'].includes(window.deepseam.G.combat.state), null, { timeout: 15000 }).catch(() => {});
    if (readyFirst) await ready();
    const before = (await st()).swings;
    await strike();
    const s = await st();
    const ok = s.swings > before;
    console.log(ok ? 'OK  ' : 'MISS', name.padEnd(30), JSON.stringify(s));
    if (!ok) fails.push(name);
    return ok;
  };

  // 1. Pick up the shortblade by the culvert with E (real interaction), then ready + swing.
  await ev(() => { window.deepseam.tp(-5.6, 0, 5.4); window.deepseam.look(-5.6, 0.05, 6.4); });
  await page.waitForFunction(() => document.querySelector('#prompt').textContent.includes('Take'), null, { timeout: 20000 }).catch(() => {});
  if (TOUCH) await touchBtn('use'); else await page.keyboard.press('KeyE');
  await wait(500);
  console.log('picked up:', JSON.stringify(await st()));
  await ev(() => window.deepseam.tp(-2, 0, 5.2));
  await check('fresh pickup');
  await check('second swing (already drawn)', { readyFirst: false });

  // 2. Bag open/close.
  if (TOUCH) { await touchBtn('bag'); await wait(400); await ev(() => document.querySelector('#menu .mt-close').click()); }
  else { await page.keyboard.press('Tab'); await wait(400); await page.keyboard.press('Tab'); }
  await wait(400);
  const bagState = await st(); console.log('after closing bag:', bagState.mode, 'captured', bagState.locked);
  if (!TOUCH && bagState.mode !== 'play') fails.push('closing the bag left the game ' + bagState.mode);
  await regain();
  await check('after bag', { readyFirst: false });

  // 3. Dialogue with Bram, closed with Escape / Back.
  await ev(() => window.deepseam.talk('bram')); await wait(800);
  await ev(() => document.querySelector('#dialogue') && window.deepseam.G.closeDialogue ? window.deepseam.G.closeDialogue() : null);
  if (!TOUCH) await page.keyboard.press('Escape'); else await touchBtn('back');
  await wait(500); await regain();
  await check('after dialogue', { readyFirst: false });

  // 4. Grab a loose object (E), drop it, then fight again.
  const grabbed = await ev(() => { const d = window.deepseam, G = d.G; const p = G.props.props.find((q) => q.type !== 'item' && q.mesh && q.mesh.visible && q.mesh.position.distanceTo(G.player.feet) < 12); if (!p) return false; const r = G.props.grab(p, G.player); return !r; });
  if (grabbed) { await wait(200); if (TOUCH) await touchBtn('use'); else await page.keyboard.press('KeyE'); await wait(300); }
  await check('after carrying an object' + (grabbed ? '' : ' (none near)'));

  // 5. Torch toggled, item inspected.
  if (!TOUCH) { await page.keyboard.press('KeyF'); await wait(200); await page.keyboard.press('KeyF'); await wait(200); }
  await check('after torch toggle', { readyFirst: false });

  // 6. Quick-save, quick-load.
  await ev(() => window.deepseam.saves.save('quick')); await wait(300);
  await ev(() => window.deepseam.quickLoad()); await wait(1200);
  await regain();
  await check('after quick-load');

  // 7. Death and respawn.
  await ev(() => { const G = window.deepseam.G; G.player.hp = 1; G.hurtPlayer({ dmg: 999, from: G.player.feet, type: 'test' }); }); await wait(1500);
  console.log('dead mode:', (await st()).mode);
  if (TOUCH) await touchBtn('retry'); else await ev(() => { const b = [...document.querySelectorAll('button')].find((x) => /try again|respawn|rise/i.test(x.textContent) && x.offsetParent); if (b) b.click(); });
  await wait(1500); await regain();
  await check('after death + respawn');

  // 8. Tired (low stamina) - the swing should still give feedback rather than nothing.
  await page.waitForFunction(() => window.deepseam.G.combat.state === 'idle', null, { timeout: 10000 }).catch(() => {});
  await ev(() => { const G = window.deepseam.G; G.player.stamina = 0; G.combat.regenDelay = 30; }); // hold regen so the tap really lands tired
  if (TOUCH) await touchBtn('attack', 90); else { await page.mouse.down(); await wait(90); await page.mouse.up(); }
  await wait(250);
  const tired = await ev(() => document.querySelector('#toasts') ? document.querySelector('#toasts').textContent : '');
  console.log('low stamina toast:', JSON.stringify(tired.slice(-80)));
  if (!/winded/i.test(tired)) fails.push('no feedback when too tired to swing');
  await wait(1200);
  await ev(() => { const G = window.deepseam.G; G.player.stamina = G.player.maxStamina; G.combat.regenDelay = 0; });

  // 9. In the Deeps (Hollowdeep).
  await ev(() => { const d = window.deepseam, G = d.G; const reg = G.deeps.regions.find((q) => q.field.contains(420, 20)); d.tp(420, reg.field.floorAt(420, 20) + 0.1, 20); G.deeps.warm(G.player.feet); });
  await wait(2500);
  await check('in the Deeps', { readyFirst: false });

  console.log('FAILS', JSON.stringify(fails));
  console.log('ERRORS', JSON.stringify(errs.concat(fails.map((f) => 'sword: ' + f))));
  await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 5000))]); process.exit(0);
})();
