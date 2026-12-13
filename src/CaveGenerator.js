// Deepseam — procedural cave geometry: craggy cavern shells, connecting rock tunnels,
// stalactites and bioluminescent mushroom clusters.
//
// Adapted for this project: seeded randomness (a cave looks the same every load), shared
// geometry/materials, `noRay` on pure decoration. The existing chambers keep their AABB-collider
// shells (World.solid sculpted rock); createCavernRoom / createCaveTunnel are for new
// decorative spaces whose colliders are authored to match. populateCaveDetails decorates the
// natural caverns today (Flooded Tunnel, the shaft).

import * as THREE from 'three';

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const _ray = new THREE.Raycaster();
const _o = new THREE.Vector3();
const _UP = new THREE.Vector3(0, 1, 0), _DOWN = new THREE.Vector3(0, -1, 0);

const GLOW = new THREE.MeshStandardMaterial({ color: 0x38d9a9, emissive: 0x20c997, emissiveIntensity: 1.8, roughness: 0.4 });
const STEM = new THREE.MeshStandardMaterial({ color: 0xbfd8cf, roughness: 0.6, emissive: 0x15403a, emissiveIntensity: 0.6 });

export class CaveGenerator {
  constructor(scene, stoneMaterial) {
    this.scene = scene;
    this.stoneMat = stoneMaterial;
  }

  /** Deterministic pseudo-noise for organic craggy rock. */
  noise3D(x, y, z) {
    return Math.sin(x * 0.45 + z * 0.35) * 0.5 + Math.cos(y * 0.6 + x * 0.25) * 0.3 + Math.sin(z * 0.8 - y * 0.4) * 0.2;
  }

  /** An inside-out displaced cylinder/dome chamber with a rocky floor and details. */
  createCavernRoom(center, radius = 10, height = 6.5, seed = 1) {
    const group = new THREE.Group();
    group.position.copy(center);
    const wallGeo = new THREE.CylinderGeometry(radius, radius * 1.08, height, 32, 12, true);
    const pos = wallGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
      const hr = (vy + height * 0.5) / height;
      const dome = hr > 0.65 ? 1 - (hr - 0.65) * 0.85 : 1.0;
      const disp = 1 + this.noise3D(vx + seed, vy * 1.4, vz - seed) * 0.18;
      pos.setX(i, vx * dome * disp);
      pos.setZ(i, vz * dome * disp);
    }
    wallGeo.computeVertexNormals();
    const wallMat = this.stoneMat.clone();
    wallMat.side = THREE.BackSide;
    const wallMesh = new THREE.Mesh(wallGeo, wallMat);
    wallMesh.position.y = height * 0.5;
    wallMesh.receiveShadow = true;
    group.add(wallMesh);
    const floorGeo = new THREE.CircleGeometry(radius * 1.15, 28).rotateX(-Math.PI / 2);
    const fPos = floorGeo.attributes.position;
    for (let i = 0; i < fPos.count; i++) fPos.setY(i, this.noise3D(fPos.getX(i) * 0.7, seed, fPos.getZ(i) * 0.7) * 0.14);
    floorGeo.computeVertexNormals();
    const floorMesh = new THREE.Mesh(floorGeo, this.stoneMat);
    floorMesh.receiveShadow = true;
    group.add(floorMesh);
    this.populateCaveDetails(group, { radius, ceiling: height, seed });
    this.scene.add(group);
    return { group, wallMesh, floorMesh };
  }

  /** An organic rock tube between two points (bottom kept walkable). */
  createCaveTunnel(startPos, endPos, radius = 2.4, seed = 2) {
    const mid = startPos.clone().lerp(endPos, 0.5).add(new THREE.Vector3(1.2, 0.2, -1.2));
    const curve = new THREE.CatmullRomCurve3([startPos.clone(), mid, endPos.clone()]);
    const tubeGeo = new THREE.TubeGeometry(curve, 20, radius, 14, false);
    const pos = tubeGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
      const n = this.noise3D(vx + seed, vy, vz) * 0.35;
      pos.setXYZ(i, vx + n, vy + n * 0.6, vz + n);
    }
    tubeGeo.computeVertexNormals();
    const mat = this.stoneMat.clone();
    mat.side = THREE.BackSide;
    const tunnel = new THREE.Mesh(tubeGeo, mat);
    tunnel.receiveShadow = true;
    this.scene.add(tunnel);
    return tunnel;
  }

  /**
   * Stalactites hanging from `ceiling` and glowing mushroom clusters on the floor.
   * Area: a circle (`radius`) around the group origin, or a box `area: [x0, z0, x1, z1]`.
   * `avoid`: [[x, z, r], ...] circles to keep clear (paths, the fire, ladders).
   */
  populateCaveDetails(group, { radius = 8, area = null, ceiling = 6.5, floor = 0, seed = 7, stalactites = 14, mushrooms = 6, avoid = [], surfaces = null, probeY = 3.5 } = {}) {
    const R = rng(seed);
    // With `surfaces` (rock meshes), find the real ceiling/floor under each spot so nothing floats.
    const probe = (x, z, dir, fallback) => {
      if (!surfaces) return fallback;
      _ray.set(_o.set(x, probeY, z), dir); _ray.far = 12;
      const h = _ray.intersectObjects(surfaces, false)[0];
      return h ? h.point.y : fallback;
    };
    const pick = () => {
      for (let tries = 0; tries < 20; tries++) {
        let x, z;
        if (area) { x = area[0] + R() * (area[2] - area[0]); z = area[1] + R() * (area[3] - area[1]); }
        else { const a = R() * Math.PI * 2, d = R() * radius * 0.85; x = Math.cos(a) * d; z = Math.sin(a) * d; }
        if (!avoid.some(([ax, az, ar]) => Math.hypot(x - ax, z - az) < ar)) return [x, z];
      }
      return null;
    };
    // Stalactites: tapered rock cones, roots buried in the ceiling, tips out of head reach.
    for (let i = 0; i < stalactites; i++) {
      const p = pick();
      if (!p) continue;
      const len = 0.6 + R() * 1.3;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.1 + R() * 0.16, len, 7, 2), this.stoneMat);
      cone.rotation.set(Math.PI + (R() - 0.5) * 0.15, R() * 6, (R() - 0.5) * 0.15);
      const top = probe(p[0], p[1], _UP, ceiling) + 0.12; // root buried a little in the rock
      cone.position.set(p[0], top - len * 0.5, p[1]);
      cone.castShadow = true;
      cone.userData.noRay = true;
      group.add(cone);
      // A few drip together: a smaller twin beside some of them.
      if (R() < 0.35) {
        const twin = cone.clone();
        twin.scale.setScalar(0.5);
        twin.position.x += 0.18; twin.position.y += len * 0.22;
        group.add(twin);
      }
    }
    // Bioluminescent mushroom clusters (stems + caps): small, and they bloom nicely.
    for (let i = 0; i < mushrooms; i++) {
      const p = pick();
      if (!p) continue;
      const cluster = new THREE.Group();
      cluster.position.set(p[0], probe(p[0], p[1], _DOWN, floor) + 0.01, p[1]);
      cluster.userData.noRay = true;
      for (let m = 0; m < 3; m++) {
        const h = 0.1 + R() * 0.16;
        const ox = (R() - 0.5) * 0.25, oz = (R() - 0.5) * 0.25;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, h, 5), STEM);
        stem.position.set(ox, h / 2, oz);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.06 + R() * 0.05, 0.06, 7), GLOW);
        cap.position.set(ox, h + 0.02, oz);
        cluster.add(stem, cap);
      }
      group.add(cluster);
    }
    return group;
  }
}
