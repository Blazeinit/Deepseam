# Deepseam

A first-person underground immersive-sim RPG in Three.js + Vite. You wake in a collapsed
sulfur-and-salt mine and must climb out through three connected tiers — the Flooded Tunnel,
the Old Foundry, and the Guard Post — past cave beetles, a barricaded smelter, and the watch
captain who buried you all. Everything is procedural: geometry, materials, canvas textures,
shaders, particles and Web Audio sound. No model, texture or sound files (fonts are bundled
from npm).

## Run

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
npm run validate   # checks every flag, item, note, clock and dialogue node the story references
bash tests/playwright/run-all.sh   # browser regression suites (tests/playwright/README.md)
```

**Blender:** build levels in Blender and see them live in the running game, or take any area of
the game into Blender. Step-by-step guide: [docs/BLENDER.md](docs/BLENDER.md).

## Controls

| Key | Action |
|---|---|
| WASD · Mouse | move · look (click to lock the pointer) |
| Space | jump; push into an edge mid-air to mantle (crouch-jump to fit low openings); on a ladder, kick off backwards |
| C (while running) | slide: a burst of speed, low and tilted, for 0.65 s |
| Shift | crouch / sneak; crouch-walk into a crate to push it; crawl through ducts |
| W / S on a ladder | climb / descend |
| F | hand torch · **on an item: examine it** (turn it over, zoom; some hide a clue) |
| E | take · talk · read · use; **hold E** for locks, valves, spikes, vitriol; rest on bedrolls |
| Q | carry an item in hand · Left mouse (hold) to throw it harder |
| R | draw / sheathe your weapon |
| Left mouse (weapon drawn) | light swing (combo R→L→thrust; A/D/W choose the cut) · hold ≥ 0.28 s for a power attack |
| Right mouse (weapon drawn) | guard; raise it just before a hit to **parry** · Left mouse while guarding: **bash** (torch bash sets them alight) |
| **Right mouse** (sheathed) | hold and draw a rune: ▲ Spark · ─ Shove (draw up = push, down = pull) · ◯ Unbind |
| 1–4 | quick slots (hover an item in the inventory and press 1–4 to assign) · H eat |
| Tab / I · J | the windowed menu: Character, Inventory, Map, Runes, Journal · J opens on the Journal |
| 1–6 (in dialogue) | dialogue choices · click a topic or a highlighted keyword to ask about it |
| E on a merchant | trade (click to buy / sell; Esc closes) · hold E on an ore vein to mine it |
| F5 · F9 | quick save · quick load (also Save / Load in the Esc menu; **Continue** on the title resumes the latest save) |
| Esc | pause + settings · F3 debug (stats → stats + colliders → off) · `window.DEBUG_HANDS = true` then F4 cycles hand poses |

## The game

**The world.** You don't know how you got here. You wake at the bottom of the Deeps — a world
under the world of mines, cisterns, castles and ruins — with a knock on the head and a run-ink
Guild tally card in your pocket. There is a world above (the Upside: sun, sky, towns; traders
ride the great lifts down) but your road is down here. **Bram**, the old brace-man who pulled you
out of the flooded culvert, is your guide: he calls out advice as you find your feet (the water,
the ledge, the crack in the east wall) and, once you've doused your torch and sat with him, tells
you where you are, what's up top, and where to go.

**The opening.** Five blasts in the dark — the only thing you remember, and you're not sure it's
yours. Bram talking to his fire. Then you wake in your own eyes and pick up the **tally card**:
the ink has run, so the name is whatever you read in it; what your hands remember (rune-burned ·
lockpicker's · fighter's) and the sign stamped on the card shape your starting skills.

**The Deeps** (streamed: 64 m cells, built around you as you walk). Through the East Crack in
Bram's cave an S-bend tunnel drops into the **Great Cavern** — the Hollow Sea, ~330 m across:
a river out of the castle cistern, three stone bridges, cliff tiers, colour-coded crystal spires
to steer by. In its north cliff stands **Duskhold**: pay the five-scrip toll at the gate (or wade
up the river culvert into the cistern), trade in the Bailey market, rest by the hearth, and pick
the Keep gate to steal its heirlooms (the lever inside opens a shortcut shaft). Four branches:
* **Glowcap Grotto** (cyan, south-west): glowcaps and crystals to harvest, a secret grotto behind
  rubble, and the **Brood Mother** in her nest — she charges (dodge, let her hit the wall),
  spits acid and calls crawlers; fire hurts her.
* **The Hollowdeep** (amber, east): a generated timber mine — frames, rails, carts, lanterns, ore
  veins to mine (hold E), miners' husks, a silver room behind rubble, and the **Pale Maw**, a worm
  that swims through stone: watch for the dust ring, then strike while it hangs exposed.
* **The Barrow of the First Diggers** (violet, south-east): a generated dressed-stone ruin —
  spike plates, fire vents, a locked vault, a treasury behind rubble, Hollows, and the **Lantern
  Warden**: Unbind or Shove his lantern-ward, jump his shockwave.
Each boss leaves a trophy, scrip and a **memory fragment** — pieces of how you got here.

**Who lives down here.** *Bandits* camp in the Great Cavern's West Bay (tents, a cookfire, a
strongbox) and squat in the Hollowdeep: swordsmen who parry light swings (use power attacks or a
torch bash) and *crossbowmen* who keep their distance, aim (watch for the pause) and loose bolts you
can sidestep; when one sees you, the whole camp knows. *Barrow skeletons*: blades barely bite, blunt
weapons smash them, and one not smashed or burned pulls itself back together once. *Hollows*, the
husks of miners, shamble through the Hollowdeep; *cave crawlers* nest in the Grotto and along the
river; *cave bats* roost round the crystal spires and dive at your face.

**Finding a weapon.** A rusted shortblade lies by the culvert where you wake (it glints; Bram will
point it out), a miner's pick at the foot of Support Pillar 2, a Watch saber in the Guard Post; in
the Deeps, the Quartermaster sells a longsword and chests in the Barrow and the Hollowdeep hold more.
Press R to draw.

**Trade.** Scrip, item values and weights are one table (data/items.js). The Quartermaster,
Alchemist and Quill the Cistern Fence each have their own purse, stock, restock timer and tastes;
prices follow disposition and Willpower; anything you steal is tagged and only the fence will
touch it. The trade window shows price, weight change and why a sale won't go.

**The Flooded Tunnel.** Bram by the fire won't talk while your torch burns; douse it and he
explains the Skitterers (they swarm distant light and flee flame up close). Cook cave meat at
the fire for him: his Iron Lockpick (+1 Lockpicking) and the location of Vane's ledger. Unlock
the floodgate box (pick or Unbind) to slow the rising flood. Stack two crates to the ledge,
Spark the old barricade, climb the ladder shaft.

**The Old Foundry.** Hearths, a lightable brazier, three vats (Vat 2 still reacts), a locked
sulfur cage (Lock 1), the brass-cornered tool chest (Lock 2: Lockpicking 2 or Magic 2) holding
**Vane's Ledger**. Maren is barricaded behind oil-soaked boards: show her the ledger, or crawl
the side-flue unheard (Sneak 3) — and she gives you vitriol and the truth about Garrick. Burn
her barricade and she won't help; brew vitriol yourself from the chalkboard recipe. The
blueprint behind the crates shows a vent route; Shove the grate free (draw toward you).

**The Guard Post.** Captain Garrick by his brass brazier, crossbow spanned. His sight depends
on your light and his: douse the brazier (Shove the sand bucket, throw the water jug) and kill
your torch and he's down to a quarter of his range, firing at shadows. Talk him down with the
ledger (the spike call-out needs Lockpicking 3 or Magic 3 → he throws you the key and hides),
or get through the **Exit Lift Gate** by picking it (Lockpicking 3), melting the hinges with
vitriol, or climbing crates into the broken vent above it. Pull the spike from the winch and
ride up.

**Three endings** (data/questState.js `resolveEnding`), each sentence chosen to match what you
did: *The Reckoning* (ledger + Bram fed + Maren allied), *Quiet Ghost* (out unseen), *Cold
Survival* (Maren burned out / Bram abandoned and Garrick hunting you).

**The world doesn't wait.** The flood climbs the cavern (water level and wet stone follow it),
the air thins over an hour (your torch goes blue, then you start to suffocate), and Garrick
pursues his own agenda.

**Small lives.** Pale moths circle every lit fire, brazier and sconce (and your torch); rats nose
along the floors and bolt for cracks when you come close; every minute or two the mine groans,
the view shivers and grit sifts down from the roof. Bram pokes his fire now and then (embers
leap), Maren taps her poker on the stone, and both mutter voiced asides when you're near but not
talking to them — what they say depends on what you've done. Garrick's shouted alarms are voiced too.

## Systems

- **Physics** (physics.js): swept-AABB, 120 Hz fixed step with render interpolation, collision
  groups, sensor triggers (fire, flood, ladders, flue, vents), sleeping bodies, mass-scaled
  holding, momentum transfer. **Controller**: step-up, snap-down, mantle, ladders, crouch-push.
- **Spells** (spells/): deterministic stroke recognizer (≥39/40 on jittered strokes), Focus
  resource, slow-mo while drawing, learn-by-doing Magic XP, rune-scorched fingers at Magic 2.
- **Fire** (fire.js): anything flammable burns, spreads, lights the room, hurts, and falls away.
- **Locks** (interactables.js): hold-E picking vs. Unbind, warded locks, hold-to-use framework.
- **AI**: Skitterers (enemies/skitterers.js) — light-driven seek/flee/hunt/bite with Sneak XP;
  Garrick (enemies/garrick.js) — vision cone × your light level × line of sight, hearing,
  awareness meter, halt → dialogue, hostile crossbow, panic in darkness, flight to his closet.
- **Rendering**: sculpted rock, flood-water + wet-stone shaders, bloom, grade + dither, a
  **light pool** (6 shared real lights for every minor emitter, so shader cost stays flat as
  lamps are added), per-room shadow refresh, per-room fog/ambient/drone blending.
- **Audio** (audio.js): procedural beds and one-shots for everything (footsteps, drips, pump,
  runes, fire, beetles, crossbow, locks, gate, winch).
- **UI**: HUD cluster (vitality, Focus, Stamina, visibility eye), round minimap, objective chip,
  Garrick's awareness meter, room title cards, world-space enemy health bars and damage numbers.
  **Windowed menu** (ui/menu.js): draggable Character / Inventory (paper doll, quick slots,
  3D-rendered icons, tooltips with stat comparison) / Map / Runes (cast chance) / Journal.
- **Progression** (progression.js): attributes, skill-ups toward a level, rest on a bedroll to
  level up (pick three attributes), cast chance from Magic × Willpower × fatigue.
- **Combat** (combat/melee.js): four-phase swings swept along the blade, parry window, guard
  break, power attacks, bashes, torch burns, hit-stop, armour mitigation, sneak attacks.
- **Viewmodel** (viewmodel/): articulated hands — 15 finger joints each, grip/pinch/cast/claw
  poses with damping, a grip socket fitted to the fist, depth-cleared so they never clip walls.
- **Inspection** (ItemInspector.js): studio-lit 360° item viewer with hidden back-side clues.
- **Voices** (audio/voice.js, lipSync.js): speech synthesis per character with jaw lip sync on
  word boundaries; procedural grunts. **Score** (audio/score.js): the opening's drone and bells.
- **Materials** (ProceduralTextures.js): seeded canvas brick, timber and hammered iron.
- **Wall props** (WallSnapper.js, wallProps.js): sconces, lamps, boards, notes, racks and the lift
  plaque are raycast flush onto the real (sculpted or brick) wall surface.
- **Caves** (CaveGenerator.js): stalactites probed onto the real ceiling, glowcap clusters; cavern
  and tunnel shell builders for future areas with matching colliders.
- **Traversal** (TraversalController.js): eased mantle arc with hands pushing off the lip,
  hand-over-hand ladder climbing, run-and-C slide, landing knee-dip.
- **Recorded sound** (audio/samples.js, public/audio/): CC0 clips (Kenney, "80 CC0 RPG SFX") for
  swings, footsteps, doors and locks, menu clicks; procedural fallback while loading.
- **NPC voices**: 140 lines generated offline with Kokoro-82M (`tools/voices/`), played with
  loudness-driven jaws; speech synthesis covers any line not yet rendered.
  Regenerate after changing dialogue: `node tools/voices/extract.mjs` then
  `python tools/voices/generate.py --models <dir with kokoro-v1.0.int8.onnx + voices-v1.0.bin>`.
- **Story data** (data/): dialogue trees, notes, quest flags/skills/clocks/endings, world bible
  (lore.js: factions, timeline, NPC agendas/voices/knowledge, objectives), recipes, validator.

## Code map

```
src/main.js          renderer, post, the single rAF loop, modes, glue
src/game.js          shared context (G) + registries (locks, flammables, braziers, updaters)
src/world.js         Flooded Tunnel build, ladders, materials · dressing.js set dressing
src/rooms/           rooms.js (zones/atmosphere/checkpoints) · tunnelExtras.js · foundry.js · guardPost.js
src/spells/          recognizer.js · spells.js
src/enemies/         skitterers.js · garrick.js
src/fire.js · interactables.js · ending.js · cutscene.js · lighting.js · shaders.js
src/player.js · physics.js · props.js · npc.js · figure.js · torch.js · fx.js · audio.js
src/hud.js · style.css · settings.js · debug.js · input.js · interaction.js · dialogueRunner.js
src/livingWorld.js   moths, rats, mine settling, ambient barks + Bram's guide hints (data/barks.js)
src/deeps/           field.js (cave SDF) · surfaceNets.js · rockMaterial.js · streamer.js · decor.js · links.js
                     creatures.js · bosses.js · features.js · regions/ (greatCavern, grotto)
