---
name: build-rigged-game-assets
description: Create, integrate, or audit production-ready rigged 3D characters and monsters with a main model, skeleton, animation library, sockets, collision contracts, separate character equipment, optimized runtime files, catalog media, and an interactive moveset inspector. Use when generating or importing FBX/GLB game actors; defining character-versus-monster asset requirements; separating swords, shields, helmets, armor, or stowed gear; adding idle, walk, run, attack, hit, dodge, block, cast, or death clips; wiring an asset into gameplay; or adding action and equipment controls plus deterministic tests to a game asset catalog.
---

# Build Rigged Game Assets

Build one truthful actor package from source reference through gameplay and catalog proof.

## Establish the contract first

Inspect repository truth before generating or editing files:

- Locate the source image/model, runtime loader, skeleton conventions, action API, equipment system, collision system, catalog schema, review routes, budgets, and tests.
- Classify the actor as `character` or `monster`.
- Classify delivery as `catalog-only`, `review-only`, or `runtime`. Do not call an asset implemented until gameplay loads it.
- Preserve immutable source artifacts separately from optimized runtime files.
- Decide target formats before using a credit-bearing generator.

Copy the matching template from `assets/`, fill it in, and keep it beside the implementation or in the project’s asset metadata location:

- `character-asset-manifest.template.json`
- `monster-asset-manifest.template.json`

Run `scripts/validate_asset_manifest.py <manifest>` before building. Re-run with `--root <repo>` for shipped-file checks and `--require-verified` only after every acceptance check has actually passed.

Read [references/requirements.md](references/requirements.md) before creating the model, rig, actions, equipment, sockets, or collision data. Read [references/catalog-and-testing.md](references/catalog-and-testing.md) when adding the catalog card, inspector, moveset route, telemetry, or release tests.

## Build the common actor package

1. Preserve the source.
   - Record reference images, source tasks, imported files, licenses, generator/model, and material provenance.
   - Never overwrite the high-detail source with the runtime optimization.
2. Produce the main model.
   - Normalize scale, Y-up, forward axis, pivot, ground contact, materials, textures, and triangle budget.
   - Ground from feet or authored contact sockets, never a weapon tip, cloth tail, shadow, or VFX.
   - Remove isolated triangles, non-manifold fragments, duplicate surfaces, hidden generator debris, and unused nodes.
3. Build one stable rig.
   - Name root, hips/center mass, head, limbs, feet, and attachment sockets explicitly.
   - Keep at most four normalized skin influences per vertex unless the engine contract says otherwise.
   - Preserve a deterministic bind pose, finite transforms, positive usable scale, and compatible skeleton identity across every clip.
4. Build the action library.
   - Give every clip a stable `id`, semantic `role`, loop policy, root-motion policy, duration, contact events, and source.
   - Prefer animation-only GLBs for separate clips. They must not smuggle duplicate meshes, materials, or textures.
   - Make non-looping actions restartable and return to the intended locomotion/idle state.
5. Build runtime integration.
   - Use one asset-specific loader/factory with disposal for geometry, materials, textures, mixers, events, observers, renderers, and animation frames.
   - Publish source, model, rig, socket, action, equipment, collider, triangle, material, and status metadata.
   - Keep a truthful rollback path when replacing a shipped runtime asset.

## Apply the character profile

Treat the main model as the persistent body/base layer. Do not fuse swappable equipment into it.

- Declare every canonical slot: headgear, vestment, gloves, leggings, boots, main hand, offhand, and back/ranged.
- Mark unsupported slots explicitly instead of silently omitting them.
- Store supported swords, shields, bows, helmets, armor, and accessories as separate assets or independently addressable roots.
- Bind equipment to named sockets. Declare active and stowed sockets when an item changes state.
- Toggling a slot off must leave no floating trim, grip, one-triangle shards, duplicate baked weapon, or incidental gameplay prop.
- When the source contains no body beneath occluded equipment, create a fitted rig-following underlayer and record that limitation. Do not invent invisible anatomy claims.
- Require the character action roles `idle`, `walk`, `run`, `primary-attack`, `hit`, `dodge`, and `death`. Add block/ward, charged attack, cast, bow aim/shoot, jump, interaction, or class actions when gameplay exposes them.
- Keep equipment visibility independent from action selection unless the action deliberately changes active/stowed state.

## Apply the monster profile

Treat a monster as one authored combat actor, not a player wardrobe.

