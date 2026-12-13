---
name: status-effects-alchemy
description: Implement timed status effects, attribute damage/restoration, poisons, and multi-ingredient potion brewing in Three.js. Use when building consumables, spells, traps, or disease mechanics.
---

# Status Effects & Alchemy Engine

## 1. Active Effect Architecture
Maintain an `activeEffects` array on every entity (`player` and `enemies`), ticked once per second:
* **Effect Schema:** `{ id, name, type, stat, magnitude, remainingDuration, source }`
* **Core Effect Types:**
  * `RESTORE_OVER_TIME`: Adds `+magnitude` per second to `hp`, `magicka`, or `fatigue`.
  * `DAMAGE_OVER_TIME`: Subtracts `magnitude` per second (`Poison`, `Burning`, `Frostbite`).
  * `MOD_ATTRIBUTE`: Temporarily shifts `Strength`, `Agility`, `Speed`, or `Personality` (recomputes derived stats like max carry weight and movement speed cleanly on add/expire).
  * `UTILITY`: `NightEye` (boosts ambient scene light/fog visibility), `Invisibility` (sets enemy vision detection to `0` until player attacks/interacts), `Feather` (reduces effective inventory weight).
* **HUD Icons:** Render compact square badges with radial/bar countdown timers in the corner of the screen.

## 2. Multi-Ingredient Alchemy Rules
* Every raw ingredient has `2–4` hidden effects unlocked as Alchemy skill increases (`0–24`: 1st effect, `25–49`: 2nd, `50–74`: 3rd, `75+`: 4th).
* Combining `2–4` ingredients creates a potion containing every effect shared by **at least two** chosen ingredients.
* **Magnitude & Duration Formula:** `Power = BasePower * (1 + AlchemySkill / 100) * ApparatusQuality`.
