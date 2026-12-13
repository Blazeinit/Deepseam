// Deepseam — sculpted procedural humans. A small joint hierarchy (pelvis,
// spine, neck, head, arms, legs) built from lathe-turned limbs, a deformed-
// sphere head with real features, layered clothing, hands and boots.
// Used for Bram now; Maren and Garrick reuse it with different outfits.

import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { fbm3 } from './noise.js';

const std = (color, roughness = 0.85, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });

/** A limb turned on a lathe. Profile = [[radius, t]] with t from 0 (joint) to 1 (end). Hangs along -Y. */
function latheLimb(length, profile, mat, { flatten = 1, segments = 12 } = {}) {
  const pts = profile.map(([r, t]) => new THREE.Vector2(Math.max(0.001, r), -t * length));
  const geo = new THREE.LatheGeometry(pts, segments);
  geo.scale(1, 1, flatten);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  return m;
}

function sculptHead(r) {
  let geo = new THREE.SphereGeometry(r, 28, 22);
  geo.deleteAttribute('normal');
  geo.deleteAttribute('uv');
  geo = mergeVertices(geo);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const ny = y / r, nz = z / r;
    x *= 0.84; y *= 1.12;                                    // taller, narrower
    if (ny < 0) x *= 1 - 0.28 * Math.pow(-ny, 1.4);            // tapered jaw
    if (ny < -0.2 && nz > 0) z *= 1 - 0.12 * (-ny);            // chin set back a little
    if (nz < -0.2) z *= 1.08;                                  // fuller skull at the back
    if (nz > 0.55 && ny > 0.12 && ny < 0.38) z += 0.012;       // brow ridge
    if (nz > 0.6 && ny > -0.3 && ny < 0.08 && Math.abs(x) > 0.035) z -= 0.008; // eye sockets / cheek plane
    if (nz > 0.5 && ny < -0.05 && ny > -0.4) x *= 1.04;        // cheekbones
    p.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Shaggy mass (beard / hair): a squashed sphere with noisy surface. */
function shag(radius, { seed = 2, rough = 0.25, sx = 1, sy = 1, sz = 1, thetaLength = Math.PI } = {}) {
  let geo = new THREE.SphereGeometry(radius, 18, 12, 0, Math.PI * 2, 0, thetaLength);
  geo.deleteAttribute('uv');
  geo.deleteAttribute('normal');
  geo = mergeVertices(geo);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = fbm3(x * 40 + seed, y * 40, z * 40, 3, seed);
    const k = 1 + (n - 0.5) * 2 * rough;
    p.setXYZ(i, x * k * sx, y * k * sy, z * k * sz);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildHand(skin, side) {
  const hand = new THREE.Group();
  const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.04, 4, 8), skin);
  palm.scale.set(1.2, 1, 0.55);
  palm.position.y = -0.04;
  palm.castShadow = true;
  hand.add(palm);
  const fingerGeo = new THREE.CapsuleGeometry(0.0095, 0.045, 3, 6);
  for (let f = 0; f < 4; f++) {
    const finger = new THREE.Mesh(fingerGeo, skin);
    finger.position.set((f - 1.5) * 0.017, -0.1, 0.008);
    finger.rotation.x = 0.5; // slightly curled
    hand.add(finger);
  }
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.035, 3, 6), skin);
  thumb.position.set(side * -0.035, -0.055, 0.02);
  thumb.rotation.set(0.6, 0, side * 0.7);
  hand.add(thumb);
  return hand;
}

function buildBoot(leather) {
  const boot = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.062, 0.16, 12), leather);
  shaft.position.y = 0.0;
  const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.14, 4, 10), leather);
  foot.rotation.x = Math.PI / 2;
  foot.scale.set(1.1, 1, 0.75);
  foot.position.set(0, -0.08, 0.06);
  const sole = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.022, 0.27), std(0x1a1410, 1));
  sole.position.set(0, -0.12, 0.06);
  for (const m of [shaft, foot, sole]) { m.castShadow = true; boot.add(m); }
  return boot;
}

/**
 * Build a figure. Returns joints so callers can pose and animate:
 * { root, pelvis, spine, chest, neck, head, jaw, arms: [{shoulder, elbow, hand}], legs: [{hip, knee, ankle}] }
 * Side index 0 = left (-x), 1 = right (+x). Figure faces +Z.
 */
