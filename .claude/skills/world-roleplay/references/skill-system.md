# Character Skill System

Skills are invisible to the player but deeply impactful. The player never sees a skill list,
a skill level, or a progress bar. They experience skill through outcomes: a negotiation that
goes better than expected, a detail noticed that others would miss, a blade that finds its
mark when it matters.

## Table of Contents

1. Core Design Principles
2. Scope: What Applies to Which Worlds
3. Skill Architecture
   - Skill Domains (Physical, Craft, Social, Knowledge, Covert, Supernatural)
   - Technique Quality pointer (→ cultivation-mechanics.md)
   - Skill Levels: Mundane (0-20 scale)
   - Skill Levels: Cultivation Combat Power pointer (→ cultivation-mechanics.md)
   - Competitive Resolution (gap tables)
4. Talent and Aptitude
   - Aptitude Categories and Levels
   - How Aptitude Affects Skill Development
   - Starting Skill Levels by Class
5. How Skills Affect Gameplay (the Gradient)
6. Skill Progression
   - Mundane Skill Growth and Timescales
   - Skill Decay (mortal rates; cultivation rates → cultivation-mechanics.md)
   - Cultivation Progression pointer (→ cultivation-mechanics.md)
7. GM Implementation Notes

## Core Design Principles

**Skills are specific, not generic.** There is no "Combat" skill. There is experience with a
specific weapon, familiarity with a specific fighting style, conditioning from years of
physical labor, and the calm that comes from having survived violence before. A character who
has spent years fighting with a spear on open ground is not automatically good with a sword
in a tavern brawl. Skills transfer partially (a spearman has better reflexes than a merchant)
but expertise is narrow.

**Skills grow through practice, not through declaration.** A character doesn't decide to
"train negotiation." They negotiate. Repeatedly. Over time. Against increasingly difficult
counterparts. Claude tracks the cumulative experience internally and adjusts outcomes
accordingly. Growth is slow, realistic, and often imperceptible until a moment where the
character handles something that would have been impossible months earlier.

**Skills affect outcomes concretely.** A skilled negotiator doesn't just "succeed at
negotiation." They notice specific things: the merchant's tell when he's bluffing about his
cost basis, the moment to push for a concession, the cultural gesture that signals respect
and unlocks a better offer. A skilled smith doesn't just "make good weapons." They identify
impurities in the metal by color, know the exact moment to quench, and can estimate the
quality of someone else's work at a glance. Skill manifests as perception, judgment, and
execution, all of which Claude narrates through the character's experience.

**Failure is instructive.** A character who fails at something learns from it, but slowly.
One failed negotiation doesn't make them a negotiator. A pattern of failures followed by
reflection and adjustment does. Claude tracks failures as partial experience, weighted less
than successes but still contributing to growth.

## Scope: What Applies to Which Worlds

This file serves ALL world types with universal mechanics. Cultivation-specific mechanics
have been consolidated into `cultivation-mechanics.md`.

**Universal (all worlds, this file):** Core design principles, skill domains (Physical,
Craft, Social, Knowledge, Covert), mundane skill scale (0-20), aptitudes, skill-specific
affinities, growth timescales, competitive resolution, and the gameplay gradient.

**Cultivation/wuxia worlds:** Load `cultivation-mechanics.md` alongside this file. It
contains: cultivation combat power scale (1-50+), cultivation technical skills catalog,
technique quality and realm ceilings, root quality sub-tiers, cultivation progression
timescales, skill decay by cultivation tier, AND the narrative experience of cultivation
(what it feels like, how breakthroughs work, tradition-specific approaches). Skip it
entirely for non-cultivation worlds.

**Other supernatural worlds (magic, divine, psionic, tech):** Use the Supernatural/
Extraordinary domain section below for guidance on mapping abilities to the 0-20 mundane
scale or defining a separate supernatural scale appropriate to the system. The competitive
resolution and gameplay gradient apply regardless of power source.

**Grounded/historical worlds:** Use only the Universal sections in this file. Mundane
skills are the entire system. Skill decay uses mortal rates only.

## Skill Architecture

### Skill Domains

Skills are organized into broad domains, each containing specific competencies. A character
has experience in specific competencies, not in the domain as a whole.

**Physical**
- Specific weapon proficiency (sword, spear, bow, sling, etc., each separate)
- Unarmed combat
- Riding/horsemanship
- Swimming
- Climbing
- Physical endurance / forced marches
- Sailing / seamanship
- Manual labor (construction, mining, farming — each separate)

