---
name: glb-character-creator
description: Builds a Three.js 3D browser RPG character creator using external pre-made .glb/.gltf models (KayKit, Quaternius, Mixamo) with live outfit/weapon swaps, color tinting, bone scaling, and RPG build stats.
---

# External .GLB Character Creator Skill (No Manual Modeling)

## 1. Asset Loading & Safe Cloning
- **Loaders:** Use `GLTFLoader` with `DRACOLoader` and `MeshoptDecoder` so compressed `.glb` packs load cleanly in the browser.
- **Skeleton-Safe Cloning:** Always clone rigged characters with `SkeletonUtils.clone(gltf.scene)` from `three/examples/jsm/utils/SkeletonUtils.js`—never `scene.clone()`, which breaks skinning.
- **Material & Shadow Setup:** Traverse loaded models once to enable `castShadow = true`, `receiveShadow = true`, and set `map.colorSpace = THREE.SRGBColorSpace`.
- **Resilient Fallback:** If a `.glb` asset path is missing or fails to load, render a styled capsule mannequin with a console warning instead of throwing an uncaught error.

## 2. Customizing Pre-Made Models (Without Editing Geometry)
- **Modular Sub-Mesh Toggling:** For modular packs (Quaternius / KayKit), inspect child mesh names (`Head`, `Hair`, `Helmet`, `Torso`, `Cape`, `Legs`) and toggle `mesh.visible` when cycling presets.
- **Material Color Tinting:** Clone shared materials before tinting (`mesh.material = mesh.material.clone()`) so skin tone, hair color, and armor/cloth dye pickers only affect the active character.
- **Morph Targets (If Present):** Check `mesh.morphTargetDictionary`; if morphs exist, auto-bind UI sliders to `mesh.morphTargetInfluences[index]`.
- **Bone Proportion Sliders:** Apply subtle scale multipliers (`0.9` to `1.15`) to spine, chest, upperArm, and thigh bones for height and build sliders.

## 3. Equipment Sockets & Animation
- **Hand & Head Sockets:** Locate hand/head bones (`Hand_R`, `Hand_L`, `Head`, or `mixamorigRightHand`, `mixamorigLeftHand`, `mixamorigHead`) and `.attach()` separate weapon, shield, or lantern `.glb` models directly to those bones.
- **Animation Mixer:** Drive `Idle`, `Walk`, `Attack`, and `Celebrate` clips with `THREE.AnimationMixer` and `0.2s` `crossFadeTo` transitions whenever the player previews an origin or clicks Confirm.

## 4. Studio Scene & RPG Character Payload
- **Preview Pedestal:** Place the character on a stone/iron turntable pedestal with 3-point lighting (warm key light, cool rim light, hemisphere fill) and drag-to-rotate + scroll-to-zoom controls.
- **Exported Character JSON:**
  ```json
  {
    "name": "string",
    "modelPack": "kaykit | quaternius | mixamo",
    "baseModel": "rogue.glb",
    "appearance": { "skinTint": "#hex", "hairTint": "#hex", "outfitTint": "#hex", "height": 1.0, "build": 1.0 },
    "equipment": { "rightHand": "dagger.glb", "leftHand": "lantern.glb", "head": "hood" },
    "attributes": { "might": 5, "agility": 5, "mind": 5, "grit": 5 },
    "majorSkills": ["Blade", "Stealth", "Lockpicking"]
  }
  ```

## Deepseam notes
- Standalone page: `creator.html` -> `src/creator/` (studio.js, assets.js, data.js, main.js, creator.css).
- Models are user-supplied: drop `.glb`/`.gltf` files into `public/models/` (and optionally list them in
  `public/models/manifest.json`). Nothing is downloaded by the build (project rule: no external art).
- With no models present the fallback is Deepseam's procedural figure (CharacterBuilder) with
  procedural weapons, so the screen is fully usable out of the box.
