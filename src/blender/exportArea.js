// Deepseam — take an area of the running game into Blender (dev only; docs/BLENDER.md).
//
//   deepseam.exportGLB('world')          the hand-built start rooms (Bram's cave .. Guard Post)
//   deepseam.exportGLB('great_cavern')   a Deeps region by id (great_cavern, glowcap_grotto,
//                                        hollowdeep, barrow); every rock chunk is built for it
//   deepseam.exportGLB('level:<name>')   a level loaded from public/levels/
//   ?export=<area>                       the same, from the URL, once the world has loaded
//
// Downloads deepseam_<area>.glb (glTF binary, Y up, metres, world coordinates) with three groups:
//   geometry   every visible mesh, materials converted to glTF PBR (custom rock shaders become a
//              MeshStandardMaterial with vertex colours; instanced decor becomes ordinary meshes)
//   colliders  the area's physics boxes as COL_<n> meshes (translucent red), so the level loader
//              reads them back as colliders if you re-export the file as a level
//   markers    SPAWN_player / ENEMY_<type> empties
// Not exported: dynamic props (crates, items), NPCs, bosses, lights and particle effects.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G } from '../game.js';
import { PLAYER_SPAWN } from '../world.js';
import { STREAM_CELL } from '../deeps/streamer.js';

const KEEP = ['position', 'normal', 'uv', 'color'];

/** The area's roots, collider filter and markers; plus a cleanup for anything built just for export. */
function resolveArea(area) {
  if (area === 'world' || area === 'start') {
    const roots = [G.world.group];
    const b = new THREE.Box3().setFromObject(G.world.group).expandByScalar(0.5);
    const inRegion = (x, z) => (G.deeps ? G.deeps.regions : []).some((r) => x > r.bounds[0] && x < r.bounds[2] && z > r.bounds[1] && z < r.bounds[3]);
    return {
      roots,
      statics: (s) => b.containsPoint(center(s)) && !inRegion(_c.x, _c.z),
      markers: [{ name: 'SPAWN_player', x: PLAYER_SPAWN.x, y: PLAYER_SPAWN.y, z: PLAYER_SPAWN.z, yaw: PLAYER_SPAWN.yaw || 0 }],
      cleanup() {},
    };
  }
  if (area.startsWith('level:')) {
    const L = G.levels && G.levels.levels.get(area.slice(6));
    if (!L) throw new Error(`no loaded level "${area.slice(6)}"`);
    return {
      roots: [L.group],
      statics: (s) => L.statics.includes(s),
      markers: L.spawn ? [{ name: 'SPAWN_player', ...L.spawn }] : [],
      creatures: L.regions.map((r) => r.creatures).filter(Boolean),
      cleanup() {},
    };
  }
  const r = G.deeps && G.deeps.regions.find((q) => q.id === area);
  if (!r) throw new Error(`unknown area "${area}" (world, level:<name>, or ${(G.deeps ? G.deeps.regions : []).map((q) => q.id).join(', ')})`);
  // Only the chunks near you exist: build the rest now, and hand them back afterwards.
  const tempChunks = [], tempDecor = [];
  for (const c of r.chunks) if (!c.mesh && c.state === 'idle') { r.buildChunk(c); tempChunks.push(c); }
  const [x0, z0, x1, z1] = r.bounds;
  for (let a = Math.floor(x0 / STREAM_CELL); a * STREAM_CELL < x1; a++) {
    for (let b = Math.floor(z0 / STREAM_CELL); b * STREAM_CELL < z1; b++) {
      const key = a + ',' + b;
      if (r.overlapsCell(a, b) && !r.decorCells.has(key)) { r.buildDecor(a, b); tempDecor.push(key); }
    }
  }
  return {
    roots: [r.group],
    statics: (s) => { const c = center(s); return c.x > x0 && c.x < x1 && c.z > z0 && c.z < z1 && c.y > r.field.yMin - 10 && c.y < r.field.yMax + 10; },
    markers: [],
    creatures: r.creatures ? [r.creatures] : [],
    cleanup() {
      for (const c of tempChunks) r.disposeChunk(c);
      for (const k of tempDecor) r.disposeDecor(k);
    },
  };
}

const _c = new THREE.Vector3();
function center(s) { return _c.set((s.min.x + s.max.x) / 2, (s.min.y + s.max.y) / 2, (s.min.z + s.max.z) / 2); }

function exportable(tex) {
  if (!tex || !tex.isTexture || tex.isCompressedTexture || tex.isCubeTexture || tex.isDataTexture || tex.isRenderTargetTexture) return null;
  const im = tex.image;
  if (!im || !im.width) return null;
  const ok = (typeof HTMLCanvasElement !== 'undefined' && im instanceof HTMLCanvasElement) || (typeof HTMLImageElement !== 'undefined' && im instanceof HTMLImageElement)
    || (typeof ImageBitmap !== 'undefined' && im instanceof ImageBitmap) || (typeof OffscreenCanvas !== 'undefined' && im instanceof OffscreenCanvas);
  return ok ? tex : null;
}

