---
name: sword-combat
description: First-person and third-person melee sword combat mechanics, attack state machines, parrying, stamina/fatigue curves, swept hit detection, and tactile hit-stop feedback.
---

# 3D Sword Combat Standards

## 1. Attack State Machine & Timing Phases
Never trigger instant damage on mouse click. Split every swing into four distinct, tunable phases:
1. **`WINDUP` (Anticipation)**: Weapon pulls back (`0.12s – 0.25s`, longer for heavy swings). Visual/audio telegraph plays; damage is inactive.
2. **`ACTIVE` (Strike Window)**: Fast swing arc (`0.08s – 0.16s`). Hit detection is enabled; trails and whoosh SFX trigger.
3. **`FOLLOW_THROUGH`**: Blade decelerates at the end of the arc (`0.10s – 0.18s`). Damage is inactive; player can queue/buffer the next combo swing during the final 50% of this window.
4. **`RECOVERY`**: Weapon returns smoothly to idle guard (`0.15s – 0.30s`).

## 2. Attack Types & Directional Strikes
- **Light / Quick Slash**: Tap attack (`LMB`). Low stamina cost, fast windup, chains into a 2-to-3 hit alternating combo (right-to-left -> left-to-right -> thrust/overhead).
- **Heavy / Charged Strike**: Hold attack (`LMB > 0.25s`). Scales damage (`1.5x – 2.2x`), wider cleave arc, breaks enemy guards, and costs significant stamina.
- **Directional Bias (Optional *Morrowind* / *Mount & Blade* Style)**: Bias swing angle based on movement/mouse delta at windup start (horizontal cleave while strafing, overhead chop while moving forward, thrust while holding back/stationary).

## 3. Block, Parry & Stagger System
- **Active Guard (`RMB` Hold)**: Raises blade into defensive posture, reducing incoming frontal melee damage (`70% – 90%`) at the cost of stamina per blocked hit.
- **Timed Parry (`RMB` within `0.15s – 0.22s` before impact)**:
  - Negates 100% of damage and costs near-zero stamina.
  - Triggers metallic clang SFX, bright spark burst, and inflicts **stagger (`0.6s – 1.0s` open window)** on the attacker.
- **Guard Break**: If a blocked hit reduces stamina to `0`, force a `1.0s` guard-break stagger state where the defender cannot block or attack.

## 4. Stamina & Fatigue Scaling
- **Fatigue Impact**: Scale melee damage, swing speed, and block stability by current stamina ratio (`0.5x` effectiveness at empty stamina, `1.0x` above 40%).
- **Regeneration Rules**: Pause stamina regeneration during `WINDUP`, `ACTIVE`, and active blocking; resume after a short `0.6s` delay once back in idle/movement.

## 5. Swept Hit Detection (Anti-Tunneling)
- **Sub-Stepped Blade Sweeps**: Track `socket_base` and `socket_tip` world positions from `prevFrame` to `currFrame`. Subdivide fast arcs into 3–5 interpolated segments and cast ray/capsule checks across the swept quad so fast swings never miss thin enemies.
- **Single-Hit Registry**: Maintain a `Set<EntityId>` (`hitEntitiesThisSwing`) cleared at the start of each `ACTIVE` phase so one swing never damages the same target twice.
- **World Geometry Clank**: If the blade sweep strikes stone/metal walls before hitting an enemy, abort the swing into a **rebound/clank** animation with sparks so weapons don't slice through cavern walls.

## 6. Tactile Hit Feedback ("Game Feel")
- **Hit-Stop (Freeze Frame)**: Pause or slow the attacker's swing animation and target's hit reaction for **`35ms – 55ms`** on flesh impact (`70ms` on heavy/lethal blows) without freezing the camera.
- **Camera & Viewmodel Impulse**: Apply a sharp, directional micro-punch (`1° – 2.5°` pitch/roll) and spring recovery on hit or parry.
- **Hit Reactions & Knockback**: Apply velocity impulse along the swing direction, flash enemy hit-tint (`80ms`), and spawn directional blood/spark particles at the exact contact point.

## 7. Enemy Melee AI Rules
- **Telegraphed Windups**: Enemies must hold an obvious readable pose/audio cue for at least `0.35s – 0.55s` before `ACTIVE` frames so the player can react with a parry or sidestep.
- **Attack Tokens**: Limit simultaneous enemy attackers (`1–2` active at once) while flanking enemies circle and feint.

This is how Claude Code surfaces messages the user sends mid-turn — within the running turn, often alongside the next tool result, rather than as a separate conversation turn. Address the message above as you continue this turn.
</system-reminder>
