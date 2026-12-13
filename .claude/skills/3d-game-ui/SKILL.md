---
name: 3d-game-ui
description: Diegetic 3D game HUD, pointer-lock safe menus, stamina/health bars, world-space interaction prompts, and weight-based inventory overlays for Three.js games.
---

# 3D Game HUD, Interaction & Inventory UI Standards

## 1. Canvas & Pointer-Lock Safety
- **Click-Through HUD Layer**: Set `pointer-events: none` on the root HUD container so mouse clicks always pass through to the Three.js `<canvas>`. Enable `pointer-events: auto` only on active modal panels (inventory, pause menu, dialogue).
- **Pointer-Lock State Sync**: Never fight the browser's `pointerlockchange` event.
  - Entering `INVENTORY`, `DIALOGUE`, or `PAUSE` explicitly calls `document.exitPointerLock()`.
  - Closing menus requires a deliberate user click ("Resume" or canvas click) to re-acquire `canvas.requestPointerLock()`.
- **Responsive Viewport Scaling**: Anchor HUD widgets with relative units (`rem`, `vw`, `vh`, `clamp()`) and `16px–24px` safe-area padding so UI works cleanly from `1280×720` up to ultrawide monitors.

## 2. Minimalist Combat HUD (Non-Intrusive)
- **Bottom-Left / Bottom-Center Status Bars**:
  - **Health (Crimson)** & **Stamina/Fatigue (Emerald/Amber)**: Include a delayed "ghost/damage trail" bar behind the main fill that shrinks `0.3s` after taking damage so hits read clearly.
  - **Dynamic Opacity**: Fade bars to `35%` opacity when at 100% out of combat; snap to `100%` opacity immediately when damaged, sprinting, blocking, or near enemies.
- **Dynamic Reticle**: Center dot (`4px–6px`) that subtly expands during movement/windup, flashes crisp white/gold on a timed parry window, and briefly ticks crimson on enemy hit confirmation.
- **Enemy World-Space Health Bars**: Project 3D enemy head positions (`vector.project(camera)`) to 2D screen coordinates only when `z < 1` (in front of camera) and within `15m`; hide completely when enemies are unalerted or full HP.

## 3. World-Space Interaction Prompts
- **Single Focus Raycast**: Cast a short center-screen interaction ray (`2.5m – 3.0m` max reach) against `INTERACTABLE` meshes.
- **Clean Prompt Pill**: Display `[E] Open Iron Chest` or `[E] Pick Up Steel Longsword` just below the reticle only when looking directly at a valid target; highlight the target mesh with a subtle rim/emissive pulse (`+0.15`).
- **Toast Notifications**: Stack compact, auto-fading pickup/journal notices (`+1 Rusted Key`, `Journal Updated`) in the upper-right or lower-left without pausing gameplay.

## 4. Grid / Weight-Based Inventory & Loot Overlay
- **Dark Translucent Backdrop**: Use `rgba(12, 14, 18, 0.86)` with subtle `1px` borders (`rgba(255, 255, 255, 0.12)`) and high-contrast typography (`>= 4.5:1` contrast ratio) so items stay legible over bright torches or dark caverns.
- **Split-Pane Layout**:
  - **Left**: Equipment slots (`Main Hand`, `Off-Hand / Torch`, `Armor`, `Quick Consumables 1–4`) + live **Carry Weight (`18.5 / 45.0 kg`)** bar that warns when encumbered.
  - **Right**: Filterable item grid/list with item icon/archetype badge, stat comparison (`+6 DMG`, `-0.4 kg` vs. equipped), and concise flavor/clue text.
- **Keyboard & Mouse Ergonomics**: Support `Tab` or `I` to toggle inventory, `Esc` to close any open modal cleanly, `1–4` hotkeys for quick-use slots, and `F` / `Drop` to spawn the item back into the 3D world as a physical pickup.

## 5. Audio & Visual Polish
- Wire every button hover, tab switch, item equip, and inventory open/close event to soft procedural `uiBus` clicks (`3d-audio` skill).
- Keep transitions snappy (`100ms–150ms` ease-out); never block player input behind slow menu animations.

This is how Claude Code surfaces messages the user sends mid-turn — within the running turn, often alongside the next tool result, rather than as a separate conversation turn. Address the message above as you continue this turn.
</system-reminder>
