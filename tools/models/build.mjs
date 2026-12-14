// Deepseam — build the shipped character models from the Quaternius CC0 sources.
//
//   node tools/models/build.mjs [srcDir]
//
// srcDir defaults to tools/models/.src (fetch it with tools/models/fetch.sh: a CC0 mirror of the
// Quaternius Universal Base Characters, Modular Character Outfits and Universal Animation Library).
// Writes optimised .glb files to public/models/quaternius/:
//   base_{male,female}.glb            body + head + eyes + brows (one rig: root/pelvis/spine_01..)
//   outfit_{sex}_{peasant,ranger}.glb clothing layered on the base (same rig)
//   hair_*.glb                        hair / beard shells (same rig)
//   *_lod.glb                         the same, simplified for crowds of NPCs
//   anims.glb                         the animation clips the game uses, meshes stripped
// Every file: deduplicated, pruned, textures -> WebP <= 1024 px, meshopt-compressed
// (three.js: GLTFLoader.setMeshoptDecoder). Sources are CC0 1.0 (Quaternius) — see LICENSE.txt.

import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, resample, textureCompress, meshopt, simplify, weld, mergeDocuments, unpartition } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const SRC = path.resolve(process.argv[2] || 'tools/models/.src');
const OUT = path.resolve('public/models/quaternius');
fs.mkdirSync(OUT, { recursive: true });
await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

const MODELS = [
  ['characters/Superhero_Male.glb', 'base_male'], ['characters/Superhero_Female.glb', 'base_female'],
  ['outfits/Male_Peasant.glb', 'outfit_male_peasant'], ['outfits/Female_Peasant.glb', 'outfit_female_peasant'],
  ['outfits/Male_Ranger.glb', 'outfit_male_ranger'], ['outfits/Female_Ranger.glb', 'outfit_female_ranger'],
  ['hair/Hair_SimpleParted.glb', 'hair_parted'], ['hair/Hair_Buzzed.glb', 'hair_buzzed'], ['hair/Hair_BuzzedFemale.glb', 'hair_buzzed_f'],
  ['hair/Hair_Long.glb', 'hair_long'], ['hair/Hair_Buns.glb', 'hair_buns'], ['hair/Hair_Beard.glb', 'hair_beard'],
];
// Clips the game plays (idle/locomotion/work/talk/combat/hurt/death, plus the shambling set for husks).
const CLIPS = new Set([
  'Idle_Loop', 'Idle_Talking_Loop', 'Idle_Torch_Loop', 'Walk_Loop', 'Jog_Fwd_Loop', 'Sprint_Loop', 'Crouch_Idle_Loop', 'Crouch_Fwd_Loop',
  'Death01', 'Hit_Chest', 'Hit_Head', 'Interact', 'PickUp_Table', 'Sitting_Idle_Loop', 'Sitting_Talking_Loop', 'Fixing_Kneeling',
  'Sword_Attack', 'Sword_Idle', 'Spell_Simple_Shoot', 'Spell_Simple_Idle_Loop', 'Roll', 'Punch_Jab', 'Dance_Loop',
  'Idle_Lantern_Loop', 'Idle_FoldArms_Loop', 'Chest_Open', 'Consume', 'Sword_Block', 'Sword_Regular_A', 'Sword_Regular_B', 'Sword_Regular_C',
  'Sword_Regular_Combo', 'Hit_Knockback', 'Yes', 'Idle_No_Loop', 'Zombie_Idle_Loop', 'Zombie_Walk_Fwd_Loop', 'Zombie_Scratch',
  'Walk_Carry_Loop', 'TreeChopping_Loop', 'LayToIdle',
]);

const kb = (f) => Math.round(fs.statSync(f).size / 1024);
async function finish(doc, out, { lod = 0 } = {}) {
  const steps = [dedup(), weld(), prune({ keepAttributes: false })];
  if (lod) steps.push(simplify({ simplifier: MeshoptSimplifier, ratio: lod, error: 0.002 }));
  steps.push(textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [lod ? 512 : 1024, lod ? 512 : 1024], quality: 82 }));
  steps.push(meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  await doc.transform(...steps);
  await io.write(out, doc);
}

