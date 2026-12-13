---
name: 3d-rpg-physics
description: Build stable, tactile 3D RPG physics for character controllers, stackable/grabbed props, melee/projectile hit detection, and interactive world triggers.
---
# 3D RPG Physics Architecture

## 1. Fixed-Timestep & Stability
- Run physics on a deterministic fixed timestep (`FIXED_DT = 1 / 60`) using an accumulator; interpolate visual mesh transforms between previous and current physics states for smooth rendering.
- Clamp incoming frame delta (`Math.min(dt, 0.1)`) and pause stepping when `document.hidden` is true so tab-switching never causes objects to explode or tunnel.
- Increase solver iterations (e.g., 8–12 velocity iterations) when stacks of crates, barrels, or stones are present so piles settle cleanly without jitter.

## 2. Collision Groups & Bitmasks
Assign strict bitmask groups so systems never interfere with each other:
- `0x0001` **WORLD**: Static floors, walls, terrain, doors.
- `0x0002` **PLAYER**: Player capsule and character controller.
- `0x0004` **PROP**: Dynamic interactive objects (crates, barrels, food, boulders).
- `0x0008` **ENTITY**: NPCs, enemies, creatures.
- `0x0010` **HITBOX**: Melee swings, arrows, spells (sensor-only or CCD-enabled).
- `0x0020` **TRIGGER**: Proximity zones (firepits, dialogue areas, traps, loot pickups).

## 3. 3D RPG Character Controller
- Use a **capsule collider** (`radius` ~0.35m, `halfHeight` ~0.55m) with locked X/Z rotation (`setEnabledRotations(false, false, false)`).
- Handle slopes and stairs explicitly: allow walking up inclines `<= 45°`, apply auto-step climbing (`maxStepHeight` ~0.35m) for ledges/crates, and snap down slightly on descent so the player does not bounce down ramps.
- Detect ground via a short downward **shapecast (sphere/capsule cast)** rather than a single center raycast so standing on crate edges still registers as grounded.
- Never apply raw impulse pushes that launch heavy props infinitely; cap push mass ratios or apply controlled momentum transfer when walking against dynamic props.

## 4. Tactile Object Grabbing, Stacking & Throwing (Immersive-Sim Props)
- **Grabbing**: Raycast from camera center (`maxDistance` ~2.5–3.0m) filtering for `PROP`. While held, move the prop toward a target anchor point in front of the camera using a **PD spring-damper velocity controller** (`velocity = (targetPos - currentPos) * stiffness`) rather than hard-setting `position`, so held items still collide realistically with walls and floors.
- **Weight & Slowdown**: Scale spring stiffness inversely with `body.mass()` so heavy boulders sag and drag while light items snap briskly.
- **Stacking**: Give stackable props (`crates`, `chests`) flat cuboid colliders with high friction (`0.8+`) and low restitution (`0.05`) so players can build staircases without slipping.
- **Throwing**: On release/throw, restore normal gravity/damping, apply an impulse along the camera look vector scaled by charge time, and temporarily enable **CCD (`setCcdEnabled(true)`)** until velocity drops below threshold.

## 5. Combat, Projectiles & Environmental Sensors
- **Melee**: Sweep a short-lived capsule/box shapecast along the weapon arc during active swing frames instead of relying on slow mesh intersections; apply knockback impulse + hit-stop pause (`30–50ms`) on contact.
- **Projectiles (Arrows / Spells)**: Always enable CCD on fast rigid bodies. On impact, convert arrows into kinematic bodies parented/welded to the struck collider's local transform.
- **Environmental Zones (Firepits, Water, Poison)**: Use non-solid **sensor colliders** (`setSensor(true)`) emitting enter/exit events so items dropped into a firepit cook or ignite without bouncing off an invisible wall.

## 6. Debugging & Performance
- Always include a toggleable wireframe debug renderer (`F3` or dev flag) displaying exact physics colliders overlaid on visual meshes.
- Put resting dynamic bodies to sleep (`canSleep = true`) when linear and angular velocities stay near zero so large dungeons/caverns maintain 60 FPS.

This is how Claude Code surfaces messages the user sends mid-turn — within the running turn, often alongside the next tool result, rather than as a separate conversation turn. Address the message above as you continue this turn.
</system-reminder>
