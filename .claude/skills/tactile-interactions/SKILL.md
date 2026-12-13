---
name: tactile-interactions
description: Build physical, diegetic world interactions including item combining, cooking/alchemy, locks, levers, and weight-based grid inventory.
---
# Tactile RPG Interactions

## 1. Diegetic World Prompts & Raycast Focus
- Cast a short interaction ray (`2.5m`) from screen center every frame; highlight interactable objects subtly (rim tint or clean center crosshair label showing `[E] Take Iron Key` or `[Hold E] Grab Crate`).
- Prefer in-world physical interactions over pop-up menus: levers rotate physically, chests hinge open, notes display readable parchment overlays, and food cooks directly on firepits.

## 2. Item Combining & Crafting-in-World
- Support **drag-onto-world** and **item-on-item** combining (e.g., raw meat + lit firepit = cooked meat; empty flask + glowing spring = potion; key + locked door = unlocked).
- Define recipes in a clean data table (`{ toolOrTargetTag, inputItemId, outputItemId, duration, sfx }`) rather than hardcoding `if/else` chains per object.

## 3. Weight & Slot Inventory System
- Track item `id`, `name`, `weight`, `stackable`, `icon`, and `tags` (`WEAPON`, `CONSUMABLE`, `KEY`, `READABLE`, `LIGHT_SOURCE`).
- Enforce encumbrance thresholds: normal movement `< 75%` max weight, encumbered slowdown `75–100%`, and immobile `> 100%`.
- Auto-pause or slow time slightly when opening the inventory/journal overlay (`Tab` / `I`), keeping the 3D world visible behind a dark translucent frame.---
name: morrowind-rpg-systems
description: Implement learn-by-doing skill progression, fatigue-driven combat formulas, attributes, and status effects.
---
# Morrowind-Inspired RPG Mechanics

## 1. Learn-by-Doing Skill Progression
- Skills (`Blade`, `Blunt`, `Marksman`, `Athletics`, `Sneak`, `Alchemy`, `Lockpick`, `Speechcraft`) improve through **repeated successful use**, not just enemy XP drops.
- Track `skillXP` per action; when `skillXP >= threshold(currentLevel)`, increment skill level, show a subtle parchment toast (`"Your Blade skill increased to 28"`), and count toward the next character level-up (`10` major/minor skill ups = level up).

## 2. Fatigue (Stamina) as the Core Multiplier
- Every action—sprinting, jumping, swinging a heavy weapon, drawing a bow—drains **Fatigue**.
- Scale combat hit chance, melee damage, lockpick success, and persuasion odds by current Fatigue ratio (`0.75 + 0.5 * (currentFatigue / maxFatigue)`), rewarding players who pace fights and eat food before combat.

## 3. Combat & Spellcasting Feedback
- Make every swing feel weighty regardless of stat rolls: play swing audio, trigger subtle camera/weapon sway, and show clear visual/audio feedback on hit vs. graze/parry (sparks on armor/stone, blood/dust puff, hit-stop frame).
- Support modular **Magic Effects** (`Restore Health`, `Night-Eye`, `Light`, `Telekinesis`, `Fire Damage`, `Levitate`) defined by `{ magnitude, duration, area, cost }`.---
name: quests-journal-npcs
description: Build Morrowind-style clue-driven journal quests, world state flags, and believable NPC routines without immersion-breaking quest markers.
---
# Quests, Journal & NPC AI

## 1. Clue-Driven Journal (No Floating GPS Arrows)
- Store quest progression as numbered stages (`0 = undiscovered`, `10 = active`, `50 = twist`, `100 = completed`, `-1 = failed`) alongside a central `worldFlags` dictionary.
- Every quest stage appends a timestamped, first-person lore entry to the player's **Journal** containing landmark directions, NPC names, and clues rather than screen-space waypoint icons.

## 2. Topic-Based NPC Dialogue
- Structure NPC conversations around clickable **highlighted keywords/topics** (`"collapsed tunnel"`, `"rations"`, `"Captain Garrick"`) plus disposition checks (`0–100` friendliness).
- Unlock new dialogue topics dynamically when the player reads a note, finds an item, or talks to another NPC.

## 3. NPC Routines & Perception
- Give NPCs simple time-of-day or state routines (`PATROL`, `WORK_FORGE`, `GUARD_POST`, `SLEEP`, `INVESTIGATE`, `COMBAT`).
- Drive enemy/guard awareness with three checks: **Vision Cone** (modulated by target `Sneak` skill and `getLightLevelAt(target)`), **Sound Radius** (running vs. crouching), and **Alert State** (`Unaware -> Suspicious -> Hostile`).

This is how Claude Code surfaces messages the user sends mid-turn — within the running turn, often alongside the next tool result, rather than as a separate conversation turn. Address the message above as you continue this turn.
</system-reminder>
