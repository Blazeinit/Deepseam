// Dev-only (npm run dev): clipping review harness. Renders people with magenta skin in many poses so any
// skin poking through cloth is obvious. Import from a page on the dev server: import("/tools/models/clipcheck.js").
import * as THREE from 'three';
import { buildPerson } from '/src/characters/quaternius.js';
// Dev-only clipping review: renders people with magenta skin in many poses / angles.
export async function run(cases, { w = 230, h = 330 } = {}) {
  document.body.innerHTML = '<div id="row" style="display:flex;flex-wrap:wrap;background:#222;width:1610px"></div>';
  const row = document.getElementById('row');
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(w, h); r.outputColorSpace = THREE.SRGBColorSpace;
  for (const c of cases) {
    const p = await buildPerson({ ...c.spec, tints: { skin: '#ff00ff', hair: c.spec.hairTint || '#3b2d22', outfit: '#ffffff' } });
    p.play(c.role, 0); p.update(c.t ?? 0.5);
    const sc = new THREE.Scene(); sc.background = new THREE.Color(0x2a2a2a);
    sc.add(new THREE.HemisphereLight(0xffffff, 0x444444, 2.4)); const d = new THREE.DirectionalLight(0xffffff, 1.5); d.position.set(1, 2, 3); sc.add(d);
    p.root.rotation.y = c.yaw || 0; sc.add(p.root);
    const box = new THREE.Box3().setFromObject(p.root); const ctr = box.getCenter(new THREE.Vector3()); const hh = box.max.y - box.min.y;
    const cam = new THREE.PerspectiveCamera(30, w / h, 0.05, 30);
    const zoom = c.zoom || 1; const ty = c.focusY != null ? c.focusY : ctr.y;
    cam.position.set(ctr.x, ty + 0.1, ctr.z + (hh * 2.1) / zoom); cam.lookAt(ctr.x, ty, ctr.z);
    r.render(sc, cam);
    const img = document.createElement('div'); img.style.cssText = `position:relative;width:${w}px;height:${h}px`;
    const im = new Image(); im.src = r.domElement.toDataURL(); img.appendChild(im);
    const lab = document.createElement('div'); lab.textContent = c.label; lab.style.cssText = 'position:absolute;left:3px;top:2px;color:#ff0;font:11px sans-serif;text-shadow:0 0 2px #000';
    img.appendChild(lab); row.appendChild(img);
    p.dispose();
  }
}
