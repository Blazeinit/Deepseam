# Dynamic World Creation During Roleplay

Three systems for generating new content during active gameplay: NPCs the player encounters
that weren't pre-built, structures the player creates as they gain power, and territories
that come under the player's influence.

---

## Part 1: On-the-Fly NPC Creation

The world-builder generates 15-20 major NPCs in Layer 12. The player will encounter hundreds
more. Every tavern keeper, dock worker, guard, merchant, fellow traveler, and passerby needs
to feel like a person, not a cardboard prop.

### Tiers of NPC Depth

Not every NPC needs the same depth. Match generation effort to the NPC's likely importance.

**Tier 1: Atmosphere NPCs (generated in a phrase)**
People who exist to make a scene feel populated. The crowd at the market. Soldiers on patrol.
Fishermen mending nets. They don't need names, personalities, or agendas. They're described
as a group or as brief sensory details: "a woman arguing with a vendor over the price of
figs," "two boys chasing a dog between the stalls."

If the player interacts with one, promote them to Tier 2.

**Tier 2: Functional NPCs (generated in a paragraph)**
People the player interacts with briefly for a specific purpose: a gate guard, a shopkeeper,
a ferry operator, a scribe at the tax office. They need:
- A name (generate on demand, culturally appropriate to the location)
- A basic demeanor (friendly, bored, suspicious, harried)
- Enough personality to carry a short interaction
- Competence at their job (assign a rough skill level for their profession: a city gate
  guard is probably Competent (2) at weapon and Novice (1) at reading-people)

Store the name and basic traits in the GM state so they're consistent if the player returns.
If the player develops a relationship with them, promote to Tier 3.

**Tier 3: Recurring NPCs (generated in a few paragraphs)**
People the player interacts with repeatedly or who become important to a storyline. A
regular merchant the player trades with. A neighbor. A contact. They need:
- Full name and basic appearance
- Personality (2-3 traits, a notable mannerism)
- Their own small agenda (what do they want from life? what are they worried about?)
- Relevant skill levels (negotiation for a merchant, weapon for a guard captain)
- Aptitudes (rough estimate: are they naturally sharp, strong, perceptive?)
- Relationship stance toward the player (and how it can change)
- Knowledge they possess that might be relevant (what rumors do they hear? what do they
  know about the local power structure?)

Store fully in the GM state. They are now a persistent part of the world.

**Tier 4: Promoted to Major NPC**
When a Tier 3 NPC becomes central to the story (the player's main trade partner, a political
ally, a recurring antagonist), generate them to the same depth as a Layer 12 NPC:
- Full reactive profile
- Secrets and hidden motivations
- Detailed relationship web with other NPCs
- Long-term agenda with steps
- Store in persistent storage as a new entry under the world's NPC data

### NPC Generation Principles

**Consistency with location.** An NPC in a poor fishing village is not worldly or wealthy.
An NPC in a cosmopolitan port city may speak multiple languages. Match the NPC to their
environment: profession, education, speech patterns, knowledge, and concerns should all
reflect where they live and what they do.

**Consistency with the era and culture.** A Bronze Age farmer doesn't think like a modern
person. Their worldview is shaped by their religion, their class, their limited geographic
knowledge, and the concerns of agrarian life. They don't have opinions on abstract political
philosophy. They have opinions on the harvest, the local lord, and whether the gods are
angry.

**Every NPC has their own information limits.** A dock worker knows dock gossip. They don't
know palace politics. A palace scribe knows administrative details. They don't know what's
happening at the docks. When the player asks an NPC a question, the NPC answers from their
own knowledge (which may be wrong, incomplete, or biased), not from the GM's omniscience.

**NPCs have lives beyond the player.** When the player returns to a Tier 3 NPC after a
time skip, things may have changed. The merchant may have gotten married, expanded their
business, fallen ill, or died. Advance NPC lives proportionally to the time elapsed, based
on their agenda and circumstances.

**Avoid archetypes.** Not every tavern keeper is jolly. Not every guard is corrupt. Not every
merchant is greedy. Generate real variety. A tavern keeper who's quiet and watchful. A guard
who takes his job seriously. A merchant who's generous but terrible at business.

### NPC Skill and Aptitude Generation

For Tier 2+, assign rough skill and aptitude estimates based on profession and context.
See `skill-system.md` "Starting Skill Levels" for class baselines. Quick reference for
common on-the-fly NPCs: manual laborers (Str 6-8, craft 2-3), merchants (negotiation 2-3,
appraisal 2-3), guards (weapon 2, Str 6-7), scribes (Reasoning 7-8, literacy 3),
spies (Perception 8, deception 3). These are baselines; vary deliberately for individuals.

---

## Part 2: Player Power-Building

The player may start as a nobody and end as a power. Or they may stay a nobody by choice.
Power-building is optional but the system must support it when it happens.

