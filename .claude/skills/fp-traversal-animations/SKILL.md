---
name: fp-traversal-animations
description: Implement procedural first-person traversal animations in Three.js including hand-over-hand ladder climbing, chest-high ledge mantling, crouch-sliding, and dynamic camera roll/pitch impulses synced with ViewmodelHands.
---

# First-Person Traversal & Parkour Animations

## 1. Ledge Mantling (Dying Light / Dishonored Feel)
* **Detection:** When pressing `Jump` near a chest-high wall or stacked crates (`0.6m–1.65m`), cast a forward ray followed by a downward clearance ray (`1.85m` above feet) to confirm a flat landing surface.
* **Motion & Hand Sync:** Smoothly interpolate player position along an ease-out arc (`0.48s`), clamp both `ViewmodelHands` in `grip` pose pressing downward as if vaulting off the edge, and dip camera pitch slightly during the pull-up.

## 2. Hand-Over-Hand Ladder Climbing
* **Alternating Reach:** Drive `leftHand` and `rightHand` on opposite sine phases (`Math.PI` offset) synced to vertical climb velocity, alternating finger curls (`grip` when pulling down, `idle` when reaching up) with a subtle `±0.025 rad` camera roll sway.
* **Quick Dismount:** Pressing `Jump` on a ladder launches the player backward/upward off the rungs.

## 3. Crouch-Slide & Swimming / Fall Impacts
* **Sprint Slide (`Sprint + Crouch`):** Drops eye height to `0.75m`, tilts camera roll `3.5°`, and decays forward momentum over `0.65s`.
* **Landing Compression:** On hard drops (`vy < -6.5`), apply a spring-damped downward camera dip and knee-bend recoil proportional to impact velocity.

## In Deepseam
Movement stays authoritative in `src/player.js` (swept-AABB physics: mantle, ladders via the
`ladder` trigger, crouch); `src/TraversalController.js` reads the controller's state and adds the
presentation (hands, camera impulses) plus the slide, which it drives through the player's
velocity so collisions still apply. Never write `player.position` directly.
