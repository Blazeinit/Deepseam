---
name: npc-schedules-ai
description: Implement Morrowind/Arx Fatalis-style NPC daily schedules, waypoint navigation, idle animations, and multi-stage suspicion/combat AI in Three.js. Use when building townsfolk, guards, or roaming dungeon creatures.
---

# NPC Schedules & Layered AI

## 1. Time-of-Day Schedule System
Bind NPC goals to the global in-game clock (`0.0–24.0` hours):
* **Schedule Blocks:** Each NPC holds an ordered list of `{ startHour, endHour, activity, targetAnchor }`:
  * `06:00–08:00`: `EAT` (walk to tavern/firepit table, play eating idle)
  * `08:00–18:00`: `WORK` (stand at shop counter, forge anvil, or patrol route)
  * `18:00–22:00`: `SOCIALIZE` (wander common area, face nearby NPCs)
  * `22:00–06:00`: `SLEEP` (walk to assigned bed, lie horizontally, lower hearing radius by `60%`)
* **Navigation:** Move along pre-baked waypoint nodes or simple A* grid paths using smooth steering (`turnSpeed: 4.0 rad/s`) so NPCs never snap-rotate or clip through walls.

## 2. Four-Stage Alertness State Machine
Transition smoothly between awareness tiers using vision cone (`110°` FOV, `14m` range, dimmed in darkness) and footstep sound radius:
1. **`UNAWARE`:** Follows daily schedule; greets player if within `3.5m` and non-hostile.
2. **`SUSPICIOUS` (`alertness: 0.3–0.7`):** Stops moving, turns head toward noise/shadow, plays bark (*"Who's there?"*), and walks to inspect the last-known stimulus point.
3. **`COMBAT` (`alertness: 1.0`):** Draws weapon, broadcasts alert to allies within `10m`, strafes around player, and alternates light swings, heavy telegraphed strikes, and blocks.
4. **`FLEEING`:** Triggered when `hp < 20%` (for non-fanatic humanoids/critters); sprints toward nearest guard or exit door.