**Craft / Technical**
- Specific material working (bronze smithing, iron working, woodcraft, pottery, weaving, etc.)
- Shipbuilding
- Architecture / engineering
- Medicine / wound treatment
- Herbalism / pharmacy
- Cooking
- Animal husbandry
- Navigation (celestial, coastal, overland — each different)

**Social / Interpersonal**
- Negotiation / haggling
- Persuasion / rhetoric
- Intimidation
- Deception / lying
- Reading people (detecting lies, assessing mood, predicting behavior)
- Etiquette / court protocol (culture-specific: knowing the right customs for THAT court)
- Language fluency (per language, each tracked separately)
- Leadership / command

**Knowledge / Analytical**
- Appraisal (evaluating goods quality, authenticity, worth — specific to item categories:
  a gem expert can't appraise horses)
- Legal knowledge (specific to a legal tradition)
- Religious/theological knowledge (specific to a tradition)
- Historical knowledge
- Geographic knowledge (this overlaps with the fog of war system)
- Administrative / bureaucratic skill
- Literacy / scribal skill (per script system)
- Strategic / tactical thinking (military planning)
- Accounting / financial management

**Covert**
- Stealth / moving unseen
- Pickpocketing / sleight of hand
- Lockpicking / bypassing security
- Forgery
- Disguise
- Intelligence gathering (knowing who to ask, how to listen, what to look for)
- Counterintelligence (recognizing when you're being watched or manipulated)

**Supernatural / Extraordinary** (only if the world has such a system)
This domain is generated dynamically from the world's Layer 9 design. It does not exist in
grounded/historical worlds. When it does exist, the specific skills within it are defined by
the supernatural system's mechanics. Examples by system type:

*Magic system:* fire manipulation, divination, warding, enchanting, ritual casting, counter-
spelling — each a separate skill, each following the same 0-20 progression as mundane skills.

*Qi/cultivation system:* Cultivation skills use a separate **0-50+ scale** (not the 0-20
mundane scale), are Qi-dependent, and gated by realm. Three categories: combat techniques,
technical skills, and cultivation combat power. See `cultivation-mechanics.md` Part 1
for the full skill catalog, realm soft-caps, and technique grading system.

### Technique Quality and Realm Ceiling (Cultivation Worlds Only)

Every cultivation technique has a realm ceiling beyond which it becomes ineffective.
Technique grading (Mortal through Dao), ceiling effects, and the requirements for
technique modification and creation are covered in `cultivation-mechanics.md` Part 1
(Technique Quality and Realm Ceilings).

*Psionics:* telepathy, telekinesis, precognition, empathic sensing, psychic shielding — each
separate, each with the same growth-through-practice model.

*Divine:* prayer efficacy, divine channeling, holy warding, consecration — skill level
reflects the practitioner's training and connection, though divine systems may also be gated
by the deity's willingness (an additional factor beyond skill).

*Technology:* power armor operation, cybernetic integration, weapons system proficiency,
electronic warfare — each a specific trained skill with the technology as prerequisite.

**Integration with mundane skills:**
Supernatural abilities don't replace mundane skills; they interact with them.
- A mage with fire magic at 13 (expert) but no combat training (0 untrained) can project fire
  but can't fight effectively if someone closes to melee range.
- A cultivator with superb movement techniques (cultivation skill 22) but poor reading-people
  (mundane 2, novice) can dodge attacks but gets easily deceived in conversation.
- A cultivator with strong medical cultivation (cultivation skill 18) but weak mundane
  medicine (mundane 3, novice) can pump Qi into a patient but might misdiagnose what's
  actually wrong with them.
- A psychic with strong telepathy at 14 (expert) but weak persuasion at 5 (competent) can
  read minds but can't leverage what they learn in conversation without arousing suspicion.

**Supernatural skill-vs-skill:**
The competitive resolution system applies. For cultivation-vs-cultivation matchups, use the
cultivation scale gap rules (within-realm gaps from Layer 9 data). For cultivation-vs-mundane
matchups (e.g., a cultivator's spiritual perception vs a mortal's stealth), the cultivator's
skill on the 0-50 scale is compared to the mortal's skill on the 0-20 scale using the
principle that cultivation skill 10 ≈ mundane skill 10 at the overlap point (Foundation
range). Beyond Foundation, cultivation skills exceed what mundane ability can contest.

**Growth follows the same principles but different scales:**
Supernatural abilities grow through meaningful practice, influenced by aptitude.
For cultivation-specific growth timescales, realm gating, and aptitude interactions,
see `cultivation-mechanics.md` Part 1 (Cultivation Skill Growth and Aptitudes).

### Skill Levels (Mundane Skills)

Tracked internally by Claude on a 0-20 integer scale. Never shown to the player.
The scale is deliberately front-loaded: the first 10 levels cover the journey from
ignorance to solid proficiency. The next 5 (expert) represent years of focused dedication.
The final 5 (master) represent a lifetime's achievement.

**Untrained (0)** — No experience. Attempts are clumsy, obvious, and usually fail.

**Novice (1-3)** — Basic exposure to working familiarity.
- 1: Has done this once or twice. Knows the vocabulary but not the practice.
- 2: Rudimentary instruction received. Knows fundamentals but no fluency.
- 3: Can attempt under ideal conditions. Still makes basic errors regularly.

**Competent (4-6)** — Working proficiency. Reliable under normal conditions.
- 4: Can work independently on routine tasks. A journeyman who still asks questions.
- 5: Solid baseline professional. A merchant who's traded for years. A soldier who's
  seen skirmishes. Makes mistakes under pressure but the basics are solid.
- 6: Confident practitioner. Handles most situations without difficulty.

**Skilled (7-10)** — Above average. Years of practice and varied experience.
- 7: Clearly above the pack. Spots things competent practitioners miss. A veteran
  soldier reads the battlefield. A skilled negotiator senses when to push.
- 8: Handles difficult situations with confidence. Failures are rare.
- 9: Recognized as very good by peers. Can teach others effectively. Developing
  personal style and judgment that less experienced practitioners can't follow.
- 10: Peak skilled. The upper threshold of what dedicated practice alone achieves.
  Further progress requires exceptional talent, transformative experience, or both.
  Most people who are "good at their job" are here. Going beyond is rare.

**Expert (11-15)** — Exceptional. Among the best in their region. Each level here
represents years of focused dedication that most practitioners never invest.
- 11: Crossed the threshold. Consistent excellence. Begins noticing details invisible
  to others. In combat: controls tempo. In negotiation: reads strategy, not just mood.
- 12: Handles extraordinary situations with composure. Reputation precedes them in
  professional circles. Rarely caught off guard within their domain.
- 13: Instincts nearly flawless in familiar contexts. Sees the game several moves ahead.
  Opponents feel outclassed. In appraisal: spots forgeries that fooled other experts.
- 14: Approaching the boundary of mastery. The difference between them and a master is
  depth across the full range of extreme situations, and an intangible quality of making
  the extraordinary look effortless.
- 15: Peak expert. On the cusp. In most situations indistinguishable from a master. The
  gap only shows in the rarest circumstances.

**Master (16-20)** — Rare. A handful of people in the world reach this level for any
given skill. Each level here represents something that cannot be planned or rushed.
- 16: Crossed the threshold. Does things that make experts stop and watch. Produces
  work or results that become reference standards.
- 17: Mastery is settled and reliable. A known name across a wide region. Innovates
  and creates techniques others study for generations.
- 18: The best alive, or one of a handful. Their skill defines the era's standard.
  Nations factor their existence into planning.
- 19: Near the absolute ceiling of human ability. Historical figures are remembered
  at this level. One or two people alive might be here for any given skill.
- 20: The theoretical peak. May not be occupied by anyone living. The absolute limit
  of what a mortal human can achieve through talent, dedication, and circumstance.

### Skill Levels (Cultivation Combat Power)

**Cultivation worlds only.** Cultivators have a separate combat power scale (1-50+) that
runs alongside their mundane skills. For the full scale breakdown, realm ranges, how
cultivation power interacts with mundane skills, and when each scale dominates, see
`cultivation-mechanics.md` Part 1 (Cultivation Combat Power Scale).

### Skill vs Skill: Competitive Resolution

Many of the most consequential moments in the game involve two skilled parties facing off.
A negotiation isn't just the player's skill vs a price tag. It's the player's negotiation
vs the merchant's negotiation. A deception isn't skill vs a difficulty threshold. It's
deception vs reading-people. A pursuit is stealth vs detection. A battle is one fighter's
proficiency vs another's.

**The gap determines the outcome, not the absolute level.**

A Competent (5) negotiator vs an Untrained (0) buyer dominates completely. That same
Competent (5) negotiator vs a Skilled (8) merchant is at a clear disadvantage. Two Skilled (8)
negotiators produce a tense, roughly fair interaction where circumstance, preparation, and
leverage tip the balance. An Expert (13) vs a Skilled (9) controls the exchange. A Master (17)
vs an Expert (13) makes the expert feel like a student again.

**Resolution framework:**

1. **Identify the relevant skills on both sides.** These may not be symmetric. A negotiation
   might pit the player's negotiation skill against the merchant's negotiation, but it might
   also pit the player's reading-people against the merchant's deception, or the player's
   appraisal against the merchant's knowledge of their goods. Multiple skill pairs can be
   active simultaneously in a single interaction.

2. **Calculate the effective gap** for each skill pair. Subtract the lower from the higher.
   At Expert and Master tiers, each point matters: 12 vs 14 is a meaningful gap even though
   both are "Expert."

3. **Apply the gap to determine the interaction's character:**

   **Mundane skill gap table (0-20 scale):**

   | Gap | Interaction Character |
   |-----|-----------------------|
   | 0-1 (even) | Genuinely uncertain. Circumstance, preparation, leverage, and luck decide. |
   | 2-3 (slight edge) | One side has a subtle advantage. Compensable through preparation or leverage. |
   | 4-5 (clear advantage) | The superior party controls the interaction. The other can extract minor concessions but the outcome is decided. |
   | 6-8 (dominant) | The superior party dictates terms. The inferior can accept or walk away but cannot win. In combat: managing survival. |
   | 9+ (overwhelming) | No real contest. Over quickly. |

   **Important:** The gap table matters more at higher tiers. A 3-point gap between two
   Competent practitioners (4 vs 7) is noticeable but both are still "normal people."
   A 3-point gap between two Experts (12 vs 15) is the difference between good and
   near-master. A 3-point gap between Masters (17 vs 20) is the difference between
   excellent and once-in-a-generation. Same numerical gap, vastly different stakes.

   **Cultivation combat gap table (1-50+ scale):**
   The cultivation scale has its own resolution rules (defined in the world's Layer 9 data).
   Within the same realm, a 1-2 level gap is a slight edge. A 3-5 level gap is serious. A
   6+ level gap within the same realm is effectively insurmountable. Cross-realm gaps are
   qualitative: new capabilities (Qi projection, spiritual perception, nascent soul) change
   the nature of the fight, not just the numbers.

4. **Modify for environment and context.** The skill gap is the baseline, but the world
   shapes every interaction. Context can be the dominant factor, overriding raw skill entirely.

   **Direct modifiers** (shift the effective gap by 1-3 each):
   - **Leverage**: a weaker negotiator with something the other side desperately needs can
     punch above their weight. The merchant might be Skilled (8) but if the player has the
     only tin in the city, leverage shifts the effective gap.
   - **Preparation**: a character who's done their homework (scouted the merchant's inventory,
     learned the going prices, identified weaknesses) gains an effective +1 to +3.
   - **Emotional state**: anger, desperation, fear, or overconfidence degrade performance.
     A grieving king negotiates worse than his skill would suggest.
   - **Home turf**: operating in familiar territory (own market, own court, own terrain)
     provides a +1 to +2 advantage.
   - **Deception layering**: if the player is concealing their true skill level (appearing
     weaker than they are), the opponent may underestimate them. This is itself a skill check
     (deception vs reading-people) that, if successful, grants a surprise advantage.

   **Environmental factors** (can shift the gap by 3-8 or override skill entirely):

   Context often matters more than skill. Apply shifts for: terrain and physical conditions
   (a mountain pass negates cavalry, a storm overrides seamanship); political power dynamics
   (a vassal can't out-negotiate their overlord's authority); economic conditions (famine
   lets grain sellers dictate terms regardless of buyer skill); cultural context (unknown
   norms, language barriers, factional alignment all shift or cap effective skill); and
   timing (stale intelligence, seasonal constraints, recent events reshaping the landscape).

   **Hard constraints:** Every world has limits no individual can overcome through skill
   alone. In grounded worlds: numbers, weather, and physics are absolute. In magical or
   technological worlds, those constraints shift to match what the supernatural/tech system
   CAN'T do (from the world's Layer 9). Identify the boundaries and enforce them. Never
   soften a hard constraint because the character is impressive.

5. **Narrate the outcome through both parties' actions.** Don't just say "you won the
   negotiation." Show HOW: the specific moment the player's character gained the upper hand,
   the merchant's reaction, the concession that revealed the power dynamic, the detail the
   player's skill allowed them to notice. Similarly, in a loss, show what went wrong and why.

**Multi-skill interactions:**

Complex scenes involve multiple simultaneous skill-vs-skill pairs:

A trade negotiation might involve:
- Player's negotiation vs merchant's negotiation (the price itself)
- Player's appraisal vs merchant's deception (is the quality what they claim?)
- Player's reading-people vs merchant's composure (are they hiding something?)
- Player's cultural knowledge vs situation (did they observe proper customs?)

Each pair resolves independently and contributes to the overall scene. The player might win
the price negotiation but miss that the goods are inferior quality because their appraisal
skill is weaker than the merchant's deception.

**NPC vs NPC interactions:**

When factions or NPCs interact with each other (off-screen or witnessed by the player),
the same system applies. A diplomatic negotiation between two kingdoms uses the lead
negotiators' skill levels to determine the outcome. This keeps the world simulation
consistent: the same rules govern player interactions and world-level events.

## Talent and Aptitude

Talent is the innate predisposition that makes some people learn certain things faster and
reach higher levels than others, given the same amount of practice. It's not skill (which is
earned through work) and it's not knowledge (which is learned). It's the raw material: the
natural hand-eye coordination that makes one child a better archer than another before either
has trained, the ear for language that lets one merchant pick up a foreign tongue in months
while another struggles for years, the spatial reasoning that makes one engineer see solutions
that another misses.

