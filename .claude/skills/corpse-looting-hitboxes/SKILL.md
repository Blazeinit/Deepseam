---
name: corpse-looting-hitboxes
description: Implement locational hitboxes (head, torso, shield), stagger reactions, and lootable enemy corpses in Three.js. Use when refining melee/ranged combat feedback and post-combat rewards.
---

# Locational Hitboxes & Corpse Looting

## 1. Tagged Sub-Mesh Hitboxes
Tag enemy child meshes with `userData.hitZone` during model construction so raycasts and melee sweep checks resolve zone-specific outcomes:
* **`head`:** `1.75x` damage multiplier + guaranteed brief stagger (`0.35s`) on heavy attacks.
* **`torso`:** `1.0x` standard damage.
* **`limbs`:** `0.8x` damage; hitting legs below `30%` HP applies a `25%` movement slow.
* **`shield`:** Blocks `70%–90%` frontal physical damage, drains defender's `fatigue`, and triggers a metallic spark + recoil animation on the attacker if stamina holds.

## 2. Death Collapse & Lootable Corpses
* **Collapse Animation:** On `hp <= 0`, disable enemy AI/collision capsule, play a `0.45s` physical tip-over tween onto the ground plane, and switch the root mesh's interaction tag to `LOOTABLE_CORPSE`.
* **Corpse Container:** Looking at a defeated enemy within `2.5m` displays `[E] Search <Enemy Name>`. Opening it reveals their equipped weapon, gold, and creature parts (`Rat Meat`, `Spider Venom`, `Soul Gem`), and fades the corpse away `60s` after being emptied.