const report = [];
for (const [rel, name] of MODELS) {
  const src = path.join(SRC, rel);
  if (!fs.existsSync(src)) { console.warn('missing', src); continue; }
  for (const lod of [0, 0.35]) {
    const doc = await io.read(src);
    for (const a of doc.getRoot().listAnimations()) a.dispose();      // clips come from anims.glb
    const out = path.join(OUT, `${name}${lod ? '_lod' : ''}.glb`);
    await finish(doc, out, { lod });
    report.push([path.basename(out), kb(src), kb(out)]);
  }
}

// Bodies under outfits: every body-skin vertex looks along its normal (both ways, +-REACH m) for
// the outfit's cloth surface. If cloth is there and the skin isn't at least MARGIN under it, the
// skin is pushed inward by exactly the shortfall. Skin under real holes (rips, open collars) has
// no cloth along its normal and stays where it is, so it still shows through them.
const REACH = 0.1, MARGIN = 0.018, CELL = 0.1, FOOT_Y = 0.13;   // every outfit has boots: skin below FOOT_Y is removed
async function clothSurface(file) {
  const doc = await io.read(path.join(SRC, file));
  const tris = [];                                         // flat [ax,ay,az,bx,by,bz,cx,cy,cz]
  for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
    const mat = prim.getMaterial();
    if (mat && /regular/i.test(mat.getName())) continue;   // the outfit's own skin pieces aren't cloth
    const pos = prim.getAttribute('POSITION'), idx = prim.getIndices();
    const ia = idx ? idx.getArray() : Array.from({ length: pos.getCount() }, (_, k) => k);
    const a = [], b = [], c = [];
    for (let t = 0; t < ia.length; t += 3) { pos.getElement(ia[t], a); pos.getElement(ia[t + 1], b); pos.getElement(ia[t + 2], c); tris.push([...a, ...b, ...c]); }
  }
  const grid = new Map(), key = (x, y, z) => `${x},${y},${z}`, cl = (v) => Math.floor(v / CELL);
  tris.forEach((t, n) => {
    const x0 = cl(Math.min(t[0], t[3], t[6])), x1 = cl(Math.max(t[0], t[3], t[6]));
    const y0 = cl(Math.min(t[1], t[4], t[7])), y1 = cl(Math.max(t[1], t[4], t[7]));
    const z0 = cl(Math.min(t[2], t[5], t[8])), z1 = cl(Math.max(t[2], t[5], t[8]));
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) { const k = key(x, y, z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(n); }
  });
  // Signed distance along n to the nearest cloth hit within +-REACH (Moller-Trumbore on the line).
  return (px, py, pz, nx, ny, nz) => {
    const seen = new Set(); let best = null;
    const cx = cl(px), cy = cl(py), cz = cl(pz);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
      const list = grid.get(key(cx + a, cy + b, cz + c)); if (!list) continue;
      for (const n of list) {
        if (seen.has(n)) continue; seen.add(n);
        const t = tris[n];
        const e1x = t[3] - t[0], e1y = t[4] - t[1], e1z = t[5] - t[2], e2x = t[6] - t[0], e2y = t[7] - t[1], e2z = t[8] - t[2];
        const hx = ny * e2z - nz * e2y, hy = nz * e2x - nx * e2z, hz = nx * e2y - ny * e2x;
        const det = e1x * hx + e1y * hy + e1z * hz; if (Math.abs(det) < 1e-12) continue;
        const f = 1 / det, sx = px - t[0], sy = py - t[1], sz = pz - t[2];
        const u = f * (sx * hx + sy * hy + sz * hz); if (u < 0 || u > 1) continue;
        const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
        const v = f * (nx * qx + ny * qy + nz * qz); if (v < 0 || u + v > 1) continue;
        const d = f * (e2x * qx + e2y * qy + e2z * qz);
        if (Math.abs(d) <= REACH && (best === null || Math.abs(d) < Math.abs(best))) best = d;
      }
    }
    return best;
  };
}
for (const sex of ['male', 'female']) for (const outfit of ['peasant', 'ranger']) {
  const cloth = await clothSurface(`outfits/${sex[0].toUpperCase() + sex.slice(1)}_${outfit[0].toUpperCase() + outfit.slice(1)}.glb`);
  for (const lod of [0, 0.35]) {
    const doc = await io.read(path.join(SRC, `characters/Superhero_${sex[0].toUpperCase() + sex.slice(1)}.glb`));
    for (const a of doc.getRoot().listAnimations()) a.dispose();
    let removed = 0, kept = 0;
    for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
      const mat = prim.getMaterial();
      if (!mat || !/superhero/i.test(mat.getName())) continue;     // only the body skin, never eyes / brows
      const pos = prim.getAttribute('POSITION'), nrm = prim.getAttribute('NORMAL');
      const v = [], n = [];
      for (let i = 0; i < pos.getCount(); i++) {
        pos.getElement(i, v); nrm.getElement(i, n);
        const d = cloth(v[0], v[1], v[2], n[0], n[1], n[2]);
        if (d === null || d >= MARGIN) { kept++; continue; }         // no cloth here, or already deep enough
        const push = d - MARGIN;                                        // negative: inward
        pos.setElement(i, [v[0] + n[0] * push, v[1] + n[1] * push, v[2] + n[2] * push]);
        removed++;
      }
      // Feet: the toes are longer than the boots' toe caps, so the foot skin goes entirely.
      const idx = prim.getIndices(), src = idx.getArray(), keepTris = [], p3 = [];
      const low = (k) => { pos.getElement(k, p3); return p3[1] < FOOT_Y; };
      for (let t = 0; t < src.length; t += 3) if (!(low(src[t]) && low(src[t + 1]) && low(src[t + 2]))) keepTris.push(src[t], src[t + 1], src[t + 2]);
      idx.setArray(pos.getCount() > 65535 ? new Uint32Array(keepTris) : new Uint16Array(keepTris));
    }
    const out = path.join(OUT, `body_${sex}_${outfit}${lod ? '_lod' : ''}.glb`);
    await finish(doc, out, { lod });
    report.push([path.basename(out) + ` (${removed} verts pushed under cloth, ${kept} untouched)`, kb(path.join(SRC, `characters/Superhero_${sex[0].toUpperCase() + sex.slice(1)}.glb`)), kb(out)]);
  }
}

