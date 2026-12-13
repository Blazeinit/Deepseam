---
name: rpg-menu-builder
description: Build diegetic parchment/iron RPG menus, title screens, tabbed character/inventory/journal overlays, settings panels, and clean PointerLock state transitions in Three.js. Use when creating UI screens, pause menus, or HUD layouts.
---

# RPG Menu Builder & State Lifecycle

## 1. Pointer Lock & Game State Machine
Manage `TITLE`, `PLAYING`, `MENU`, `DIALOGUE`, and `DEAD` states centrally so mouse cursor visibility and camera controls never desync:
* **`TITLE` State:** Render a live, slow-orbiting 3D camera over a lit campfire/dungeon entrance behind a translucent dark vignette (`backdrop-filter: blur(4px)`). Buttons: `New Expedition`, `Continue`, `Load Game`, `Settings`.
* **`PLAYING` State:** Request `canvas.requestPointerLock()`, hide all modal overlays, show minimal diegetic HUD (bottom-left `HP / Magicka / Fatigue` bars, subtle center crosshair dot that expands on interactable hover, bottom-right active weapon/spell icon).
* **`MENU` State (`Tab` / `I` / `J` / `Esc`):** Exit pointer lock cleanly (`document.exitPointerLock()`), pause world simulation (`dt = 0`), and open the unified **Adventurer's Ledger** overlay.

## 2. Tabbed Adventurer's Ledger (Morrowind-Style)
Build a single unified overlay with `4` crisp tabs (`Tab` opens last active, `1–4` switches tabs):
1. **Stats & Skills:** Displays Primary Attributes (`Strength`, `Intelligence`, `Willpower`, `Agility`, `Speed`, `Endurance`, `Personality`), active buffs/curses, and learn-by-doing Skill progress bars (`0–100`) with XP tooltips.
2. **Inventory & Equipment:** Left column = paperdoll slots (`Main Hand`, `Off-Hand`, `Head`, `Chest`, `Ring`, `Amulet`) + Encumbrance bar (`Current / Max Weight`); Right column = filterable item list (`All`, `Weapons`, `Apparel`, `Alchemy`, `Misc`) with stat comparison deltas (`+4 DMG`, `-2.0 WT`).
3. **Journal & Clues:** Two-page parchment layout—Left page lists chronological narrative entries; Right page indexes hyperlinked **Topics** and **Active Leads** discovered from NPCs and notes.
4. **System & Settings:** Save/Load slots, FOV slider (`65°–95°`), Mouse Sensitivity, Master/SFX/Music volume sliders, and Render Quality (`Shadows On/Off`, `Pixel Ratio 1x/Native`).

## 3. Visual Styling Rules
* **Palette:** Aged parchment (`#e6dcc8` / `#1c1917` dark mode leather), tarnished bronze borders (`#785c38`), crimson highlights (`#8b1e1e`), and classic serif headers paired with clean readable body sans-serif.
* **Zero Layout Shift:** Lock UI scale with CSS `clamp()` so menus stay sharp and centered across `1280x720` and ultrawide `21:9` monitors.