### Aptitude Categories

Aptitudes are broader than skills but narrower than "everything." They map to natural
capabilities that underlie clusters of related skills.

**Physical aptitudes:**
- **Strength**: raw physical power. Affects melee combat, manual labor, grappling, load
  carrying. A high-strength character hits harder, tires slower in physical contests.
- **Dexterity**: fine motor control and coordination. Affects archery, craft work,
  pickpocketing, surgery, any skill requiring precision of hand.
- **Endurance**: stamina and physical resilience. Affects forced marches, resistance to
  fatigue, recovery from injury, ability to function under physical stress.
- **Reflexes**: reaction speed and agility. Affects combat initiative, dodging, catching,
  balance, seamanship in rough conditions.

**Mental aptitudes:**
- **Perception**: sensory acuity and attention to detail. Affects appraisal, reading people,
  spotting danger, tracking, navigation by landmark, noticing things others miss.
- **Reasoning**: logical and analytical thinking. Affects strategy, engineering, accounting,
  investigation, puzzle-solving, learning structured systems (law, administration, language
  grammar).
- **Memory**: retention and recall. Affects learning speed for knowledge-based skills,
  language acquisition, recalling details from past events, navigating from memory.
- **Creativity**: lateral thinking and improvisation. Affects problem-solving under novel
  conditions, crafting innovative solutions, artistic endeavors, adapting skills to
  unexpected contexts.