function uniformColor(mat) {
  const u = mat.uniforms || {};
  for (const k of ['color', 'uColor', 'diffuse', 'tint', 'baseColor', 'uTint']) if (u[k] && u[k].value && u[k].value.isColor) return u[k].value;
  return null;
}

/** Any three.js material -> something glTF stores faithfully (Standard, or Basic as unlit). */
function makeConverter() {
  const cache = new Map();
  return (mat, hasColors) => {
    const key = mat.uuid + (hasColors ? 'c' : '');
    if (cache.has(key)) return cache.get(key);
    let out;
    if (mat.isMeshBasicMaterial) {
      out = new THREE.MeshBasicMaterial({ color: mat.color, map: exportable(mat.map), transparent: mat.transparent, opacity: mat.opacity, side: mat.side, vertexColors: hasColors && mat.vertexColors });
    } else {
      out = new THREE.MeshStandardMaterial({ side: mat.side, transparent: mat.transparent, opacity: mat.opacity });
      if (mat.color) out.color.copy(mat.color);
      else out.color.copy(uniformColor(mat) || new THREE.Color(hasColors ? 0xffffff : 0x77706a));
      out.vertexColors = hasColors && (mat.vertexColors || mat.isShaderMaterial || !mat.color);
      if (mat.isMeshStandardMaterial) {
        // Roughness/metalness maps are left out: glTF packs them into one texture, which the
        // exporter rebuilds (and warns about) per material. Scalars keep the look close enough.
        out.roughness = mat.roughness; out.metalness = mat.metalness;
        out.normalMap = exportable(mat.normalMap);
      } else if (mat.isMeshPhongMaterial) {
        out.roughness = Math.max(0.2, 1 - (mat.shininess || 30) / 100); out.metalness = 0;
      } else { out.roughness = 0.9; out.metalness = 0; }
      out.map = exportable(mat.map);
      if (mat.emissive && (mat.emissive.r + mat.emissive.g + mat.emissive.b) > 0) {
        out.emissive.copy(mat.emissive); out.emissiveIntensity = Math.min(1, mat.emissiveIntensity ?? 1);
        out.emissiveMap = exportable(mat.emissiveMap);
      }
    }
    out.name = mat.name || mat.type.replace(/Material$/, '').toLowerCase();
    cache.set(key, out);
    return out;
  };
}

/** Only the attributes glTF/Blender use; normals normalised; interleaved data copied out. */
function makeSlimmer() {
  const cache = new Map();
  return (geo) => {
    if (cache.has(geo.uuid)) return cache.get(geo.uuid);
    const g = new THREE.BufferGeometry();
    for (const k of KEEP) {
      let a = geo.attributes[k];
      if (!a) continue;
      if (a.isInterleavedBufferAttribute) {
        const arr = new Float32Array(a.count * a.itemSize);
        for (let i = 0; i < a.count; i++) for (let j = 0; j < a.itemSize; j++) arr[i * a.itemSize + j] = a.getComponent(i, j);
        a = new THREE.BufferAttribute(arr, a.itemSize, a.normalized);
      }
      if (k === 'normal') {
        let bad = false;
        for (let i = 0; i < a.count && !bad; i++) { const l = a.getX(i) ** 2 + a.getY(i) ** 2 + a.getZ(i) ** 2; if (Math.abs(l - 1) > 0.0005) bad = true; }
        if (bad) {
          a = new THREE.BufferAttribute(new Float32Array(a.count * 3), 3);
          const src = geo.attributes.normal, v = new THREE.Vector3();
          for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(src, i); if (v.lengthSq() < 1e-12) v.set(0, 1, 0); v.normalize(); a.setXYZ(i, v.x, v.y, v.z); }
        }
      }
      g.setAttribute(k, a);
    }
    if (geo.index) g.setIndex(geo.index);
    for (const gr of geo.groups) g.addGroup(gr.start, gr.count, gr.materialIndex);
    cache.set(geo.uuid, g);
    return g;
  };
}

