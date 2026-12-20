# Deepseam RPG — Master Architecture & Skill Index

First-person underground RPG. Vanilla ES modules + Three.js + Vite. No React. Every mesh,
texture and sound is procedural unless the user supplies a local `.glb` / `.mp3`.

## Non-negotiable code rules
1. **Zero per-frame GC pressure.** Never `new THREE.Vector3/Quaternion/Matrix4/Raycaster` inside
   `update()` / `render()`. Borrow from `src/utils/scratch.js` or module-level scratch objects.
2. **Coordinates:** 1 unit = 1 m, +Y up, −Z forward. Weapon roots sit at the grip `(0,0,0)`, blade +Y.
3. **No external binary assets** (see above).
4. **Decoupled simulation:** HP, stamina, AI state and inventory live in plain JS objects/classes,
   never in `mesh.userData` (userData may carry interaction/render metadata only).
5. **Clean console:** no unhandled rejections from `requestPointerLock()` or `AudioContext.resume()`.
6. **One AudioContext** (`src/audio/engine.js`); new sounds route through its buses.
7. **Lights:** minor emitters go through the light pool (`registerLight` in `src/lighting.js`);
   adding raw lights at runtime recompiles every shader.
8. **Verify:** `npm run build` and `npm run validate` must pass before finishing.
9. **Publish:** after each round of changes, rebuild `dist/` and republish the playable artifact
   (slug `149961d7-1a85-45cf-92d0-f6be7890f430`).

## Modes (src/main.js)
`title -> cutscene -> waking -> register -> play` and from play: `menu`, `inspect`, `dialogue`,
`note`, `paused`, `dead`, `ending`. Simulation runs in play/dialogue/cutscene/title/waking/register;
menu, inspect, note and paused freeze it. The pointer is released for menu/inspect/register.

