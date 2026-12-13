import * as THREE from 'three';

export class MineGenerator {
  constructor(scene, materials) {
    this.scene = scene;
    this.mats = materials; // Expects { wood, stone, iron }

    this.oreMat = new THREE.MeshStandardMaterial({
      color: 0xd99b26,
      emissive: 0x8a580c,
      emissiveIntensity: 0.9,
      metalness: 0.85,
      roughness: 0.3,
    });
  }

  // 1. Timber Mine Shaft Support Frame (Left/Right posts + Crossbeam + Angled Braces)
  createTimberFrame(width = 3.8, height = 3.4) {
    const frame = new THREE.Group();
    const postThick = 0.24;

    const leftPost = new THREE.Mesh(new THREE.BoxGeometry(postThick, height, postThick), this.mats.wood);
    leftPost.position.set(-width * 0.5, height * 0.5, 0);
    leftPost.castShadow = true;

    const rightPost = leftPost.clone();
    rightPost.position.x = width * 0.5;

    const capBeam = new THREE.Mesh(new THREE.BoxGeometry(width + 0.4, postThick, postThick), this.mats.wood);
    capBeam.position.set(0, height, 0);
    capBeam.castShadow = true;

    // Angled knee braces in top corners
    const braceGeo = new THREE.BoxGeometry(0.14, 0.75, 0.14);
    const leftBrace = new THREE.Mesh(braceGeo, this.mats.wood);
    leftBrace.position.set(-width * 0.5 + 0.24, height - 0.28, 0);
    leftBrace.rotation.z = -Math.PI / 4;

    const rightBrace = leftBrace.clone();
    rightBrace.position.x = width * 0.5 - 0.24;
    rightBrace.rotation.z = Math.PI / 4;

    frame.add(leftPost, rightPost, capBeam, leftBrace, rightBrace);
    return frame;
  }

  // 2. Straight Minecart Track Segment (Wooden Sleepers + Dual Iron Rails)
  createTrackSegment(length = 4.0, gauge = 1.1) {
    const track = new THREE.Group();

    const railGeo = new THREE.BoxGeometry(0.06, 0.08, length);
    const leftRail = new THREE.Mesh(railGeo, this.mats.iron);
    leftRail.position.set(-gauge * 0.5, 0.09, 0);

    const rightRail = leftRail.clone();
    rightRail.position.x = gauge * 0.5;
    track.add(leftRail, rightRail);

    // Wooden railroad ties every 0.55m
    const tieGeo = new THREE.BoxGeometry(gauge + 0.45, 0.06, 0.16);
    const count = Math.floor(length / 0.55);
    for (let i = 0; i < count; i++) {
      const tie = new THREE.Mesh(tieGeo, this.mats.wood);
      tie.position.set(0, 0.03, -length * 0.5 + 0.3 + i * 0.55);
      tie.receiveShadow = true;
      track.add(tie);
    }

    return track;
  }

  // 3. Iron Minecart (Can be rolled along tracks or used as mobile cover!)
  createMinecart(filledWithOre = true) {
    const cart = new THREE.Group();

    // Angled iron tub
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.65, 1.45), this.mats.iron);
    body.position.y = 0.52;
    body.castShadow = true;
    cart.add(body);

    // 4 Iron wheels
    const wheelGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.06, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    [[-0.52, -0.45], [0.52, -0.45], [-0.52, 0.45], [0.52, 0.45]].forEach(([wx, wz]) => {
      const wheel = new THREE.Mesh(wheelGeo, this.mats.iron);
      wheel.position.set(wx, 0.16, wz);
      cart.add(wheel);
    });

    // Optional heap of gleaming gold/amber ore chunks inside
    if (filledWithOre) {
      for (let i = 0; i < 9; i++) {
        const chunk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16 + Math.random() * 0.08), this.oreMat);
        chunk.position.set((Math.random() - 0.5) * 0.65, 0.85 + Math.random() * 0.12, (Math.random() - 0.5) * 1.0);
        chunk.rotation.set(Math.random() * 3, Math.random() * 3, 0);
        cart.add(chunk);
      }
    }

    return cart;
  }

  // 4. Wall Mineral Vein (Mineable with a Pickaxe!)
  createOreVein(position, rotationY = 0) {
    const vein = new THREE.Group();
    vein.position.copy(position);
    vein.rotation.y = rotationY;

    for (let i = 0; i < 6; i++) {
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.18 + Math.random() * 0.14), this.oreMat);
      crystal.position.set((Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.25);
      crystal.rotation.set(Math.random() * 2, Math.random() * 2, Math.random() * 2);
      vein.add(crystal);
    }

    this.scene.add(vein);
    return vein;
  }

  // 5. Quick Helper: Build an entire braced mine gallery corridor along Z
  buildMineShaft(startPos, segments = 4, spacing = 3.8) {
    const shaft = new THREE.Group();
    shaft.position.copy(startPos);

    for (let i = 0; i < segments; i++) {
      const z = -i * spacing;

      const frame = this.createTimberFrame(3.8, 3.4);
      frame.position.z = z;
      shaft.add(frame);

      const track = this.createTrackSegment(spacing, 1.1);
      track.position.z = z - spacing * 0.5;
      shaft.add(track);
    }

    this.scene.add(shaft);
    return shaft;
  }
}
