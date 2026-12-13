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
```

## Controls

| Key | Action |
|---|---|
| WASD · Mouse | move · look (click to lock the pointer) |
| Space | jump; push into an edge mid-air to mantle (crouch-jump to fit low openings) |
| Shift | crouch / sneak; crouch-walk into a crate to push it; crawl through ducts |
| W / S on a ladder | climb / descend |
| F | hand torch |
| E | grab / drop · talk · read · use; **hold E** for locks, valves, spikes, vitriol |
| Left mouse | hold to charge, release to throw what you hold |
| **Right mouse** | hold and draw a rune: ▲ Spark · ─ Shove (draw up = push, down = pull) · ◯ Unbind |
| Q / H | pocket cooked meat / eat from your pack |
| Tab or J | journal: objective, skills, pack, what you know, notes, the mine's clocks |
| 1–6 | dialogue choices |
| Esc | pause + settings · F3 physics debug |

## The game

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
- **UI**: one HUD cluster (vitality, Focus, visibility eye, pack), objective chip, Garrick's
  awareness meter, room title cards, parchment journal with sourced knowledge, settings.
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
src/data/            questState.js · dialogue.js · notes.js · lore.js · recipes.js · validate.js
```

## Dev helpers (`npm run dev`)

`deepseam.play()` skip the title · `deepseam.tp(x, y, z)` · `deepseam.look(x, y, z)` ·
`deepseam.cast('triangle'|'circle'|'line-up'|'line-down')` · `deepseam.room()` ·
`deepseam.talk('maren')` · `deepseam.read('ledger')` · `deepseam.quest.giveItem('gate_key')` ·
`deepseam.quest.addXP('magic', 10)` · `deepseam.quest.setClock('flood', 0.8)` ·
`deepseam.ending('vent')` · `deepseam.validate()` · `deepseam.G` (every system).

Useful spots: Foundry `tp(-6.5, 9, -23.6)` · Maren `tp(-4.6, 9, -24.5)` ·
Guard Post `tp(1.5, 18, -59.5)` · lift `tp(5, 18, -77)`.

## Design notes

- Original names and content throughout; reference images were mood only.
- Deliberately not adopted: a single flat gameplay plane (the design is about climbing),
  topic-keyword dialogue (the trees were specified), fatigue (out of scope).
- Known limits: no save/load yet; keyboard + mouse only; pointer lock is required to draw runes.
