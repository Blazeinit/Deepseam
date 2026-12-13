---
name: arx-tactile-crafting
description: Implement in-world tactile crafting, firepit cooking, pestle-and-mortar alchemy, and anvil weapon repair without modal crafting menus. Use when building item interactions, survival mechanics, or equipment durability.
---

# Tactile World Crafting & Durability

## 1. World-Space Item Combination Rules
Avoid grid-based crafting UIs. Use raycasted "Use Held/Dragged Item On Target" interactions:
* **Firepit / Torch Cooking:** Using `Raw Meat`, `Raw Fish`, or `Dough` on a lit firepit or torch transforms it into `Cooked` food after `1.5s` with sizzle audio and smoke particles. Holding it over fire longer than `6.0s` turns it into `Burnt Scraps` (low nutrition, restores 1 Fatigue).
* **Pestle & Mortar (Alchemy):** Using an herb (`Cave Mushroom`, `Bloodroot`, `Glimmercap`) on a Mortar prop grinds it into `Powder`. Using `Powder` on an `Empty Flask` creates a potion whose potency scales with the player's Alchemy skill.
* **Whetstone & Anvil:** Weapons and armor lose `1` Durability every `8–12` hits. Using a `Whetstone` on a blade restores `+15` durability up to `80%` max; using an `Anvil` restores `100%` (requires Repair skill check; low skill risks losing `-5` max durability).

## 2. Physics-Based World Clutter Interaction
* **Readable Notes & Books:** Interacting with scrolls/ledgers opens a diegetic parchment overlay with aged serif typography, handwritten clues, and highlighted **keyword topics** that automatically log into the player's Journal.
* **Lockers, Levers & Pressure Plates:** Support physical weight triggers (`mass >= 15kg` from crates, boulders, or corpses) to hold down dungeon floor plates.
