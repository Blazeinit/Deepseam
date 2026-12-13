# Deepseam — next-step prompts

Sessions 1–4 (all three tiers, spells, enemies, Garrick, endings) are built. These prompts
extend the finished game. Paste one per session into Claude Code opened in `deepseam/`.

> This prompt is for an agentic tool with real system access. Review the scope locks,
> forbidden actions, and stop conditions before pasting. Confirm file paths, directories,
> and permissions match the actual project.

---

## Save and load (no-loss, versioned)

```
## Objective
Add save/load so a run survives a browser reload, without duplicating or losing items.

## Context
Read README.md. Quest state lives in src/data/questState.js (flags, skills, inventory, clocks, journalLog). World state lives in modules: opened locks (G.locks), burned flammables (G.flammables), braziers (G.braziers), props (src/props.js), Garrick's state (src/enemies/garrick.js), the current room (src/rooms/rooms.js).

## Target State
- src/save.js: serialize {version, quest.state, room checkpoint, lock ids opened, flammable ids burned, brazier lit states, prop positions, garrick state} to localStorage; migrate older versions; autosave on room entry and from the pause menu (Save / Load buttons).
- Every lock, flammable, brazier and prop gets a stable id at creation.

## Scope
- Work only in: src/, index.html
- Do NOT touch: dialogue text, ending conditions.

## Acceptance Criteria
- [ ] Reload after opening the tool chest: the chest stays open and the ledger is not duplicated.
- [ ] npm run validate and npm run build pass; no console errors.

## Action Boundaries
Stop and ask before adding dependencies or deleting files. Report changed files and test output.
```

🎯 Target: Claude Code. 💡 Points at every registry that holds world state, so the save system is complete on the first attempt.

---

## Gamepad and touch accessibility

```
## Objective
Add gamepad support (Gamepad API) and a touch-friendly fallback without breaking mouse play.

## Context
Read README.md. Input lives in src/input.js; rune drawing in src/spells/spells.js reads mouse deltas; the HUD is in src/hud.js and style.css.

## Target State
- Left stick moves, right stick looks; A interact (hold for hold-E), B crouch, X torch, Y journal, triggers throw/draw.
- Drawing runes with a gamepad: hold LT and trace with the right stick.
- Controller glyphs replace key caps in prompts while a gamepad is active.

## Scope
- Work only in: src/input.js, src/spells/spells.js, src/hud.js, src/style.css, src/main.js

## Acceptance Criteria
- [ ] Every action in the README controls table is reachable on a standard gamepad.
- [ ] npm run build passes; mouse/keyboard behaviour unchanged.

## Action Boundaries
Stop and ask before adding dependencies. Report changed files and verification.
```

🎯 Target: Claude Code. 💡 Keeps gamepad work inside the input and HUD files and maps every existing verb, so nothing gets missed.
