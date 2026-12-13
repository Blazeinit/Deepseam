---
name: fp-hands-viewmodel
description: Build, rig, pose, and procedurally animate first-person hands and forearms (viewmodels) in Three.js without external 3D art dependencies. Use when creating or refining first-person arms, weapons, torches, spellcasting hands, or object-grabbing viewmodels.
---

# First-Person Hands & Viewmodel (Three.js)

## 1. Rig & Hierarchy Rules
* **Root Anchor:** Attach a `viewmodelRoot` (`THREE.Group`) as a direct child of the active `PerspectiveCamera` so hands follow look rotation without world-space lag.
* **Coordinate Convention:** Camera looks down `-Z`. Right hand sits around `x: +0.26 to +0.34`, `y: -0.24 to -0.32`, `z: -0.45 to -0.60`; mirror `X` for the left hand.
* **Bone / Pivot Hierarchy:** Never build rigid single-mesh hands. Construct articulated hierarchies using `THREE.Bone` (with `SkinnedMesh`) or nested `THREE.Group` pivots:
  `shoulderPivot -> elbowPivot -> wristPivot -> palm -> [thumb(3), index(3), middle(3), ring(3), pinky(3)]`
* **Proportional Ratios (Palm Width = 1.0):**
  * Forearm length: `2.4–2.7` | Palm length: `1.05` | Palm thickness: `0.28`
  * Finger segment ratios (proximal : middle : distal): `1.0 : 0.65 : 0.45`
  * Thumb angles: abduct `35°–45°` outward from palm plane and rotate `40°` inward so it opposes the index/middle fingers.
* **Joint Caps:** Place spheres or rounded capsules at knuckles, wrists, and elbows so bending never exposes flat gaps.

## 2. Rendering & Clipping Prevention
* **No Wall Clipping:** Render the viewmodel either in a dedicated second pass (`renderer.clearDepth()` before rendering a `viewmodelScene` with a separate viewmodel camera at `55°–65°` FOV) OR keep near-plane at `0.05` and pull the viewmodel backward via a forward sphere/raycast check when hugging walls.
* **Shadows:** Set `castShadow = false` on viewmodel meshes (unless casting onto held items) and `receiveShadow = true` so world torches/lights tint the skin and sleeves naturally.
* **Material:** Use `MeshStandardMaterial` with `roughness: 0.65–0.75` for skin (avoid plastic specular sheen) and distinct sleeve/bracer cuffs to ground the silhouette.

## 3. Procedural Pose & Grip State Machine
Drive finger curls (`curl: 0.0` open to `1.0` fist) and wrist transforms via smooth exponential damping (`THREE.MathUtils.damp`), never hard snaps:
* **`idle`:** Relaxed cascade curl (`index: 0.25`, `middle: 0.35`, `ring: 0.45`, `pinky: 0.55`, `thumb: 0.20`).
* **`grip_hilt` (sword/torch):** Wrap fingers around local cylinder radius (`curl: 0.85–0.95`), thumb locked over middle phalanx, wrist pitched `-15°` forward.
* **`pinch_grab` (telekinesis/picking up props):** Thumb and index tips meet (`curl: 0.55`), middle–pinky fanned slightly (`0.15–0.30`).
* **`cast_spell` / `interact`:** Fingers splayed (`curl: -0.1` hyperextend) during charge, snapping to curled recoil on release.
* **Item Socket:** Attach a `gripSocket` (`THREE.Object3D`) inside the palm center (`y: -0.02, z: -0.04`) so weapons, torches, and keys inherit hand sway and recoil automatically.

## 4. Secondary Motion (Feel)
Layer additive procedural offsets every frame in `update(dt, velocity, lookDelta)`:
* **Walk Bob:** Figure-eight Lissajous curve (`x: cos(t) * 0.012`, `y: abs(sin(t)) * -0.014`) scaled by horizontal ground speed.
* **Look Sway & Inertia:** Lag rotational velocity (`yawDelta`, `pitchDelta`) with spring damping (`stiffness ~120`, `damping ~14`) and clamp max offset (`±0.06 rad`) so fast mouse flicks feel weighty.
* **Breathing:** Low-frequency sine wave (`0.35 Hz`, amplitude `0.0025`) when stationary.
* **Action Curves:** Use asymmetric anticipation -> strike -> recovery timing (`0.12s` windup, `0.08s` snap, `0.28s` ease-out) for punches, swings, and button presses.

## 5. Verification Checklist
Before finishing any viewmodel task, verify:
1. Hands remain visible and undistorted across `16:9` and `21:9` aspect ratios.
2. Walking directly into a wall does not slice the fingers through world geometry.
3. Held items align along the palm grip axis without floating or penetrating fingers.
4. Expose a debug toggle (`window.DEBUG_HANDS`) to cycle poses (`idle`, `grip`, `pinch`, `cast`) and inspect joint axes.
