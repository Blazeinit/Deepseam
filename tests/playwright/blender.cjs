// Blender link end to end (docs/BLENDER.md):
//   1. headless Blender (bpy) + the Deepseam Link add-on author the Sample Yard and export it to
//      public/levels/sample_yard.glb + levels.json; the add-on's marker operators work headless
//   2. the game loads it with ?level=sample_yard and starts you at SPAWN_player
//   3. real W key: across the WALK floor, up the WALK ramp onto the deck, stopped by the COL wall
//   4. the ENEMY_crawler spawns and chases you; E picks up the ITEM_ potion; the lamp is pooled
//   5. re-export a changed level: the game hot-swaps it in place (no reload, nothing duplicated)
//   6. game -> Blender: deepseam.exportGLB('world') downloads a .glb that bpy imports
// Python with bpy: $DEEPSEAM_BPY (a python that can `import bpy`) or $DEEPSEAM_BLENDER (blender).
// The committed sample_yard.glb / levels.json are put back afterwards.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '../..');
const LEVELS = path.join(ROOT, 'public/levels');
const URL0 = process.env.DEEPSEAM_URL || 'http://localhost:5173/';
const OUT = process.cwd();

function pythonCmd() {
  if (process.env.DEEPSEAM_BLENDER) return { bin: process.env.DEEPSEAM_BLENDER, pre: ['-b', '--factory-startup', '--python-exit-code', '1', '-P'], sep: ['--'] };
  const cands = [process.env.DEEPSEAM_BPY, '/tmp/claude-0/s/602581845419/scratchpad/bvenv/bin/python'].filter(Boolean);
  for (const c of cands) if (fs.existsSync(c)) return { bin: c, pre: [], sep: [] };
  return { bin: 'blender', pre: ['-b', '--factory-startup', '--python-exit-code', '1', '-P'], sep: ['--'] };
}
const PY = pythonCmd();
function runPy(script, args) {
  return execFileSync(PY.bin, [...PY.pre, script, ...PY.sep, ...args], { cwd: ROOT, encoding: 'utf8', timeout: 240000, stdio: ['ignore', 'pipe', 'pipe'] });
}
const author = (variant) => {
  const out = runPy(path.join(ROOT, 'tools/blender/make_sample_yard.py'), [ROOT, String(variant), '1']);
  return (out.match(/EXPORTED .*/) || ['(no EXPORTED line)'])[0];
};