// Outfits' own bare-skin pieces (arms under sleeves, MI_Regular_*) get the same treatment against
// their outfit's cloth, so the skin under a sleeve can't poke through it either.
for (const sex of ['male', 'female']) for (const outfit of ['peasant', 'ranger']) {
  const file = `outfits/${sex[0].toUpperCase() + sex.slice(1)}_${outfit[0].toUpperCase() + outfit.slice(1)}.glb`;
  const cloth = await clothSurface(file);
  for (const lod of [0, 0.35]) {
    const doc = await io.read(path.join(SRC, file));
    for (const a of doc.getRoot().listAnimations()) a.dispose();
    let pushed = 0;
    for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
      const mat = prim.getMaterial();
      if (!mat || !/regular/i.test(mat.getName())) continue;
      const pos = prim.getAttribute('POSITION'), nrm = prim.getAttribute('NORMAL'); const v = [], n = [];
      for (let i = 0; i < pos.getCount(); i++) {
        pos.getElement(i, v); nrm.getElement(i, n);
        const d = cloth(v[0], v[1], v[2], n[0], n[1], n[2]);
        if (d === null || d >= MARGIN) continue;
        const push = d - MARGIN; pos.setElement(i, [v[0] + n[0] * push, v[1] + n[1] * push, v[2] + n[2] * push]); pushed++;
      }
    }
    const out = path.join(OUT, `outfit_${sex}_${outfit}${lod ? '_lod' : ''}.glb`);
    await finish(doc, out, { lod });
    report.push([path.basename(out) + ` (${pushed} skin verts under sleeves)`, kb(path.join(SRC, file)), kb(out)]);
  }
}

