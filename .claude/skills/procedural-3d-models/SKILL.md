---
name: procedural-3d-models
description: Construct detailed, multi-part procedural 3D characters, monsters, weapons, and dungeon props in Three.js using compound primitives, LatheGeometry, ExtrudeGeometry, and skeletal pivots without external .glb files.
---

# Procedural 3D Models & Characters (Three.js)

## 1. Anti-Blockiness Construction Rules
Never represent creatures, NPCs, or hero props as single boxes or capsules. Build every entity as an articulated `THREE.Group` of `8–20` sub-meshes with clear silhouettes:
* **Organic Shapes:** Use `THREE.LatheGeometry` (potions, goblets, pillars, tree trunks, skulls) and `THREE.TubeGeometry` (horns, tails, roots, chains, cables).
* **Blades & Shields:** Use `THREE.ExtrudeGeometry` with `bevelEnabled: true` (`bevelThickness: 0.01`, `bevelSize: 0.01`) so edges catch specular light instead of looking paper-thin.
* **Joint Articulation:** Parent limbs to pivot `THREE.Group` nodes at the shoulder, hip, knee, and jaw so idle breathing, walk cycles, and attack telegraphs animate cleanly without detaching.

## 2. Archetype Blueprints
* **Humanoid / NPC / Goblin:**
  * `pelvis` -> `torso` (tapered cylinder/box) -> `chestplate/tunic` -> `neck` -> `head` (icosahedron/sphere) + `jaw` + `brow/eyes` (emissive pupils for monsters) + `hood/helmet`.
  * Two `armPivot` groups (`upperArm`, `elbowPivot`, `forearm`, `handSocket`) and two `legPivot` groups (`thigh`, `kneePivot`, `shin`, `boot`).
* **Cave Creature (Spider / Skeever / Golem):**
  * **Spider:** Cephalothorax + larger abdomen (`SphereGeometry` scaled), 2 glowing red eye clusters, 2 mandibles, and 8 two-segment legs (`coxa -> femur -> tibia`) animated with alternating tripod gaits.
  * **Stone Golem:** Asymmetric rough-faceted `DodecahedronGeometry` torso/limbs with floating shoulder boulders and an emissive rune core inside the chest gap.
* **Dungeon Props:**
  * **Chest:** Base box + hinged `lidPivot` (rotated `-75°` on open) + iron straps + front keyhole plate.
  * **Campfire:** Ring of 8–10 varied stones + crossed charred logs + layered emissive flame cones + rising point particles.

## 3. Material & Visual Grounding
* **Contrast:** Pair matte organic/stone surfaces (`roughness: 0.85`) with metallic trim (`metalness: 0.8, roughness: 0.3`) and small emissive focal points (eyes, runes, embers) so silhouettes read clearly in dark caverns.
* **Shadows & Grounding:** Set `castShadow = true` and `receiveShadow = true` on all structural meshes, and keep origin `(0, 0, 0)` strictly at the soles of the feet / base of the prop so placement never floats or sinks.