src/generators/      mine.js (timber mine) · ruin.js (barrow dungeon)
src/castle/          castle.js (Duskhold)
src/economy/         merchants.js · trade.js · tradeUI.js
src/graphics/        MaterialLibrary.js (procedural PBR textures, cached)
src/characters/      CharacterBuilder.js (sculpted people + outfits/armour) · Creatures.js (beetles)
src/items/           ItemMeshFactory.js (swords, pick, shield, stall props)
tools/modelview.html dev turntable for the procedural models (npm run dev, then /tools/modelview.html?set=people)
src/save.js          save/load snapshot + per-room restorers
src/data/            questState.js · dialogue.js · notes.js · lore.js · recipes.js · barks.js · validate.js
```

## Dev helpers (`npm run dev`)

`deepseam.play()` skip the title · `deepseam.tp(x, y, z)` · `deepseam.look(x, y, z)` ·
`deepseam.cast('triangle'|'circle'|'line-up'|'line-down')` · `deepseam.room()` ·
`deepseam.talk('maren')` · `deepseam.read('ledger')` · `deepseam.quest.giveItem('gate_key')` ·
`deepseam.quest.addXP('magic', 10)` · `deepseam.quest.setClock('flood', 0.8)` ·
`deepseam.ending('vent')` · `deepseam.validate()` · `deepseam.G` (every system) ·
`deepseam.exportGLB('great_cavern')` (download an area for Blender) · `?level=<name>` (start in a Blender level).

Tallow Quay (the town) `tp(250, -12, -80)` · Duskhold gate `tp(234, -12, -93)`.

Useful spots: Foundry `tp(-6.5, 9, -23.6)` · Maren `tp(-4.6, 9, -24.5)` ·
Guard Post `tp(1.5, 18, -59.5)` · lift `tp(5, 18, -77)`.

## Design notes

- Original names and content throughout; reference images were mood only.
- Deliberately not adopted: a single flat gameplay plane (the design is about climbing),
  topic-keyword dialogue (the trees were specified), fatigue (out of scope).
- Campaign world graph: `src/data/campaign.json` (acts, cells, quests with their paths, endings).
- Known limits: no save/load yet; keyboard + mouse only; pointer lock is required to draw runes.
