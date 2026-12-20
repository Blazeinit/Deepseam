// Every usable thing in the Deeps (chests, the toll guard, levers, gates, locks, ore veins,
// memory fragments, cracked walls, merchants...) must be targetable by the interaction ray when
// you stand in front of it and look at it, the way a player does before pressing E.
// Then the castle toll is paid with a real E press.
//   node ../deepsuse.cjs
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 320, height: 200 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('deepseam.settings.v1', JSON.stringify({ quality: 'low' })); } catch (e) { /* */ } });
  const page = await ctx.newPage();
  const errs = [], fails = [];
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  await page.goto((process.env.DEEPSEAM_URL || 'http://localhost:5173/'));
  await page.waitForFunction(() => window.deepseam && window.deepseam.validate, null, { timeout: 60000 });
  await page.evaluate(() => { const d = window.deepseam; d.play(); d.G.player.hp = d.G.player.maxHp = 1e6; });
  await page.mouse.click(160, 100); await page.waitForTimeout(300);

  const res = await page.evaluate(async () => {
    const d = window.deepseam, G = d.G;
    const THREE = await import('/node_modules/.vite/deps/three.js');
    const box = new THREE.Box3(), c = new THREE.Vector3();
    const out = { total: 0, ok: 0, missed: [], skipped: [] };
    for (const reg of G.deeps.regions) {
      for (const r of G.deeps.regions) for (const cr of (r.creatures ? r.creatures.list : [])) { cr.state = 'dead'; cr.root.visible = false; }
      const usables = [];
      reg.content.traverse((o) => { if (o.userData.interact && o.userData.interact.kind === 'use') usables.push(o); });
      for (const o of usables) {
        box.setFromObject(o); if (box.isEmpty()) continue;
        box.getCenter(c);
        const name = (o.userData.interact.id || o.name || o.type) + ' @' + [c.x, c.y, c.z].map((v) => v.toFixed(1)).join(',');
        out.total++;
        // Wake its region up (terrain is live only near you), then stand 1.8 m away on open
        // floor, on whichever side has room, and look at its centre.
        if (!reg.active) { d.tp(c.x, c.y + 0.5, c.z); G.deeps.warm(G.player.feet); await new Promise((r) => setTimeout(r, 300)); }
        // Try every side with floor to stand on; it counts if any one of them works (a lever on
        // a wall is only reachable from the room side).
        let tried = 0, hit = false, last = null, lastT = null;
        for (let k = 0; k < 16 && !hit; k++) {
          const a = (k / 16) * Math.PI * 2, x = c.x + Math.sin(a) * 1.8, z = c.z + Math.cos(a) * 1.8;
          // Floor: a built floor (castle decks, stairs: box colliders) or the cave terrain.
          let fl = -Infinity, clear = true;
          for (const s of G.physics.statics) {
            if (x < s.min.x - 0.3 || x > s.max.x + 0.3 || z < s.min.z - 0.3 || z > s.max.z + 0.3) continue;
            if (s.max.y <= box.min.y + 0.6) { if (x >= s.min.x && x <= s.max.x && z >= s.min.z && z <= s.max.z) fl = Math.max(fl, s.max.y); }
            else if (s.min.y < box.min.y + 2) clear = false; // a wall or counter where we'd stand
          }
          const T = G.physics.terrainFor(x, z, box.min.y + 0.5);
          if (T && T.sdfAt(x, z) < -0.5) fl = Math.max(fl, T.floorAt(x, z));
          if (!clear || !(fl > -Infinity) || Math.abs(fl - box.min.y) > 1.6) continue;
          tried++;
          d.tp(x, fl + 0.05, z);
          G.deeps.warm(G.player.feet);
          // The fog culler re-checks 4x a second: give it a beat after the first teleport.
          await new Promise((r) => setTimeout(r, tried === 1 ? 700 : 120));
          // Hidden things (opened gates lifted away, taken loot) aren't on offer.
          let shown = true; for (let p = o; p; p = p.parent) if (!p.visible) shown = false;
          if (!shown) break;
          d.look(c.x, c.y, c.z);
          await new Promise((r) => setTimeout(r, 150));
          const t = d.target();
          for (let p = t && t.object; p; p = p.parent) if (p === o) hit = true;
          last = [x, fl, z]; lastT = t;
        }
        let shown = true; for (let p = o; p; p = p.parent) if (!p.visible) shown = false;
        if (!shown) { out.skipped.push(name + ' (hidden)'); out.total--; continue; }
        if (!tried) { out.skipped.push(name + ' (no floor to stand on nearby)'); out.total--; continue; }
        if (hit) out.ok++;
        else out.missed.push(name + ' from ' + tried + ' spots, last ' + last.map((v) => v.toFixed(1)).join(',') + (lastT ? ' (ray stopped on ' + (lastT.kind || '?') + ')' : ''));
      }
    }
    return out;
  });
  console.log(`usable objects in the Deeps: ${res.total}, targetable: ${res.ok}`);
  if (res.skipped.length) console.log('skipped', JSON.stringify(res.skipped));
  if (res.missed.length) { console.log('NOT TARGETABLE', JSON.stringify(res.missed, null, 1)); fails.push(`${res.missed.length} of ${res.total} usable things in the Deeps can't be targeted`); }
  if (res.total < 20) fails.push(`only ${res.total} usables found: the Deeps didn't populate?`);

  // The toll, paid the real way: stand at the guard, look at him, press E.
  await page.evaluate(async () => {
    const d = window.deepseam, G = d.G;
    G.quest.state.scrip = (G.quest.state.scrip || 0) + 5;
    const f = G.deeps.regions.find((r) => r.id === 'great_cavern').field;
    d.tp(237.4, f.floorAt(237.4, -93.6) + 0.05, -93.6); G.deeps.warm(G.player.feet);
    await new Promise((r) => setTimeout(r, 600));
    d.look(238.6, -11.0, -94.6);
    await new Promise((r) => setTimeout(r, 300));
  });
  await page.keyboard.press('KeyE'); await page.waitForTimeout(500);
  const paid = await page.evaluate(() => window.deepseam.quest.flag('tollPaid'));
  console.log('toll paid with E:', paid);
  if (!paid) fails.push('pressing E at the Duskhold toll guard did nothing');
  console.log('ERRORS', JSON.stringify(errs.concat(fails)));
  await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 5000))]); process.exit(0);
})();
