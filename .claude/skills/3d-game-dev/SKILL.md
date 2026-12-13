---
name: 3d-game-dev
description: Essential 3D game architecture, rendering budgets, physics, camera rig, and asset standards for Three.js / web 3D games.
---

# 3D Game Development Standards

## 1. Engine & Frame-Rate Architecture
- **Target 60 FPS**: Enforce a strict frame budget (~16.6ms). Decouple physics/gameplay ticks (`dt` clamped to `<= 0.05s`) from the render loop.
- **Zero Per-Frame Allocations**: Never instantiate `Vector3`, `Quaternion`, `Matrix4`, or arrays inside `update()` or `render()` loops. Pre-allocate scratch objects at module/class scope.
- **Resource Disposal**: Explicitly call `.dispose()` on geometries, materials, textures, and render targets when unloading levels or entities.
- **State Separation**: Keep game simulation state (health, inventory, AI, triggers) completely decoupled from Three.js scene graph meshes.

## 2. Rendering, Lighting & Shaders
- **Draw-Call Discipline**: Use `InstancedMesh` for repeated props, foliage, projectiles, and dungeon tiles. Merge static level geometry where materials match.
- **Shadow Budget**: Allow only **1 shadow-casting directional light** per scene (`shadow.mapSize` capped at `1024` or `2048`). Point/spot lights (torches, spells) should default to `castShadow = false` unless specifically required.
- **Culling & LODs**: Ensure bounding spheres/boxes are computed on custom geometry so frustum culling works. Use simplified meshes or disable updates for distant entities.
- **Post-Processing**: Keep passes minimal (e.g., single bloom/tone-mapping pass) and provide a quality toggle (Low / Medium / High) that scales pixel ratio (`Math.min(window.devicePixelRatio, 1.5)`).

## 3. Physics & Collision Rules
- **Proxy Colliders Only**: Never use raw high-poly visual meshes as dynamic colliders. Approximate with capsules (characters), boxes, spheres, or convex hulls.
- **Collision Bitmasks**: Define explicit collision groups (`WORLD`, `PLAYER`, `ENEMY`, `PROJECTILE`, `INTERACTABLE`, `SENSOR`) so projectiles and triggers only test against valid targets.
- **Character Controller**: Use a kinematic capsule with explicit slope limits (`<= 45°`), step-up height, coyote time, and ground-raycast verification.
- **Spatial Queries**: Use BVH (`three-mesh-bvh`) or physics broadphase raycasts for line-of-sight, melee sweeps, and ground snapping instead of brute-force mesh intersection.

## 4. Camera & Controls
- **Smooth Damping**: Use frame-rate-independent exponential smoothing (`1 - Math.exp(-lambda * dt)`) for camera follow and rotation rather than raw linear `lerp(a, b, 0.1)`.
- **Camera Collision**: Cast a sphere/ray from the player pivot to the desired camera position and pull the camera forward on geometry hit so walls never block the view.
- **First-Person / Third-Person Toggle**: Lock pointer cleanly on canvas click, clamp pitch to `[-85°, +85°]`, and isolate input handling from movement execution.

## 5. 3D Assets, Models & Rigging
- **Standardized Units & Orientation**: `1 unit = 1 meter`. Forward is `-Z`, Up is `+Y`. Normalize imported `.glb` models at load time so pivot points sit cleanly at feet/base (`y = 0`).
- **Skeletal Animation**: Drive character states via an explicit `AnimationMixer` state machine (`Idle`, `Walk`, `Run`, `Attack`, `Hit`, `Die`) with smooth `crossFadeTo(0.15s)` transitions.
- **Fallback Primitives**: When prototyping before art is ready, build distinct color-coded compound primitives with clear facing indicators so gameplay can be tested immediately.

## 6. Debug & Inspection Hooks
- Expose a lightweight debug toggle (e.g., `F1` or `?debug=1`) showing FPS/draw calls, collider wireframes, raycast lines, and AI state labels.
