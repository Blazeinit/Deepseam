---
name: rpg-story-quest-writer
description: Write non-linear RPG quests, Morrowind-style keyword dialogue trees, in-world notes/books, unreliable NPC perspectives, and reactive endings. Use when designing storylines, NPC conversations, lore texts, or quest state machines.
---

# Interactive Story & Quest Writer

## 1. Non-Linear Quest Design ("Problems, Not Scripts")
Never lock quest progression behind a single forced conversation or unkillable NPC:
* **Three-Path Rule:** Every main or faction objective must support at least `3` resolution paths—e.g., **Combat/Force** (clear the nest or take the key by force), **Stealth/Cunning** (pick the lock, steal the ledger, or sneak past), and **Social/Lore** (persuade a witness, trade an item, or uncover the truth in a hidden journal).
* **Fail-Forward Continuity:** If a key quest NPC dies, ensure their physical inventory contains a note, key, or signet ring that advances the quest flag organically.

## 2. Hyperlink Topic Dialogue & Unreliable Narrators
* **Keyword Topics:** Highlight `[Bracketed Topics]` inside NPC responses. Clicking a topic unlocks it globally across all NPCs in that settlement, letting the player cross-examine different characters about the same event.
* **Conflicting Perspectives:** Give every faction or survivor a biased motive. Nobody summarizes the whole plot—NPC A blames saboteurs, NPC B hides a smuggling debt, and physical evidence in the dungeon reveals what actually happened.

## 3. Diegetic Lore Artifacts (Notes, Ledgers, Carvings)
Keep readable texts punchy (`80–180` words) and actionable:
* Include **concrete spatial clues** (*"hid the spare blasting powder behind the loose barrel near the north sluice"*), **passwords/combinations**, or **character motives** rather than generic lore dumps.
* Automatically highlight clue keywords in crimson/gold when read so they register in the player's Journal.

## 4. Quest Flag & Ending Matrix
Track quest progress with clean boolean/integer flags (`quest_collapse: 0 -> 10 -> 20 -> 100`) and evaluate world flags at the climax to generate a tailored **epilogue summary** reflecting which NPCs survived, which faction took control, and what choices the player made.
