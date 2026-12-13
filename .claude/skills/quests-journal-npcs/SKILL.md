---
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
