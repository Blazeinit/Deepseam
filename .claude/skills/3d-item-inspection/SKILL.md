---
name: 3d-item-inspection
description: Implement Skyrim/Arx Fatalis-style 360-degree 3D item rotation, zoom inspection, and hidden clue discovery on physical objects in Three.js. Use when building inventory viewers, puzzle keys, readable artifacts, or world item examination.
---

# 3D Item Rotation & Clue Inspection

## 1. Studio Overlay Rendering
* **Isolated Inspection Pass:** Render inspected items in a dedicated `THREE.Scene` with warm key lighting and cool rim lighting (`renderer.clearDepth()` after the main world pass) so inspected weapons, keys, and skulls are always brightly lit even inside pitch-black caves.
* **Auto-Framing:** Compute `THREE.Box3().setFromObject(mesh)` on open, center the clone at `(0, 0, 0)`, and scale it to fit a `0.85m` bounding sphere so tiny rings and giant greatswords both frame cleanly.

## 2. Tactile Controls & Diegetic Puzzle Clues
* **360° Orbit & Zoom:** Dragging rotates `yaw` freely (`360°`) and clamps `pitch` (`±90°`); mouse wheel zooms smoothly between `0.75m` and `2.8m`.
* **Hidden Back-Side Markings:** Support optional `hiddenClue` metadata on quest items (e.g., a combination etched onto the back of a golden claw/key, a maker's mark on a murder weapon, or a torn map inside a hollow goblet). Rotating the rear face toward the camera and zooming in triggers a discovery chime and logs the clue straight into the player's Journal.
* **World & Inventory Triggers:** Allow players to inspect items either from their Inventory (`Right-Click` -> `Inspect`) or directly when looking at an item on a table (`[F] Examine`).

## Revision (latest)
* Rotating an object ~180° and zooming in reveals `hiddenClue` inscriptions and logs them to the Journal.