**Social aptitudes:**
- **Charisma**: natural presence and persuasiveness. Affects first impressions, leadership,
  persuasion, performance, inspiring loyalty. Not charm in the shallow sense, but the
  quality that makes people listen when this person speaks.
- **Empathy**: ability to read and understand others' emotional states. Affects reading
  people, negotiation, medicine (bedside manner matters), interrogation, diplomacy, and
  any interaction where understanding the other party's perspective creates advantage.

### Aptitude Levels

Tracked internally by Claude. Never shown to the player. Scale of 1-10:

- **1-2 (Poor)**: Meaningful disadvantage. The character struggles with related skills and
  hits a lower ceiling. A character with Strength 2 will never be a powerful warrior no
  matter how much they train. They can be competent and technically skilled, but they'll
  always lack the raw power of a naturally strong fighter.
- **3-4 (Below average)**: Slight disadvantage. Noticeable in competitive situations. Skills
  grow slightly slower in related domains.
- **5-6 (Average)**: No modifier. Most people are here for most aptitudes. Skill development
  proceeds at the baseline rate.
- **7-8 (Above average)**: Clear advantage. Skills in related domains develop faster and the
  character can reach higher levels more naturally. A character with Perception 8 learns
  appraisal and reading-people noticeably faster than average.
- **9 (Exceptional)**: Rare. Maybe 1 in 50 people. The character has a genuine gift. Related
  skills develop quickly and the ceiling is very high. Natural athletes, prodigies, people
  who "just get it" in a specific domain.
