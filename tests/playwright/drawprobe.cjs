const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage();
  const errs = [], BUDGET = 300;
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
  page.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
  await page.goto((process.env.DEEPSEAM_URL || 'http://localhost:5173/')); await page.waitForTimeout(9000);
  const spots = JSON.parse(process.argv[2] || '[[462.7,-43.4,128.6],[420,null,20],[-2,0.1,5]]');
  for (const sp of spots) {
    const r = await page.evaluate(async ([x, y, z]) => {
      const d = window.deepseam, G = d.G; d.play();
      if (y == null) { const reg = G.deeps.regions.find((q) => q.field.contains(x, z)); y = reg.field.floorAt(x, z) + 0.1; }
      d.tp(x, y, z, 1.5, 0); G.deeps.warm(G.player.feet);
      await new Promise((res) => setTimeout(res, 2500));
      // Count visible meshes per top-level group (walk up to a direct child of the scene or of a region content group).
      const cam = G.camera; const fr = new (cam.projectionMatrix.constructor)(); 
      const counts = new Map(); let total = 0;
      G.scene.traverseVisible((o) => {
        if (!o.isMesh && !o.isInstancedMesh && !o.isPoints && !o.isLine && !o.isSprite) return;
        total++;
        let p = o, path = [];
        while (p && p.parent && p.parent !== G.scene) { path.unshift(p.name || p.type); p = p.parent; }
        const key = (p.name || p.type) + ' > ' + (path[1] || '') ;
        counts.set(key, (counts.get(key) || 0) + 1);
      });
      const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 14);
      return { at: [x, y, z].map((v) => +v.toFixed(1)), room: G.rooms.current && G.rooms.current.id, calls: G.renderer.info.render.calls, visibleMeshes: total, top };
    }, sp);
    console.log(JSON.stringify(r));
    if (r.calls > BUDGET) errs.push(`over budget: ${r.room} ${r.calls} calls > ${BUDGET}`);
  }
  console.log('ERRORS', JSON.stringify(errs));
  await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 5000))]); process.exit(process.exitCode || 0);
})();