export function buildFigure(o = {}) {
  const c = {
    skin: 0xb07f62, shirt: 0x6b5a44, vest: 0x4a3322, trousers: 0x3b3a33, boots: 0x2a1d14,
    hair: 0x3b2d22, beard: true, cap: true, capColor: 0x3a2c1f, height: 1, bulk: 1, ...o,
  };
  const skin = std(c.skin, 0.7);
  const shirt = std(c.shirt, 0.95);
  const vest = std(c.vest, 0.8);
  const trousers = std(c.trousers, 0.95);
  const leather = std(c.boots, 0.75);
  const hairMat = std(c.hair, 1);

  const root = new THREE.Group();
  const H = c.height, B = c.bulk;

  // --- pelvis & legs -------------------------------------------------------------
  const pelvis = new THREE.Group();
  pelvis.position.y = 0.92 * H;
  root.add(pelvis);
  const hips = latheLimb(0.2 * H, [[0.15 * B, 0], [0.17 * B, 0.35], [0.165 * B, 0.7], [0.12 * B, 1]], trousers, { flatten: 0.7 });
  hips.position.y = 0.06;
  pelvis.add(hips);

  const legs = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.09 * B, -0.06, 0);
    pelvis.add(hip);
    const thigh = latheLimb(0.43 * H, [[0.085 * B, 0], [0.09 * B, 0.15], [0.078 * B, 0.6], [0.058 * B, 1]], trousers);
    hip.add(thigh);
    const knee = new THREE.Group();
    knee.position.y = -0.43 * H;
    hip.add(knee);
    const kneecap = new THREE.Mesh(new THREE.SphereGeometry(0.058 * B, 10, 8), trousers);
    knee.add(kneecap);
    const shin = latheLimb(0.41 * H, [[0.056 * B, 0], [0.062 * B, 0.25], [0.05 * B, 0.7], [0.045 * B, 1]], trousers);
    knee.add(shin);
    const ankle = new THREE.Group();
    ankle.position.y = -0.38 * H;
    knee.add(ankle);
    ankle.add(buildBoot(leather));
    legs.push({ hip, knee, ankle });
  }

  // --- torso --------------------------------------------------------------------
  const spine = new THREE.Group();
  spine.position.y = 0.06;
  pelvis.add(spine);
  // Torso profile, bottom (waist) to top (shoulders). Lathe hangs down, so flip it.
  const torsoGeo = new THREE.LatheGeometry([
    [0.0, 0.0], [0.14, 0.0], [0.15, 0.08], [0.165, 0.2], [0.18, 0.32], [0.175, 0.42], [0.14, 0.5], [0.07, 0.54], [0.0, 0.55],
  ].map(([r, y]) => new THREE.Vector2(r * B, y * H)), 16);
  torsoGeo.scale(1, 1, 0.68);
  torsoGeo.computeVertexNormals();
  const torso = new THREE.Mesh(torsoGeo, shirt);
  torso.castShadow = true;
  spine.add(torso);
  // Open leather vest over the shirt (a slightly larger shell, front cut away).
  const vestGeo = new THREE.LatheGeometry([
    [0.152, 0.02], [0.17, 0.2], [0.186, 0.32], [0.18, 0.42], [0.145, 0.5],
  ].map(([r, y]) => new THREE.Vector2(r * B, y * H)), 16, Math.PI * 0.62, Math.PI * 1.76);
  vestGeo.scale(1, 1, 0.7);
  vestGeo.computeVertexNormals();
  const vestMesh = new THREE.Mesh(vestGeo, new THREE.MeshStandardMaterial({ color: c.vest, roughness: 0.8, side: THREE.DoubleSide }));
  vestMesh.castShadow = true;
  spine.add(vestMesh);
  // Belt, buckle and pouch.
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.152 * B, 0.022, 6, 24), std(0x2a1a10, 0.6));
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1, 0.7, 1);
  belt.position.y = 0.02;
  spine.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.012), std(0x8a7a50, 0.35, { metalness: 0.8 }));
  buckle.position.set(0, 0.02, 0.105 * B);
  spine.add(buckle);
  const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.05), std(0x4f3a25, 0.85));
  pouch.position.set(0.14 * B, -0.03, 0.05);
  pouch.rotation.y = 0.5;
  spine.add(pouch);

  const chest = new THREE.Group();
  chest.position.y = 0.46 * H;
  spine.add(chest);

  // --- neck & head ------------------------------------------------------------
  const neck = new THREE.Group();
  neck.position.y = 0.07 * H;
  chest.add(neck);
  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.058, 0.1, 10), skin);
  neckMesh.position.y = 0.03;
  neck.add(neckMesh);
  const head = new THREE.Group();
  head.position.y = 0.15;
  neck.add(head);
  const headR = 0.112;
  const skull = new THREE.Mesh(sculptHead(headR), skin);
  skull.castShadow = true;
  head.add(skull);
  // Nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.017, 0.05, 6), skin);
  nose.position.set(0, -0.005, headR * 0.98);
  nose.rotation.x = Math.PI / 2 + 0.35;
  nose.scale.set(1, 1, 0.8);
  head.add(nose);
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), skin);
  tip.position.set(0, -0.022, headR * 1.03);
  head.add(tip);
  // Ears
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), skin);
    ear.scale.set(0.35, 1, 0.75);
    ear.position.set(side * headR * 0.84, 0.0, -0.005);
    head.add(ear);
  }
  // Eyes: whites, irises, and heavy brows.
  const white = std(0xd8d0c0, 0.4);
  const iris = new THREE.MeshStandardMaterial({ color: 0x2a2116, roughness: 0.2 });
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), white);
    eye.position.set(side * 0.034, 0.018, headR * 0.86);
    head.add(eye);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 8, 6), iris);
    pupil.position.set(side * 0.034, 0.018, headR * 0.86 + 0.01);
    head.add(pupil);
    const lid = new THREE.Mesh(new THREE.SphereGeometry(0.0155, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2.3), skin);
    lid.position.copy(eye.position);
    lid.rotation.x = 0.35;
    head.add(lid);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.009, 0.014), hairMat);
    brow.position.set(side * 0.036, 0.042, headR * 0.92);
    brow.rotation.z = side * -0.15;
    head.add(brow);
  }
  // Mouth line and jaw (the jaw group can move for "talking").
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.045, 0.02);
  head.add(jaw);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.007, 0.01), std(0x6a3a30, 0.6));
  lip.position.set(0, 0, headR * 0.78);
  jaw.add(lip);
  if (c.beard) {
    const beard = new THREE.Mesh(shag(0.085, { seed: 5, rough: 0.3, sx: 0.95, sy: 0.85, sz: 0.75, thetaLength: Math.PI }), hairMat);
    beard.position.set(0, -0.03, 0.035);
    beard.rotation.x = Math.PI + 0.25;
    beard.castShadow = true;
    jaw.add(beard);
    const mustache = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.05, 3, 6), hairMat);
    mustache.rotation.z = Math.PI / 2;
    mustache.position.set(0, -0.035, headR * 0.93);
    head.add(mustache);
  }
  // Hair under the cap, and the cap itself.
  const hair = new THREE.Mesh(shag(headR * 1.04, { seed: 9, rough: 0.12, sx: 0.88, sy: 1.08, sz: 1.04, thetaLength: Math.PI * 0.55 }), hairMat);
  hair.position.y = 0.01;
  hair.rotation.x = -0.35;
  head.add(hair);
  if (c.cap) {
    const capMat = std(c.capColor, 0.8);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(headR * 1.08, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), capMat);
    cap.scale.set(0.9, 0.95, 1.05);
    cap.position.y = 0.02;
    cap.rotation.x = -0.18;
    cap.castShadow = true;
    head.add(cap);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.008, 14, 1, false, -Math.PI / 2, Math.PI), capMat);
    brim.position.set(0, 0.035, 0.085);
    brim.rotation.x = 0.25;
    head.add(brim);
    // A dead candle-lamp bracket on the brow — miners' kit.
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.04, 0.02), std(0x5a4a30, 0.4, { metalness: 0.7 }));
    bracket.position.set(0, 0.085, 0.1);
    head.add(bracket);
  }

  // --- arms ----------------------------------------------------------------------
  const arms = [];
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.19 * B, 0.0, 0);
    chest.add(shoulder);
    const delt = new THREE.Mesh(new THREE.SphereGeometry(0.065 * B, 12, 10), shirt);
    delt.scale.set(1, 0.9, 0.9);
    delt.castShadow = true;
    shoulder.add(delt);
    const upper = latheLimb(0.29 * H, [[0.06 * B, 0], [0.058 * B, 0.3], [0.048 * B, 0.8], [0.045 * B, 1]], shirt);
    shoulder.add(upper);
    const elbow = new THREE.Group();
    elbow.position.y = -0.29 * H;
    shoulder.add(elbow);
    // Rolled sleeve, then bare forearm.
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.047 * B, 0.014, 6, 14), shirt);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = -0.03;
    elbow.add(cuff);
    const fore = latheLimb(0.26 * H, [[0.043 * B, 0], [0.047 * B, 0.25], [0.034 * B, 0.85], [0.03 * B, 1]], skin);
    elbow.add(fore);
    const wrist = new THREE.Group();
    wrist.position.y = -0.26 * H;
    elbow.add(wrist);
    wrist.add(buildHand(skin, side));
    arms.push({ shoulder, elbow, hand: wrist });
  }

  return { root, pelvis, spine, chest, neck, head, jaw, arms, legs, materials: { skin, shirt, trousers } };
}

/** Sit the figure down on a seat of the given height (figure origin = floor). */
export function poseSeated(fig, seatHeight = 0.42) {
  fig.pelvis.position.y = seatHeight + 0.06;
  fig.spine.rotation.x = 0.12;               // slight slouch
  fig.neck.rotation.x = 0.1;
  for (const leg of fig.legs) {
    leg.hip.rotation.x = -Math.PI / 2 + 0.08; // thighs forward
    leg.knee.rotation.x = Math.PI / 2 - 0.05; // shins down
  }
  for (const [i, arm] of fig.arms.entries()) {
    const side = i === 0 ? -1 : 1;
    arm.shoulder.rotation.set(-0.55, 0, side * 0.1);
    arm.elbow.rotation.set(-0.9, 0, 0);
  }
}
