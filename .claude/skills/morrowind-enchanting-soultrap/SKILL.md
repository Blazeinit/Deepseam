---
name: morrowind-enchanting-soultrap
description: Implement Morrowind-style Soul Trap spells, tiered Soul Gems, and enchanted weapon/apparel charge mechanics. Use when creating magic items, creature loot, or enchantment progression.
---

# Soul Gems & Enchanting System

## 1. Soul Trap & Gem Tiers
* **Soul Trap Effect:** Applies a timed debuff (`15s–30s`) to a target creature. If the target dies while active, search the player's inventory for the smallest empty Soul Gem whose capacity `>= creature.soulValue`.
* **Gem Capacities:**
  * `Petty Soul Gem` (Cap: `30` — Cave Rats, Mudcrabs, Bats)
  * `Lesser Soul Gem` (Cap: `60` — Giant Spiders, Skeletons)
  * `Common Soul Gem` (Cap: `150` — Cave Goblins, Corrupted Miners)
  * `Greater Soul Gem` (Cap: `300` — Stone Golems, Wraiths)
* **Visual Feedback:** Filled gems gain an inner emissive pulse and display `(Creature Name - Value)` in tooltips.

## 2. Enchantment Types & Charge Drain
* **Cast on Strike (Weapons):** Triggers effect (`Fire Damage 10pts`, `Drain Fatigue 15pts`, `Paralyze 2s`) on melee hit, consuming `chargeCost` from the item's `currentCharge`.
* **Cast When Used (Rings/Amulets):** Acts as a rechargeable spell item with instant cast time (bypasses gesture failure chance).
* **Constant Effect (Greater Souls Only):** Permanent passive stat buff (`+10 Strength`, `Night Eye`, `Water Breathing`) while equipped.
* **Recharging:** Items passively regenerate `1` charge every `10s`, or can be instantly refilled by dragging a filled Soul Gem onto the item (destroying the gem).