## Module map (src/)
| Concern | Module(s) |
|---|---|
| Entry, loop, modes, glue | `main.js`, `game.js` (shared context `G` + registries) |
| Physics + controller | `physics.js`, `player.js`, `interaction.js`, `input.js` (analog `moveX/moveZ`, touch = no pointer lock, ignores iOS synthetic mouse) |
| Touch / phones | `input/touch.js` (floating stick, look-drag, Strike/Guard-Rune/Jump/Use + torch/sword/crouch/carry/bag/pause, quick slots, Back/Skip/Try-again per mode; `?touch=1` forces it on desktop). Prompts/toasts swap key names via `touchKey`/`touchText`. Quality presets low/medium/high in `settings.js` + `applyQuality` (main.js); phones default to medium |
| World + rooms | `world.js`, `dressing.js`, `rock.js`, `rooms/` (rooms, tunnelExtras, foundry, guardPost, loot) |
| Materials | `ProceduralTextures.js` (`textureLibrary()`: brick, timber, hammered iron), `textures.js`, `shaders.js` |
| Lighting / FX | `lighting.js` (pool), `fx.js`, `fire.js` (flammables, spread), `torch.js` |
| Viewmodel hands | `viewmodel/hands.js` (articulated, grip socket), `viewmodel/viewmodel.js` (poses, sway, depth clear) |
| Combat | `combat/melee.js` (swings, parry, power, bash, burns), `combat/hitfx.js`, `ui/healthBars.js` |
| Enemies / AI | `enemies/skitterers.js`, `enemies/garrick.js`, `ai/burrower.js`, `ai/tokens.js`, `ai/steering.js` |
| Magic | `spells/recognizer.js`, `spells/spells.js` (cast chance via `progression.js`) |
| Progression | `progression.js` (attributes, level-up at bedrolls) |
| Items | `data/items.js`, `inventory.js`, `props.js`, `models.js`, `swords.js`, `icons.js`, `ItemInspector.js` |
| UI | `hud.js`, `ui/menu.js` (one tabbed panel: Character/Pack/Journal/Map/Runes; touch gets an item sheet with Equip/Inspect/Drop/quick-slot buttons), `style.css`, `settings.js` |
| Story | `data/` (questState, dialogue, notes, lore, topics, recipes, campaign.json, validate.js), `dialogueRunner.js` |
| Presentation | `cutscene.js`, `awaken.js` (wake-up, then the character creator, then the torch), `ending.js`, `audio/score.js` |
| Character creation | `ui/characterCreator.js` (4 steps: The Reflection = name/sex/heritage/look, The Calling = 6 classes or custom spec + 2 favoured attrs + major/minor, The Sign = 6 birth signs, The Tally = review with Change links), data + rules in `characters/playerLook.js` (HERITAGES, CLASSES, BIRTHSIGNS, looks, `lookOptions`, `computeStats`). Saved in quest.state: `look`, `specialization` (spec skills learn x1.25), `background` (major/minor: only these count toward level, morrowind-progression) |
| Live 3D you | `ui/CharacterPreview.js` (own small renderer; creator mirror + Pack paper doll wearing equipped weapon/armour/gloves/torch; drag to turn; `focus('face')`). Player heads use the hi-res sculpt (`hiRes`), NPCs a lighter cage |
| Character Studio (standalone .glb page) | `creator.html` -> `src/creator/` (glb-character-creator + character-creator skills): `assets.js` (GLTFLoader + DRACOLoader [`public/draco/`] + MeshoptDecoder; discovery via `public/models/manifest.json` or KayKit/Quaternius file-name probes; `GlbRig` = SkeletonUtils.clone, cloned-material tints, helmet/hood/cape sub-mesh toggles, spine/arm/thigh bone scaling, hand/head bone sockets, AnimationMixer idle/walk/attack/celebrate with 0.2 s crossfades, morph sliders; `FigureRig` = procedural fallback with the same API), `studio.js` (pedestal turntable, 3-point light, drag/scroll/pinch), `main.js` (4 origins, 6 points over Might/Agility/Mind/Grit 3-10, 3 of 10 major skills, presets, tints, sliders; Confirm saves JSON to localStorage `deepseam.studio.character` and logs it), `data.js`. Models are user-supplied (`public/models/README.md`); none ship. Title has a Character Studio link |
| Models & materials | `graphics/MaterialLibrary.js` (cached canvas PBR: map + roughness + bump; steel/bronze/leather/linen/wool/skin/chitin/stone/wood; cave env map for metals), `characters/CharacterBuilder.js` (sculpted rig + kits: miner, smelter, merchant, alchemist, fence, watch, watchCaptain, husk, warden; same joint API as before; <~10k tris), `characters/Creatures.js` (beetle), `items/ItemMeshFactory.js` (swords, pick, shield, barrel, crate, racks, shelves). `figure.js` re-exports the builder. Dev turntable: `/tools/modelview.html?set=people|close|faces|items|sword|beetle|warden` |
| Voice | `audio/voice.js` (Kokoro recordings, speech-synthesis fallback, `busy`), `lipSync.js` (jaw follows loudness) |
| Wall props / caves | `WallSnapper.js` (snapToWall; `pushToSurface(obj, dir, walls)` slides a fixture onto the real sculpted surface; walls are World.solid / castle meshes tagged `userData.wall`), `wallProps.js`, `CaveGenerator.js`. Never place a hung or standing object at a fixed offset from a nominal wall: snap it. `tests/playwright/floaters.cjs` audits gaps |
| Traversal | `TraversalController.js` (presentation over player.js movement; slide via velocity) |
| Recorded audio | `audio/samples.js` (CC0 clips in public/audio), voices in public/audio/voices (Kokoro, `tools/voices/`), `audio/voiceKey.js` |
| Living world | `livingWorld.js` (moths on light anchors `G.lightAnchors`, rats, mine settling, barks from `data/barks.js`); NPC idle routines in `npc.js` `_routine` |
| The Deeps (streamed world) | `deeps/` field.js (cave SDF), surfaceNets.js, rockMaterial.js (triplanar + baked light), streamer.js (64 m cells, 2-cell radius, disposal), decor.js (instanced), links.js (shared seam tunnels), regions/*.js; terrain physics in physics.js `terrainFor` + player `_terrain` |
| Creatures | `deeps/creatures.js` TYPES: crawler, hollow, bandit (parries, alerts its faction), crossbow (ranged bolts, line of sight), skeleton (blade-resistant, blunt/fire weak, reassembles once), bat (flying); `characters/Skeleton.js`; placement in regions/*.js + generators |
| Performance | `rooms/roomCulling.js` (hand-built rooms: per-room visibility + merged walls), `graphics/mergeStatic.js` (mergeStatic / flatten props), creature & people distance culling, point-light shadow far planes; F3 overlay `ui/perfOverlay.js` |
| Castle + economy | `castle/castle.js` (Duskhold: toll gate, cistern, bailey market, keep + lever shortcut), `economy/` merchants.js, trade.js (pricing, atomic buy/sell, stolen goods), tradeUI.js (mode 'trade') |
| Blender link | `blender/` levelLoader.js (`public/levels/levels.json` → glTF levels at world coords; `COL_` box colliders, `WALK_`/`CEIL_` baked into a `WalkField` terrain, `SPAWN_player`, `ENEMY_<type>`, `ITEM_<id>`, point lights via `registerLight`; dev hot-swap via the Vite plugin in `vite.config.js`), walkField.js, exportArea.js (`deepseam.exportGLB(area)`); Blender add-on `tools/blender/deepseam_link.py`; guide `docs/BLENDER.md`; test `tests/playwright/blender.cjs` |
| Town | `town/tallowQuay.js` (Tallow Quay on the Great Cavern east bank: houses fitted to the floor, lit windows, lantern posts in the light pool + painted light pools, residents); standing people are baked by `characters/bakeFigure.js` |
| Persistence | `save.js` (snapshot + per-room restorers; F5 save / F9 quick load; title Continue; restorers registry in `game.js`) |

## Skills (.claude/skills/)
Project-specific: `fp-hands-viewmodel`, `procedural-3d-models`, `hybrid-action-rpg-combat`,
`arx-gesture-spellcasting`, `arx-tactile-crafting`, `arx-destructible-environment`,
`morrowind-enchanting-soultrap`, `morrowind-factions-barter`, `npc-schedules-ai`,
`status-effects-alchemy`, `save-load-persistence`, `corpse-looting-hitboxes`,
`dungeon-scene-builder`, `rpg-story-quest-writer`, `rpg-campaign-builder`, `3d-item-inspection`,
`rpg-voice-audio`, `aaa-menu-presentation`, `rpg-menu-builder`, `rpg-store`, `underground-castle`,
`subterranean-open-world`, `procedural-mine-builder`, `3d-model-sculptor`, `character-creator`, `glb-character-creator`, plus the earlier sets
(sword-combat, enemy-ai-combat, 3d-audio, 3d-game-ui, morrowind-*, cinematic-cutscene, ...) and
the Three.js reference packs (`threejs-*`).

## World premise (user direction, Dec 2026)
You don't know how you got here: you wake at the bottom of the Deeps with no memory, a run-ink
tally card in your pocket. Bram is your guide and gives you bits of information at the start.
There IS an outside world (the Upside: sun, sky, towns; traders ride the great lifts down) but
the game does not explore it. The underground is vast: the Great Cavern hub (Duskhold castle,
river, crystal spires), mines, ruins, secret caves, boss fights. Don't resolve who you are
without the user's say-so.

## Content rules
Original names and art. Reference games (Morrowind, Arx Fatalis, Skyrim) are mood and mechanics
only — never their names, characters, lines, art or UI copied.
