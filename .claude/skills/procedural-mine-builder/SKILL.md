---
name: procedural-mine-builder
description: Build procedural mine infrastructure in Three.js — braced timber support frames, minecart track segments with sleepers and rails, iron minecarts (optionally ore-filled), glinting wall ore veins, and whole braced gallery corridors — from compound primitives with no external assets. Use when dressing mine galleries, adding mining props, or laying out shaft corridors.
---

# Procedural Mine Builder

Reference implementation: `reference/MineGenerator.js` (`MineGenerator(scene, { wood, stone, iron })`).

## Pieces
* **Timber support frame** (`createTimberFrame(width = 3.8, height = 3.4)`): two 0.24 m posts, a cap beam overhanging 0.2 m each side, and 45° knee braces in both top corners. Frames every ~3.8 m read as a working gallery.
* **Track segment** (`createTrackSegment(length = 4, gauge = 1.1)`): two iron rails (0.06 × 0.08) on wooden ties every 0.55 m (gauge + 0.45 wide).
* **Minecart** (`createMinecart(filledWithOre)`): iron tub 1.0 × 0.65 × 1.45 on four 0.16 m wheels; optional heap of emissive ore chunks (bloom catches them).
* **Ore vein** (`createOreVein(position, rotationY)`): a cluster of six emissive octahedron crystals pressed into a wall face — a mining target for a pickaxe interaction.
* **Gallery** (`buildMineShaft(startPos, segments = 4, spacing = 3.8)`): frames plus track laid along −Z.

## Rules when using it in Deepseam
* Match the fiction: Deepseam is a **sulfur and salt** mine — ore is yellow sulfur (`emissive` low, rough), salt is pale crystal; no gold.
* Seed the randomness (`mulberry32`) so props look the same every load; share geometries and the `textureLibrary()` materials (timber, hammered iron) instead of new materials per piece.
* Every solid piece the player can touch needs a matching AABB collider (`G.physics.addStatic(makeBox(...))`); decoration above head height can skip it. Mark pure decoration `userData.noRay = true`.
* Wall veins: place with `snapToWall` (`src/WallSnapper.js`) so they sit in the rock, not in front of it.
* A minecart the player can push belongs in `props.js` as a physics body (mass ~120 kg, rolls only along the track axis), not as static decoration.
* Existing pieces: the Flooded Tunnel already has rails and a cart in `src/dressing.js`; extend those rather than duplicating.