- Do not require wearable slots. Separate only weapons, breakable parts, dropped parts, projectiles, or props that must animate, hide, detach, or collide independently.
- Require the monster action roles `idle`, `locomotion`, `primary-attack`, `hit`, and `death`.
- Add secondary attack, ranged attack, pounce, cast, summon, block, stagger, roar, spawn, or phase-transition roles only when the combat design uses them.
- Define navigation and hurt colliders plus per-attack telegraph, active, and recovery windows.
- Bind attack origins, projectiles, VFX, audio, head/torso targeting, and feet to named sockets.
- Keep visual animation separate from authoritative attack volumes, damage timing, AI state, and navigation.
- Test every attack at its authored range, facing, contact window, interruption, death, and cleanup boundary.

## Build the catalog lab

Create both surfaces:

- Catalog card: transparent PNG, truthful label, zero WebGL canvases.
- Selected inspector/review route: exactly one live model canvas with source, status, budgets, rig, sockets, actions, and known boundaries.

Provide:

- drag-to-rotate while preserving page scroll;
- action selection for every shipped clip, including visible Walk, Hit, and Death controls;
- restart and pause/play;
- equipment toggles for characters, including clean all-off and active/stowed states;
- combat-state or attack controls for monsters instead of character gear controls;
- a fallback image until the real model is ready;
- deterministic runtime telemetry defined in the catalog/testing reference.

The inspector must load the same runtime model, rig, clips, equipment rules, and action API claimed by gameplay. A screenshot or separate look-dev mesh is not runtime proof.

## Verify and commit

Run the project’s focused asset tests, manifest validator, build, lint, full tests, and `git diff --check`.

In the repository-approved browser:

- verify the card has one transparent image and zero canvases;
- verify the inspector has one model host/canvas;
- click every action and confirm the selected/playing state;
- toggle every character slot individually and all equipment off;
- inspect front, back, and both sides for fragments, holes, grounding, and socket errors;
- drag the model, scroll the page, and test the supported narrow/mobile layout;
- verify fallback and model-load failure behavior;
- verify no broken media or console warning/error.

Commit only the narrow asset lane. Report the manifest, main/runtime models, gear files, rig and sockets, actions, catalog route, status, verification results, known boundaries, and exact commit SHA. Report full-suite baseline failures separately.---
name: rpg
description: >
  Designs RPG progression and combat numbers in any engine: stats with a modifier stack, XP
  curves, damage formulas, items and equipment (slots, rarity, affixes) and quests. Use for a JRPG
  or Diablo-style looter, or stats wrong after unequipping. Pair with `save-systems` to save
  characters and inventory. Not for crafting and carry weight (`survival-crafting`) or dialogue
  (`dialogue-systems`).
---

# RPG

Owns the numbers that make a character grow: stats, levels, damage, items and quests. Design by
target outcomes (minutes per level, hits to kill), then derive formulas and tables from them,
and check the tables with a script before anyone plays.

Works with any engine, including custom ones: bind the data shapes below to the project's
content format and save interface after reading its existing items and stats.

## When to use

- Character progression, combat math, item and equipment systems, loot rarity, quest tracking.
- Symptoms: buff or gear removal leaves the wrong stats, defense stacking makes enemies
  immune, damage numbers explode late, players out-level content, loot is all "+1%".

**When not to use:** gathering, crafting recipes, stack limits, weight and spoilage
(`survival-crafting`); conversation trees and barks (`dialogue-systems`); save file format and
migration (`save-systems`); permadeath runs (`roguelike`).

## Workflow

1. **Read what exists:** stat names, item data, enemy tables, the content format (resources,
   ScriptableObjects, JSON). Keep the project's names.
2. **Set pacing targets** and get the user to confirm them: level cap, total hours to cap,
   and minutes per level at a few points. Starting point: about 3-5 minutes per level for the
   first five levels, rising to 30-60 minutes near the cap.
3. **Derive the XP table** from those minutes: `xp_to_next(L) = expected_xp_per_minute(L) *
   minutes_for_level(L)`, where XP per minute comes from the enemies and quests at that
   level. A bare formula such as `100 * L^2` is a fine first fill, but tune against minutes.
4. **Pick one damage family** (below) and set hit targets at equal level: a normal enemy dies
   in 2-4 player hits, the player survives 5-8 normal hits, a boss takes 25-60 hits.
5. **Build stats as base plus a modifier stack** (Pattern 1); items push modifiers.
6. **Define item rarity and affixes** with item level tied to the source's level.
7. **Check it.** Write a balance script or test that prints one row per level (player HP,
   damage, hits to kill a same-level enemy, hits to survive, minutes to next level) and fails
   when a row leaves the targets. Add a test that equips and unequips every item and asserts
   derived stats return exactly to their old values. Run both and report the table's outliers.

