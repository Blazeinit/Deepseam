# Generation Layers Reference

Detailed instructions for each of the 13 world generation layers. Each section defines what to
generate, the minimum required fields, and guidance on achieving real depth.

## Historical Sandbox Mode Overrides

When the world mode is **Historical Sandbox**, every layer below shifts from invention to
reconstruction. The following principles apply globally:

**Research first, write second.** Before generating each layer, use web search to verify key
facts about the historical period and region. Don't rely on training knowledge alone for dates,
names, territorial boundaries, or specific events. Cross-reference when possible.

**Label certainty levels.** For each major claim in a layer, internally track whether it's:
- **Attested**: directly supported by primary sources or strong scholarly consensus
- **Inferred**: reasonable reconstruction from available evidence, widely accepted
- **Speculative**: plausible but debated, or filling gaps where the record is silent
Attested and inferred facts go into the main layer data. Speculative elements go into the
Secrets layer (Layer 13) where the GM can reveal or withhold them.

**Use real names, real places, real peoples.** Don't rename historical civilizations or move
real geography. The player is stepping into the actual world and should recognize it.
Fictionalization is for the fictional and hybrid modes only.

**Dual-track every entity.** Every nation, city-state, and significant NPC gets both a
historical baseline (what they actually did) and a reactive profile (how they'd respond to
disruption). See the SKILL.md Historical Sandbox Mode section for the reactive profile schema.

**Anchor date discipline.** Everything is described as it stands at the anchor date, not as a
general overview of the period. Describe who rules each entity *at that specific date*, not a
summary of the entire era. Historical context and backstory go in the timeline (Layer 10),
not in the current-state layers.

**Fill gaps plausibly.** When the historical record is silent, fill the gap with the most
plausible reconstruction based on the era, region, and available evidence. Flag it internally
as speculative. The goal is to stay as close to reality as possible where information exists,
and to be credibly ahistorical only where it doesn't.

**Per-layer historical guidance** is included below in each layer section as
"**Historical sandbox:**" blocks. These are methodological instructions for how to research
and reconstruct that layer. They are NOT tied to any specific period or civilization, so they
apply whether the user chooses ancient, medieval, or modern settings.

---

## Layer 1: Physical World

The foundation everything else rests on. Geography constrains everything: where civilizations
form, how they expand, what they trade, who they fight.

**Before generating this layer in fictional mode**, read `references/worldbuilding-fundamentals.md`.
It covers the geological, hydrological, and climatological principles that make a world feel
physically real: tectonic logic for mountain placement, how rivers actually work, climate zone
placement by latitude, rain shadow effects, population distribution logic, and coastline/harbor
formation. Every geographic feature you place must be consistent with these principles. A world
that violates them will feel wrong even if nobody can articulate why.

**Generate:**
- Continental layout with named landmasses, oceans, major seas, straits, and archipelagos
- Mountain ranges with named peaks, passes (strategically important), and altitude ranges
- River systems: sources, tributaries, deltas, and which settlements sit on them
- Climate zones with seasonal variation (monsoons, dry seasons, harsh winters)
- Biomes: forests (type matters — temperate vs tropical vs boreal), deserts, steppes, tundra,
  swamps, volcanic regions
- Natural hazards: earthquake zones, volcanic activity, flood plains, hurricane paths
- Notable geographic features: natural harbors, chokepoints, impassable terrain, underground
  cave systems, unusual formations
- Seasonal weather patterns per region: monsoon timing, storm seasons, harsh winter duration,
  dry seasons, prevailing wind shifts, and their impact on travel, agriculture, and naval
  operations
- Baseline fauna: domesticated animals per culture/region (horses, oxen, camels, dogs,
  falcons, etc.), apex predators per biome, and (for supernatural worlds) Qi beast or magical
  creature ecology overview (territory ranges, power tiers, density). Also any notable or
  unique fauna that define the world's feel

**Depth standard:** A reader should be able to sketch a rough map from your description. Every
named geographic feature should connect to at least one strategic, economic, or cultural
implication. "The Ashveil Mountains" isn't enough — specify that they run 400 leagues north-south,
their western slopes catch rainfall creating fertile foothills while the eastern side is arid, and
the three major passes (name them) control all overland trade between the western kingdoms and the
eastern steppes.

**Decision points for the user:**
- Overall continental configuration and scale
- Climate severity (how much does weather constrain civilization?)
- Any "exotic" geography (floating islands, underground seas, magical terrain)

