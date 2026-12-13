---
name: dungeon-scene-builder
description: Assemble multi-room underground caverns, dwarven/ancient ruins, interconnected cells, lighting moods, and environmental storytelling props in Three.js. Use when building levels, zones, dungeons, or transitions.
---

# Modular Dungeon & Cell Scene Builder

## 1. Data-Driven Cell & Grid Layout
Define levels via compact blueprint arrays or JSON room descriptors rather than hardcoded coordinate spam:
* **Modular Snap Grid (`4m x 4m` tiles, `4m` ceiling height):** Snap floor slabs, wall segments, archways, pillars, stairs, and locked doors to grid coordinates so navigation meshes and proxy colliders align with zero gaps.
* **Cell Transitions:** Connect major zones (e.g., `Collapsed Mine` -> `Sunken Shrine` -> `Deepseam Outpost`) via heavy wooden/iron doors or cavern loading thresholds that trigger a brief fade-to-black + footsteps sound while swapping active scene cells.

## 2. Sightlines, Pacing & Environmental Storytelling
Every playable room must include at least three of the following:
* **Focal Landmark:** A lit brazier, flooded chasm, rune-carved monolith, or collapsed support beam visible immediately upon entering to orient the player.
* **Verticality & Shortcuts:** Elevated catwalks, climbable crate stacks, or barred doors that open from the back side to reward exploration.
* **Micro-Vignettes:** Tell silent stories through prop placement—a skeleton slumped beside an empty potion bottle and dropped key, scattered pickaxes near a cave-in, or blood trails leading into a spider nest.

## 3. Lighting & Performance Budget
* **Atmospheric Depth:** Pair `THREE.FogExp2` (e.g., `0x0d1015`, density `0.035`) with low ambient hemisphere light (`0.15–0.25` intensity) so torches and lanterns feel essential.
* **Light Cap:** Keep active shadow-casting lights to `<= 3` per cell (player torch + 1–2 hero braziers); use unshadowed point lights or emissive materials for distant crystals, mushrooms, and embers.
* **Geometry Merging:** Merge static wall/floor tiles sharing the same material via `mergeGeometries` (or `InstancedMesh`) to keep draw calls under `80` per cell.