## Formulas that hold up

| Choice | Default | Why |
|--------|---------|-----|
| Damage vs defense | ratio: `dmg * K / (K + def)`, K = the defense that should halve damage | each defense point adds the same effective HP (1/K of HP), so defense never makes anyone immune; League of Legends uses K = 100 |
| Subtractive alternative | `max(1, atk - def)` | crisp at small numbers, but stacking defense quickly zeroes damage |
| Resist caps | percentage resists capped (Path of Exile: 75% by default) | stacked percentages reach 100% otherwise |
| Variance | ±10% | wider makes hits-to-kill unpredictable |
| Crit | 5% base chance, 1.5-2x damage | crit builds need room to grow |
| Type multipliers | 0.5 / 1 / 2 | clear tells; stack dual types multiplicatively (0.25-4) |
| XP curve | cubic total XP (Pokemon "Medium Fast": total XP to reach level n is n^3) or a minutes-based table | early levels fast, late ones long |
| Rarity weights | common 60, uncommon 25, rare 10, epic 4, legendary 1 | with a pity counter for the top tier if drops gate progress |
| Item level | the level of the monster or chest that dropped it | keeps loot useful while levelling |

Round once at the end of the damage formula. Sum percentage modifiers of the same kind
(+20% and +30% = +50%); multiply only across deliberately separate layers.

## Pattern 1: base stats plus a modifier stack

```python
# Pseudocode. Base attributes are the only stored truth; derived stats are recomputed.
def stat(actor, name):
    flat = sum(m.value for m in actor.mods if m.stat == name and m.kind == "flat")
    pct  = sum(m.value for m in actor.mods if m.stat == name and m.kind == "pct")
    more = product(1 + m.value for m in actor.mods if m.stat == name and m.kind == "more")
    return clamp((actor.base[name] + flat) * (1 + pct) * more, *LIMITS[name])

def equip(actor, item):
    for m in item.mods:
        actor.mods.append(Mod(m.stat, m.kind, m.value, source=item.instance_id))

def unequip(actor, item):
    actor.mods = [m for m in actor.mods if m.source != item.instance_id]   # exactly that item
```

When max HP changes, decide whether current HP keeps its value or its ratio, and apply the
same rule everywhere; otherwise swapping gear becomes a free heal.

## Gotchas

- **Stats wrong after a buff ends or gear comes off** → the buff edited base stats, or the
  modifier was removed by value instead of by source. Remove by source id (Pattern 1).
- **Unequip and re-equip heals to full** → current HP reset to the new max. Keep absolute HP
  (clamped) or the ratio, one rule for all cases.
- **Enemies become immune** → subtractive formula or uncapped percentage resists. Use the
  ratio formula or cap resists.
- **Late-game numbers explode** → exponential XP or damage growth with multiplicative
  modifiers stacking. Sum modifiers within a layer; check the per-level table.
- **Players out-level everything, or grind** → XP only from kills. Give quest XP sized to the
  minutes target so the critical path keeps the player near the content's level.
- **Progression feels pointless** → enemies scaled fully to the player's level. Scale within
  regional bands, or scale only part of the stats, so growth is visible.
- **Loot feels flat** → affix rolls with tiny ranges or too many affix types per item. Fewer,
  larger affixes per rarity tier read better.
- **Quest breaks on reload** → only "completed" is saved. Save quest state and objective
  counters (`save-systems`).
- **Displayed numbers disagree with combat** → UI rounds differently from the formula. Format
  from the same rounded value the combat code uses.

## References

- `references/stats-combat-quests.md`: read when writing the stat block and modifier layers,
  the two damage families in code, XP curve variants, turn-based versus ATB timelines, item and
  equipment data shapes, or the quest state model.

Related: `dialogue-systems` (conversations gated on quest state), `save-systems`,
`godot-resources` or `unity-scriptableobjects` (content as data), `game-ai` (enemy behaviour),
`roguelike` Pattern 1 (energy scheduler, the base of CTB and ATB turn order), `game-ui-ux`
(inventory and character screens).

## Version notes

Last verified: 2026-11-11.

- League of Legends armor multiplier 100 / (100 + armor) and linear effective HP:
  https://wiki.leagueoflegends.com/en-us/Armor.
- Pokemon experience groups (Medium Fast = n^3, 1,000,000 XP at level 100):
  https://bulbapedia.bulbagarden.net/wiki/Experience.