export async function exportGLB(area = 'world', { download = true } = {}) {
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
  const A = resolveArea(String(area));
  const out = new THREE.Group(); out.name = 'deepseam_' + String(area).replace(/[^\w-]+/g, '_');
  const geoG = new THREE.Group(); geoG.name = 'geometry';
  const colG = new THREE.Group(); colG.name = 'colliders';
  const mkG = new THREE.Group(); mkG.name = 'markers';
  out.add(geoG, colG, mkG);
  const convert = makeConverter(), slim = makeSlimmer();
  const names = new Map();
  const unique = (n) => { const base = (n || 'mesh').replace(/[^\w.-]+/g, '_').slice(0, 48) || 'mesh'; const k = (names.get(base) || 0) + 1; names.set(base, k); return k === 1 ? base : `${base}_${k}`; };
  const stats = { area: String(area), meshes: 0, instanced: 0, colliders: 0, markers: 0 };
  const _m = new THREE.Matrix4(), _w = new THREE.Matrix4();

  const addMesh = (o) => {
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    if (mats.every((m) => !m || m.visible === false)) return;
    const g = slim(o.geometry);
    if (!g.attributes.position) return;
    const hasColors = !!g.attributes.color;
    const mat = Array.isArray(o.material) ? o.material.map((m) => convert(m, hasColors)) : convert(o.material, hasColors);
    if (o.isInstancedMesh) {
      // Instanced decor -> ordinary meshes: a few become separate objects, many merge into one.
      const n = o.count;
      if (n <= 24) {
        for (let i = 0; i < n; i++) {
          o.getMatrixAt(i, _m);
          const m = new THREE.Mesh(g, mat); m.name = unique(o.name || 'decor');
          _w.multiplyMatrices(o.matrixWorld, _m).decompose(m.position, m.quaternion, m.scale);
          geoG.add(m); stats.meshes++;
        }
      } else {
        const parts = [];
        for (let i = 0; i < n; i++) { o.getMatrixAt(i, _m); parts.push(g.clone().applyMatrix4(_w.multiplyMatrices(o.matrixWorld, _m))); }
        const merged = mergeGeometries(parts, false);
        if (merged) { const m = new THREE.Mesh(merged, mat); m.name = unique((o.name || 'decor') + '_x' + n); geoG.add(m); stats.meshes++; }
      }
      stats.instanced++;
      return;
    }
    const m = new THREE.Mesh(g, mat);
    m.name = unique(o.name || (o.parent && o.parent.name) || 'mesh');
    o.matrixWorld.decompose(m.position, m.quaternion, m.scale);
    geoG.add(m); stats.meshes++;
  };

  try {
    for (const root of A.roots) {
      root.updateMatrixWorld(true);
      const visit = (o, depth) => {
        if (o.userData.cullDynamic) return;                         // creatures / bosses: markers instead
        if (depth > 1 && !o.visible && !o.userData._culled) return; // hidden on purpose (opened gates, the dead)
        if (o.isMesh && !o.isSkinnedMesh) addMesh(o);
        for (const c of o.children) visit(c, depth + 1);
      };
      visit(root, 0);
    }
  } finally {
    A.cleanup();
  }

  // Colliders as boxes Blender shows (and the level loader reads back) as COL_*.
  const colMat = new THREE.MeshStandardMaterial({ color: 0xd03030, transparent: true, opacity: 0.35, name: 'collider' });
  const unit = new THREE.BoxGeometry(1, 1, 1);
  for (const s of G.physics.statics) {
    if (s.body || !A.statics(s)) continue;
    const sx = s.max.x - s.min.x, sy = s.max.y - s.min.y, sz = s.max.z - s.min.z;
    if (!(sx > 0 && sy > 0 && sz > 0) || sx > 2000 || sz > 2000) continue;
    const m = new THREE.Mesh(unit, colMat);
    m.name = `COL_${stats.colliders}${s.tag && s.tag !== 'world' ? '_' + String(s.tag).replace(/\W+/g, '') : ''}`;
    m.position.set((s.min.x + s.max.x) / 2, (s.min.y + s.max.y) / 2, (s.min.z + s.max.z) / 2);
    m.scale.set(sx, sy, sz);
    colG.add(m); stats.colliders++;
  }
  // Markers: the player spawn, each creature at its home.
  const marker = (name, x, y, z, yaw = 0, extras = {}) => {
    const o = new THREE.Object3D(); o.name = unique(name); o.position.set(x, y, z); o.rotation.y = yaw; Object.assign(o.userData, extras);
    mkG.add(o); stats.markers++;
  };
  for (const mk of A.markers) marker(mk.name, mk.x, mk.y, mk.z, mk.yaw);
  for (const mgr of A.creatures || []) for (const c of mgr.list) marker('ENEMY_' + c.type, c.home.x, c.home.y, c.home.z, 0, { enemy: c.type });

  const result = await new GLTFExporter().parseAsync(out, { binary: true, onlyVisible: false, maxTextureSize: 2048 });
  stats.bytes = result.byteLength;
  stats.file = out.name + '.glb';
  if (download) {
    const url = URL.createObjectURL(new Blob([result], { type: 'model/gltf-binary' }));
    const a = document.createElement('a');
    a.href = url; a.download = stats.file;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 20000);
  }
  unit.dispose(); colMat.dispose();
  console.info(`[deepseam] exported ${stats.file}: ${stats.meshes} meshes, ${stats.colliders} colliders, ${stats.markers} markers, ${(stats.bytes / 1048576).toFixed(1)} MB`);
  return stats;
}
