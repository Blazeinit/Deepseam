---
name: arx-destructible-environment
description: Implement Arx Fatalis-style destructible wooden barricades, burnable planks, fire propagation, oil slicks, cuttable ropes, and breakable containers in Three.js. Use when building dungeon obstacles, puzzles, or combat interactions.
---

# Destructible Environment & Material Reactions

In Deepseam, adapt any DestructibleSystem (register / applyStimulus / ignite / extinguish /
shatter / update) to the project rules: no per-frame `new THREE.Vector3()`, pooled debris
and lights, and gameplay state outside `mesh.userData`. The existing fire system lives in
`src/fire.js` (makeFlammable, pooled fire lights, spread).

## 1. Material Reaction Matrix
Every non-structural dungeon obstacle must respond to physical or elemental stimuli:
* **Wooden Barricades / Planks / Crates:**
  * Holding a lit torch within `1.15m` for `0.6s` or hitting with fire spells ignites the wood.
  * Burning wood chars progressively (`albedo` darkens, `emissive` ember veins pulse), spreads fire to flammable props within `1.6m`, and collapses into falling splinters after `4.5s`.
  * Melee slashes/axes chop planks directly (`2–3` hits), spawning wood splinters on each strike.
* **Oil Slicks & Powder Barrels:**
  * Floor oil puddles ignite instantly on fire contact, creating a `4s` hazard zone (`12` fire DPS to player and enemies) that ignites adjacent wooden doors.
  * Blasting powder kegs detonate after a `0.4s` fuse flash, dealing `65` AoE damage and shattering nearby `cracked_stone` walls.
* **Suspended Ropes & Chandeliers:**
  * Striking a rope with a blade or burning it with fire severs it, dropping attached bridges, portcullises, or heavy chandeliers onto enemies below.
* **Pottery Urns & Spider Webs:**
  * Urns shatter in `1` hit, occasionally revealing hidden coins, keys, or notes inside.
  * Thick spider webs block corridors and burn away in `0.8s` when touched by a torch.

## 2. Collider & NavMesh Cleanup
* When any obstacle breaks or burns away, immediately remove or disable its Rapier/proxy physics collider and mark its grid cell walkable so enemies can path through newly opened breaches.

## Revision (latest)
* Holding a lit torch within `1.15m` (or hitting with fire) ignites planks/crates; they char, spread fire within `1.6m`, and shatter into splinters after `4.5s`.
