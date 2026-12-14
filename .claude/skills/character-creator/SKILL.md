---
name: character-creator
description: Builds a browser-ready 3D RPG character creation system in Three.js with modular sockets, morph sliders, cached PBR materials, and RPG build/stat allocation.
---

# 3D Browser RPG Character Creator Skill

## 1. Visual & Geometry Rules (Browser Budget)
- **Triangle Cap:** Keep the base body + equipped gear under **8,000 triangles** total for smooth 60 FPS WebGL performance.
- **Silhouette First:** Build bodies and armor using `LatheGeometry`, `TubeGeometry`, and beveled `ExtrudeGeometry` rather than raw untextured primitives.
- **Cached PBR Materials:** Generate procedural `CanvasTexture` maps (`map`, `roughnessMap`, `bumpMap`) once at startup and cache them by material ID; never recreate textures per frame or per slider tick.
- **Vertex Color / Tint Masking:** Support hair, skin, and cloth color pickers by updating `material.color` or vertex colors without cloning geometries.

## 2. Rigging, Morphs & Modular Sockets
- **Standard Root Hierarchy:**
  `root` -> `pelvis` -> `spine` -> `chest` -> `neck` -> `head`, plus `clavicle_L/R` -> `upperArm` -> `forearm` -> `hand` and `thigh_L/R` -> `shin` -> `foot`.
- **Attachment Sockets:** Expose named `Object3D` anchor points (`socket_head`, `socket_back`, `socket_hand_R`, `socket_hand_L`, `socket_chest`) so helmets, cloaks, and weapons swap cleanly via `.add()` / `.remove()`.
- **Body & Face Morphs:** Use bone scale multipliers (height, shoulder width, build) and `morphTargetInfluences` (jaw, brow, nose) for real-time customization sliders.

## 3. In-Game RPG Character Creation Data
- **Serializable Character Schema:** Export a clean JSON payload on "Confirm Character":
  ```json
  {
    "name": "string",
    "origin": "Miner | Scholar | Outrider | Smuggler",
    "appearance": {
      "skinTone": "#hex",
      "hairStyle": "short | braid | hood | bald",
      "hairColor": "#hex",
      "height": 1.0,
      "build": 1.0
    },
    "attributes": { "might": 5, "agility": 5, "mind": 5, "grit": 5 },
    "startingSkills": ["Blade", "Stealth", "Alchemy"],
    "startingGear": ["worn_tunic", "iron_dagger", "oil_lantern"]
  }
  ```
- **Origin & Skill Rules:**
  - Give players **4 Origins** (each granting +2 to a primary attribute and 1 unique starting item).
  - Give **6 bonus attribute points** to distribute (min 3, max 10 per stat).
  - Let players tag **3 Major Skills** (start at rank 15, level 25% faster through use) from a pool of 8–10 combat, stealth, and tactile world skills.
  - Equip `startingGear` visually onto the 3D preview model immediately when an Origin or skill preset changes.

## 4. Preview Studio & UI Controls
- **3-Point Studio Lighting:** Warm key directional light, cool rim light to outline silhouettes, and soft hemisphere fill on a dark pedestal.
- **Turntable Camera:** Support drag-to-rotate (Y-axis), scroll-to-zoom (full body <-> portrait framing), and idle breathing animation.
- **Diegetic Feedback:** Play a subtle procedural Web Audio click/thud when swapping gear, origins, or confirming the character.

## Deepseam adaptation (how this skill maps onto the project)
- Attributes stay Deepseam's five (Strength, Endurance, Agility, Willpower, Personality, 1-100) and
  skills stay the four (Blade, Sneak, Magic, Lockpicking, levels 1-5). The skill's rules are scaled:
  heritages = origins (attribute shifts + one skill), 6 bonus points worth +2 each (max 3 per
  attribute), callings tag major/minor skills (specialization learns x1.25).
- Code: `characters/playerLook.js` (data, `lookOptions`, `computeStats`, `characterRecord`),
  `ui/characterCreator.js` (steps), `ui/CharacterPreview.js` (studio, turntable, live morphs and
  scale), sockets + morph targets in `characters/CharacterBuilder.js`.
