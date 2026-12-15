# Deepseam — Full Deep-Review Prompt (paste into a NEW Claude Code session)

> Start a **new** session on the `Blazeinit/Deepseam` repo so all 109 skills in `.claude/skills/`
> are registered (skills restored mid-session only appear in the Skill tool after a restart).
> Paste everything below the line.

---

## Objective
Bring Deepseam to a release-quality state: review every system in the game, fix every bug you can
reproduce, and polish visuals, feel, UI, audio, performance and stability — using **every one of the
109 project skills** in `.claude/skills/` on the part of the game it governs. Work until the
"Definition of perfect" checklist below is fully green, then publish.

## Context (carry forward)
- **Game:** Deepseam — first-person underground RPG. Vanilla ES modules + Three.js r0.171 + Vite 6,
  no React. Everything is procedural (meshes, textures, most sounds) except CC0 sound clips in
  `public/audio` and offline Kokoro voice lines in `public/audio/voices`.
- **Read first:** `.claude/CLAUDE.md` (architecture, module map, non-negotiable code rules, world
  premise, content rules) and `README.md`. Treat CLAUDE.md rules as hard constraints:
  zero per-frame allocations, 1 unit = 1 m / +Y up / −Z forward, decoupled simulation, one
  AudioContext, lights via `registerLight`, clean console, `npm run build` + `npm run validate` pass.
- **Premise (user direction, do not change):** you wake at the bottom of the Deeps with no memory and
  a tally card; Bram is your guide; the outside world (the Upside) exists but is never explored; the
  underground is vast (Great Cavern hub, Duskhold castle, mines, ruins, secret caves, bosses).
  Never resolve who the player is. Original names and content only.