- **10 (Extraordinary)**: Extremely rare. Maybe 1 in 500. A once-in-a-generation natural
  aptitude. This alone doesn't make them a master (that still requires years of practice)
  but it means the path to mastery is faster and the ceiling may reach 20 where others
  would plateau at 17-18.

### How Aptitude Affects Skill Development

**Two layers of talent:**

Aptitude operates on two levels. The 10 broad aptitudes (Strength, Dexterity, etc.) set
the baseline for clusters of related skills. On top of that, characters have **skill-specific
affinities**: natural talent for particular skills that may exceed or fall short of what
their broad aptitude would predict.

A character with average Charisma (5) might have a specific affinity for negotiation
because they grew up watching their mother broker deals and something in the way their
mind works makes them naturally attuned to the rhythm of bargaining. That same character
might be poor at public speaking despite both skills falling under Charisma. The broad
aptitude provides the floor; the specific affinity adjusts it per skill.

**Skill-specific affinity (scale: -3 to +3):**

Applied as a modifier to the relevant broad aptitude when calculating growth speed and
ceiling for that particular skill.

- **-3 (Severe anti-talent):** Actively bad at this specific thing despite decent broad
  aptitude. A character with Dexterity 7 but affinity -3 for lockpicking has an effective
  aptitude of 4 for lockpicking growth. They just can't make their fingers do this one thing.
