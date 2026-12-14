# Cross-Layer Consistency Checks

Run these checks after all 13 layers are generated. For each check, compare the relevant layers
and flag any contradictions. Present issues to the user grouped by severity.

## Critical (must fix before completion)

### Population vs Military
- No entity's standing army should exceed 3% of its population (pre-industrial) or 5% (industrial+)
- Wartime mobilization caps at ~10-15% for short campaigns, and only with severe economic damage
- Armies need supply lines. Trace food and material sources for every major force
- Mercenary companies need a plausible source of recruits and funding

### Population vs Cities
- City populations must sum to less than total population (account for rural inhabitants)
- Pre-industrial urbanization is typically 5-15%. Higher than 20% needs justification
- Capital cities shouldn't exceed ~10% of national population without good reason

### Resources vs Economy
- Every major export must trace to a resource from Layer 2
- Every major import must correspond to a domestic scarcity
- Trade routes must follow viable geographic paths (rivers, passes, sea lanes from Layer 1)
- Blockading a trade route should have consequences consistent with the dependency map

### Resources vs Military
- Iron/steel weapons require iron deposits or iron imports
- Naval powers need timber and port access
- Siege equipment needs engineering knowledge (Layer 9) and materials
- Cavalry requires horse-breeding regions or horse imports

### Geography vs Trade
- Trade routes must not cross impassable terrain without explanation
- Sea lanes must account for prevailing winds and currents
- River trade only works on navigable rivers (specified in Layer 1)
- Mountain passes should align with actual trade flow descriptions

### Technology vs Everything
- Military equipment must be consistent with tech level
- Agricultural productivity caps population density
- Communication speed constrains political cohesion (large empires with no fast communication
  struggle to stay united)
- Medical knowledge affects life expectancy and army attrition rates

## Important (should fix, may affect roleplay quality)

### Government vs Economy
- Tax collection requires bureaucratic infrastructure
- Centralized states need communication and transport networks
- Feudal systems imply land-based wealth; check that economic descriptions match
- Republican/democratic systems need a literate or at least politically engaged class

### Culture vs Politics
- Religious tensions should appear in political relationships
- Cultural minorities within nations should have political implications
- Education systems should match the literacy and innovation levels described
- Festivals and customs should reflect the economic and geographic reality (harvest festivals
  in agricultural regions, sea festivals in coastal areas)

### History vs Present
- Every current political rivalry should have historical roots
- Border locations should reflect historical events (conquests, treaties)
- Ruins, monuments, and holy sites should connect to timeline events
- Resentments from Layer 11 should trace to specific historical causes

### NPC vs Context
- NPC positions should match the government structures described
- NPC ages should be consistent with historical events they participated in
- NPC resources and power should be plausible given their position
- NPC alliances should make sense given faction relationships

## Nice to Have (polish)

### Language vs Geography
- Related peoples should have related languages
- Trade lingua francas should follow major trade routes
- Isolated regions should have more linguistic divergence
- Conquered peoples might speak the conqueror's language officially but their own privately

### Climate vs Culture
- Clothing, architecture, and food should match the climate
- Seasonal activities should align with the climate calendar
- Religious festivals often track agricultural or astronomical cycles

### Naming Conventions
- Names within a culture should share phonetic patterns
- Place names should reflect the culture that named them (or a previous culture if renamed)
- Borrowed words or place names should trace to historical contact between cultures

## Knowledge System Consistency (run after knowledge map generation)

### Knowledge Map vs World Data
- For every "precise" access rule in the knowledge map, verify the world data actually
  contains information at that granularity. If the map promises city-level commodity prices
  but the economy layer only has regional data, either expand the economy layer or reduce
  the knowledge map's promise.
- For every "vague" access rule, verify there's enough data to generate a meaningful
  impression. "Vague knowledge of foreign military" requires that the military layer has
  enough detail to produce a qualitative summary.
- For every "wrong_knowledge" entry, verify the correct version exists in the world data so
  Claude (as GM) knows the truth behind the misconception.

### Reactive Profiles vs World State
- Every entity's resource constraints in its reactive profile should match the resource
  distribution in Layer 2 and trade data in Layer 6
- Every entity's internal pressures should be grounded in specific data from other layers
  (a "succession dispute" pressure should connect to actual NPCs in Layer 12)
- Breaking points should reference measurable conditions that the roleplay skill can track
- Relationship dispositions should be consistent with diplomatic data in Layer 4-5 and
  tension data in Layer 11

### Character Creation vs Knowledge Map
- For every social class and profession available in character creation, verify the knowledge
  map defines what they'd know. If "palace scribe" is a valid background but the knowledge
  map has no rules for scribal knowledge, the roleplay skill can't build a knowledge profile.
- For every starting city available, verify enough local detail exists in the world data to
  populate the character's "lived" knowledge (local geography, local economy, local NPCs,
  local tensions).

## How to Present Issues

Group findings by severity. For each issue:
1. State the contradiction clearly
2. Reference which layers conflict
3. Propose 2-3 solutions ranging from minor tweak to significant revision
4. Let the user choose or suggest their own fix
5. After fixing, trace ripple effects to other layers and update as needed
