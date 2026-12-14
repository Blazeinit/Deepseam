---
name: underground-castle
description: Design and build 3D underground fortress architecture, vertical cavern hubs, diegetic castle merchants, and subterranean survival hazards. Load whenever generating castle levels, subterranean hubs, gatehouse encounters, or faction strongholds.
---

# Underground Castle Architecture & Hub Skill

## Spatial Layout & Verticality
- **Carved-into-stone silhouette:** Blend dressed stone masonry (buttresses, portcullises, vaulted halls) directly into raw cavern walls, stalactites, and subterranean chasms rather than placing a freestanding exterior box.
- **Three-tier vertical zoning:**
  1. **Lower Wards & Cistern (Entry):** Collapsed bridge or gatehouse choke point, guarded toll-gate, damp moss, water/lava hazard pits, and smuggling tunnels.
  2. **The Bailey / Cavern Market (Safe Hub):** Torch-lit central plaza housing physical vendor stalls (smith, alchemist, quartermaster, black-market fence), inn/hearth, and stash chest.
  3. **Upper Keep & Sanctum (High-Risk):** Noble quarters, armory vault, throne/command room, locked grate shortcuts back to Lower Wards, and deep-shaft boss/quest exit.
- **Looping shortcuts:** Every wing must unlock a one-way gate, lever-bridge, or ladder back to the Cavern Market to minimize backtracking.

## Lighting, Atmosphere & Performance
- **Zero directional sunlight:** Rely on hemisphere ambient fill (`#1a2233` sky / `#0d0a08` ground), baked/vertex-lit shadow corners, and strict point-light budgets (`<= 4` shadow-casting torches/braziers per active zone).
- **Environmental storytelling:** Use broken masonry, fungal growth near damp stone, soot marks above braziers, and portcullis sightlines that preview locked rewards early.

## Castle Vendors & Economy Hooks
- **Diegetic stall displays:** Place physical props (weapons on racks, potions on shelves, crates) linked to `rpg-store` inventory IDs so players inspect stock visually before opening trade UI.
- **Castle-specific trade rules:**
  - **Quartermaster:** Buys/sells rations, torches, lockpicks, and repairs armor; locks military-grade gear behind faction rank or gate-pass quests.
  - **Under-market Fence:** Hidden in the cistern/undercroft; buys stolen noble heirlooms and contraband keys at high risk.
  - **Toll & Tariffs:** Gate guards enforce contraband checks or entry fees unless bypassed via stealth, persuasion, or sewer grates.

## Encounters & Hazards
- **Chokepoint tactics:** Pair narrow drawbridges and murder-holes with ranged defenders and oil barrels/braziers players can ignite or topple.
- **Interactive castle mechanisms:** Winch-operated portcullises, weighted pressure plates, secret rotating bookshelves, and destructible cracked walls.