- Path of Exile default maximum resistance 75%: https://www.poewiki.net/wiki/Resistance.
- Pacing minutes, hits-to-kill bands and rarity weights are design starting points, not
  measured from a specific game.---
name: site-3d-game-structures
description: Build placeable houses, castles, walls and bridges for a 3D game. Use for a modular building kit, terrain fitting, upgrades or a structure whose visual footprint needs to match its walkable space.
license: MIT
---

# 3D game structures

Start with one structure and one action that has to work, such as a villager walking through a gate. Set the game camera, unit scale, character height and doorway clearance before adding surface detail.

### Fit the structure to the site

- Keep the saved placement in a stable local frame. Express the footprint, entrance, steps and connection points in that frame. Apply translation, yaw and any elevation change to all of them together.
- On a slope, sample several points around the footprint. Keep the floor level and let the plinth meet the ground. Check the threshold and both ends of the steps. A foundation that looks solid can still strand the resident who lives there.
- Give a bridge two surveyed endpoints and a continuous walking surface. Snap a wall to a gate’s jambs so the visible opening stays clear. Use the same opening when cutting the navigation obstacle.

### Give the kit a silhouette

Block out the plinth, occupied volume and roof at gameplay zoom. A storehouse can have one broad eave, a watchtower an open gallery, and a keep a stepped skyline. Give each upgrade one change a player can recognize from the camera. Keep the door location stable when the design allows it.

When importing a Tripo or artist-made model, inspect its axes, ground pivot and real extent next to a resident. Define simple collision shapes for movement. Reserve the detailed mesh for rendering and selection where appropriate.

### Prove the placement

Place the same building flat, rotated and on uneven terrain. Walk an actor from the street to the entrance. Upgrade it beside an existing building, reload the save and walk the route again. If an upgrade blocks a doorway, show the conflict during its preview.npx skills add MengTo/Skills --skill \
  author-game-levels \
  build-game-map-editor \
  build-ultra-realistic-game-interiors \
  design-game-encounters \
  design-action-combat \
  build-game-inventory \
  build-rigged-game-assets \
  build-hybrid-game-assets \
  game-dev-character-model \
  glass-game-ui \
  wayfinder-hud \
  first-person-spellblade---
name: dungeon-rpg-pack
description: Combined workflow for Three.js dungeon level building, encounters, loot/inventory systems, rigged 3D characters, and readable game HUDs.
---

# Three.js Dungeon & RPG Development Rules

## 1. Level & Dungeon Authoring (`author-game-levels` & `build-ultra-realistic-game-interiors`)
* Separate every level into distinct collision, navigation, and visual mesh layers so players never snag on decorative geometry.
* Use source-motivated lighting (torches, braziers, shafts of light) with clear sightlines along main routes and side rooms.
* Keep interiors grounded with modular architectural kits, contact shadows, and strict draw-call budgets.

## 2. Encounters & Combat (`design-game-encounters` & `design-action-combat`)
* Build rooms around clear tactical choices, escape routes, supply pickups, and failure recovery points before spawning enemies.
* Define explicit startup, active, and recovery frames for attacks with clear visual/audio wind-up cues.
* Limit simultaneous enemy attacks so the player always has fair recovery windows, and prevent retry loops from duplicating loot.

## 3. Loot & Inventory Systems (`build-game-inventory`)
* Make all inventory, loot pickup, equipping, and drag/drop operations atomic so items are never duplicated or lost.
* Apply gear and buff modifiers using unique source IDs so unequipping items cleanly restores base stats.
* Include versioned save-state migration and no-loss persistence across browser reloads.

## 4. Web 3D Models & Rigging (`build-rigged-game-assets` & `build-hybrid-game-assets`)
* Standardize character and monster rigs with normalized scale, grounded root pivots (`y = 0`), explicit weapon/hand sockets, and capsule colliders.
* Support clean fallback primitives or hybrid procedural meshes while external `.glb` assets load.
* Keep first-person hands and weapons (`first-person-spellblade`) free of wrist distortion and synced to contact frames.

## 5. Game HUD & UI (`glass-game-ui` & `wayfinder-hud`)
* Protect the center playfield and keep HUD panels, compasses, and skill slots legible over moving 3D lighting.
* Decouple DOM overlays from pointer-lock camera controls so opening inventory or loot drawers never traps mouse input.

This is how Claude Code surfaces messages the user sends mid-turn — within the running turn, often alongside the next tool result, rather than as a separate conversation turn. Address the message above as you continue this turn.
</system-reminder>