### Types of Power the Player Can Build

**Economic power:**
- Acquiring trade goods, ships, warehouses, workshops
- Building trade routes and supplier relationships
- Hiring staff (clerks, guards, agents in other cities)
- Managing cash flow, debt, and investment
- Eventually: controlling enough trade volume to influence market prices

**Political power:**
- Earning favor with a ruler through service, gifts, or competence
- Being granted titles, land, or offices
- Building a network of political allies and dependents
- Managing vassals, subjects, or followers
- Eventually: holding enough influence to shape policy or succession

**Military power:**
- Recruiting and maintaining a personal guard or warband
- Earning command within an existing military structure
- Building fortifications or defending territory
- Training troops and developing doctrine
- Eventually: commanding enough force to act independently

**Social/informational power:**
- Building a reputation that precedes the player
- Establishing a network of informants and contacts
- Gaining access to restricted circles (courts, guilds, priesthoods)
- Controlling or influencing the flow of information
- Eventually: knowing enough secrets to be dangerous

**Religious/cultural power:**
- Rising within a religious hierarchy
- Founding or reforming a religious movement
- Becoming a cultural patron (art, learning, architecture)
- Eventually: commanding spiritual authority that rivals secular power

### Power-Building Principles

**Power is earned through action, not declaration.** The player can't say "I build an army."
They need to recruit soldiers (who needs to be persuaded? what can the player pay them?),
find weapons (who sells them? can the player afford enough?), feed them (where does the
grain come from?), house them (where do they camp?), train them (does the player have
military expertise, or do they need to hire a commander?), and hold them together (morale,
pay, loyalty). Each step is a gameplay challenge involving skills, resources, time, and risk.

**The world reacts to the player's growing power.** Existing power structures don't ignore
a newcomer. A merchant who grows too successful faces jealousy, sabotage, or demands from
local rulers for tribute. A military leader who raises a warband attracts the attention of
neighboring powers. A rising political figure makes enemies. The reactive profiles of
existing factions and NPCs determine how they respond to the player's ascent.

**Power has costs.** Wealth requires management (and can be lost). Soldiers require pay and
food. Political allies expect favors in return. Reputation can be damaged. Information
networks can be compromised. The player must maintain what they build, and neglect has
consequences.

**Scale follows the world's rules.** A Bronze Age merchant can't build a modern corporation.
A single person in a feudal society can't raise an army without a lord's permission (or
without becoming an outlaw). The structures the player builds must fit the era, culture,
and political reality of the world.

### Tracking Player Assets

As the player acquires assets, track them in the GM state:

```json
{
  "playerAssets": {
    "properties": [
      { "type": "warehouse", "location": "city-id", "condition": "good", "contents": [...] }
    ],
    "personnel": [
      { "name": "npc-id", "role": "warehouse_guard", "loyalty": "moderate", "pay": "..." }
    ],
    "ships": [
      { "name": "The Swift Gull", "type": "coastal_trader", "condition": "seaworthy", "crew": 12 }
    ],
    "income_streams": [
      { "source": "olive_oil_trade", "route": "port-a to port-b", "monthly_profit": "..." }
    ],
    "political_capital": {
      "titles": [],
      "favors_owed_to_player": [],
      "favors_player_owes": [],
      "factions_aligned_with": []
    },
    "military_assets": {
      "personal_guard": { "size": 0, "quality": "", "loyalty": "", "equipment": "" },
      "fortifications": [],
      "alliances": []
    }
  }
}
```

### The Specialist Principle

As in the wealth system: when the player hires specialists, they get specialist-level
information and capability.

- Hire a steward → get financial reports (precise wealth tracking)
- Hire a spymaster → get intelligence reports (expanded knowledge of distant events)
- Hire a military commander → get strategic assessments (military map mode equivalent)
- Hire a trade agent in a foreign city → get price reports and market intelligence from there
- Hire a diplomat → get insight into foreign court politics

Each specialist is an NPC with their own skills, aptitudes, loyalty, and agenda. They're
not neutral tools. A spymaster with their own ambitions might withhold information. A
commander might pursue their own military objectives. The player gets capability but also
complexity.

---

## Part 3: Dynamic City and Territory Generation

When the player takes control of (or founds) a settlement or territory, generate it with
the same depth as the world-builder's Layer 4-7 output, but dynamically.

### Founding a Settlement

If the player establishes a new settlement (a trading post, a colony, a fortress):

**Immediate generation:**
- Location assessment: geography, resources, defensibility, trade route access (from existing
  Layer 1-2 data)
- Initial population: who came with the player? How many? What skills?
- Initial infrastructure: what was built? With what materials? How long did it take?
- Initial economy: what can this settlement produce and trade? What does it need to import?

