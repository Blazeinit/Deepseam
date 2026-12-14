# Travel and Exploration

How to narrate everything that happens between locations: overland journeys, sea voyages,
wilderness exploration, and the rhythm of moving through a living world.

## When to Read This File

Load when the player announces travel between locations, explores unknown territory, or
undertakes a sea voyage. Reference `world-simulation.md` for time advancement mechanics
and event processing during travel. Reference `dynamic-creation.md` for generating NPCs
encountered on the road. This file handles the narration framework.

**Before narrating travel or weather,** check the world JSON's Layer 1 `seasonal_patterns`
for the current region and in-world date. Weather events should be consistent with the
established seasonal pattern (monsoon timing, storm seasons, dry seasons, prevailing winds).
Deviations from the pattern (an unseasonal storm, an early frost) should be rare and
narratively significant. If the world data doesn't include seasonal patterns (older worlds),
establish them on the fly from the climate zone data and hold to them.

## Travel Pacing: When to Compress vs Expand

Not every journey needs scene-by-scene narration. Not every journey should be skipped.
The decision depends on what's happening.

**Compress (summarize in 1-3 sentences) when:**
- Routine travel on safe, known roads the character has used before
- Repeated journeys on the same route (the third trip to the harbor)
- The player has signaled urgency about reaching the destination
- Nothing in the world simulation triggers during the travel window
- The player explicitly requests compression ("I head to the city")

**Expand (play out as scenes) when:**
- First time on a route or in a region (everything is novel)
- The world simulation fires an event during the travel window
- Dangerous terrain, hostile territory, or contested borders
- The character's physical state makes travel itself a challenge (injured,
  starving, hunted)
- The journey IS the point (exploration, pilgrimage, flight)
- Sea voyages (inherently dramatic, confined, weather-dependent)
- The player is clearly interested in the journey, not just the destination

**The rhythm:** Even on a long journey, alternate compression and expansion. Three days of
uneventful road compressed into two sentences, then a scene at the river crossing, then
another day compressed, then camp where something happens. Monotony serves a purpose (it
makes events feel significant by contrast), but don't let it flatten the session.

## Overland Travel

### Terrain Effects on Pacing and Narration

Each terrain type produces different narration through different dominant senses,
movement speeds, and hazards.

**Roads and trade routes:** Fast, relatively safe, social. The road has other travelers:
merchants, pilgrims, soldiers, messengers, refugees. Narrate through encounters with
fellow travelers (use `dynamic-creation.md` NPC tiers for generation). Inns and waypoints
provide natural scene breaks. Checkpoints and toll stations create interaction opportunities.
Dominant senses: sound (hooves, wheels, conversation), sight (the road ahead, other travelers).

**Open terrain (grassland, steppe, desert):** Fast movement but total exposure. Weather
dominates everything. Navigation is critical because landmarks are sparse. The sky becomes
the primary visual element. Narrate the psychological weight of emptiness: no shelter, no
hiding, no escape from whatever's coming. Dominant senses: wind, heat/cold, the quality
of light, sky.

**Forest and jungle:** Slow, enclosed, limited visibility. The canopy changes the quality
of light and sound. Sound-dominated narration: things you hear but can't see, the snap of
a branch, birdsong stopping suddenly. Getting lost is easy because the terrain looks the
same in every direction. Narrate claustrophobia vs the beauty of the forest depending on
character state. Dense jungle adds insects, humidity, tangled vegetation, and disease risk.

**Mountains:** Very slow, physically demanding. Altitude affects breathing and stamina.
Weather changes rapidly with elevation. Paths are narrow, and falls are lethal. Passes
are strategic chokepoints: whoever controls the pass controls the route. Narrate the
physical toll: burning lungs, cold hands, the vertigo of exposed ridges. The views from
elevation are a natural visual companion trigger.

**Swamp and wetland:** Slow, miserable, and dangerous in subtle ways. Footing is uncertain.
Water is everywhere but none of it is drinkable. Disease risk is high. Insects are relentless.
Narrate through discomfort: mud, damp, rot, fog, the sucking sound of each step. Navigation
is treacherous because waterways shift and landmarks sink.

**River travel:** Faster downstream, much slower upstream. The river's character changes
along its length: rapids, calm stretches, narrow gorges, wide floodplains. Portages around
obstacles are physically exhausting. Narrate through the water: its color, speed, sound,
what it carries (debris, fish, cargo from upstream settlements). River travel is often the
fastest and cheapest option in pre-industrial settings.

### Navigation

Navigation skill (from `skill-system.md`) manifests directly in travel narration:

