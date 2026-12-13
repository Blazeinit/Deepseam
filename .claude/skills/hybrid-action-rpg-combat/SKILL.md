---
name: hybrid-action-rpg-combat
description: Implement a 50/50 hybrid combat system blending Skyrim's real-time directional melee, power attacks, timed parries, and hit-stop with Arx Fatalis/Morrowind's stamina-scaled damage, off-hand torch/rune magic, and tactile environmental combos.
---

# 50/50 Hybrid Combat: Skyrim Feel + Arx Fatalis / Morrowind Depth

## 1. Core Design Philosophy (No RNG Misses, Pure RPG Weight)
* **Physical Hitboxes, RPG Math:** Every swing that physically touches an enemy lands—never roll a dice to "miss" a point-blank strike. Instead, your **Weapon Skill** and **Current Stamina Ratio** scale actual damage, armor penetration, and stagger force:
  `FinalDamage = BaseWeaponDmg * (0.6 + WeaponSkill * 0.008) * (0.5 + 0.5 * StaminaRatio) * ZoneMultiplier`
* **Stamina/Fatigue Matters:** Fighting exhausted (`Stamina < 20%`) halves your swing speed and damage, making food, potions, and pacing critical without feeling frustrating.

## 2. Asymmetric Dual-Wield Controls (Blade + Torch/Magic)
* **Right Hand (`Left-Click`):**
  * **Tap:** Fast directional melee slash (`A/D/W/S` chooses horizontal, overhead, or thrust).
  * **Hold (`>= 0.28s`):** Heavy **Power Attack** (`25` Stamina) with forward lunge, `2.0x` damage, and guard-breaking stagger.
* **Left Hand (`Right-Click`):**
  * **With Shield or Blade:** Raises guard (`65%` damage reduction); tapping within `0.18s` of impact triggers a **Timed Parry** (sparks + attacker stagger); pressing `Left-Click` while guarding executes a **Shield/Pommel Bash** (`18` Stamina).
  * **With Lit Torch:** Raises torch to block beasts/spiders, ignites wooden shields/planks on contact, or press `Left-Click` while holding `Right-Click` for a **Torch Bash** that sets enemies on fire (`8` fire DPS for `3s`).
  * **With Magic Ready (`C` or empty off-hand):** Hold to draw **Arx Fatalis runes** mid-combat or unleash a pre-stored spell (`1–3`).

## 3. Tactical & Environmental Combat Rules
* **Locational Hitboxes:** Headshots deal `1.75x` damage and stagger unhelmeted foes; hitting shields without a Power Attack or Bash deflects with sparks; hitting legs slows fast creatures.
* **Elemental Combos:** Dousing enemies or floors in oil/water amplifies Fire (`2.0x` burn) or Frost/Shock damage.
* **Visceral Juice:** Trigger `55ms` **hit-stop** frames, camera micro-shake, directional blood/spark particles, and `3.0x–6.0x` **Sneak Attack** criticals when striking from darkness.

## Revision (latest)
* `FinalDamage = BaseWeaponDmg * (0.65 + WeaponSkill * 0.008) * (0.55 + 0.45 * StaminaRatio) * ZoneMultiplier`
* `Right-Click` = guard/block, **Timed Parry within 0.18 s**, Shield/Torch Bash = `Right-Click + Left-Click`.
