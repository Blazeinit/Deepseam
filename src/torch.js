// Deepseam — the hand torch: a gloved hand gripping a pitch-wrapped stick,
// parented to the camera, with soft sprite flames and a flickering point
// light. Toggle with F.

import * as THREE from 'three';
import { flicker } from './lighting.js';
import { woodTexture } from './textures.js';

function glowTexture(inner, outer) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 36, 1, 32, 32, 31);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.35, outer);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class HandTorch {
  constructor(camera) {
    this.lit = true;
    this.time = 0;
    this.raise = 1; // 0 = lowered, 1 = held up
    this.airDim = 1; // thin air starves the flame (set by main from the air clock)

    // Origin 0.1 m above the grip point; the viewmodel re-parents it into the left fist.
    this.root = new THREE.Group();
    camera.add(this.root);
    this.root.position.set(-0.25, -0.24, -0.56);

    const grain = woodTexture(11, [96, 66, 40]);
    grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
    grain.center.set(0.5, 0.5);
    grain.rotation = Math.PI / 2; // grain runs along the stick, not around it
    grain.repeat.set(0.6, 0.35);
    const wood = new THREE.MeshStandardMaterial({ map: grain, bumpMap: grain, bumpScale: 0.25, roughness: 0.88 });
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.46, 7), wood);
    stick.position.y = -0.08;
    const wrap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.024, 0.08, 8),
      new THREE.MeshStandardMaterial({ color: 0x1e1712, roughness: 1, emissive: 0x401400, emissiveIntensity: 0.4 }),
    );
    wrap.position.y = 0.16;
    this.wrapMat = wrap.material;
    this.wrap = wrap;
    // Iron collar and two straps holding the pitch-soaked rag to the stick.
    const iron = new THREE.MeshStandardMaterial({ color: 0x2a2a2c, metalness: 0.8, roughness: 0.38 });
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.021, 0.03, 10), iron);
    collar.position.y = 0.11;
    const strapGeo = new THREE.TorusGeometry(0.029, 0.0035, 5, 14);
    const strapA = new THREE.Mesh(strapGeo, iron); strapA.rotation.x = Math.PI / 2; strapA.position.y = 0.15;
    const strapB = new THREE.Mesh(strapGeo, iron); strapB.rotation.x = Math.PI / 2; strapB.position.y = 0.185;
    this.root.add(stick, wrap, collar, strapA, strapB);

    // The hand that holds it lives in viewmodel/hands.js (left hand, grip pose).

    // Flames: layered additive sprites.
    const outerTex = glowTexture('rgba(255,200,120,1)', 'rgba(255,110,30,0.55)');
    const coreTex = glowTexture('rgba(255,255,230,1)', 'rgba(255,190,90,0.6)');
    this.flames = [];
    const defs = [
      { tex: outerTex, size: 0.2, y: 0.24, ph: 0 },
      { tex: outerTex, size: 0.15, y: 0.28, ph: 2.1 },
      { tex: outerTex, size: 0.11, y: 0.32, ph: 4.2 },
      { tex: coreTex, size: 0.08, y: 0.21, ph: 1.3 },
    ];
    for (const d of defs) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: d.tex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
      s.position.y = d.y;
      s.userData = d;
      this.root.add(s);
      this.flames.push(s);
    }

    // The light hangs near the eye, not at the view-model flame: the view-model
    // floats 0.6 m ahead, which would put the light behind walls you stand against.
    this.light = new THREE.PointLight(0xffb066, 4.5, 14, 1.2);
    this.light.position.set(0.18, 0.02, -0.12);
    camera.add(this.light);

  }

  setLit(lit) { this.lit = lit; }

  setScorched(on) { if (this.viewmodel) this.viewmodel.setScorched(on); }

  toggle() {
    this.setLit(!this.lit);
    return this.lit;
  }

  update(dt, moveAmount, crouched) {
    this.time += dt;
    const t = this.time;
    this.raise += ((this.lit ? 1 : 0) - this.raise) * Math.min(1, dt * 10);

    const flick = flicker(t * 1.3, 3.3, 0.22);
    // Crouching shields the flame (a dimmer glow). The light stays in the scene
    // at intensity 0 when unlit: toggling light.visible recompiles every material.
    this.light.intensity = this.lit ? 4.5 * flick * (crouched ? 0.7 : 1) * Math.max(0.3, this.airDim) : 0;
    this.light.color.setRGB(1, 0.69 * Math.max(0.6, this.airDim) + 0.1 * (1 - this.airDim), 0.4 + 0.5 * (1 - this.airDim), THREE.SRGBColorSpace);
    for (const s of this.flames) {
      const d = s.userData;
      s.visible = this.lit;
      const k = 0.8 + 0.35 * flicker(t, d.ph, 1);
      s.scale.set(d.size * (0.85 + 0.15 * flick), d.size * k * 1.35, 1);
      s.position.x = Math.sin(t * 7 + d.ph) * 0.006;
      s.position.y = d.y + 0.01 * Math.sin(t * 11 + d.ph);
    }
    this.wrapMat.emissiveIntensity = this.lit ? 1.2 * flick : 0.03;
  }
}
