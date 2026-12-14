---
name: rpg-store
description: Implement and balance RPG merchants, barter, stock restocking, encumbrance checks, and stolen-goods fencing. Load whenever adding shops, vendor UI, economy tables, or trade logic.
---

# RPG Store & Economy Skill

## Core Rules
- **Single source of truth for items:** Reference canonical item IDs, base value, weight, tags (`weapon`, `armor`, `consumable`, `quest`, `stolen`), and durability/condition.
- **Deterministic pricing:** Compute final prices from `baseValue * dispositionMod * skillMod * conditionMod * demandMod`, clamped to a minimum of `1` coin.
- **Spread & liquidity:** Vendors buy below sell price; enforce a merchant gold pool so players can't dump infinite junk without offloading or trading for goods.
- **Carry & container checks:** Block purchases that exceed weight/slot limits unless sending straight to a stash; show exact delta weight before confirming.

## Vendor Behaviors
- **Specialty & restock:** Each merchant has category affinities, a restock interval (in-game days/ticks), and a small chance of rare rotating stock.
- **Stolen & contraband goods:** Flag stolen items with origin/faction tags. Standard shops refuse them; fences accept them at steep discounts with witness/heat risk.
- **Repair & service hooks:** Support condition-based repairs and ammo/torch/potion restocks as separate line items from standard barter.

## Data & State Shape
- Keep transactions atomic: validate gold, stock, weight, and ownership flags before mutating either inventory.
- Emit structured events (`trade:buy`, `trade:sell`, `trade:repair`, `vendor:restock`) for journals, faction reputation, and audio cues.