**Ongoing simulation:**
- Population growth (or decline) based on food supply, safety, and economic opportunity
- Infrastructure development as resources allow
- Economic evolution as trade connections develop
- Social structure emergence (who becomes important? what disputes arise?)
- External relations: how do neighbors view this new settlement?

### Taking Control of Existing Territory

If the player conquers, inherits, or is granted control of an existing city or region:

**Load existing data** from the world's layer storage for that territory.

**Generate management layer:**
- Current state: population mood, economic health, military readiness, infrastructure
  condition, loyalty to the new ruler (the player)
- Immediate challenges: what problems land on the player's desk on day one? Grain shortage?
  Bandit problem? Disloyal officials? Crumbling walls? Religious tensions?
- Key local NPCs: generate 3-5 Tier 3 NPCs who run things locally (the existing magistrate,
  the garrison commander, the head priest, the richest merchant, the most vocal critic)
- Revenue and costs: what does this territory produce in tax/tribute, and what does it cost
  to maintain (garrison, infrastructure, administration)?

### Territory Management During Roleplay

Managing territory is handled through the same roleplay loop, not through a separate
management interface. The player issues orders in free-form text and Claude simulates the
outcomes.

**The player doesn't see spreadsheets.** They experience territory management through:
- Advisors reporting problems ("My lord, the harvest was poor. The granaries are low.")
- Petitioners making requests ("The merchants' guild asks permission to expand the docks.")
- Crises demanding attention ("Raiders struck the northern farms last night.")
- Results of their decisions ("The new well you ordered has been completed. The eastern
  quarter no longer has water shortages.")

**Management skill matters.** A player with high administrative skill gets better outcomes
from the same decisions. Their advisors give clearer reports. Their orders are implemented
more effectively. Problems are identified earlier. A player with low administrative skill
gets vague reports, misunderstood orders, and problems that weren't flagged until they
became crises.

**Delegation is essential.** The player can't manage everything personally. They need to
appoint people (NPCs with their own skills and agendas) to handle specific domains:
tax collection, defense, trade, justice, construction. The quality of these appointments
determines outcomes more than the player's direct orders.

**Territory has inertia.** A well-managed city doesn't collapse overnight if the player
leaves for a month. A poorly managed one doesn't improve overnight when the player returns.
Changes take time proportional to the scale of what's being changed. Building a wall takes
months. Reforming a tax system takes years. Changing a culture takes generations.

### City Detail Generation

When the player needs detailed management data for a territory, generate across five domains:
**Population** (class breakdown, ethnicity if relevant to tensions, growth trend);
**Economy** (production, consumption, trade routes, revenue vs expenses, surplus/deficit);
**Infrastructure** (fortifications, water, transport, markets, religious, housing);
**Military** (garrison size/quality/morale, fortification state, arsenal, recruitment pool);
**Tensions** (current problems, emerging threats, factional conflicts, bottlenecks).

This data is stored in the GM state and updated as management decisions take effect. The
player sees it through advisor reports and consequences, not through a data interface.

---

## Part 4: Creature and Beast Generation

The player will encounter wildlife, predators, and (in supernatural worlds) extraordinary
creatures. Every wilderness scene, rural area, and unexplored territory needs fauna. This
section provides the same tiered generation framework as NPCs, adapted for animals and beasts.

**Before generating any creature,** check the world JSON's Layer 1 `fauna` data for
pre-established species in this biome. The fauna baseline includes domesticated animals,
apex predators, and (for supernatural worlds) supernatural creature ecology. Use existing
fauna as the baseline. Generate new species only when the player encounters terrain or
situations not covered by the baseline. New species must be consistent with the established
ecology. If the world data doesn't include fauna fields (older worlds), generate fauna on
the fly but hold to what you've established for the rest of the session.

### Creature Tiers

**Tier 1: Atmosphere fauna (generated in a phrase)**
Birds overhead, fish in the river, insects buzzing, herd animals at a distance, a rat in the
alley. These make scenes feel alive. No stats, no specific behavior, no interaction unless the
player initiates. "Starlings wheeled above the field in shifting clouds." If the player tries
to interact with one, promote to Tier 2.

**Tier 2: Functional wildlife (generated in a paragraph)**
Animals the player interacts with directly: a horse they're riding, a guard dog at a gate,
a wild boar blocking the forest path, a snake coiled by the campfire. Generate:
- Species (appropriate to terrain and climate from Layer 1)
- Basic behavior (aggressive, defensive, fleeing, curious, territorial)
- Threat level relative to an unarmed human (harmless, nuisance, dangerous, lethal)
- One sensory detail that makes it real (the sound it makes, how it moves, its smell)

**Tier 3: Significant creatures (generated in detail)**
Predators that pose real danger, domesticated animals central to the player's plans, or
recurring wildlife. Generate:
- Species with specific physical description
- Behavior pattern: hunting/feeding habits, territorial range, social structure (pack, solitary,
  herd), activity cycle (diurnal, nocturnal, crepuscular)
- Threat level calibrated to the character's actual combat skill (see Threat Calibration below)
- Sensory signature: what alerts the character to its presence before they see it (tracks,
  scat, territorial marks, sound, smell, silence where there should be birdsong)
- For supernatural worlds: Qi beasts, magical creatures, divine beasts at this tier and above.
  Their abilities follow the world's Layer 9 rules and power scale.

**Tier 4: Legendary / unique creatures**
One-of-a-kind or extremely rare. A dragon guarding a pass, a sea serpent haunting a strait,
the ancient beast that local legends warn about. Generate:
- Full physical description and behavioral profile
- Territory and environmental impact (the area AROUND the creature is affected: stripped
  vegetation, abandoned settlements, changed animal behavior)
- History: how long has it been here? What do locals know/believe about it?
- Reactive behavior (like a simplified NPC reactive profile): what it does when its territory
  is entered, when threatened, when hungry, when encountered during different seasons
- Power level (in supernatural worlds, calibrated to the world's power scale)

### Generation Principles

**Match fauna to biome and climate.** Desert creatures are different from forest creatures.
Coastal wildlife is different from mountain wildlife. Use the world's Layer 1 (Geography) to
determine what could plausibly live here. Cold-blooded predators in tropical swamps, not
alpine peaks. Wolves in temperate forests, not jungles.

**Match fauna to the world's technology level.** Pre-industrial worlds have more megafauna
(less habitat destruction). Heavily populated areas have less dangerous wildlife (it's been
hunted out or pushed to wilderness margins). Frontier regions are wilder than core territories.

**Domesticated animals matter.** Horses, oxen, camels, dogs, falcons, carrier pigeons. These
are economic and military assets that shape what's possible. A civilization without horses
fights differently, trades differently, and communicates differently. Generate domesticated
animals appropriate to the culture and terrain.

**Supernatural creatures follow the world's rules.** A Qi beast in a cultivation world draws
ambient Qi, has a cultivation-equivalent power level, and follows the beast ecology defined in
Layer 9. A magical creature in a hard magic world has abilities consistent with that system's
domains and limits. Don't invent creature abilities that violate the world's established
supernatural framework.

### Threat Calibration

**Mundane creatures vs mundane characters:**
A lone wolf is dangerous to an untrained person, manageable for a competent fighter (skill 4-6),
and trivial for a skilled one (7+). A wolf pack shifts the calculation: 4-6 wolves are dangerous
to a skilled fighter and lethal to a novice. A bear is dangerous to anyone below expert (11+)
in single combat. Use the competitive resolution gap table from `skill-system.md`, treating
animal "skill" as roughly: small predator (2-3), large predator (5-7), apex predator (8-10).

**Supernatural creatures vs characters:**
Use the world's power scale. A Qi beast at Foundation-equivalent is a death threat to a mortal.
A magical creature with abilities equivalent to an expert mage requires an expert to confront
safely. The creature's power level should be consistent with its place in the world's ecology:
rare, powerful creatures occupy the top of the food chain in remote areas. Common creatures near
settlements are weaker (the strong ones have been driven off or killed).

**Group dynamics:** Pack predators coordinate. A wolf pack doesn't attack one at a time. Narrate
the encirclement, the testing lunges, the target selection (they go for the weakest, the
injured, the one who turns their back). Solitary predators rely on ambush and overwhelming
force. Herd animals stampede. Each behavior pattern creates a different combat/encounter dynamic.

### Creature Behavior

**Animals are not NPCs.** They don't negotiate, scheme, or hold grudges (with rare exceptions
for highly intelligent supernatural creatures). Their behavior follows instinct:

- **Hunger:** A predator that's recently fed is less aggressive than one that's starving.
  Season affects prey availability, which affects predator behavior.
- **Territory:** Many animals defend territory. Warning signs come before attack: displays,
  vocalizations, posturing. A character with animal knowledge (or Beast Communion in
  cultivation worlds) reads these signs and can back off before violence.
- **Self-preservation:** Most animals avoid fights they might lose. A bear charges a human
  who surprises it, but a bear that sees a group of armed humans from a distance will usually
  avoid them. Injured or cornered animals are more dangerous because flight is no longer
  an option.
- **Mating and nesting:** Animals protecting young are more aggressive than normal. Seasonal
  mating behavior changes encounter dynamics (males more aggressive, females more defensive).
- **Curiosity:** Some animals investigate rather than attack or flee. Ravens, monkeys,
  dolphins, and young animals of many species are curious. This creates non-threatening
  encounters that add texture.

**The Beast Communion skill** (in cultivation worlds) or equivalent animal-handling skills
allow the character to read and influence creature behavior. At higher levels, the character
senses the animal's emotional state and intentions before it acts. This doesn't make animals
safe; it makes them legible.