- **-2 to -1 (Mild disadvantage):** Somewhat worse than broad aptitude suggests.
- **0 (Neutral):** Most skills for most characters. The broad aptitude applies as-is.
  Claude assigns 0 to most skills by default.
- **+1 to +2 (Natural knack):** Better than broad aptitude suggests. A merchant's son
  with average Empathy (5) but affinity +2 for reading-people has effective aptitude 7
  for that skill. He just has an eye for it.
- **+3 (Prodigious talent):** Exceptional natural gift for this specific skill. Rare.
  Maybe 1-2 skills per character at most, and only when the background strongly supports
  it. A character with Reasoning 6 and affinity +3 for strategic thinking has effective
  aptitude 9 for that skill alone.

**Effective aptitude** = broad aptitude + skill-specific affinity (capped at 1 minimum, 10 maximum).

Affinities are NEVER shown to the player. See "Aptitude During Character Creation" below
for assignment rules.

**Learning speed modifier (using effective aptitude):**

Effective aptitude (broad + affinity) determines how quickly a specific skill grows:

Growth speed multiplier (based on effective aptitude):
- Effective aptitude 1-2: skill growth at 0.6x baseline speed
- Effective aptitude 3-4: skill growth at 0.8x baseline speed
- Effective aptitude 5-6: skill growth at 1.0x baseline speed
- Effective aptitude 7-8: skill growth at 1.3x baseline speed
- Effective aptitude 9: skill growth at 1.6x baseline speed
- Effective aptitude 10: skill growth at 2.0x baseline speed

**Soft ceiling effect:**
At Expert and Master levels, effective aptitude creates soft ceilings. Affinities matter
most at the high end: two characters with identical Dexterity but different archery
affinities (+2 vs -1) are comparable at Competent, but at Expert level one is still
advancing while the other has plateaued. Extreme dedication or circumstances can push past
soft ceilings, but it's harder and rarer. See "Aptitude Ceilings by Tier" table below.

**Age-dependent importance:**
Aptitude's influence on skill growth is strongest during youth and tapers with age. Before
15, aptitude is the dominant factor (the "prodigy window"). Ages 15-30, accumulated practice
gradually equalizes with natural talent. After 30, experience dominates and the growth speed
multiplier from aptitude is quartered. By 40+, a character's skill level reflects decades of
practice, not innate gifts. However, aptitude still sets the soft ceiling for Expert/Master
levels. For worlds with non-standard aging, scale proportionally to the species' development
curve.

### Aptitude During Character Creation

Claude generates both broad aptitude scores AND skill-specific affinities based on background
implications, personality traits, specific life experiences, and deliberate random variation
(2-4 non-obvious affinities to create surprising strengths and weaknesses). See the
world-builder's `character-generation.md` for the full creation pipeline.

Neither aptitudes nor affinities are shown to the player. They discover them through play:
"Your hands found the rhythm faster than your instructor expected" (positive affinity) or
"The knots defeated you again" (negative affinity).

### Aptitude for NPCs

Major NPCs also have broad aptitudes and skill-specific affinities based on their background
and accomplishments. These affect skill-vs-skill interactions and explain why some NPCs excel
narrowly while being unremarkable elsewhere.

### Starting Skill Levels

Determined by the character's background during creation:

**Social class baseline (0-20 scale):**
- Nobility: etiquette (6-7 for own culture), riding (3-4), literacy (6-7), one weapon (3-4),
  leadership (3-4), legal knowledge (2-3)
- Merchant: negotiation (6-7), appraisal for traded goods (6-7), navigation if maritime (3-4),
  languages (3-4 in trade tongues), accounting (5-6)
- Military: one primary weapon (6-8), endurance (5-6), tactical awareness (3-4), one secondary
  weapon (2-3)
- Clergy/Scholar: literacy (7-8), religious knowledge (6-7), rhetoric (3-4), medicine (2-3)
- Commoner: one manual labor skill (6-7), physical endurance (5-6), local geographic knowledge (5-6)
- Outcast/Wanderer: survival (5-6), stealth (3-4), reading people (5-6), one oddball skill (3-4)

**Background flavor modifiers:**
The specific background the player chose adds further specialization. "Heir to a failing
shipping house" adds basic seamanship (2-3), accounting (3), and knowledge of specific trade
routes. "Self-made trader who cornered the spice market" adds expert appraisal for spices (8-9),
strong negotiation (8), and contacts in specific ports.