**Historical sandbox:** Geography is already known. Use web search to verify specifics for
the chosen region and period: key harbors, mountain passes, river navigability, and climate
conditions at the anchor date (which can differ from modern conditions, especially for arid
regions and areas affected by deforestation or shifting coastlines). Focus your depth on
**strategic geography**: which straits control trade, which river valleys are the
breadbaskets, which mountain ranges form natural borders, which coastal approaches are safe
for the era's vessels. Include regions beyond the inhabitants' mapped knowledge as "the
unknown" in the world data, since the player's knowledge should match what was known at the
time. Also research climate events relevant to the anchor date (droughts, volcanic events,
sea level changes) as these shape everything from agriculture to migration.

**Storage format:**
```json
{
  "continents": [
    {
      "name": "",
      "area_description": "",
      "climate_zones": [],
      "mountain_ranges": [
        {
          "name": "",
          "description": "",
          "length": "",
          "key_passes": [{"name": "", "strategic_value": ""}],
          "resources": []
        }
      ],
      "rivers": [
        {
          "name": "",
          "source": "",
          "mouth": "",
          "length": "",
          "tributaries": [],
          "settlements_on_river": [],
          "navigable": true,
          "economic_importance": ""
        }
      ],
      "biomes": [],
      "natural_hazards": [],
      "notable_features": []
    }
  ],
  "oceans_and_seas": [],
  "strategic_chokepoints": [],
  "climate_overview": "",
  "seasonal_patterns": [
    {
      "region": "",
      "seasons": [
        {
          "name": "",
          "months": "",
          "weather": "",
          "travel_impact": "",
          "agricultural_impact": "",
          "naval_impact": ""
        }
      ]
    }
  ],
  "fauna": {
    "domesticated": [{ "species": "", "regions": [], "uses": "", "cultural_importance": "" }],
    "apex_predators": [{ "species": "", "biome": "", "threat_level": "", "behavior": "" }],
    "supernatural_creatures": [{ "species": "", "territory": "", "power_tier": "", "ecology": "" }],
    "notable_fauna": [{ "species": "", "description": "", "region": "" }]
  }
}
```

---

## Layer 2: Natural Resources

Resources are the engine of everything. Wars start over them. Trade routes exist because of them.
Civilizations rise and fall based on access to them.

**Generate:**
- Mineral deposits: iron, copper, tin, gold, silver, gems, salt, coal, and any setting-specific
  materials (mithril, spice, crystals, etc.)
- Agricultural zones: grain belts, vineyard regions, pastoral lands, fisheries
- Timber resources: shipbuilding wood, construction timber, rare woods
- Water: freshwater access, oasis locations, aquifers, water scarcity zones
- Rare or strategic materials: anything that gives its controller outsized leverage
- Resource dependencies: which regions MUST trade to survive? Who has monopolies?
- Depletion and sustainability: any resources running low? Any ecological pressures?

**Depth standard:** For each major resource, trace the chain: where is it found → who controls
the source → how is it extracted → where does it go → who profits → who depends on it → what
happens if supply is cut off. This chain is the backbone of geopolitics.

**Decision points for the user:**
- Resource scarcity level (abundant world vs resource-starved world)
- Any unique/fantastical resources and their role
- Key resource monopolies or dependencies

**Historical sandbox:** Research the strategic resources of the chosen period and region.
Every era has its defining materials (bronze age: copper and tin; iron age: iron ore;
industrial: coal and oil). Identify which resources were critical, where they were sourced,
who controlled the supply chains, and what happened when supply was disrupted. Use web search
to verify major production centers, trade routes for raw materials, and any resource
dependencies between civilizations. Map not just where resources existed but who *controlled
access* at the anchor date. Also research prestige goods and luxury materials that drove
long-distance trade. The resource dependency web is often what holds an entire era's political
system together, and its fragility is what causes collapses.

**Storage format:**
```json
{
  "mineral_deposits": [
    {
      "resource": "",
      "locations": [{"region": "", "controller": "", "abundance": "", "extraction_method": ""}],
      "strategic_value": "",
      "dependencies": [],
      "supply_chain": ""
    }
  ],
  "agricultural_zones": [],
  "timber_resources": [],
  "water_sources": [],
  "rare_materials": [],
  "critical_dependencies": [
    {
      "dependent_entity": "",
      "resource_needed": "",
      "supplier": "",
      "vulnerability": ""
    }
  ],
  "depletion_risks": []
}
```

---

## Layer 3: Peoples & Species

Who lives here, where they came from, and how they see themselves and others.