// Animations: both library halves merged into one file, meshes stripped, unused clips dropped.
{
  const target = await io.read(path.join(SRC, 'animations/UAL1.glb'));
  const second = await io.read(path.join(SRC, 'animations/UAL2.glb'));
  const firstNodes = new Map(target.getRoot().listNodes().map((n) => [n.getName(), n]));
  mergeDocuments(target, second);
  await target.transform(unpartition());
  const root = target.getRoot();
  // One skeleton: point the second library's channels at the first library's bones (same names),
  // then drop the duplicate skeleton (three.js would rename it root_1, pelvis_1, ... and the clips
  // would animate nothing).
  for (const a of root.listAnimations()) for (const ch of a.listChannels()) {
    const n = ch.getTargetNode();
    if (n && firstNodes.get(n.getName()) && firstNodes.get(n.getName()) !== n) ch.setTargetNode(firstNodes.get(n.getName()));
  }
  const scenes = root.listScenes();
  for (const sc of scenes.slice(1)) sc.dispose();
  const keep = new Set(firstNodes.values());
  for (const n of root.listNodes()) if (!keep.has(n)) n.dispose();
  const seen = new Set();
  for (const a of root.listAnimations()) {
    const n = a.getName();
    if (!CLIPS.has(n) || seen.has(n)) a.dispose(); else seen.add(n);
  }
  // Bones keep only rotation; root/pelvis keep translation too (the body's travel). Scale keys
  // and per-bone translation keys are constant on this rig and are most of the file.
  for (const a of root.listAnimations()) {
    for (const ch of a.listChannels()) {
      const n = ch.getTargetNode(), p = ch.getTargetPath(), name = n ? n.getName() : '';
      if (p === 'scale' || (p === 'translation' && name !== 'root' && name !== 'pelvis')) { const smp = ch.getSampler(); ch.dispose(); if (smp && !smp.listParents().some((x) => x.propertyType === 'AnimationChannel')) smp.dispose(); }
    }
  }
  for (const node of root.listNodes()) if (node.getMesh()) node.setMesh(null);
  for (const m of root.listMeshes()) m.dispose();
  await target.transform(resample({ tolerance: 0.002 }), dedup(), prune({ keepLeaves: true }), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
  const out = path.join(OUT, 'anims.glb');
  await io.write(out, target);
  report.push(['anims.glb', kb(path.join(SRC, 'animations/UAL1.glb')) + kb(path.join(SRC, 'animations/UAL2.glb')), kb(out)]);
  console.log('clips kept:', [...seen].length, '/', CLIPS.size, [...CLIPS].filter((c) => !seen.has(c)).join(', ') || '(all found)');
}

fs.writeFileSync(path.join(OUT, 'LICENSE.txt'), [
  'Character models and animations in this folder are by Quaternius (https://quaternius.com),',
  'released under CC0 1.0 Universal (public domain): https://creativecommons.org/publicdomain/zero/1.0/',
  'Packs: Universal Base Characters, Modular Character Outfits - Fantasy, Universal Animation Library 1 & 2.',
  'Optimised for Deepseam by tools/models/build.mjs (WebP textures, meshopt compression, LOD simplification).',
  'Support the author: https://www.patreon.com/quaternius', '',
].join('\n'));
let total = 0;
for (const [f, a, b] of report) { total += b; console.log(`${f.padEnd(30)} ${String(a).padStart(6)} KB -> ${String(b).padStart(5)} KB`); }
console.log('total shipped', total, 'KB');