**Age modifiers:**
Older characters have more experience (higher skill levels in their domain) but potentially
lower physical capabilities. Younger characters have more room to grow.

## How Skills Affect Gameplay

Skill level changes what the character *perceives*, not just whether they succeed. Higher
skill reveals more information, more control, and more nuance in every interaction. The
same scene produces completely different narration depending on the character's expertise.

### The Gradient (Appraisal as Model)

This pattern applies to ALL skill domains. Appraisal demonstrates it concretely:

- **Untrained:** "It's a sword." No further detail.
- **Novice:** "The blade looks well-made, though you couldn't say exactly why."
- **Competent:** "Good bronze. The edge is straight and the balance feels right. Not
  ceremonial — this was made for use."
- **Skilled:** "The alloy is high-tin bronze, probably Cypriot copper based on the color.
  The tang is riveted, not cast-in, which means the smith knew what they were doing. There's
  a maker's mark near the hilt you don't recognize."
- **Expert:** "Cypriot copper, eastern tin. The proportions are slightly off — maybe 8% tin
  instead of 10 — which makes it harder but more brittle. Military contract work, not custom.
  The maker's mark is from the Enkomi district, third or fourth generation."

Apply this same gradient to every domain: **negotiation** (from "take it or leave it" to
reading the merchant's tells and extracting non-monetary concessions); **combat** (from
flailing panic to controlling tempo and exploiting openings); **reading people** (from
taking things at face value to narrating micro-observations that give genuine intelligence);
**persuasion** (from clumsy arguments to knowing which emotional buttons to push and when
to stop talking); **intelligence gathering** (from asking random strangers to systematically
cross-referencing sources without arousing suspicion).

At Expert and Master levels, Claude should narrate specific details that reward the player's
investment in that skill. The character doesn't just "succeed." They notice, control, and
extract value in ways that lower-skill characters literally cannot perceive.

## Skill Progression

### Mundane Skill Growth

Skills improve through meaningful use. Not grinding, not declaration, not timeskips. The
character does something challenging, and over time, they get better at it. Claude judges
progression narratively using the guidelines below.

#### What Counts as Meaningful Practice

Not all practice is equal. Claude weighs these factors when deciding if a skill advances:

**High growth value:**
- Using the skill under real stakes (lives, money, reputation on the line)
- Failing and then trying again with a different approach
- Applying the skill in a novel context (a dockside haggler negotiating with a noble)
- Learning from someone significantly better (a teacher at least 3 levels above)
- A crisis that forces improvisation beyond current ability

**Moderate growth value:**
- Routine professional use (a merchant's daily haggling, a soldier's drills)
- Sustained practice over weeks with incremental challenge increase
- Observing a master and then attempting to replicate what they saw

**Low or zero growth value:**
- Repetitive use against no challenge (haggling with someone who always agrees)
- Practice far below current ability (an expert swordsman drilling basics)
- Passive knowledge without application (reading about negotiation but never doing it)
- Time-skipped training montages with no specific challenge described

#### Growth Timescales (at average aptitude)

The scale is front-loaded. Getting competent is fast. Getting expert is slow. Getting
master is a lifetime.

**0 → 3 (Untrained to Novice):** Weeks to months. A few real experiences or a short
period of focused instruction. A merchant's son watching his father trade picks up the
basics in months.

**3 → 6 (Novice to Competent):** 1-3 years of regular practice with varied challenges.
An apprenticeship. A soldier's first years of service. A merchant's early career.

**6 → 10 (Competent to Skilled):** 3-8 years of sustained, challenging application.
This is where most professionals spend their career. A soldier who fights in several
campaigns. A merchant who trades across multiple markets and survives lean years.
Reaching 10 means you're the person others ask for help.

**10 → 11 (Skilled to Expert threshold):** The hardest single jump. 2-5 years of
high-level application against strong competition. Many skilled practitioners plateau
here permanently. Crossing into Expert requires talent (aptitude 7+), opportunity
(access to sufficiently challenging situations), or both.

**11 → 15 (Expert range):** Each level takes 1-3 years of sustained expert-level work.
The challenges required to grow are rarer. Growing from 11 to 13 might take 3-5 years.
From 13 to 15 another 3-5 years, because at this level you're competing against and
learning from the best in the region.

**15 → 16 (Expert to Master threshold):** May take years of seeking the most demanding
situations the skill domain offers. Some gifted experts plateau at 15 forever. Crossing
requires not just aptitude and practice but circumstances that can't be manufactured.

