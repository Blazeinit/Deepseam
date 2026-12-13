---
name: morrowind-factions-barter
description: Implement Morrowind-style NPC disposition, persuasion mini-interactions, haggling barter math, and faction rank progression. Use when building merchants, dialogue checks, or reputation systems.
---

# Factions, Disposition & Barter

## 1. Disposition & Persuasion (`0–100`)
* **Base Disposition:** Starts at `50`, modified by Personality (`(Personality - 50) * 0.5`), same-faction bonus (`+15`), rival-faction penalty (`-25`), and active bounty (`-1` per 10 gold).
* **Dialogue Gates:** Sensitive rumors, secret keys, and faction quests require `disposition >= 65` (or `>= 80` for illicit/dangerous secrets).
* **Persuasion Actions:**
  * `Admire`: Low risk, Speechcraft check; `+5` to `+12` disposition on success, `-4` on fail.
  * `Intimidate`: Uses Strength + Speechcraft; temporarily forces compliance (`+15` effective disposition for current conversation) but permanently drops disposition by `-10` afterward.
  * `Bribe (10g / 50g / 100g)`: Guaranteed `+5 / +15 / +25` disposition scaled by Mercantile skill.

## 2. Barter & Haggling Math
* **Price Calculation:**
  * `BuyPrice = BaseValue * (1.5 - (Mercantile * 0.005) - ((Disposition - 50) * 0.004))`
  * `SellPrice = BaseValue * (0.4 + (Mercantile * 0.004) + ((Disposition - 50) * 0.003))`
  * Clamp `SellPrice` so it never exceeds `BuyPrice` (prevents infinite gold loops).
* **Merchant Gold Pool:** Each trader has a finite gold reserve (`200g–1500g`) that resets every `24` in-game hours.