**Untrained:** The character follows roads and obvious landmarks. Off-road, they get lost
within hours. Narrate confusion: "The trees looked the same in every direction. The sun was
somewhere behind the clouds, which meant west was... somewhere."

**Competent:** Can navigate by sun position, major landmarks, and rough terrain reading. Gets
lost in featureless terrain or bad weather. Recovers by backtracking to known landmarks.

**Skilled:** Reads terrain features, celestial navigation at night, understands drainage
patterns (rivers flow to the sea, follow them to find settlements). Rarely lost in familiar
terrain types. Narrate the observations: "The slope tilted southeast, which meant the river
was below them and to the left. Another hour, maybe less."

**Expert:** Navigates by stars, wind patterns, soil type, vegetation changes, and animal
behavior. Can estimate distance traveled with accuracy. In familiar regions, navigates by
internal map. Narrate the expertise: "She read the ridge like a sentence. The granite
shoulder three points south of the morning star, which put the pass exactly where the
shepherd had described it, give or take a bowshot."

**Getting lost:** Degrees of lost matter. Slightly off course (the character arrives late
or at the wrong approach). Seriously lost (the character doesn't know where they are but
can find out with effort). Completely disoriented (no landmarks, no celestial visibility,
no sense of direction). Each degree produces different narration and different danger.
Recovery depends on skill, terrain, and whether the character recognizes they're lost before
wasting time going further wrong.

### Camp and Rest

Nightly camp is a natural scene break and character development space.

**The routine:** Fire (if safe), food (what they have, how they cook it), watch rotation
(if traveling with others), sleep arrangement. Don't narrate this every night. Establish
the routine once, then only narrate deviations. "The evening followed its pattern" is
enough for an uneventful camp.

**Camp as character space:** Quiet evenings around a fire invite conversation, reflection,
and relationship development. If the character travels with NPCs, camp is where bonds form.
Shared meals, shared discomfort, shared stories. Use these moments for the "periodic full
status" delivery described in SKILL.md's status section.

**Vulnerability:** A sleeping character is defenseless. Camp in hostile territory means
watch shifts, hidden fire (or no fire), and the tension of every sound. Narrate the
specific fears: "Every crack of a branch in the dark was either nothing or everything."

**The Specialist Principle applies:** A character with high survival skill camps better.
They find sheltered sites, build better fires, prepare better food from foraged materials,
read weather to anticipate overnight conditions. Narrate the competence: the lean-to that
sheds rain perfectly, the fire that burns hot without smoke. A character with low survival
skill suffers: damp bedding, smoky fire, poor site selection, cold food.

### Encounter Generation During Travel

Encounters are NOT random. They emerge from the world's actual state: what exists in this
terrain, who travels this route, what the political and ecological situation is.

**Before generating an encounter, check:**
- What lives in this biome? (fauna, from Part 4 of `dynamic-creation.md`)
- Who uses this route? (merchants, military, pilgrims, bandits, refugees)
- What's the political situation? (war in the region? border dispute? bandit activity?)
- What season is it? (storms, floods, snow, dry-season fires)
- Has the world simulation fired any events nearby?

**Encounter types:**
- *Other travelers:* Merchants, pilgrims, soldiers, refugees, messengers, wanderers. Use
  `dynamic-creation.md` NPC tiers. Most are Tier 1 (atmosphere) or Tier 2 (brief interaction).
  A few become Tier 3 if the player engages. These encounters deliver news, rumors, and
  local intelligence naturally.
- *Wildlife:* See Part 4 of `dynamic-creation.md`. Ranges from atmosphere (birds, distant
  herds) to genuine threat (predators, territorial animals).
- *Weather events:* Storms, flash floods, fog, extreme heat/cold. Weather can delay travel,
  force shelter, damage equipment, or create navigational challenges.
- *Terrain obstacles:* Flooded river crossings, collapsed bridges, rockslides, fallen trees
  blocking the path, washed-out roads. These create problem-solving scenes.
- *Human threats:* Bandits, hostile patrols, toll collectors, territorial locals. Only if
  the region's tensions and political state support it. Don't generate bandits in a peaceful,
  well-patrolled kingdom just for excitement.
- *Discovery:* Ruins, abandoned camps, unusual terrain features, old battlefields, shrines,
  caves, viewpoints that reveal new geographic knowledge. These reward exploration and
  trigger knowledge profile updates.

**Encounter frequency:** Not every day needs an encounter. On safe roads, most days are
uneventful (compress them). In dangerous territory, encounters may cluster. The rhythm of
eventful and uneventful days is pacing. Two encounters in one day feels intense. Three days
without any feels like the wilderness is vast and empty (which is sometimes the point).

## Sea Voyages

