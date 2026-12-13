---
name: dungeon-rpg-pack
description: Combined workflow for Three.js dungeon level building, encounters, loot/inventory systems, rigged 3D characters, and readable game HUDs.
---

# Three.js Dungeon & RPG Development Rules

## 1. Level & Dungeon Authoring (`author-game-levels` & `build-ultra-realistic-game-interiors`)
* Separate every level into distinct collision, navigation, and visual mesh layers so players never snag on decorative geometry.
* Use source-motivated lighting (torches, braziers, shafts of light) with clear sightlines along main routes and side rooms.
* Keep interiors grounded with modular architectural kits, contact shadows, and strict draw-call budgets.

## 2. Encounters & Combat (`design-game-encounters` & `design-action-combat`)
* Build rooms around clear tactical choices, escape routes, supply pickups, and failure recovery points before spawning enemies.
* Define explicit startup, active, and recovery frames for attacks with clear visual/audio wind-up cues.
* Limit simultaneous enemy attacks so the player always has fair recovery windows, and prevent retry loops from duplicating loot.

## 3. Loot & Inventory Systems (`build-game-inventory`)
* Make all inventory, loot pickup, equipping, and drag/drop operations atomic so items are never duplicated or lost.
* Apply gear and buff modifiers using unique source IDs so unequipping items cleanly restores base stats.
* Include versioned save-state migration and no-loss persistence across browser reloads.

## 4. Web 3D Models & Rigging (`build-rigged-game-assets` & `build-hybrid-game-assets`)
* Standardize character and monster rigs with normalized scale, grounded root pivots (`y = 0`), explicit weapon/hand sockets, and capsule colliders.
* Support clean fallback primitives or hybrid procedural meshes while external `.glb` assets load.
* Keep first-person hands and weapons (`first-person-spellblade`) free of wrist distortion and synced to contact frames.

## 5. Game HUD & UI (`glass-game-ui` & `wayfinder-hud`)
* Protect the center playfield and keep HUD panels, compasses, and skill slots legible over moving 3D lighting.
* Decouple DOM overlays from pointer-lock camera controls so opening inventory or loot drawers never traps mouse input.

This is how Claude Code surfaces messages the user sends mid-turn — within the running turn, often alongside the next tool result, rather than as a separate conversation turn. Address the message above as you continue this turn.
</system-reminder>