**Generate:**
- All sapient species/races (if applicable) with physical traits, lifespans, innate abilities
- Ethnic groups and subcultures within species
- Population estimates by region (doesn't need to be exact, but proportional relationships matter)
- Migration history: who came from where, displacement events, diasporas
- Demographics: age distributions, urbanization rates, literacy, life expectancy
- Inter-group relations: alliances, prejudices, assimilation patterns, segregation
- Languages: language families, lingua francas, dead languages, script systems

**Depth standard:** Every people should have a distinct identity that isn't just "the warrior
race" or "the wise elves." What do they eat? How do they build? What jokes do they tell? What
are they afraid of? What do they get wrong about other peoples?

**Decision points for the user:**
- Number and nature of species (all-human is fine, multi-species also fine)
- Degree of cultural friction between groups
- Any recent demographic upheavals (plague, migration wave, conquest)

**Historical sandbox:** All human (unless the user specifies otherwise), but with significant
ethnic, linguistic, and cultural diversity. Research the major civilizational groups present
in the region at the anchor date, as well as less-documented peoples (migrants, raiders,
nomadic groups, peripheral populations). For groups whose ethnic composition is debated by
historians, note the leading theories and commit to specific identities for the world data,
flagging the choice as speculative (this becomes Layer 13 material). Include population
estimates where scholarship provides them, and flag uncertainty. Migration patterns at the
anchor date are essential: research who is moving where and why, as migrations drive many
of the tensions in the world.

---

## Layer 4: Political Entities

The map of power. Who rules what, and how stable is it?

**Generate:**
- Every nation, city-state, tribal confederation, or autonomous region
- For each: name, territory (reference geography from Layer 1), capital, major cities
- Border disputes and contested territories
- Vassal/suzerain relationships, tributary states, protectorates
- Recent territorial changes (conquests, cessions, secessions in last 50 years)
- Unaligned or ungoverned regions (lawless frontiers, no-man's-lands, free cities)
- Colonial possessions or overseas territories if applicable

**Depth standard:** Each political entity needs enough substance that you could write its
Wikipedia article. Not just "the Kingdom of X exists" but its approximate size, population,
how it came to be, what holds it together, and what threatens to pull it apart.

For major entities (the 3-6 most important), go substantially deeper: internal factions, regional
identities within the nation, the relationship between the capital and the provinces, and at
least one simmering internal tension.

**Decision points for the user:**
- Number of major powers and balance of power
- Political fragmentation level (few empires vs many small states)
- Any entities on the verge of collapse or expansion

**Historical sandbox:** Research the political landscape at the anchor date using web search.
Identify: which entities existed, their approximate territories, their capitals, who were the
"great powers" vs regional players vs vassal states. Use diplomatic archives and correspondence
if available for the period (search for them). For each entity, specify its territory *as of
the anchor date*, not its maximum historical extent. Include entities that are about to
disappear alongside those that will survive or emerge, since at the anchor date their fates
haven't been sealed yet. Vassal relationships and tributary systems need to be mapped from
the actual diplomatic record, not assumed.

---

## Layer 5: Government & Law

How power actually operates, not just who holds the throne.

**Generate:**
- Government type for each entity (monarchy, republic, theocracy, oligarchy, tribal council, etc.)
  with specifics — not just "monarchy" but "elective monarchy where the seven Elector Dukes vote"
- Succession rules: primogeniture, elective, meritocratic, divine selection, combat
- Legal systems: codified law vs common law vs religious law, courts, punishment
- Bureaucracy: how are taxes collected, roads maintained, disputes resolved?
- Power structures: who actually runs things? Is the king a figurehead? Do guilds hold real power?
  Is there a shadow government?
- Rights and restrictions: who can own land, vote, hold office, practice religion freely?
- Corruption: how prevalent, how tolerated, who benefits from it?

**Depth standard:** Describe at least one specific law or legal precedent for each major entity
that reveals something about their character. The law that says "any citizen may challenge a noble
to trial by combat if accused of a capital crime" tells you more about a society than pages of
abstract description.

**Decision points for the user:**
- Dominant governance philosophies in the world
- Rule of law: strong institutions vs might-makes-right
- Any radical or experimental government forms

**Historical sandbox:** Governance varies enormously even within a single period and region.
Research the specific government structure of each major entity at the anchor date: how
centralized was power, what role did assemblies or councils play, how did succession work,
what legal codes or traditions governed daily life. Use web search to find surviving legal
texts, administrative records, or scholarly reconstructions for each civilization. Don't
assume "ancient = monarchy." Many historical periods feature oligarchies, council-based
governance, theocracies, or systems that don't map neatly to modern categories. Where
specific laws or legal cases are documented, include them as they reveal more about a
society than abstract descriptions ever can.

---

## Layer 6: Economy & Trade

Money, goods, and the invisible threads that bind the world together.

**Generate:**
- Currencies: what they're made of, exchange rates, who mints them, counterfeiting problems
- Major trade routes: overland caravans, sea lanes, river trade, with specific waypoints
- For each major entity: top 3 exports and top 3 imports
- Trade agreements, tariffs, embargoes, blockades
- Economic classes: who's rich, who's poor, what's the wealth gap
- Guilds, merchant houses, trading companies with real power
- Banking and credit: do they exist? Who controls them?
- Taxation: what's taxed, rates, collection methods, evasion
- Black markets and smuggling: what's forbidden that people want?
- Economic vulnerabilities: single-resource economies, trade route dependencies, debt crises
- Labor anchor: per major region, the daily wage of a common laborer in local currency. This
  is the pricing foundation the roleplay skill uses to ground all economic interactions. All
  other prices (meals, lodging, weapons, ships, bribes) derive from this anchor as ratios.

**Depth standard:** You should be able to trace a trade good from production to consumption. "The
iron mines of Valdrek produce roughly 60% of the continent's pig iron. It travels down the Keld
River to Port Ashen, where Merchant House Brennik controls the warehouses and takes a 12% cut.
From there, most goes west to the Thalassian forges, but since the tariff hike two years ago,
an increasing share is being smuggled through the Free City of Lorn to avoid the 20% duty..."

**Decision points for the user:**
- Economic development level and inequality
- Free trade vs protectionism as the norm
- Any economic crises in progress

**Historical sandbox:** Research the economic systems of the chosen period thoroughly. Key
questions to answer via web search: Was the economy primarily palatial/state-controlled,
merchant-driven, or mixed? What served as currency or medium of exchange (weighed metals,
commodity money, early coinage, barter, gift-exchange)? What were the major trade routes
and what archaeological evidence supports them (shipwrecks, trade goods found outside their
origin, archive records)? Search for surviving economic archives, merchant correspondence,
or trade inventories from the period. Map real trade routes with their actual waypoints.
Include the diplomatic gift-exchange systems between rulers if applicable, as these blur the
line between economics and politics. Most critically: identify the economic fragilities at
the anchor date, since these often drive the tensions the player will encounter.

**Storage format (key addition):**
```json
{
  "labor_anchors": [
    {
      "region": "",
      "currency": "",
      "daily_common_wage": "",
      "purchasing_power_notes": ""
    }
  ]
}
```

---

## Layer 7: Military & Warfare

How violence is organized and applied. This layer must connect tightly to resources (Layer 2),
economy (Layer 6), and technology (Layer 9).

**Generate:**
- For each major entity: army size, composition (infantry types, cavalry, ranged, siege, special
  units), recruitment method (conscription, professional, mercenary, feudal levy)
- Military doctrine: aggressive expansion, defensive turtle, guerrilla, naval dominance, etc.
- Fortifications: major castles, city walls, border forts, naval bases
- Naval forces: fleet sizes, ship types, control of sea lanes
- Recent wars: last 2-3 conflicts with causes, outcomes, and lingering resentments
- Arms industry: who makes weapons, who sells them, any arms embargoes
- Mercenary companies or irregular forces of note
- Military weaknesses: overextension, morale problems, supply chain issues, outdated equipment

**Depth standard:** Army sizes must be proportional to population and economy. A kingdom of 2
million cannot field 500,000 soldiers. Use roughly 1-3% of population for standing armies in
pre-industrial settings, with surge capacity via levies. Explain how each military is funded and
fed.

**Decision points for the user:**
- Overall militarization level of the world
- Any dominant military power or arms race
- Warfare conventions (rules of war, treatment of prisoners, forbidden weapons)

**Historical sandbox:** Research the military systems of each major entity at the anchor date.
What unit types existed (and what were they actually called)? What was the dominant battlefield
doctrine? What were the key military technologies? Use web search to find scholarly sources
on force compositions, recruitment methods (professional armies, conscription, feudal levies,
mercenaries), and logistical systems. Reconstruct the military balance of power at the anchor
date: who has the largest forces, who is overextended, who is innovating. Research specific
recent battles or campaigns that shaped the current balance. For naval powers, investigate
ship types, fleet sizes (if estimated by scholars), and maritime warfare tactics of the era.
Fortification technology matters: research what defenses existed and how effective they were
against the era's siege capabilities. For any invading or raiding forces, their military
effectiveness needs to be reflected in their reactive profiles.

---

## Layer 8: Culture & Religion

What people believe, celebrate, create, and fight over beyond material concerns.

**Generate:**
- Major religions: beliefs, deity/deities, clergy structure, holy sites, religious law, schisms
- Minor cults, heresies, or suppressed beliefs
- Festivals and holidays: at least 2-3 per major culture with actual descriptions
- Art and architecture: dominant styles, famous works, what's valued aesthetically
- Social norms: hospitality customs, marriage practices, coming-of-age rituals, funeral rites
- Taboos: what's absolutely forbidden and why
- Education: who gets it, what's taught, literacy rates, centers of learning
- Social stratification: castes, classes, mobility between them
- Gender roles: vary by culture, avoid monolithic treatment
- Cultural friction: where do cultures clash? Missionary activity? Cultural imperialism?
- Cultural voice (per major civilization): the roleplay skill needs these to write distinct
  NPC dialogue. Generate for each major civilization:
  - 3-5 proverbs or common sayings
  - Metaphor sources: what does this culture compare things to? (a seafaring people thinks
    in tides and storms; a steppe culture thinks in herds and migrations)
  - Conversational rituals: how do people greet each other, close a deal, express
    disagreement politely?
  - Formality gradient: flat (everyone talks the same) vs steep (many levels of address)
  - Verbal taboos: what isn't said? (don't mention the dead by name, never discuss money
    openly, never ask an elder a direct question)

**Depth standard:** Each major culture should feel like you could live in it and know what to
expect on a Tuesday morning. Not just "they worship the sun" but the morning prayer, the way
the temple bells sound, the penalty for blasphemy, and the theological debate currently
splitting the clergy.

**Cultural voice storage format (include within each civilization entry):**
```json
{
  "civilizations": [{
    "name": "",
    "voice": {
      "proverbs": ["Even the slowest water finds the valley eventually"],
      "metaphor_sources": "stone, weight, patience (mountain culture)",
      "conversational_rituals": {
        "greeting": "Touch forehead, then gesture outward. Silence until the elder speaks first.",
        "deal_closing": "Share salt. A deal closed without salt can be reopened.",
        "disagreement": "Indirect. State the opposing position as a hypothetical: 'Some might say...'"
      },
      "formality_gradient": "steep: four levels of address based on age and clan rank",
      "verbal_taboos": ["Never name someone who died in the last year", "Money amounts are always approximate in public"]
    }
  }]
}
```

**Historical sandbox:** Research the religious systems, cultural practices, and social
structures of each major civilization at the anchor date. Key areas to investigate: dominant
religious beliefs and pantheons, clergy structures and temple institutions, major festivals
and ritual calendars, writing systems and literacy levels, artistic traditions, and social
stratification. Cultural exchange between civilizations is often intense in interconnected
periods: gods are borrowed, syncretized, and reinterpreted across borders. Research the
actual mechanisms of cultural contact (trade, diplomacy, marriage alliances, conquest).
Social structures differ more than people assume across contemporary civilizations: don't
apply one culture's norms to another. Where primary sources survive (religious texts,
administrative records, art), use them to reconstruct the lived experience of the culture
rather than relying on generalizations.