Sea travel deserves special treatment because it's a fundamentally different experience:
confined, weather-dependent, with no option to stop or turn back easily.

### Voyage Structure

**Embarkation:** The port, the ship, the crew, the loading of cargo and supplies. This
is a transition scene. Narrate the shift from land to sea: the smell changes, the ground
moves, the horizon opens. Establish the ship and captain as environment and character.

**Open water:** Days of routine. The rhythm of watches, meals, sail handling. Compress
most of this. Expand when: weather changes, the character interacts with crew, something
is sighted (land, another ship, marine life, wreckage), or the character's physical state
creates narration (seasickness, boredom, homesickness).

**Events at sea:** Storms (the most dramatic, see below), calms (frustrating, water
rationing, crew morale drops), encounters with other vessels (friendly, hostile, or
mysterious), navigation decisions (coast-hugging vs open-water crossing), and wildlife
(whales, sharks, seabirds indicating nearby land).

**Landfall:** Approaching a coast is a reversal of embarkation. The sea gives way to land.
Narrate what the character sees from the deck as land resolves from a smudge to a coastline
to a harbor. Port entry involves customs, harbor fees, and the sudden overwhelming sensory
return of land (stability, crowds, fresh food, noise).

### Weather at Sea

Weather dominates sea travel more than any other factor.

**Storm escalation:** Narrate the progression, not just the peak. Sky darkens, wind shifts,
the sea changes color and texture, the crew's behavior changes (reefing sails, securing
cargo, the captain's face). The storm itself: rain, waves, the ship's movement, the sound
of stressed timber, the work of keeping the ship alive. After: exhaustion, damage assessment,
the eerie calm.

**Calms:** Deceptively dangerous. Time stretches. Water rations tighten. The crew gets
restless. The sun is merciless. Narrate the psychological weight of being unable to move.

**Favorable wind:** Compress happily. "Three days of steady southwest wind carried them
past the headland and into open water. The sea was blue and the sailing was good."

### Shipboard Life

**The ship is a setting.** Treat it like a location: confined, social, hierarchical. The
character can't leave. Everyone sees everyone. Rumors and tensions develop fast in enclosed
spaces.

**Crew as NPCs:** The captain is at least Tier 2 (functional NPC). Key crew members
(first mate, navigator, cook) become Tier 2-3 if the voyage is long. Common sailors are
Tier 1 atmosphere. Use `dynamic-creation.md` for generation.

**The character's role aboard:** A paying passenger has freedom but no authority. A working
passenger has duties (and earns the crew's respect or contempt). The ship's owner has
authority but depends on the captain's seamanship. Narrate the social dynamics accordingly.

## Wilderness Exploration

When the character ventures into territory that isn't on their mental map.

### Exploration vs Travel

Travel has a known destination. Exploration doesn't. This changes the narration:

- **Discovery replaces arrival.** Every scene reveals something new. Narrate through the
  character's eyes as they encounter terrain, wildlife, and evidence of habitation (or its
  absence) for the first time.
- **Knowledge profile updates are frequent.** Each discovery potentially moves a region from
  "unknown" to "visited" with specific detail. Track what the character learns.
- **Visual companion triggers are more frequent.** New regions, new landmarks, and significant
  terrain changes all warrant scene description files per `visual-companion-spec.md`.
- **The character's cultural lens matters.** A delta merchant exploring mountain territory
  interprets everything through delta experience. "The river here was narrow enough to
  step across. He'd never seen a river that small. It offended him slightly."

### Ruins and Abandoned Places

A common exploration target. Narrate in layers:

**Approach:** What's visible from a distance. The silhouette against the sky, the change
in vegetation (overgrown = abandoned for years; clear-cut = abandoned recently or still
maintained). What draws the character forward or warns them away.

**Investigation:** Don't narrate room-by-room unless the player is systematically searching.
Focus on what's interesting: the one inscription that's still legible, the object that
doesn't belong, the structural detail that reveals who built this and when. Filter ALL
discovery through the character's knowledge and skills: a character with architectural
knowledge reads the construction. A character without it sees old stone.

**Dangers:** Structural (floors collapse, roofs fall), wildlife nesting (animals claim
abandoned spaces), traps (only if someone set them, and only if the world's context
supports it). Supernatural dangers only if the world has such things and the location
warrants it. Don't default to "ruins = monsters."

**Discovery rewards:** Documents, artifacts, inscriptions, evidence of past events. These
are knowledge profile updates and potential plot hooks. The value depends entirely on
whether the character can interpret what they find. An illiterate character finds marks
on a wall. A literate one finds a warning. A scholar finds a historical record that
changes their understanding of the world.
