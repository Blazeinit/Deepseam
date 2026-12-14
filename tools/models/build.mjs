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

// Bodies under outfits: wherever an outfit covers the base body (outfit surface within COVER m),
// the skin is pulled SHRINK m inward so it can never poke through cloth.
const COVER = 0.035, SHRINK = 0.012;
async function outfitPoints(file) {
  const doc = await io.read(path.join(SRC, file));
  const pts = [];
  for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
    const mat = prim.getMaterial();
    if (mat && /regular/i.test(mat.getName())) continue;          // the outfit's own skin pieces don't cover
    const pos = prim.getAttribute('POSITION'); const v = [];
    for (let i = 0; i < pos.getCount(); i++) { pos.getElement(i, v); pts.push(v[0], v[1], v[2]); }
  }
  // Spatial hash for nearest checks.
  const grid = new Map(), key = (x, y, z) => `${Math.floor(x / COVER)},${Math.floor(y / COVER)},${Math.floor(z / COVER)}`;
  for (let i = 0; i < pts.length; i += 3) { const k = key(pts[i], pts[i + 1], pts[i + 2]); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); }
  return (x, y, z) => {
    const cx = Math.floor(x / COVER), cy = Math.floor(y / COVER), cz = Math.floor(z / COVER);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
      const list = grid.get(`${cx + a},${cy + b},${cz + c}`); if (!list) continue;
      for (const i of list) { const dx = pts[i] - x, dy = pts[i + 1] - y, dz = pts[i + 2] - z; if (dx * dx + dy * dy + dz * dz < COVER * COVER) return true; }
    }
    return false;
  };
}
for (const sex of ['male', 'female']) for (const outfit of ['peasant', 'ranger']) {
  const near = await outfitPoints(`outfits/${sex[0].toUpperCase() + sex.slice(1)}_${outfit[0].toUpperCase() + outfit.slice(1)}.glb`);
  for (const lod of [0, 0.35]) {
    const doc = await io.read(path.join(SRC, `characters/Superhero_${sex[0].toUpperCase() + sex.slice(1)}.glb`));
    for (const a of doc.getRoot().listAnimations()) a.dispose();
    let removed = 0, kept = 0;
    for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
      const mat = prim.getMaterial();
      if (!mat || !/superhero/i.test(mat.getName())) continue;     // trim only the body skin, never eyes / brows
      // Covered skin is pulled in under the cloth (along -normal) instead of deleted: it can't poke
      // through any more, and it still shows through the outfits' torn / cut-out patches.
      const pos = prim.getAttribute('POSITION'), nrm = prim.getAttribute('NORMAL');
      const v = [], n = [];
      for (let i = 0; i < pos.getCount(); i++) {
        pos.getElement(i, v);
        if (!near(v[0], v[1], v[2])) { kept++; continue; }
        nrm.getElement(i, n);
        pos.setElement(i, [v[0] - n[0] * SHRINK, v[1] - n[1] * SHRINK, v[2] - n[2] * SHRINK]);
        removed++;
      }
    }
    const out = path.join(OUT, `body_${sex}_${outfit}${lod ? '_lod' : ''}.glb`);
    await finish(doc, out, { lod });
    report.push([path.basename(out) + ` (${removed} verts pulled in, ${kept} untouched)`, kb(path.join(SRC, `characters/Superhero_${sex[0].toUpperCase() + sex.slice(1)}.glb`)), kb(out)]);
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
