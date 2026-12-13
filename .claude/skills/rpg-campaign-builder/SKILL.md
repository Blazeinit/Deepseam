---
name: rpg-campaign-builder
description: Structure a multi-act, interconnected RPG campaign with hub-and-spoke dungeon progression, key/ability gating, escalating enemy tiers, faction turning points, and playable endings in Three.js. Use when planning the full game arc, world map, act structure, or main storyline pacing.
---

# Multi-Act RPG Campaign Builder (Morrowind / Arx Fatalis Pacing)

## 1. Hub-and-Spoke World Graph (5–7 Interconnected Cells)
Instead of a straight linear hallway, structure the campaign around a central safe **Hub** branching into escalating spokes that loop back with unlocked shortcuts:
* **Act I — Awakening & The Hub (`Cell 0` -> `Cell 1: Sanctuary Outpost`):**
  * Immediate environmental hook (e.g., cave-in/sealed surface exit), first torch, basic rusted blade, 3–4 survivalist NPCs with rumors, merchants, and 2 introductory side leads.
* **Act II — The Three Branches (Non-Linear Exploration):**
  * **Branch A (Combat/Mine):** `The Collapsed Deepseam` — heavy melee, blasting powder puzzles, trapped miners, early iron/steel upgrades.
  * **Branch B (Stealth/Settlement):** `The Sunken Smuggler's Vault` — guards, lockpicking, patrol schedules, incriminating faction ledgers.
  * **Branch C (Magic/Ruins):** `The Whispering Catacombs` — undead/spiders, rune altars, Soul Gems, ancient lore tablets.
* **Act III — Convergence & Finale (`Cell 5: The Sealed Sanctum` -> `Cell 6: The Core / Exit`):**
  * Unlocked only after gathering **2 of 3** keystones/faction alliances (so players aren't forced to 100% every branch if they specialize).

## 2. Escalation & Pacing Curve
Scale danger, rewards, and mechanics steadily across Acts so learn-by-doing progression feels rewarding:
* **Enemy Tiering:** Act I = Cave Rats, Giant Spiders (`30–60 HP`); Act II = Corrupted Miners, Skeleton Warriors, Outlaws (`90–140 HP`, shields & power attacks); Act III = Stone Golems, Wraiths, Boss (`220–350 HP`, elemental weaknesses).
* **Loot & Rune Gating:** Place early runes (`AAM`, `YOK`, `VITAE`) in Act I, intermediate runes (`MEGA`, `MOVIS`) in Act II branches, and Greater Soul Gems / enchanted weapons in Act III.
* **Shortcut Loops:** Every deep branch must contain a barred door or elevator lever that connects directly back to `Cell 1 (Hub)` so backtracking never feels tedious.

## 3. Faction Turning Point & Playable Epilogue
* **Point of No Return (Act II -> III):** Present a clear moral/faction choice (e.g., side with the Outpost Warden to seal the breach, help the Smugglers blow open the surface tunnel, or awaken the Ancient Construct).
* **Reactive Finale & Ending Screen:** Evaluate saved world flags (`survivingNPCs`, `factionChoice`, `secretCluesFound`) to trigger the final boss/escape sequence and display a multi-card **Campaign Epilogue** summarizing the fate of the underground.
