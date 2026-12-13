---
name: morrowind-progression
description: Morrowind-style learn-by-doing skill XP, governing attributes, fatigue impact on all checks, and sleep-to-level-up progression.
---

# Learn-by-Doing Progression & Attribute Standards

## 1. Core Attributes (1–100 Scale)
- **Strength**: Melee damage multiplier, max carry weight (`Strength * 5.0 kg`).
- **Agility**: Dodge chance, stagger resistance, hit accuracy, bow/thrown precision.
- **Speed**: Base movement & sprint velocity.
- **Endurance**: Max Stamina/Fatigue, Health gained per level (`Endurance * 0.1` per level-up).
- **Intelligence**: Max Magicka pool (`Intelligence * 1.5` or birthsign multiplier).
- **Willpower**: Magicka regeneration rate, spellcast success bonus, magic resistance.
- **Personality**: NPC disposition baseline, barter price modifier, persuasion success.

## 2. Learn-by-Doing Skill Advancement
- **No XP Bars for Kills**: Skills improve strictly through active use (`Long Blade`, `Block`, `Athletics`, `Acrobatics`, `Sneak`, `Security`, `Destruction`, `Restoration`, `Alteration`, `Mercantile`, `Speechcraft`).
- **XP Per Action**: Award fractional skill progress on successful actions (e.g., landing a sword hit grants `+1.5` Long Blade XP; parrying grants `+2.0` Block XP; picking a lock grants `+5.0` Security XP).
- **Skill Level-Up**: When `skillXP >= skillLevel * 10`, increment `skillLevel + 1`, show a non-intrusive toast (`Your Long Blade skill increased to 28`), and play a soft chime.

## 3. Sleep-to-Level-Up & Attribute Multipliers
- **Major & Minor Skills**: Track skill increases toward player level (`10` increases across Major/Minor skills triggers `"You should rest and meditate on what you have learned"`).
- **Attribute Multipliers (`2x – 5x`)**: Track how many skill-ups occurred under each governing attribute during the current level (`0` -> `1x`, `1–4` -> `2x`, `5–7` -> `3x`, `8–9` -> `4x`, `10+` -> `5x`).
- **Rest Trigger**: Player levels up by choosing **3 attributes** when resting in a safe bed/bedroll.

## 4. Universal Fatigue Factor
- Apply `fatigueFactor = 0.75 + 0.5 * (currentStamina / maxStamina)` (`0.75x` when exhausted up to `1.25x` when full) to **every** skill roll: melee hit/damage, spellcast chance, lockpicking, sneaking, and persuasion.
