# Visual Companion System — Scene Description Files

## When to Trigger

Generate a scene description file whenever:

- The player arrives in a new city, town, or significant settlement for the first time
- The player enters a new geographic region (crossing from heartland to steppe, entering a forest, reaching a coastline)
- The player enters a significant building or location (a sect compound, a palace, a market district, a cave system)
- A major visual change occurs to a known location (battle damage, natural disaster, seasonal change, construction)
- The player explicitly asks for a visual update ("what does this place look like now?")

Do NOT trigger for:
- Minor movement within a known area (walking across a city you've already mapped)
- Interior scenes in unremarkable buildings (a generic inn room, a common shop)
- Unless the player asks

## How to Deliver

When triggering, say something like:
"[The scene has changed significantly. Here's a visual reference file you can use to generate an image.]"

Then produce a downloadable markdown file at /mnt/user-data/outputs/ with the scene description.

## File Structure

Every scene description file follows this format:

```markdown
# Scene: [Location Name]
# Type: [world-map / region-map / city-map / building / landscape / street-scene]
# Perspective: [overhead-map / bird's-eye / street-level / interior]
# Last Updated: [in-world date]

## What the character KNOWS (include in image)

### Geography and Terrain
[Describe all geographic features the character can see or knows about.
For a city: river position, hills, walls, districts, gates.
For a region: mountains, rivers, roads, forests, settlements.
For a world map: all known regions, terrain types, borders, seas.
Only what the character has seen, been told, or can reasonably infer.]

### Structures and Architecture
[Buildings, walls, fortifications, bridges, monuments.
Describe architectural style per the culture layer.
Materials: river-stone, volcanic rock, fired brick, timber, etc.
Condition: new, weathered, crumbling, damaged.]

### Atmosphere and Conditions
[Time of day. Season. Weather. Light quality.
Crowd density. Noise level. Smells if distinctive.
Any visible tension (guards on alert, empty market, smoke on horizon).]

### Notable Details
[Anything visually distinctive the character has noticed:
A specific banner on a wall. A construction project.
Damage from a recent event. An unusual ship in port.
A Qi beast territory marker. A sect compound's walls.]

### What the character does NOT know (exclude from image)
[Explicitly list what should be LEFT OUT because the character
hasn't learned it yet. This prevents the image generator from adding details
the player shouldn't see.
Example: "Character has not visited the northern district — leave
that area vague/unlabeled."
Example: "Character doesn't know about the underground tunnels —
do not show them."]

## Style Notes
[Art style guidance for the image generator:
- For world/region maps: "Fantasy cartographic style, hand-drawn feel,
  parchment or painted terrain, clear labels"
- For city maps: "Overhead illustrated city map, medieval/classical
  architecture, [culture]'s style from Layer 8"
- For street scenes: "Street-level view, [time of day], [season],
  [culture]'s architectural style, [atmosphere]"
- For buildings: "Interior/exterior view, [materials], [condition],
  [cultural style]"]

## Continuity Notes (for future updates)
[Track what has been shown before so updates are consistent:
- "Previous version showed the market district intact — this version
  should show fire damage on the eastern stalls"
- "Previous version did not include the sect compound — character
  has now seen it, add it to the northwestern quarter"
- "The river was shown at normal level — it's now flood season,
  show higher water and muddy banks"]
```

## Knowledge Filtering Rules

The scene description must ONLY include information the player character
has access to, per the knowledge visibility system:

- **Lived/visited locations**: Full detail. Everything the character has
  personally observed.
- **Corresponded locations**: Described based on what they've been told.
  May be inaccurate, outdated, or incomplete. Note this in the file
  ("described from merchant reports, may not reflect current state").
- **Heard-of locations**: Vague shapes, approximate positions, general
  character only. "There is said to be a large city to the north."
- **Unknown locations**: Not included at all. Blank space or fog.

For maps specifically:
- Areas the character has visited: detailed terrain, labeled cities,
  roads, features.
- Areas the character has heard about: approximate outline, name if
  known, vague terrain ("said to be mountainous").
- Unknown areas: unlabeled, featureless, or marked as "unknown."

## Cumulative Updates

Each file for a given location supersedes the previous version. The
Continuity Notes section tracks what changed and why, so the image generator
produces consistent images that evolve as the character learns more.

When the player revisits a location after significant time or events,
generate an updated file noting what has changed since the last version.

## File Naming Convention

Files are named by location and version:
- `scene-othara-world-map-v1.md` (first world map the character sees)
- `scene-ariveth-city-v1.md` (first visit to Ariveth)
- `scene-ariveth-city-v2.md` (updated after learning about new district)
- `scene-adhuran-pass-v1.md` (approaching the mountain pass)
- `scene-thurenmor-forest-v1.md` (entering the woodlands)

## Example: First World Map for a Delta Merchant Character

```markdown
# Scene: Known World of Othara
# Type: world-map
# Perspective: overhead-map
# Last Updated: Early Spring, 614M

## What the character KNOWS

### Geography and Terrain
The Ariven River dominates the known world: flowing southeast from
distant mountains to a massive fertile delta on the Eastern Sea.
The delta is flat, green, crisscrossed with river channels. Upstream,
the river narrows through rolling agricultural land.

To the east, a volcanic mountain range (the Daeshu Range) runs
north-south, visible as a dark wall from the delta. Two gaps exist:
the Southern Daeshu Gate (well-known trade route) and the Northern
Gate (known by reputation). Beyond the mountains: the Daeshu coast,
known from merchant accounts as a narrow, fertile strip with major
ports.

To the north: the Velkharan Range, a massive east-west mountain chain.
Known from trade reports: Adhuran Pass is the main route through.
Beyond: the steppe. Cold, vast, home to horse-riding nomads who
trade salt and horses for grain and iron.

To the west: the Thurenmor Woodlands (dark, dense, avoided). Beyond
that, vaguely: a dry plateau, a desert, oasis cities. Details fuzzy.

To the south: the Sea of Tennaru, known from maritime trade. A warm
inland sea. Major ports. Spice trade. The Strait of Mahaya somewhere
at its western end.

### What the character does NOT know
- Anything beyond the Velkharan Range in detail (steppe is "vast
  grassland with nomads" — no specific locations)
- The Lassaran Coast (has heard the name, nothing more)
- The Vedhara Peninsula's internal geography
- The Tessavai Archipelago's layout
- The Thurenmor interior
- Any Qi beast territories
- Any Spirit Stone deposit locations

## Style Notes
Fantasy cartographic style. Painted terrain, clear labels for known
areas. Unknown regions fade to parchment/blank with "here be dragons"
aesthetic. The delta should be the most detailed area. Distant regions
increasingly vague. Hand-drawn feel, warm colors.

## Continuity Notes
First version. Starting point for all future updates.
```
