---
name: save-load-persistence
description: Implement full-state JSON save/load slots, quick-save/quick-load hotkeys, and world delta tracking in Three.js. Use when adding game persistence, checkpoints, or save menus.
---

# Save/Load & World Delta Persistence

## 1. Deterministic World Delta Tracking
Do not serialize entire Three.js meshes. Assign a unique string `uid` (e.g., `cell1_chest_02`, `goblin_guard_04`) to every persistent entity at scene build time and save only changes:
* **Player State:** Position `[x, y, z]`, camera `[yaw, pitch]`, attributes, skill XP progress, `hp/magicka/fatigue`, equipped slots, inventory items, gold, and active status effects.
* **World Deltas:**
  * `deadEntities`: Array of defeated enemy `uid`s (skipped on scene load).
  * `openedContainers`: Map of container `uid` -> remaining loot array.
  * `collectedItems`: Array of world pickup `uid`s already taken.
  * `movedProps`: Map of physics prop `uid` -> `{ pos, rot }` for stacked crates or unlocked doors.
  * `journal & quests`: Unlocked topic keywords, clue entries, NPC disposition offsets, and faction ranks.

## 2. Save Slots & Hotkeys
* **Quick Save (`F5`) / Quick Load (`F9`):** Writes/reads slot `'quicksave'` in `localStorage` and shows a non-intrusive top-left toast (*"Game Saved"*).
* **Named Slots + JSON Export:** Support `3` manual save slots with timestamp and location label, plus an optional **Export `.json` / Import `.json`** button so players never lose saves if browser cache clears.
