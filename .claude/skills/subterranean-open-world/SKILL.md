---
name: subterranean-open-world
description: Architect and stream large-scale open underground worlds in Three.js with interconnected caverns, mines, and dungeons. Load whenever building world streaming, chunk loaders, macro cavern layouts, or mine/dungeon generators.
---

# Subterranean Open World & Dungeon Network Skill

## Macro Topology (Hub-and-Spoke Caverns)
- **Open Cavern Sea:** Build a central multi-tiered cavern (`300m–600m` across) with clear visual landmarks (glowing crystal spires, the Underground Castle silhouette, subterranean river) so players navigate by sight without a minimap.
- **Branching Mines & Dungeons:** Radiate 6–12 distinct mines, smugglers' tunnels, and ancient dungeons off the main cavern walls, connected via S-bend choke tunnels that mask chunk loading.
- **Vertical Interconnectivity:** Connect upper mine ledges, mid-level castle bridges, and lower flooded shafts using mine elevators, rope ladders, and collapsed slopes.

## Streaming & Memory Budgets
- **Chunk Lifecycle:** Stream terrain and prop chunks within a `2-chunk` active radius; dispose geometries/materials cleanly on unload to prevent WebGL memory leaks.
- **Airlock Transitions:** Place heavy doors, portcullises, or tight S-curve crevices at dungeon entrances to unload the open cavern and mount isolated dungeon interiors seamlessly.
- **Instancing Mandate:** Use `THREE.InstancedMesh` for all repeated rock formations, support beams, rails, mushrooms, and rubble. Target `< 150` total draw calls and `60 FPS`.

## Atmosphere & Navigation
- **Sightline Landmarks:** Every major cavern fork must frame a distinct silhouette or color-coded light source (warm torchlight for castle/mines, cold cyan for fungal grottos, amber for magma vents).
- **Persistent World State:** Store mined ore veins, unlocked dungeon shortcuts, and cleared camps in a lightweight JSON world-state map keyed by `chunkId:entityId`.
