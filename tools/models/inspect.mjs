// Dev tool: list meshes per glb with triangle counts and vertical extent (to tell head from body).
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
for (const f of process.argv.slice(2)) {
  const doc = await io.read(f);
  console.log('==', f.split('/').pop());
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh(); if (!mesh) continue;
    for (const p of mesh.listPrimitives()) {
      const pos = p.getAttribute('POSITION'); const idx = p.getIndices();
      let minY = 1e9, maxY = -1e9; const v = [];
      for (let i = 0; i < pos.getCount(); i++) { pos.getElement(i, v); minY = Math.min(minY, v[1]); maxY = Math.max(maxY, v[1]); }
      console.log(`  node=${node.getName()} mesh=${mesh.getName()} mat=${p.getMaterial() && p.getMaterial().getName()} tris=${(idx ? idx.getCount() : pos.getCount()) / 3} y=[${minY.toFixed(2)},${maxY.toFixed(2)}] morphs=${p.listTargets().length}`);
    }
  }
}