---

## Layer 9: Technology & Supernatural

What's possible in this world, and what limits it.

**Before generating this layer**, if the world has ANY system beyond baseline human capability
(magic, qi, psionics, divine intervention, advanced technology, or anything else), read
`references/supernatural-systems.md`. It provides the complete design framework: source and
nature, access and distribution, mechanics and costs, progression and mastery, social
integration, and a mandatory ripple-effects checklist that traces the system's impact through
every other layer. Every question in that framework must be answered before this layer is
complete. A supernatural system that isn't fully designed will create inconsistencies that
cascade through military, economy, politics, and social structure.

**Generate:**
- Technology level: specific advances (not just "medieval" but "they have blast furnaces but not
  printing presses, water mills but not windmills")
- Innovation centers: where does new technology come from? Universities, guilds, state programs?
- Technology gaps between regions and why
- If any extraordinary system exists (magic, qi, psionics, divine, tech-based, or hybrid):
  - Complete the full design questionnaire from `supernatural-systems.md`
  - Source, access, mechanics, costs, progression, ceiling, social role
  - Hard limits (what it CANNOT do — this is more important than what it can do)
  - Ripple effects traced through military, economy, politics, society, and knowledge
  - Integration with the skill system (see roleplay skill's `skill-system.md` for scales)
  - Updated hard constraints for the world (what replaces "can't fight an army alone"?)
- If no extraordinary system: what fills that narrative space? Religion, superstition,
  proto-science, philosophy, nothing?

**Depth standard:** For magic systems, the limits are more important than the powers. "Mages can
do anything" is a dead world. "Mages can manipulate heat but not create it, drawing thermal
energy from their surroundings, which is why ice-scarred wastelands surround the great mage
academies" — that's a world that breathes.

**Historical sandbox:** No magic in historical mode (unless the user explicitly adds it for a
hybrid world). Research the actual technology available to each civilization at the anchor
date: metallurgy, engineering, agriculture, navigation, medicine, writing, astronomy. Pay
attention to technology *gaps* between civilizations and the reasons behind them (resource
access, knowledge transfer, institutional support). Track emerging technologies that haven't
yet reached their full potential or distribution. In a no-magic historical world, religion
fills the supernatural narrative space: oracles, divination, temple prophecy, dream
interpretation, and ritual magic are how people in historical settings interact with the
unknown. These systems were real and politically powerful. Research the specific divinatory
and religious practices of each civilization as they directly affect decision-making by
rulers and generals.

---

## Layer 10: Historical Timeline

How the world got to where it is now.

**Generate:**
- Major eras (at least 3-5) with names, date ranges, and defining characteristics
- Key events per era: wars, treaties, discoveries, disasters, golden ages, dark ages
- Founding myths: how do different peoples explain the world's origin?
- Historical figures who shaped the world (some may still be remembered, others forgotten)
- Cause-and-effect chains: each major event should connect to later consequences
- Historical mysteries or disputed events (fuel for storytelling)
- How well-known is this history? What's been lost, distorted, or propagandized?

**Depth standard:** The timeline should make the present feel inevitable. A reader should finish
and think "of course these two nations hate each other, look at what happened 200 years ago."
At least 2-3 historical events should have direct, visible consequences in the current world.

**Historical sandbox:** This layer is heavily research-driven. Use web search to reconstruct
the major eras and events leading to the anchor date using real chronology. Verify dates,
sequences, and cause-effect relationships. For events within living memory of the anchor
date (roughly 1-2 generations back), present them as living memory: an old soldier who
fought in a famous battle, a merchant who remembers when a trade route was busier. For
ancient history (centuries before the anchor), present it as myth, institutional memory, or
scribal tradition. The timeline's purpose is to explain why every entity is where it is at
the anchor date and to provide the historical baseline track for each civilization's future
trajectory. Where chronological debates exist among scholars, pick the most widely accepted
dating and note alternatives in Layer 13.

### Calendar System (Fictional and Hybrid modes)

Historical sandbox worlds use real-world dating (BCE/CE or the era's own system). Fictional
and hybrid worlds need a calendar. Generate one during Layer 10 that feels organic to the
world.

**A calendar must define:**
- **Year length**: how many days in a year (tied to the planet's orbit if grounded, or
  arbitrary if fantastical). Most Earth-like worlds use ~360-365 days.
- **Months/seasons**: how the year is divided. Tied to agricultural cycles, religious
  observances, or astronomical events. Name each month/season in the dominant culture's
  language. Different cultures may have different calendars (just as in the real world).
- **Day length**: usually 24 hours equivalent unless the setting justifies otherwise.
- **Year numbering**: counted from what event? A dynasty's founding, a religious revelation,
  a catastrophe, the creation of the world? Different cultures may count from different
  starting points (e.g., "Year 847 of the Founding" in one culture, "Year 312 of the
  Prophet's Ascent" in another, referring to the same year).
- **The current date**: what year, month, and day does the world start at?

**Calendar affects gameplay:**
- Seasons affect travel (winter closes mountain passes, monsoons flood rivers), agriculture
  (harvest timing), military campaigns (armies don't march in winter), and trade (seasonal
  goods, storm seasons at sea).
- Religious and cultural festivals fall on specific calendar dates. These are social events
  the player can attend, exploit, or disrupt.
- Contracts, debts, and appointments reference calendar dates. "Payment due at the autumn
  equinox." "The assembly meets on the first day of each new moon."
- The roleplay skill tracks in-world time using this calendar. The `game-state` stores the
  current date, and time advances are expressed in these units.

**Store the calendar in the world meta:**
```json
{
  "calendar": {
    "yearLength": 365,
    "months": [
      { "name": "Seedfall", "days": 30, "season": "spring", "notes": "Planting season" },
      { "name": "Brightmoon", "days": 31, "season": "spring" }
    ],
    "yearEpochs": {
      "dominant": { "name": "Year of the Founding", "year0Event": "Founding of the First City", "currentYear": 847 },
      "alternative": { "name": "Prophet's Count", "year0Event": "The Prophet's Ascent", "currentYear": 312 }
    },
    "currentDate": { "year": 847, "month": "Seedfall", "day": 14 },
    "weekLength": 7,
    "weekDayNames": ["Stonesday", "Waterday", "Windday", "Firesday", "Earthday", "Lightday", "Restday"]
  }
}
```

Don't over-engineer this. A simple, usable calendar that grounds the world in time is better
than an astronomically precise one that nobody can remember. If in doubt, use something close
to a 12-month, 30-day system and give the months evocative names.

---

## Layer 11: Current Tensions

The pressure cooker. This is what makes the world feel alive and gives the roleplay something
to happen inside.

**Generate:**
- Active military conflicts or border skirmishes
- Diplomatic crises or failed negotiations
- Economic pressures (trade wars, resource shortages, debt crises, famine threats)
- Succession disputes or power vacuums
- Social unrest (class tensions, religious persecution, minority oppression)
- Environmental threats (drought, plague, magical corruption, deforestation)
- External threats (invasion from outside the known world, returning ancient evil, cosmic event)
- Ticking clocks: things that will get worse if nobody acts

**Depth standard:** Each tension should have at least two sides with understandable motivations.
No cartoon villainy. The faction blockading a trade route is doing it because their fisheries
collapsed and they need leverage to negotiate grain imports. Build tensions that create genuine
dilemmas, not simple good-vs-evil choices.

**Historical sandbox:** At any given anchor date, the tensions are real and either documented
or inferable from archaeological and textual evidence. Research them with web search. Present
each tension from the perspective of people living through it, not with hindsight: a king
doesn't know his city will fall next year; he knows enemy ships have been sighted and his
allies haven't responded to his letters. That immediacy is what makes the historical sandbox
compelling. For each tension, build: (a) a historical baseline of what actually happened if
uninterrupted, and (b) a ticking clock indicating how long before it resolves or escalates
on its own. Identify both the tensions that contemporaries were aware of and the structural
pressures they couldn't see (economic fragility, climate shift, demographic change) since
these invisible tensions often matter more.

---

## Layer 12: Key NPCs & Power Players

The faces of the world. These are the people the player might meet, serve, oppose, or become.

**Generate for each major NPC (minimum 15-20 across the world):**
- Name, title, age, appearance
- Personality: strengths, flaws, mannerisms, what they want vs what they need
- Position and real power (these may differ)
- Key relationships: allies, enemies, lovers, rivals
- Current agenda: what are they actively trying to do?
- Secrets: at least one thing they're hiding
- How they treat people below them (reveals character better than anything)
- A memorable quote or habit that makes them stick in the player's mind
- Speech patterns: vocabulary range, verbal habits, emotional default, and how their
  culture of origin colors their speech (the roleplay skill uses this to write distinct
  dialogue for each NPC)

**Depth standard:** You should be able to improvise a 30-minute conversation as any of these
characters. They need enough interiority that their reactions to unexpected events feel natural,
not scripted. Include some NPCs who aren't powerful — a tavern keeper who knows everyone's
business, a courier who carries messages between factions, a retired soldier with opinions.

**Historical sandbox:** Use real historical figures as the major NPCs. Research each ruler,
general, and significant political figure who was active at the anchor date using web search.
For well-documented figures, build their personality from their documented actions, decisions,
and correspondence. For less-documented figures (we may only know a name and title), flesh
them out plausibly based on their position, culture, and the pressures they faced, flagging
invented personality details as speculative. Crucially, every historical NPC gets the
dual-track treatment: their historical baseline (what they actually did next) and a reactive
profile (how they'd respond to disruption based on their documented temperament and
priorities). Also create non-historical NPCs for the player to interact with at ground level
(merchants, soldiers, scribes, sailors) since the historical record focuses on elites but
the player needs a populated world.

---

## Layer 13: Secrets & Hidden Layers

This layer is the GM's toolkit. It is NEVER shown to the player. It exists so that during
roleplay, Claude can reveal information organically, create genuine surprises, and make the world
feel deeper than what's on the surface.

**Generate:**
- Hidden factions or secret societies with agendas
- True motives of key NPCs that differ from their public positions
- Conspiracies in progress (assassinations, coups, betrayals being planned)
- Buried history: events that were covered up or misremembered
- Hidden resources or locations unknown to most inhabitants
- Prophecies, curses, or supernatural elements lurking beneath the surface
- Traitors, double agents, or sleeper assets within factions
- Time bombs: things that will explode into the open eventually

**Depth standard:** Each secret should have a "discovery path" — a plausible way the player could
uncover it through investigation, relationships, or being in the right place at the right time.
Secrets that can never be discovered are wasted content.

**Critical rule:** During roleplay, this layer is completely hidden. The player sees
a world that looks complete, but the GM knows there are layers underneath. This asymmetry is what
makes roleplay compelling.

**Historical sandbox:** This layer becomes the most powerful tool in historical mode. It
contains three categories of secrets:

*Historiographic resolutions.* Things scholars debate that the GM commits to as "truth" in
this world. Research the major unresolved questions about the period using web search: the
identity of mysterious groups, causes of unexplained collapses, motivations behind puzzling
decisions. Pick answers. These become secrets the player can discover through investigation.

*Lost knowledge.* Things that existed but the historical record doesn't preserve: the
contents of burned archives, the terms of secret treaties, what happened to rulers who
disappeared from the record. Reconstruct these plausibly from context and flag them as
speculative.

*Hidden connections.* Relationships between events that historians suspect but can't prove.
Patterns of coordination behind seemingly independent actions. These become the conspiracy
layer that rewards a curious player.

Each secret needs a discovery path: how could the player plausibly uncover this through
gameplay (finding a document, overhearing a conversation, earning someone's trust, being in
the right place at the right time)?

---

## Shared Schemas

These schemas are used across multiple layers. Include them in the stored JSON wherever the
relevant entity type appears.

### Reactive Profile Schema

Every political entity (Layer 4), major organization (guilds, religious orders, merchant
houses), and significant NPC (Layer 12) gets a reactive profile. In historical sandbox mode,
this accompanies the historical baseline. In fictional mode, it stands alone.

```json
{
  "entity_id": "",
  "entity_name": "",
  "reactive_profile": {
    "strategic_priorities": [
      { "priority": "survival", "rank": 1, "notes": "Famine threatening, this overrides all" },
      { "priority": "trade_dominance", "rank": 2, "notes": "Control of sea lanes is core identity" },
      { "priority": "territorial_expansion", "rank": 3, "notes": "Opportunistic, not ideological" }
    ],
    "resource_constraints": {
      "abundant": ["copper", "timber"],
      "sufficient": ["grain"],
      "scarce": ["tin", "iron"],
      "desperate": ["grain_if_drought_worsens"]
    },
    "internal_pressures": [
      {
        "pressure": "succession_dispute",
        "severity": "high",
        "description": "Two princes with competing claims, nobility divided",
        "breaking_point": "If the king dies before naming an heir, civil war within months"
      }
    ],
    "decision_tendencies": {
      "aggression": "moderate",
      "diplomacy_preference": "high",
      "risk_tolerance": "low",
      "centralization": "high",
      "pragmatism_vs_ideology": "pragmatic",
      "notes": "Prefers to buy solutions rather than fight for them. Will fight if cornered."
    },
    "relationship_dispositions": [
      {
        "toward": "entity_id",
        "stance": "wary_allied",
        "basis": "Trade dependency, historical rivalry",
        "would_shift_if": "They threaten our tin supply or ally with [enemy]"
      }
    ],
    "breaking_points": [
      {
        "condition": "Grain supply drops below 60% of need for more than one season",
        "response": "Abandon expansion, pivot to desperate resource acquisition by any means"
      },
      {
        "condition": "Core territory directly attacked",
        "response": "Full mobilization, all diplomatic initiatives suspended"
      }
    ]
  },
  "historical_baseline": {
    "_comment": "Only present in historical sandbox mode",
    "known_actions": [
      { "date": "", "action": "", "outcome": "", "source_certainty": "attested|inferred|speculative" }
    ],
    "eventual_fate": "",
    "timeline_to_fate": ""
  }
}
```

### NPC Schema

Used in Layer 12 for all major NPCs.

```json
{
  "npc_id": "",
  "name": "",
  "title": "",
  "age": 0,
  "appearance": "",
  "location": "city_id",
  "faction": "entity_id",
  "personality": {
    "strengths": [],
    "flaws": [],
    "mannerisms": "",
    "wants": "",
    "needs": "",
    "fears": ""
  },
  "position": {
    "official_role": "",
    "real_power": "description of actual influence vs title",
    "power_source": "military|economic|religious|political|personal"
  },
  "relationships": [
    { "with": "npc_id", "type": "ally|enemy|rival|lover|family|patron|vassal", "notes": "" }
  ],
  "current_agenda": "",
  "secrets": ["at least one, moved to Layer 13 storage"],
  "treatment_of_subordinates": "",
  "memorable_trait": "",
  "voice": {
    "vocabulary_level": "simple|educated|scholarly|mixed",
    "verbal_habits": ["trailing off mid-sentence", "asks rhetorical questions"],
    "emotional_default": "cheerful|guarded|melancholic|dry|earnest",
    "speech_rhythm": "clipped|flowing|measured|rambling",
    "cultural_voice_notes": "uses sea metaphors (Tideborn origin), switches to formal register when nervous"
  },
  "reactive_profile": "same schema as entity reactive profile, scaled to individual"
}
```

### Tension Schema

Used in Layer 11.

```json
{
  "tension_id": "",
  "name": "",
  "type": "military|diplomatic|economic|succession|social|environmental|external",
  "severity": "simmering|rising|critical|active_conflict",
  "parties": [
    { "entity_id": "", "role": "aggressor|defender|mediator|opportunist", "motivation": "" }
  ],
  "root_causes": ["resource_scarcity", "historical_grievance", "succession_dispute"],
  "current_state": "",
  "ticking_clock": {
    "description": "What happens if nobody acts",
    "timeline": "weeks|months|years",
    "outcome_if_unresolved": ""
  },
  "possible_resolutions": [
    { "path": "", "likelihood": "", "consequences": "" }
  ],
  "historical_baseline": {
    "_comment": "Only in historical sandbox mode",
    "what_actually_happened": "",
    "timeline": ""
  }
}
```
