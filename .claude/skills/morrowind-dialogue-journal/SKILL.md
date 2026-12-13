---
name: morrowind-dialogue-journal
description: Morrowind-style hyperlinked keyword topic dialogue, NPC disposition/persuasion, rumor tables, and chronological clue-based journal without quest markers.
---

# Keyword Dialogue & Clue-Based Journal Standards

## 1. Hyperlinked Topic Dialogue
- **Split Dialogue UI**: Left pane displays the NPC's spoken response with **highlighted clickable keywords** (`[Deepseam Collapse]`, `[Captain Garrick]`, `[Smugglers]`); right pane lists all unlocked conversation topics.
- **Topic Discovery**: Clicking or reading a highlighted keyword in NPC prose or a readable book/note permanently unlocks that topic across other NPCs who know about it.
- **Conditional Responses**: Evaluate dialogue rules top-to-bottom based on `npcId`, `faction`, `disposition >= minDisp`, `hasItem`, and `journalStage` so NPCs react naturally to your reputation and discoveries.

## 2. NPC Disposition & Persuasion (`0–100`)
- **Disposition Checks**: Gate sensitive clues, secret keys, and fair barter prices behind disposition thresholds (`>= 60` friendly, `>= 80` trusted).
- **Persuasion Actions**: Offer `Admire` (Speechcraft vs. NPC), `Intimidate` (Strength + Speechcraft; temporary boost, drops later), `Taunt` (goads NPC into attacking first so player avoids bounty), and `Bribe` (`10g / 50g / 100g`).

## 3. Chronological Clue Journal (Zero Quest Markers)
- **No Floating Compass Arrows**: Never render 3D floating markers over quest targets. Give clear landmark directions in prose (e.g., *"Follow the flooded rail track east past the rusted ore cart"*).
- **Auto-Logged Entries**: Automatically append timestamped entries to the Journal whenever key dialogue topics, notes, or world triggers fire, with a filter tab for **Active Clues / Rumors** vs. **Full Chronological Log**.
