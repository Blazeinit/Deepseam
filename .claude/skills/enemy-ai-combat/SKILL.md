---
name: enemy-ai-combat
description: 3D enemy AI state machines, steering/obstacle avoidance, melee spacing, attack tokens, and telegraphed combat behavior in Three.js.
---

# 3D Enemy AI & Combat Behavior Standards

## 1. Finite State Machine (FSM) Architecture
Drive every enemy through an explicit, deterministic state machine with clean `enter()`, `update(dt)`, and `exit()` hooks:
- **`IDLE` / `PATROL`**: Stationary guard or waypoint loop with low-cost perception checks (`4–5 Hz` instead of every frame).
- **`ALERT` / `INVESTIGATE`**: Triggered by sound or partial sight; turns toward stimulus, plays alert bark/animation, and walks to last known position.
- **`CHASE`**: Pursues target while maintaining obstacle clearance until entering preferred engagement range.
- **`COMBAT_STRAFE` (Spacing)**: Circles target at optimal melee distance (`1.6m – 2.4m`) while waiting for an attack token.
- **`ATTACK` (Windup -> Active -> Recovery)**: Executes telegraphed melee/ranged sequence.
- **`STAGGER` / `HIT_REACT`**: Interrupts current action on parry, guard-break, or heavy hit; locks out attacks for `0.6s – 1.2s`.
- **`DEAD`**: Disables colliders/AI updates, plays death pose or ragdoll, and spawns loot container.

## 2. Perception & Detection (Fair Stealth/Aggro)
- **Vision Cone + Line-of-Sight**: Check distance (`<= sightRange`), dot-product angle (`cos(fov / 2)`), and a single physics/BVH raycast from enemy eye height (`y = 1.5m`) to player chest (`y = 1.2m`) so enemies never spot players through walls.
- **Awareness Meter**: Fill suspicion smoothly (`0.0 -> 1.0`) based on distance, light level, and player movement speed rather than instant omniscient aggro.
- **Hearing Radius**: Emit sound events (footsteps, sword clanks, thrown objects) with falloff radius so enemies react naturally to noise.

## 3. Navigation & Steering Without Getting Stuck
- **NavMesh or Steering Rays**: Use `yuka` / `three-pathfinding` NavMesh where available; for dynamic rooms/caverns, combine target seek with **5-ray whisker obstacle avoidance** (`-45°, -22°, 0°, +22°, +45°`) and separation forces from nearby enemies so crowds fan out instead of stacking.
- **Smooth Rotation**: Turn enemies toward movement/target direction using clamped angular velocity (`turnSpeed * dt`) rather than instant `lookAt()` snapping.
- **Ledge & Pit Safety**: Cast a short downward ray `0.8m` ahead of movement; stop or steer away if ground drop exceeds safe fall height.

## 4. Combat Pacing & Attack Tokens
- **Token Manager**: Maintain a global/encounter pool of **1–2 active attack tokens**. Only enemies holding a token may enter `ATTACK`; others stay in `COMBAT_STRAFE` circling or feinting so the player isn't unfairly overwhelmed.
- **Readable Telegraphs**: Every enemy attack must hold an exaggerated windup pose with an audio/visual cue (`0.40s – 0.65s`) before active damage frames begin.
- **Anti-Cheese & Unstick**: If an enemy cannot reach the player for `> 2.5s` (e.g., player jumped onto a crate), switch to a ranged throw/spit attack or retreat to cover instead of running endlessly into a wall.

## 5. Enemy Archetype Presets
Parameterize enemies via data configs rather than separate classes:
- **Skirmisher / Rusher**: Fast move speed, quick light slashes, low poise (easily staggered).
- **Shield / Guard**: Slow advance, high block stability, punishes frontal spam, vulnerable to heavy strikes or flanking.
- **Brute / Heavy**: High HP/poise, slow overhead slams (`0.65s` windup), long recovery window after missing.

## 6. Performance Rules
- Stagger non-critical AI perception and path recalculations across frames (`index % 4 === frameCount % 4`).
- Disable animation mixers and physics step updates for enemies further than `35m` from the player.

This is how Claude Code surfaces messages the user sends mid-turn — within the running turn, often alongside the next tool result, rather than as a separate conversation turn. Address the message above as you continue this turn.
</system-reminder>