(async () => {
  const errs = [];
  const fail = (m) => { errs.push('FAIL: ' + m); console.log('FAIL', m); };
  const check = (ok, m) => { console.log(ok ? 'ok  ' : 'FAIL', m); if (!ok) errs.push('FAIL: ' + m); };
  // Keep the committed files to put back at the end.
  const backup = {};
  for (const f of ['levels.json', 'sample_yard.glb']) { const p = path.join(LEVELS, f); backup[f] = fs.existsSync(p) ? fs.readFileSync(p) : null; }
  let browser;
  try {
    // 1) Author + export from headless Blender.
    console.log('blender:', PY.bin);
    console.log(author(1));
    const man = JSON.parse(fs.readFileSync(path.join(LEVELS, 'levels.json'), 'utf8'));
    const entry = (Array.isArray(man) ? man : man.levels).find((e) => e.file === 'sample_yard.glb');
    check(entry && entry.enabled === true, 'manifest entry sample_yard.glb enabled ' + JSON.stringify(entry));
    // The add-on's operators (panel buttons) work headless too.
    const opPy = path.join(OUT, 'blender_ops.py');
    fs.writeFileSync(opPy, [
      'import sys, bpy',
      `sys.path.insert(0, ${JSON.stringify(path.join(ROOT, 'tools/blender'))})`,
      'import deepseam_link as d',
      'bpy.ops.wm.read_factory_settings(use_empty=True)',
      'd.register()',
      `bpy.context.scene.deepseam.project_dir = ${JSON.stringify(ROOT)}`,
      'ids = d.item_ids(bpy.context.scene.deepseam.project_dir)',
      'bpy.context.scene.deepseam.item_pick = "healing_draught"',
      'for k in ("COLLIDER", "WALK", "SPAWN", "ENEMY", "ITEM", "LIGHT"): bpy.ops.deepseam.add_marker(kind=k)',
      'print("OPS", sorted(o.name for o in bpy.data.objects), len(ids))',
      // Export button + export-on-save, into a throwaway project folder.
      `fake = ${JSON.stringify(path.join(OUT, 'fakeproj'))}`,
      'import os, json, time',
      'os.makedirs(os.path.join(fake, "src"), exist_ok=True); open(os.path.join(fake, "package.json"), "w").write("{}")',
      's = bpy.context.scene.deepseam; s.project_dir = fake; s.source = "SCENE"; s.level_name = "ops probe"',
      'r1 = bpy.ops.deepseam.export_level()',
      'glb = os.path.join(fake, "public", "levels", "ops_probe.glb"); t1 = os.path.getmtime(glb); time.sleep(1.1)',
      's.auto_export = True',
      'bpy.ops.wm.save_as_mainfile(filepath=os.path.join(fake, "probe.blend"))',
      'man = json.load(open(os.path.join(fake, "public", "levels", "levels.json")))',
      'print("EXPORTOP", r1, os.path.getmtime(glb) > t1, man)',
      'd.unregister()',
    ].join('\n'));
    const opsOut = runPy(opPy, []);
    const ops = (opsOut.match(/OPS .*/) || ['OPS none'])[0];
    console.log(ops);
    const expOp = (opsOut.match(/EXPORTOP .*/) || ['EXPORTOP none'])[0];
    console.log(expOp);
    check(/\{'FINISHED'\} True \[\{'file': 'ops_probe.glb', 'enabled': True\}\]/.test(expOp), 'export button and export-on-save write the .glb and levels.json');
    check(/COL_wall/.test(ops) && /WALK_floor/.test(ops) && /SPAWN_player/.test(ops) && /ENEMY_crawler/.test(ops) && /ITEM_healing_draught/.test(ops) && /LIGHT_lamp/.test(ops), 'add-on marker operators');

    // 2) Load the game at the level.
    browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
    const ctx = await browser.newContext({ viewport: { width: 800, height: 450 }, acceptDownloads: true });
    const page = await ctx.newPage();
    page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !/GPU stall|GL Driver/.test(m.text())) errs.push(m.type() + ': ' + m.text().slice(0, 300)); });
    page.on('pageerror', (e) => errs.push('pageerror: ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' | ')));
    await page.goto(URL0 + '?level=sample_yard');
    const ev = (f, a) => page.evaluate(f, a);
    const until = (f, t = 60000, a) => page.waitForFunction(f, a, { timeout: t, polling: 250 });
    await until(() => window.deepseam && window.deepseam.validate && deepseam.G.levels && deepseam.G.levels.levels.has('sample_yard') && deepseam.mode() === 'play' && Math.abs(deepseam.player.feet.z - 308) < 0.5, 120000);
    const info = await ev(() => {
      const G = deepseam.G, L = G.levels.levels.get('sample_yard');
      G.player.maxHp = G.player.hp = 9999;
      window.__hits = []; G.hurtPlayer = (h) => { window.__hits.push(h.source); return {}; };
      window.__noReload = 42;
      const f = L.fields[0];
      return { counts: L.counts, warnings: L.warnings, spawn: L.spawn, feet: [G.player.feet.x, G.player.feet.y, G.player.feet.z].map((v) => +v.toFixed(2)),
        room: G.rooms.current && G.rooms.current.id, light: L.lights.map((l) => [+l.intensity.toFixed(2), l.distance]),
        floor: [f.floorAt(-300, 300), f.floorAt(-300, 284), f.floorAt(-300, 276.5)].map((v) => +v.toFixed(2)), wallSdf: +f.sdfAt(-300, 275.5).toFixed(2) };
    });
    console.log('level', JSON.stringify(info));
    check(info.counts.walk === 3 && info.counts.col === 3 && info.counts.enemy === 1 && info.counts.item === 1 && info.counts.light === 1 && !info.warnings.length, 'level contents');
    check(Math.abs(info.feet[0] + 300) < 0.3 && Math.abs(info.feet[2] - 308) < 0.3 && Math.abs(info.feet[1]) < 0.2, 'started at SPAWN_player');
    check(info.light[0] && info.light[0][0] > 1, 'lamp registered through the light pool');
    check(info.floor[0] === 0 && Math.abs(info.floor[1] - 1.5) < 0.1 && Math.abs(info.floor[2] - 3) < 0.05 && info.wallSdf > 0, 'walk field: floor, ramp, deck, wall carved');
    await page.screenshot({ path: 'blender_spawn.png' });

    // 3) Walk north with the real W key: floor -> ramp -> deck -> the COL wall.
    await ev(() => { deepseam.player.yaw = 0; deepseam.player.pitch = 0; window.__walk = { maxY: -9, onRamp: false, states: {}, minD: 99 };
      deepseam.G.updaters.push(() => { const p = deepseam.player.feet, w = window.__walk; w.maxY = Math.max(w.maxY, p.y); if (p.z < 287 && p.z > 281 && p.y > 0.4 && p.y < 2.6) w.onRamp = true;
        const c = deepseam.G.levels.levels.get('sample_yard').regions[0].creatures.list[0]; if (c) { w.states[c.state] = 1; w.minD = Math.min(w.minD, Math.hypot(c.pos.x - p.x, c.pos.z - p.z)); } }); });
    await page.keyboard.down('KeyW');
    await until(() => deepseam.player.feet.z < 277.5 && deepseam.player.feet.y > 2.8, 240000).catch(() => {});
    await page.waitForTimeout(6000); // keep pushing into the wall
    const walk = await ev(() => ({ feet: [deepseam.player.feet.x, deepseam.player.feet.y, deepseam.player.feet.z].map((v) => +v.toFixed(2)), ...window.__walk, hits: window.__hits.length }));
    await page.keyboard.up('KeyW');
    console.log('walk', JSON.stringify(walk));
    check(walk.onRamp, 'walked up the ramp');
    check(walk.feet[1] > 2.9 && walk.feet[1] < 3.2, 'standing on the deck (y=3)');
    check(walk.feet[2] > 276.2 && walk.feet[2] < 277.5, 'blocked by the COL wall at z=276');
    await page.screenshot({ path: 'blender_wall.png' });
    // 4) The crawler noticed you and came for you.
    check(walk.states.chase && (walk.minD < 2.5 || walk.hits > 0), `crawler chased (states ${Object.keys(walk.states)}, closest ${walk.minD.toFixed(1)} m, ${walk.hits} bites)`);
    // Pick up the potion with E.
    await ev(() => { deepseam.tp(-297, 0, 306.6, 0, 0); deepseam.look(-297, 0.1, 305); });
    await until(() => document.querySelector('#prompt').textContent.includes('Healing Draught'), 30000).catch(() => {});
    console.log('prompt:', await ev(() => document.querySelector('#prompt').textContent.trim().slice(0, 80)));
    await page.keyboard.press('KeyE');
    await until(() => deepseam.quest.hasItem('healing_draught'), 30000).catch(() => {});
    check(await ev(() => deepseam.quest.hasItem('healing_draught')), 'picked up ITEM_healing_draught');

    // 5) Re-export from Blender with a change: hot swap in place.
    const count = () => ev(async () => {
      const G = deepseam.G, { ROOMS } = await import('/src/rooms/rooms.js');
      const L = G.levels.levels.get('sample_yard'), wall = L.statics.find((s) => s.max.y > 6);
      return { statics: G.physics.statics.length, terrains: G.physics.terrains.length, updaters: G.updaters.length, managers: G.creatureManagers.length,
        targets: G.combat.targets.length, rooms: ROOMS.length, props: G.props.props.length, restorers: G.restorers.length, swaps: G.levels.swaps,
        wallZ: wall && +wall.max.z.toFixed(2), items: L.items.map((i) => i.key), creatures: L.regions[0].creatures.list.length, noReload: window.__noReload,
        sdf: +L.fields[0].sdfAt(-300, 277.5).toFixed(2) };
    });
    const before = await count();
    console.log('before swap', JSON.stringify(before));
    console.log(author(2));
    await until(() => deepseam.G.levels.swaps >= 1, 60000).catch(() => {});
    const after = await count();
    console.log('after swap ', JSON.stringify(after));
    check(after.swaps === 1 && after.noReload === 42, 'hot-swapped without a page reload');
    check(after.wallZ === 278 && after.sdf > 0, 'the moved COL wall is live (z=278)');
    for (const k of ['statics', 'terrains', 'updaters', 'managers', 'targets', 'rooms', 'restorers']) check(after[k] === before[k], `no leftovers: ${k} ${before[k]} -> ${after[k]}`);
    check(after.creatures === 1, 'one crawler after the swap');
    check(after.items.join() === 'ITEM_tin_ration', 'taken potion not put back, new ration spawned: ' + after.items.join());
    check(after.props === before.props + 1, `props ${before.props} -> ${after.props}`);
    await page.screenshot({ path: 'blender_swapped.png' });

    // 6) Game -> Blender: export an area and import it with bpy.
    const [dl, stats] = await Promise.all([page.waitForEvent('download', { timeout: 300000 }), ev(() => deepseam.exportGLB('world'))]);
    const glb = path.join(OUT, dl.suggestedFilename());
    await dl.saveAs(glb);
    console.log('export', JSON.stringify(stats));
    const impPy = path.join(OUT, 'blender_import.py');
    fs.writeFileSync(impPy, [
      'import sys, bpy',
      'bpy.ops.wm.read_factory_settings(use_empty=True)',
      `bpy.ops.import_scene.gltf(filepath=${JSON.stringify(glb)})`,
      'o = bpy.data.objects',
      'print("IMPORT", len([x for x in o if x.type == "MESH"]), len([x for x in o if x.name.startswith("COL_")]), "SPAWN_player" in o, "colliders" in o)',
    ].join('\n'));
    const imp = (runPy(impPy, []).match(/IMPORT .*/) || ['IMPORT none'])[0];
    console.log(imp);
    const [, nMesh, nCol, hasSpawn, hasCols] = imp.split(' ');
    check(+nMesh === stats.meshes + stats.colliders && +nCol === stats.colliders && nCol > 50 && hasSpawn === 'True' && hasCols === 'True', 'Blender imports the exported area (meshes, COL_ boxes, SPAWN_player)');
  } catch (e) {
    fail(String(e && e.stack || e).slice(0, 600));
  } finally {
    if (browser) await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 5000))]);
    for (const [f, buf] of Object.entries(backup)) { const p = path.join(LEVELS, f); if (buf) fs.writeFileSync(p, buf); else if (fs.existsSync(p)) fs.unlinkSync(p); }
  }
  console.log('ERRORS', JSON.stringify(errs, null, 1));
  process.exit(errs.length ? 1 : 0);
})();
