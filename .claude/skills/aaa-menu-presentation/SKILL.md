---
name: aaa-menu-presentation
description: Build AAA-quality RPG menus and presentation in Three.js featuring live 3D background camera choreography, mouse-parallax depth, synthesized UI sound effects, gold/parchment typography, and seamless PointerLock state transitions.
---

# 3A (AAA) Menu Presentation & Choreography

## 1. Live 3D Background & Camera Choreography
* **Diegetic Diorama:** Frame the live 3D dungeon campfire, flickering torches, and resting equipment behind a radial dark vignette.
* **Camera Anchor Gliding:** Define distinct 3D camera positions and `lookAt` targets for `Main`, `Load`, and `Settings`. Hovering or selecting a menu category smoothly interpolates (`lerp`) the camera to a new angle of the scene.

## 2. Tactile Motion & Synthesized Audio Feedback
* **3D Parallax Tilt:** Apply subtle CSS `perspective(900px) rotateX/rotateY` tilt to the main menu stack following cursor position.
* **Micro-Interactions:** Menu items slide right (`+10px`), illuminate a left gold accent bar (`#d4af37`), and emit a soft radial text glow on hover.
* **Web Audio UI Foley:** Trigger crisp micro-ticks (`520Hz -> 180Hz`) on hover, deep resonant thuds (`140Hz -> 55Hz`) on confirm, and soft sweeps on tab switches.

## In Deepseam
Title: `index.html #title` + `src/main.js` (TITLE_ANCHORS, the camera glide in `frame()`), styles in
`src/style.css`, foley in `src/audio/engine.js` (`uiHover`, `uiSelect`, `uiTab`, on the shared
AudioContext's UI bus — never a second AudioContext). The pause "ledger" is the windowed menu
(`src/ui/menu.js`), chosen from the user's Morrowind references.