- **Playable artifact:** slug `149961d7-1a85-45cf-92d0-f6be7890f430`
  (https://claude.ai/artifact/3YXugy9659xxtHFXJTiAk7). Pages: `index.html` (game) and
  `creator.html` (standalone .glb Character Studio). The artifact host does **not** serve `.glb`
  as page files; model files would have to go up as artifact assets.
- **Target devices:** desktop (mouse + keyboard, pointer lock) and **iPhone 15 Pro** (touch controls in
  `src/input/touch.js`, landscape primary, portrait supported, quality preset Medium by default).
- **Decisions already made by the user — respect them:**
  - The Quaternius CC0 character integration was **reverted** at the user's request (commit `fa85b56`).
    Do not reintroduce external character models unless the user asks. NPCs and the player use the
    procedural `CharacterBuilder` figures.
  - Minimap was removed on purpose. Health bars show only while an enemy is engaged with you.
  - Morrowind-style 4-step character creator (Reflection / Calling / Sign / Tally) stays; the
    Character Studio stays as a separate page.
- **Recent fixes (don't regress):** fog-distance culling of Deeps content + far starting area
  (`src/deeps/streamer.js _cullContent`, `legacyHidden` + `props.cull` in `src/main.js`);
  one-screen-at-a-time UI (`closeSurfaces`, `relockToPlay` in `src/main.js`); clothing/hair hood
  rules don't apply now (models reverted).
  - **Sword "wouldn't swing" (user report, fixed Dec 15):** clicks only count while the pointer is
    captured. Three ways it was lost: (a) closing the Bag/any window before the browser confirmed the
    release dropped you into Pause (fixed: `input._selfUnlock` → `onLockChange(false, self)`
    re-captures); (b) Safari / sandboxed iframes refuse pointer lock with only a `pointerlockerror`
    event (fixed: falls back to plain mouse-look); (c) a click while playing un-captured did nothing
    (fixed: it re-captures). Exhausted swings now say "Too winded to swing". Guarded by
    `tests/playwright/sword.cjs` (desktop + `touch`).
  - **Floating objects (user report, pass 1 done Dec 15):** `tests/playwright/floaters.cjs` ray-tests
    every placed object in 10 areas; 550 → 26 flagged. Fixed: starting-cave stalactites rooted in the
    sculpted ceiling, Support Pillar plate, miner's lantern (now on a nail in the post), east/west pipe
    stays, floodgate box flush on the wall, Maren's lamp on a crate, guard-booth sign on a new lintel,
    Duskhold banners flush to the masonry, winch frame, display shield, throne base, Deeps glowcaps /
    crystals / stalactites seated by footprint sampling (`floorUnder` / `ceilOver` in
    `src/deeps/decor.js`). Helper: `pushToSurface()` in `src/WallSnapper.js`.
- **Known open issues to verify and fix:**
  1. In-game creator: face sliders (brow / nose / jaw / gaunt) — morph targets already exist in
     `CharacterBuilder` (`morphs: true`, `sculptHead` targets) but are not wired to UI; starting kit
     per calling; 6 bonus attribute points (see `character-creator` skill).
  2. Character Studio character is not imported into a New Expedition (`localStorage`
     `deepseam.studio.character` → creator pre-fill).
  3. Save system: only quick-save + title Continue. Need 3 named slots, load menu, Export/Import JSON,
     versioned migration (see `save-load-persistence`).
  4. Objective chip shows early-story text ("Find out who else survived") deep in the Deeps.
  5. Map tab only draws the hand-built starting rooms, not the Deeps regions.
  6. Performance: starting cave 210–760 draw calls depending on view, Duskhold ~395, armored NPCs
     10–11k triangles (budget 8k), mobile never measured on a real device.
  7. Faces/characters are procedural and still read as stylised; review against `3d-model-sculptor`,
     `procedural-3d-models`, `build-rigged-game-assets`, `game-dev-character-model`.
  8. Dev-only warning in the Studio: "Multiple instances of Three.js being imported".
  9. **Objects not placed on the wall / floor / ceiling — pass 2.** Only the Foundry and Guard Post use
     `mountOnWall`; everything else is hand-typed coordinates against sculpted rock that recedes up to
     0.3 m, so drift comes back whenever geometry changes. Remaining from `floaters.json`:
     Hollowdeep mine timbers (instanced boxes 0.35–2.2 m off floor/ceiling: posts must stand on the
     floor and caps must bear on the rock), rubble icosahedra with nothing under them, a Great Cavern
     stalactite 0.18 m short, camp tent 0.11 m above a slope, a 0.11 m gap at the shaft top
     (-6.5, 8.5, -19.8), a small castle fitting at (223.2, -18.5, -109.6). Also not covered by the
     audit yet: props in rooms other than the 10 test spots, every Deeps region beyond the sampled
     spot, wall props inside `generators/` (mine, ruin), notes/plaques/boards, weapon racks and
     shelves, physics props after they settle (`props.js`), and objects whose own rotation tilts
     them off a wall. Fix rule: anything hung on rock goes through `mountOnWall` / `pushToSurface`
     at build time (never a fixed offset from a nominal wall), anything standing samples the floor
     under its whole footprint, and every new placement is covered by the audit.
  10. **Sword / combat input must never silently fail.** Extend `sword.cjs` to: the real title →
      cutscene → creator → play flow (not the `play()` dev hook), alt-tab / window blur mid-swing,
      Esc → Resume, opening and closing every window quickly (Tab-Tab, I-I, J-J, trade, inspect,
      note), holding a prop then pressing R, swinging while guarding, and the artifact iframe in
      Safari (no pointer lock). Any input the game ignores must show why (toast or prompt).
- **Tests:** `bash tests/playwright/run-all.sh` (19 suites incl. `sword`, `swordtouch`, `floaters`;
  see `tests/playwright/README.md`).
  They drive the game through `window.deepseam` dev hooks with real input. Add suites as you fix.

## Target state
- Every system below reviewed with its skills; every reproducible bug fixed with a test that
  would have caught it; every known open issue resolved or explicitly deferred with a reason
  the user approved.
- `docs/skill-ledger.md` lists all 109 skills: system it governs, what you checked, what you
  changed (file:line), evidence (test / screenshot / metric), or a specific reason it does not
  apply.
- `tests/playwright/run-all.sh` passes, plus `npm run build` and `npm run validate`.
- Artifact republished; changes pushed to `main` with clear commits per phase.

## Scope
- Work in: `src/`, `index.html`, `creator.html`, `public/` (text assets only), `tools/`, `tests/`,
  `docs/`, `.claude/CLAUDE.md`, `README.md`.
- Do NOT touch: `.claude/skills/**` (read only), `public/audio/voices/**` unless regenerating lines
  with the existing Kokoro pipeline in `tools/voices/`, git history (no force-push, no rebases of
  pushed commits).

## How to use the skills (mandatory)
For each phase: **load every skill listed for that phase** (Skill tool; if one is not registered,
`Read` its `.claude/skills/<name>/SKILL.md` and its `references/`), apply its rules to the code in
that system, and record the result in `docs/skill-ledger.md` before moving on. A skill is "used"
only when the ledger names the concrete check or change it drove. "Not applicable" needs a reason
specific to this codebase (e.g. "React-only; Deepseam is vanilla Three.js").

### Skill map — all 109 skills, by game system
**A. Direction, QA and debugging (use throughout):**
`threejs-game-director` (entrypoint: route work across the threejs-* family), `threejs-qa-release`
(playtest QA, bot playtests, mobile checks, production build, base paths, debug gating),
`threejs-debug-profiler`, `threejs-errors-rendering`, `threejs-errors-performance`,
`dungeon-rpg-pack` (combined dungeon/encounter/loot/HUD workflow), `3d-game-dev` (budgets, camera
rig, asset standards), `prompt-master` (write sub-briefs if you delegate a workstream).

**B. Renderer, scene graph, math, picking:**
`threejs-fundamentals`, `threejs-core-renderer`, `threejs-core-scene-graph`, `threejs-core-math`,
`threejs-core-raycaster`, `threejs-interaction`, `threejs-syntax-controls`.
Files: `src/main.js` (renderer, composer, loop), `src/interaction.js`, `src/player.js`,
`src/input.js`, `src/input/touch.js`.

**C. Performance and assets:**
`threejs-performance`, `threejs-agents-model-optimizer`, `threejs-asset-pipeline`,
`threejs-geometry`, `threejs-syntax-geometries`, `build-hybrid-game-assets`.
Files: `src/graphics/mergeStatic.js`, `src/rooms/roomCulling.js`, `src/deeps/streamer.js`,
`src/deeps/decor.js`, `src/ui/perfOverlay.js`, `src/settings.js` quality presets.

**D. Graphics: materials, textures, lighting, shadows, post, shaders, atmosphere:**
`threejs-aaa-graphics-builder`, `threejs-materials`, `threejs-syntax-materials`, `threejs-textures`,
`threejs-lighting`, `threejs-impl-lighting`, `threejs-impl-shadows`, `threejs-postprocessing`,
`threejs-impl-post-processing`, `threejs-shaders`, `threejs-syntax-shaders`, `shader-art-coding`,
`atmosphere-weather`, `webgpu-threejs-tsl` and `threejs-impl-webgpu` (assess a WebGPU path and
report; do not migrate the renderer without asking).
Files: `src/graphics/MaterialLibrary.js`, `src/ProceduralTextures.js`, `src/textures.js`,
`src/shaders.js`, `src/lighting.js`, `src/deeps/rockMaterial.js`, fog/zone data in
`src/rooms/rooms.js` and `src/deeps/regions/*.js`.

**E. Visual effects:**
`threejs-aaa-vfx-builder` (spells, sword slashes, hits, fire, embers, bolts, boss attacks).
Files: `src/fx.js`, `src/fire.js`, `src/combat/hitfx.js`, `src/spells/spells.js`, `src/deeps/bosses.js`.

**F. World, levels and architecture:**
`subterranean-open-world`, `world-builder`, `author-game-levels`, `dungeon-scene-builder`,
`underground-castle`, `site-3d-game-structures`, `procedural-mine-builder`,
`build-ultra-realistic-game-interiors`, `build-game-map-editor` (a dev-only director/map view is in
scope if it helps verify layouts), `threejs-agents-scene-builder`.
Files: `src/world.js`, `src/rooms/*`, `src/deeps/**`, `src/castle/castle.js`, `src/generators/*`.

**G. Player, physics, traversal, first-person view:**
`threejs-gameplay-systems`, `3d-rpg-physics`, `threejs-impl-physics`, `fp-traversal-animations`,
`fp-hands-viewmodel`.
Files: `src/physics.js`, `src/player.js`, `src/TraversalController.js`, `src/viewmodel/*`, `src/torch.js`.

**H. Combat and enemies:**
`hybrid-action-rpg-combat`, `sword-combat`, `design-action-combat`, `3d-sword-modeling`,
`corpse-looting-hitboxes`, `design-game-encounters`, `enemy-ai-combat`.
Files: `src/combat/*`, `src/ai/*`, `src/enemies/*`, `src/deeps/creatures.js`, `src/deeps/bosses.js`,
`src/swords.js`, `src/items/ItemMeshFactory.js`, `src/ui/healthBars.js`.

**I. Magic, alchemy, status effects:**
`arx-gesture-spellcasting`, `morrowind-magic`, `morrowind-enchanting-soultrap`, `status-effects-alchemy`.
Files: `src/spells/*`, `src/progression.js` (cast chance), consumables in `src/data/items.js`.

**J. RPG systems, character, items, persistence:**
`rpg`, `morrowind-rpg-systems`, `morrowind-progression`, `character-creator`, `glb-character-creator`
(Studio page), `build-game-inventory`, `3d-item-inspection`, `tactile-interactions`,
`arx-tactile-crafting`, `arx-destructible-environment`, `save-load-persistence`.
Files: `src/progression.js`, `src/data/*`, `src/inventory.js`, `src/props.js`, `src/ItemInspector.js`,
`src/ui/characterCreator.js`, `src/characters/playerLook.js`, `src/creator/*`, `src/save.js`.

**K. NPCs, quests, dialogue, factions, economy:**
`npc-schedules-ai`, `quests-journal-npcs`, `morrowind-dialogue-journal`, `rpg-story-quest-writer`,
`rpg-campaign-builder`, `world-roleplay`, `morrowind-factions-barter`, `rpg-store`.
Files: `src/npc.js`, `src/livingWorld.js`, `src/dialogueRunner.js`, `src/data/dialogue.js`,
`src/data/topics.js`, `src/data/questState.js`, `src/data/campaign.json`, `src/economy/*`.

**L. Characters, models, animation, loading:**
`3d-model-sculptor`, `procedural-3d-models`, `build-rigged-game-assets`, `game-dev-character-model`,
`threejs-animation`, `threejs-impl-animation`, `threejs-loaders`, `threejs-syntax-loaders`,
`threejs-3d-generator` (needs a Tripo API key — not available; record N/A unless the user provides one).
Files: `src/characters/*`, `src/figure.js`, `src/models.js`, `src/lipSync.js`, `tools/modelview.*`.

**M. Audio:**
`3d-audio`, `ui-sound-design`, `rpg-voice-audio`, `threejs-impl-audio`,
`threejs-audio-generator` (needs an ElevenLabs key — not available; record N/A unless provided).
Files: `src/audio/*`, `src/livingWorld.js` (barks), `public/audio/CREDITS.txt`.

**N. UI, HUD, menus, mobile:**
`game-ui-design`, `game-ui-frontend`, `3d-game-ui`, `threejs-game-ui-designer`, `rpg-menu-builder`,
`aaa-menu-presentation`.
Files: `src/hud.js`, `src/ui/*`, `src/style.css`, `src/input/touch.js`, `index.html`,
`src/creator/creator.css`, `creator.html`.

**O. Presentation:**
`cinematic-cutscene` (it generates videos; use its shot grammar and pacing rules to review the
in-engine opening in `src/cutscene.js` and `src/awaken.js` — do not add generated video),
`threejs-image-generator` (needs a Gemini key — not available; record N/A unless provided).

**P. Not applicable to this stack (read, then record the reason in the ledger):**
`threejs-react-three-fiber`, `threejs-impl-react-three-fiber`, `threejs-impl-drei` (React only),
`threejs-impl-ifc-viewer` (BIM/IFC files), `threejs-impl-xr` (WebXR is out of scope unless the user asks).

## Phases
Run in order. Each phase: load its skills → review → reproduce bugs with a test → fix → run
`run-all.sh` + build + validate → update the ledger → commit → move on. Publish after phases 3, 6
and 9 (and at the end).

0. **Baseline.** New session; confirm all 109 skills load. Run `npm ci`, build, validate,
   `tests/playwright/run-all.sh`; record draw calls / triangles per area (`drawprobe`) and console
   output as the baseline in `docs/skill-ledger.md`. Wire `npm test` to the Playwright runner.
1. **Stability and state (A, B, J-persistence).** Mode machine, pointer lock, pause, death/respawn,
   checkpoints, every open/close path of every screen (including fast open-close and pointer-lock
   loss: open issue 10), save/load of every system (Deeps regions,
   creatures, bosses, chests, castle, merchants' stock and scrip, quests, journal). Add the 3 named
   save slots + Export/Import JSON + versioned migration. Monkey and UI-chaos suites must run clean
   for 3 consecutive runs.
2. **Player feel (G).** Movement, jump, crouch, slide, ladders, mantling, water, slopes, stuck safety
   net; first-person hands and torch; camera bob/FOV; touch stick, look and buttons on iPhone
   landscape + portrait. No fall-through or stuck spots in any region (scripted sweep of each
   region's walkable area).
3. **Combat and enemies (H, E).** Every weapon, guard, parry, power attack, bash, burns; every enemy
   type and all three bosses: telegraphs, attack tokens, line of sight, hit reactions, death, loot,
   health bars; encounter pacing per region (`design-game-encounters`). VFX readable on phone.
   → Publish.
4. **Magic, alchemy, items, crafting (I, J).** Rune recognition on mouse and touch, cast chance,
   focus, every consumable, cooking, vitriol, lockpicking, inventory, quick slots, item inspection
   and hidden clues, destructibles and fire spread.
5. **Character and progression (J, L).** Creator: wire face sliders to the existing morph targets,
   starting kits, 6 bonus points, Studio import; level-up flow; derived stats; paper doll matches
   equipment. Characters/creatures/weapons pass `3d-model-sculptor` budgets (≤ 8k triangles per
   dressed figure) and look right up close and at 15 m.
6. **World, levels, graphics, performance (C, D, F).** First, placement pass 2 (open issue 9): extend
   `floaters.cjs` to sample every room and many spots per Deeps region (walk each region's cells so
   every stream cell is loaded once), fix every flagged object at its code site, then screenshot each
   fixed item. Then every region and room: lighting mood, fog,
   materials, seams between streamed chunks, landmarks and wayfinding (no quest markers), the
   Deeps map in the Map tab, the stale objective chip. Performance budgets met (see below) on the
   Medium preset; Low/High presets correct. → Publish.
7. **NPCs, story, dialogue, economy (K, M-voice).** Every NPC's routine, barks, dialogue tree and
   topic, disposition, voice/subtitle sync and lip sync; quest flags and all three endings reachable
   from a fresh game; merchants' prices, stolen goods, restock; no contradictions with the premise.
8. **Audio (M).** Mix levels, spatial positioning, reverb per space, UI sounds, music cues, combat
   foley, voices; no clipping; audio starts on iPhone after the first tap.
9. **UI, HUD, menus, presentation (N, O).** Desktop 1280×720 and 1920×1080, iPhone 15 Pro landscape
   (852×393) and portrait (393×852): every screen screenshotted and reviewed for overlap, text fit,
   safe areas, contrast, touch target size ≥ 44 px; title, opening and endings pacing. → Publish.
10. **Release pass (A).** Full suite ×3, production build served from `dist/` with relative base,
   no dev hooks reachable in production, console clean, docs (`README.md`, `.claude/CLAUDE.md`,
   ledger) updated, final publish and push.

## Definition of perfect (all must be true)
- [ ] `npm run build`, `npm run validate` and `bash tests/playwright/run-all.sh` pass; monkey + UI-chaos
      pass 3 runs in a row.
- [ ] Zero console errors and zero warnings (other than SwiftShader GPU-stall notices) in every suite.
- [ ] No reproducible fall-through, stuck spot, soft-lock, or UI state where the mouse/touch look stops
      working; `sword` and `swordtouch` pass every situation (the sword always swings or says why).
- [ ] `floaters` reports 0 floating objects across every room and every Deeps region (each intentional
      exception allow-listed in the script with a reason), and screenshots of wall props show them
      flush.
- [ ] All three endings reachable from a fresh New Expedition; every boss defeatable; every merchant
      trade works; save/load restores every system exactly.
- [ ] Performance on the Medium preset (headless measurement): ≤ 300 draw calls and ≤ 400k triangles
      in every area; no per-frame allocations in update/render paths (CLAUDE.md rule 1).
- [ ] Every screen readable and usable at the four viewport sizes above; all touch controls reachable.
- [ ] `docs/skill-ledger.md` has an entry for all 109 skills with evidence or a specific N/A reason.
- [ ] Artifact republished and `main` pushed; README and CLAUDE.md describe the final state.

## Action boundaries
- Proceed without asking on reversible, in-scope inspection, edits, tests, commits and pushes to
  `main`, and artifact republishes.
- **Stop and ask before:** adding or removing an npm dependency; deleting files outside
  `tests/playwright/out/`; changing the premise, story, names or the player's identity; adding any
  external art, model, sound or music file; switching the renderer to WebGPU; changing who the
  artifact is shared with; anything that needs an API key.
- Only make changes that serve the objective and the checklist. No speculative features.

## Stop conditions and checkpoints
- After each phase, post a short checkpoint: what changed (files), what the tests/metrics show,
  what is next. Ground every claim in a tool result.
- If the same failure survives 3 fix attempts, stop that item, record it in the ledger as blocked
  with the evidence, and move on; list blocked items in the final report.
- If a phase would take more than ~2 hours of work, finish the current item, commit, publish, and
  report progress before continuing.
- Stop when the Definition of perfect is fully checked, or when only blocked items remain — then
  give a final report: checklist status, ledger summary, metrics before/after, blocked items with
  evidence, and the artifact link.

## Session strategy
New session (so all skills register). Keep one primary agent responsible for the plan and the
ledger; use subagents only for independent, sizeable tracks (e.g. a full-region fall-through sweep
or the screenshot review of all screens), each with a bounded deliverable written to `docs/`.
