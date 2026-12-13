---
name: arx-gesture-spellcasting
description: Implement Arx Fatalis-style mouse-drawn rune spellcasting and a 3-slot prepared spell hotkey system in Three.js. Use when building magic input, rune recognition, or spell combinations.
---

# Arx Fatalis Gesture Spellcasting

## 1. Gesture Capture & Normalization
* **Input Trigger:** Hold `Right-Click` (or `C`) to enter Rune Drawing mode. Lock camera look rotation while drawing and render a glowing 2D `<canvas>` trail overlay following cursor deltas.
* **Point Resampling:** Record `(dx, dy)` screen points while held. On release, resample the stroke into `N = 32` equidistant points, translate the centroid to `(0, 0)`, and scale bounding box to `1.0 x 1.0` so small and large drawings match identically.
* **Directional Quantization ($1-style / Freeman Chain):** Convert segments into 8-direction vectors (`N, NE, E, SE, S, SW, W, NW`) and compute dot-product similarity against registered rune templates. Accept a match if similarity `>= 0.78`.

## 2. Core Rune Vocabulary & Combinations
Chain 1 to 3 recognized runes within a `1.8s` window before executing:
* **`AAM` (Create):** Horizontal line Left-to-Right (`E`).
* **`YOK` (Fire):** Up-Right, Down-Right peak (`NE -> SE`).
* **`VITAE` (Life):** Down, Up-Right loop (`S -> NE`).
* **`MEGA` (Enhance):** Down-Left, Right, Up-Left (`SW -> E -> NW`).
* **`MOVIS` (Move):** Right, Down, Left (`E -> S -> W`).
* **Recipes:**
  * `AAM + YOK` -> **Ignite** (lights torches/campfires at crosshair or launches small fireball).
  * `AAM + VITAE` -> **Heal Self** (restores HP over 3s, scales with Casting skill).
  * `MEGA + AAM + YOK` -> **Fireball** (AoE explosion with knockback).
  * `AAM + MOVIS` -> **Telekinesis** (pull/throw distant physics props).

## 3. Pre-Cast Spell Memory (3 Slots)
* Pressing `Shift + Rune Sequence` stores the completed spell into slots `1`, `2`, or `3` (displayed as glowing rune icons on the HUD) instead of firing immediately.
* Pressing `1–3` (or `F1–F3`) unleashes a stored spell instantly during melee combat, then clears that slot.