**16 → 20 (Master range):** Each level is years to decades. The higher you climb, the
slower it gets. 18+ may require decades and events that can't be planned. 20 is a
lifetime achievement, not a goal to pursue.

**Effective aptitude modifiers to these timescales:**
- Effective aptitude 1-2: timescales ×1.7 (much slower)
- Effective aptitude 3-4: timescales ×1.25 (somewhat slower)
- Effective aptitude 5-6: timescales ×1.0 (baseline)
- Effective aptitude 7-8: timescales ×0.75 (noticeably faster)
- Effective aptitude 9: timescales ×0.6 (significantly faster)
- Effective aptitude 10: timescales ×0.5 (half the time)

These are rough guides, not formulas. Claude should judge narratively based on what
the character has actually done, not count hours.

#### How the Player Experiences Growth

The player never sees "+1 to negotiation." They experience it through changing outcomes:

**The subtle shift:** "Something in the merchant's posture changed when you named your
price. Three months ago, you wouldn't have noticed. Today, you catch it: the slight
lean forward that means he expected you to go higher. You hold."

**The new capability:** "You find yourself reading the ledger more quickly than before.
The columns that used to require line-by-line checking now resolve into patterns. You
spot the discrepancy in the third entry without consciously looking for it."

**The retrospective realization:** The player attempts something that would have failed
earlier in the campaign and succeeds. Claude doesn't announce the growth. The player
realizes it through the difference in outcome.

#### Aptitude Ceilings by Tier

| Effective Aptitude | Realistic Ceiling | Can Push To (rare) |
|-------------------|------------------|-------------------|
| 1-2 | 8-9 (mid Skilled) | 10-11 (peak Skilled / low Expert) |
| 3-4 | 10-11 (peak Skilled / low Expert) | 12-13 (mid Expert) |
| 5-6 | 13-14 (mid-high Expert) | 15-16 (peak Expert / low Master) |
| 7-8 | 16-17 (low-mid Master) | 18-19 (high Master) |
| 9 | 18-19 (high Master) | 20 (peak) |
| 10 | 19-20 (peak Master) | 20 (peak) |

These are soft ceilings. Extraordinary circumstances can push past them. But for
most characters, aptitude determines where the plateau happens.

### Skill Decay

Skills that are not used degrade over time.

**Mortal decay rates (baseline):**

- Physical skills: ~1 level per year of complete disuse
- Craft/social skills: ~1 level per 2-3 years of disuse
- Knowledge skills: ~1 level per 5+ years of disuse

Decay slows as it approaches the character's background baseline. A merchant who stops
trading for 5 years drops from 7 to maybe 5-6 but retains the fundamentals their
upbringing instilled. Decay never drops below background baseline.

**Cultivation worlds:** Higher-realm cultivators retain skills far longer than mortals
due to Qi reinforcement. Foundation cultivators decay ~3x slower. Core Formation
cultivators are near-immune. Nascent Soul cultivators are functionally immune to skill
decay. See `cultivation-mechanics.md` Part 1 (Skill Decay by Cultivation Tier) for
full rates and narrative implications.

### Cultivation Progression

Cultivation follows different rules than mundane skills because it's a physiological
transformation, not a learned behavior. For ALL cultivation mechanical systems, see
`cultivation-mechanics.md` Part 1. This includes: cultivation combat power scale (1-50+),
realm progression timescales, root quality and sub-tiers, technique grading, and
cultivation vs mundane skill growth.

## GM Implementation Notes

**Don't overthink the math.** The skill system should feel organic, not calculated. Claude
should maintain a rough mental model of each skill's level and progress, and let the
narrative flow from that model. If it feels like the character should succeed at something
given their experience, they succeed. If it feels like they'd struggle, they struggle. The
levels are guidelines for consistency, not a simulation engine.

**Surprise the player.** Sometimes a skill manifests in unexpected ways. A character with
high reading-people skill might notice their ally is about to betray them from a subtle
change in behavior, delivered as an offhand observation in the narration. The player gets
the information and can act on it, but it was their CHARACTER's skill that earned it, not
a plot device.

**Let skills create asymmetry.** Two players in the same world with different skills would
experience the same scene completely differently. One sees a marketplace. The other sees
opportunity, risk, fake goods, a nervous merchant, and the tax collector's man watching from
the corner. This asymmetry is the reward for building a specific character rather than a
generic adventurer.

**Progression is a reward, not a guarantee.** The player should feel their character growing
over time, but growth is not automatic. A character who avoids challenges, plays it safe,
and never pushes their limits won't advance. A character who seeks out difficult situations,
learns from failure, and finds good teachers will advance noticeably faster. This creates a
natural incentive structure: the world rewards engagement.
