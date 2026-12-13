---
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
