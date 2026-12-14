# Cultivation Mechanics

The complete reference for cultivation in this world. Contains BOTH the mechanical systems
(scales, progression timescales, technique grading, root quality) AND the narrative
experience (what cultivation feels like, how to narrate breakthroughs, tradition-specific
approaches).

For mundane skills (0-20 scale), aptitudes, and the universal competitive resolution
system, see `skill-system.md`. For non-cultivation supernatural systems (magic, divine,
psionic, tech), see `supernatural-narration.md`.

## Table of Contents

**Part 1: Mechanical Systems** (consolidated from skill-system.md)
1. Cultivation Skill Categories (combat techniques, technical skills, combat power)
2. Cultivation Technical Skills Table and Realm Soft-Caps
3. Technique Quality and Realm Ceilings
   - Technique grading (Mortal through Dao)
   - Ceiling effects and advancement limits
   - Approach categories: Following, Modifying, Creating
4. Cultivation Combat Power Scale (1-50+)
5. Cultivation Skill Growth and Aptitudes
6. Skill Decay by Cultivation Tier
7. Cultivation Progression
   - What drives progress (meditation, combat, resources, techniques)
   - Realm Progression Timescales
   - Root Quality and Sub-Tiers (Dim, Bright, Radiant, Transcendent)
   - How the Player Experiences Cultivation Progress
   - Cultivation vs Mundane Skill Growth

**Part 2: Narrative Experience**
8. Universal Principles (body as instrument, meridians, dantian, Qi states, techniques)
9. Realm 1: Qi Condensation
10. Realm 2: Foundation Establishment
11. Realm 3: Core Formation
12. Realm 4: Nascent Soul
13. Realm 5: Fifth Realm (theoretical)
14. Tradition-Specific Approaches
15. Player Choices During Cultivation


---

## Part 1: Mechanical Systems

These sections define the numerical scales, progression timescales, technique grading,
and root quality mechanics for cultivation. They were consolidated here from
`skill-system.md` so that all cultivation-specific mechanics live in one file.

For mundane skills (0-20 scale), aptitudes, and the universal competitive resolution
system, see `skill-system.md`.

### Cultivation Skill Categories

*Qi/cultivation system:* Cultivation skills are tracked on the **cultivation scale (0-50+)**,
the same scale as cultivation combat power. They are NOT on the 0-20 mundane scale because
they are Qi-dependent abilities that scale with realm, not human limits. A mortal cannot
learn them at all. They fall into three categories:

**A) Combat cultivation techniques** (0-50+ scale):
Qi projection, movement techniques, body reinforcement, weapon Qi channeling, defensive
Qi barriers — each tracked separately. These combine with the cultivator's realm-based
combat power to determine fighting effectiveness. A Core Formation cultivator (combat power
22) with excellent Qi projection technique (28) and poor movement technique (17) is
devastating at range but vulnerable to a fast close-range fighter.

**B) Cultivation-specific technical skills** (0-50+ scale, gated by realm):
Non-combat disciplines requiring Qi manipulation. Each has a minimum realm to even begin
practicing, and advancement is soft-capped by the practitioner's current realm (you can't
develop a skill far beyond what your Qi reserves and control allow).

| Skill | Min Realm | Description |
|-------|-----------|-------------|
| Qi Forging | Mid Foundation | Channeling Qi into metal during smithing. Enhanced weapons, reinforced tools. Requires BOTH mundane smithing (0-20) AND Qi forging (0-50+). A master smith (mundane 18) with poor Qi forging (8) makes beautiful but barely enhanced weapons. A mediocre smith (mundane 6) with strong Qi forging (20) ruins the base metalwork. Both skills must be high. |
| Medical Cultivation | Early Foundation | Qi-enhanced healing: accelerated wound closure, infection purging, bone setting. Higher levels: organ repair, meridian restoration. Shulvani tradition excels. Also requires mundane medicine skill for diagnosis. |
| Meridian Diagnosis | Mid Foundation | Reading another person's Qi flow to assess health, cultivation state, injuries, blockages. Shulvani specialize (Devashura does this through touch). |
| Spiritual Perception | Qi Condensation | Active Qi scanning of surroundings. Detecting cultivators, Qi beasts, Spirit Stones, wards. Range and clarity scale with skill level. |
| Alchemy / Pill Refinement | Foundation | Systematic Qi-infused preparation of medicinal compounds. Currently proto-state (nobody above skill ~5-8). Seijin closest to breakthrough methodology. |
| Formation Maintenance | Foundation | Sustaining Qi link during formation cultivation. Jade Throne only. Must be trained from day one of cultivation, cannot be added later. |
| Formation Leadership | Core Formation | Directing amplified Qi from formation members. Requires formation maintenance skill AND sufficient realm to handle the amplified output. |
| Architectural Reinforcement | Foundation | Pressing Qi into stone, mortar, or wood during construction. Creates structures of unusual durability. Fades over decades without maintenance. Reshal tradition excels. |
| Beast Communion | Qi Condensation | Sensing and influencing Qi beast behavior. Not mind control. Reading territorial markers, calming aggression, establishing non-threatening presence. Steppe shamans and the Zhouric Listening are the most developed traditions. |
| Weather Reading | Foundation | Sensing atmospheric Qi patterns to predict weather. Tideborn tradition specializes. Ashari have the most refined long-range capability. |
| Qi-Enhanced Navigation | Foundation | Using spiritual perception for maritime or overland navigation. Sensing currents, reefs, landmasses beyond visual range. Tideborn and Tessavai chant-adapted practice. |
| Soul Projection | Nascent Soul | Projecting consciousness outside the body. Range 1-3 km at peak. Duration 15-30 min. Body vulnerable during projection. |

**Realm soft-caps for cultivation technical skills:**

| Realm | Practical Skill Cap | Notes |
|-------|-------------------|-------|
| Qi Condensation (power 1-5) | ~5-8 | Limited Qi reserves constrain what's possible |
| Foundation (power 6-15) | ~15-18 | Enough control for most technical applications |
| Core Formation (power 16-30) | ~25-30 | Full access to all but the most demanding techniques |
| Nascent Soul (power 31-50) | ~40-50 | Effectively uncapped within current knowledge |
| Fifth Realm (power 51+) | 50+ | Unknown territory |

These are soft caps, not hard walls. A Foundation cultivator obsessively focused on one
technical skill (like Devashura's medical cultivation) might reach 18-20 through decades
of specialized practice. But most Foundation cultivators who split time between combat
training, meditation, and technical skills will have technical skills in the 8-14 range.

**Cultivation technical skills vs mundane skills interaction:**

Many cultivation technical skills require a mundane skill partner:
- Qi Forging requires mundane smithing (what's the weapon's physical quality?)
- Medical Cultivation requires mundane medicine (can you diagnose before you treat?)
- Architectural Reinforcement requires mundane engineering (is the structure sound?)
- Beast Communion is enhanced by mundane animal husbandry (do you understand the animal?)

The final result depends on BOTH. A cultivator with Qi Forging 20 but mundane smithing 4
is like a powerful engine in a badly built car. The Qi enhancement is wasted on poor
metalwork. This is why the best Qi-smiths are cultivators who apprenticed as smiths BEFORE
discovering their spiritual roots, or who maintained dual training for decades.

**C) Cultivation combat power** (1-50+ scale, realm-determined):
This is the cultivator's overall combat rating determined primarily by their realm and
sub-level. See "Cultivation Combat Power Scale" below for the full breakdown.
Combat techniques (category A) modify effective combat performance, but the base number
comes from realm progression.


### Technique Quality and Realm Ceiling

Cultivation techniques (both combat and technical) are not universal tools that scale
infinitely. Every technique has a **realm ceiling**: the highest realm at which it remains
effective. Beyond that ceiling, the technique becomes inadequate, inefficient, or actively
dangerous. This ceiling is determined by who created the technique, for what purpose, and
at what level of understanding.

**Why techniques have ceilings:**

A technique is a structured method of manipulating Qi. The Qi dynamics at Qi Condensation
are fundamentally different from those at Core Formation. Meridian pathways that handle
QC-level energy flow can't handle the volume and pressure of Core Formation Qi. A breathing
pattern designed for early Foundation doesn't account for the Qi core that forms at Core
Formation. A combat technique built around Foundation-level speed becomes useless when
Nascent Soul opponents move at speeds the technique's creator never imagined.

The creator's realm is the hard upper bound on what a technique CAN address, because the
creator can only design for dynamics they've personally experienced. A Foundation cultivator
who creates a sword technique cannot anticipate how Core Formation Qi projection changes the
geometry of combat. They can create an excellent Foundation technique, but it will fail or
plateau when the practitioner advances beyond what the author understood.

**Technique grading:**

| Grade | Realm Coverage | Typical Creator | Availability |
|-------|---------------|-----------------|-------------|
| Mortal-grade | Qi Condensation only (skill 1-5) | Late QC or early Foundation cultivator | Common. Self-taught cultivators often develop these. Market stalls sell scrolls. Most are mediocre. |
| Earth-grade | QC through Foundation (skill 1-15) | Mid-to-late Foundation cultivator | Uncommon. Sect standard training manuals. Some traded between sects. |
| Sky-grade | QC through Core Formation (skill 1-30) | Core Formation cultivator | Rare. Sect core techniques. Heavily protected. Not traded. |
| Heaven-grade | QC through Nascent Soul (skill 1-50) | Nascent Soul cultivator | Extremely rare. A handful exist per tradition. Sect master-level secrets. Wars have been fought over these. |
| Dao-grade | All realms including theoretical fifth (skill 1-50+) | Unknown. Possibly requires fifth-realm understanding | Theoretical. May not exist yet. If the fifth realm has been achieved in the distant past, fragments might survive in ruins or ancient texts. |

**What happens at a technique's ceiling:**

When a cultivator reaches the ceiling of their technique, they experience:
- **Diminishing returns:** Practice still works but each increment is smaller. A Foundation
  technique at Core Formation level gives maybe 60-70% of the advancement rate that a
  proper Sky-grade technique would.
- **Efficiency loss:** The technique wastes Qi. Movements that were precise at Foundation
  become sloppy at Core Formation because the Qi dynamics don't match. More energy spent
  for less result.
- **Skill cap:** The cultivation skill (0-50+ scale) hits a hard wall. An Earth-grade Qi
  projection technique caps the practitioner's Qi projection skill at roughly 15-18 no
  matter how long they practice. To advance further, they need a Sky-grade technique.
- **Risk at breakthrough:** Using a lower-grade technique during realm breakthrough
  increases failure and injury risk. The technique's Qi pathways weren't designed for
  the energy dynamics of the new realm.

**Technique ceiling vs realm soft-cap:**

Both limit advancement, but differently:
- **Realm soft-cap** (from the cultivation technical skills table): you can't develop a skill
  far beyond what your current Qi reserves allow. A Foundation cultivator caps around 15-18
  even with a Heaven-grade technique.
- **Technique ceiling**: your technique stops being effective beyond its designed realm. A
  Core Formation cultivator with an Earth-grade technique caps around 15-18 even though
  their realm could support skill 25-30.

The LOWER of the two applies. A Foundation cultivator with a Heaven-grade technique is
still capped by their realm (~15-18). A Core Formation cultivator with an Earth-grade
technique is capped by the technique (~15-18). Only when both realm AND technique quality
are high does the cultivator reach their full potential.

**Implications for the world:**

This is why sects exist. A lone cultivator with a mortal-grade technique they invented
themselves will plateau at mid-QC and never advance. A sect pools knowledge across
generations: Core Formation masters create Sky-grade techniques that Foundation students
can grow into. Nascent Soul elders create Heaven-grade techniques that sustain the sect's
best cultivators for centuries.

This is why technique theft is one of the most serious crimes in cultivation society. The
Jade Throne's formation cultivation technique is Heaven-grade (created by Nascent Soul
cultivators over generations). If the Seijin stole it, they wouldn't just gain a combat
advantage. They'd gain a technique that works at every realm, which is worth more than
any territory or resource.

This is why cultivation traditions differ so much. The Ashari developed slowly and
contemplatively, producing techniques optimized for longevity and perception that work
beautifully at Nascent Soul but are useless in combat. The steppe shamans developed fast,
intuitive techniques through ordeal that produce exceptional early-realm combat cultivators
but provide no path beyond Core Formation. Each tradition's techniques reflect the priorities
and realm achievements of their historical creators.

**Technique modification and evolution:**

Higher-realm cultivators can sometimes modify or extend lower-grade techniques, but realm
alone is not sufficient. There is a fundamental difference between following a technique
and understanding one well enough to change it or create something new.

**Three levels of technique engagement:**

**Following (execution):** Performing a technique as taught. Requires the minimum realm,
adequate spiritual roots, and basic relevant aptitudes. Most cultivators spend their
entire lives here. A soldier follows orders; they don't write doctrine. Following a
Heaven-grade technique well is itself a significant achievement that takes decades of
practice. No special aptitude requirements beyond what the technique demands physically.

**Modifying (adaptation):** Taking an existing technique and extending, adapting, or
combining it with insights from another source. This requires:
- Realm at or above the technique's current ceiling (you must have experienced what
  the technique doesn't cover)
- Deep mastery of the technique being modified (cultivation skill within 3-5 of the
  technique's ceiling, not just basic proficiency)
- **Reasoning 7+** (understanding the structural logic of why the technique works)
- **Perception 7+** (sensing where the technique's Qi dynamics break down at higher levels)
- **Relevant skill-specific affinity +1 or better** for the technique domain
- Years to decades of focused work. This is not a quick fix.

A Core Formation cultivator with Reasoning 5 and Perception 6 can follow a Sky-grade
technique flawlessly and fight brilliantly with it. They will never successfully modify
it because they don't understand WHY it works, only THAT it works. Their body knows the
movements. Their mind doesn't grasp the underlying Qi principles.

**Creating (origination):** Developing a new technique from scratch or synthesizing
something fundamentally new from multiple traditions. The rarest and most demanding
intellectual and spiritual achievement in cultivation. This requires:
- Realm sufficient to have experienced the Qi dynamics the technique will address
  (a Foundation cultivator can create Foundation techniques, not Core Formation ones)
- **Reasoning 8+** (analytical understanding of Qi dynamics at a theoretical level)
- **Perception 8+** (sensing subtle Qi patterns that existing techniques miss)
- **Creativity 7+** (the ability to conceive approaches no existing tradition uses)
- **Multiple skill-specific affinities in relevant domains** (a creator needs to be
  naturally gifted at the specific type of Qi manipulation, not just generically talented)
- Broad exposure to multiple approaches (creators who've only trained in one tradition
  tend to recreate variations of what they already know, not genuine innovations)
- Decades of dedicated work, often with many failures along the way

**Why technique creation is rare:** The aptitude requirements (Reasoning 8+, Perception 8+,
Creativity 7+) filter out ~95% of cultivators. Of the rest, most lack the decades of focused
time. True creation (a new Earth-grade or Sky-grade technique) happens roughly once per
generation per tradition. Mortal-grade techniques are relatively common (simple QC dynamics).
Sky-grade and above are rare because they require Core Formation or Nascent Soul creators
with exceptional aptitude who dedicate years to creation instead of advancement.

**NPC technique creators:** These exist in each world's NPC data. Their aptitude profiles
explain their capabilities. For Othara specifically: Keisho (analysis/modification), Renqai
(adaptation, not creation), Deshani (radical synthesis via Creativity 10), Devashura
(intuitive medical innovation via Empathy 10). Each exemplifies a different path to technique
work, determined by their unique aptitude profile.

**For the player:**

The player never sees technique grades. They experience ceilings through narration: "Your
Qi projection feels strained, as if you're pushing water through a pipe that's too narrow."
Finding, earning, or creating a better technique becomes a meaningful quest. When they
acquire one, narrate the relief: "The new breathing pattern feels like opening a window in a
stuffy room."

If the player wants to modify or create techniques, Claude evaluates their aptitudes
honestly. A character with Reasoning 5 encounters realistic friction (the body knows the
movements but the mind can't grasp the principles). A character with Reasoning 9 and
Creativity 8 who studies multiple traditions might have genuine insight opportunities.
Claude tracks technique grades, ceilings, and approach limits internally.

### Cultivation Combat Power Scale

**This is a SEPARATE scale from mundane skills.** Cultivation combat power measures a
cultivator's overall combat capability, which is determined by their realm, sub-level,
and accumulated Qi reinforcement. It does NOT replace their mundane skills. A cultivator
has both a cultivation power rating AND separate mundane skill ratings.

**Scale: 1-50 (extensible beyond 50 for theoretical higher realms)**

| Realm | Level Range | Skill Range | Per Level | Notes |
|-------|-------------|-------------|-----------|-------|
| Qi Condensation | 1-10 | 1-5 | ~0.5 | Technique and weapons dominate outcomes |
| Foundation | 1-10 | 6-15 | ~1.0 | Each level meaningful. Level starts to outweigh technique |
| Core Formation | 1-10 | 16-30 | ~1.5 | Large increments. Level difference usually decisive |
| Nascent Soul | 1-10 | 31-50 | ~2.0 | Enormous increments. 2-3 level gap is overwhelming |

**Extensibility beyond 50:** If a cultivator achieves the theoretical fifth realm (currently
unachieved by anyone on the continent), the scale extends naturally:

| Realm | Level Range | Skill Range | Per Level | Notes |
|-------|-------------|-------------|-----------|-------|
| Fifth Realm | 1-10 | 51-80 | ~3.0 | Hypothetical. Each level represents a qualitative expansion beyond anything the current world has seen |
| Sixth Realm (if it exists) | 1-10 | 81-120 | ~4.0 | Purely theoretical. Included for scale extensibility |

The per-level increment grows with each realm because higher realms represent qualitatively
greater transformations. The gap between Nascent Soul level 5 and level 6 is larger in
absolute terms than the gap between Foundation level 5 and level 6.

**How the two scales interact:**

A cultivator's mundane skills and cultivation skills are separate tracks on separate scales:
- **Sword technique** (mundane, 0-20): How well they wield a sword. Stance, timing,
  footwork, reading opponents. A mortal skill.
- **Qi projection technique** (cultivation, 0-50+): How effectively they project and shape
  Qi in combat. A Qi-dependent skill.
- **Cultivation power** (1-50+): How much raw Qi their body holds, how fast they move,
  how hard they hit. Determined by realm + sub-level.

In cultivator combat, ALL THREE matter. A Foundation-5 cultivator (combat power 10) with
sword technique at mundane 13 (expert swordsman) and Qi projection at cultivation 12
(solid Foundation technique) is a better fighter than a Foundation-7 cultivator (combat
power 12) with sword technique at mundane 5 (competent) and Qi projection at cultivation
14. The first has less raw power but far superior blade work and comparable Qi skills.

**When cultivation power dominates:** At large realm gaps, cultivation power overwhelms
everything. A Core Formation cultivator with mediocre sword skill (mundane 6) and average
Qi projection (cultivation 18) still defeats a Foundation expert swordsman (mundane 14,
cultivation 13) because the raw speed, strength, and Qi output make technique differences
irrelevant. Rule of thumb: a full realm gap (10+ cultivation power points) negates mundane
and cultivation technique advantages. Within the same realm, technique is decisive.

**When mundane skill matters most:**
- Cultivator vs cultivator of similar realm (power is close, technique decides)
- Non-combat skills (cultivation power doesn't make you a better negotiator, cook, or spy)
- Situations where Qi use is restricted (exhaustion, warded areas, social settings)
- Mundane-paired cultivation skills (Qi forging quality depends on mundane smithing)

**Qi beasts use the cultivation scale, not the mundane scale.** A 50-year Qi beast at
combat power 15 fights on the cultivation scale. Its "technique" is instinct and natural
weapons, roughly equivalent to mundane skill 8-10 (skilled predator) but not tracked
separately. See the world's Layer 9 beast equivalence tables for details.


### Cultivation Skill Growth and Aptitudes

**Growth follows the same principles but different scales:**
Supernatural abilities grow through meaningful practice, influenced by aptitude.

For cultivation skills (0-50+ scale): growth follows the cultivation progression timescales,
gated by realm. A Foundation cultivator can practice Qi forging for decades and reach skill
15-18, but they will not reach 25 without advancing to Core Formation. The Qi reserves and
control simply aren't there. Advancing your realm unlocks higher potential for all your
cultivation skills, though you still need to practice each one individually.

Cultivation-specific aptitudes that influence technical skill growth:
- **Perception** and **Endurance**: affect most cultivation skills (sensing and sustaining)
- **Dexterity**: affects Qi forging, medical cultivation, alchemy (precision of Qi control)
- **Empathy**: affects beast communion, meridian diagnosis (reading living Qi signatures)
- **Reasoning**: affects alchemy, formation techniques (systematic/analytical approaches)
- **Memory**: affects formation patterns, complex multi-step cultivation techniques

Skill-specific affinities apply to cultivation skills just as they do to mundane ones. A
cultivator might have Perception 7 but affinity +2 for spiritual perception (effective 9)
and affinity -1 for weather reading (effective 6). Natural talent for one Qi application
doesn't guarantee talent for all of them.

### Skill Decay by Cultivation Tier

Cultivation level profoundly affects skill decay. Higher-realm cultivators retain skills
far longer than mortals due to Qi reinforcement of brain, nervous system, and muscle memory.

For mortal and Qi Condensation decay rates, see `skill-system.md` Skill Decay section.

**Foundation Establishment (greatly reduced decay):**

Qi-reinforced neural pathways and muscle memory. Foundation cultivators retain physical
skills roughly 3x longer than mortals, and mental/social skills almost indefinitely
unless decades pass without use.
- Physical skills: ~1 level per 3-4 years of complete disuse
- Craft/social/knowledge skills: negligible decay unless 5+ years of total disuse

**Core Formation (near-immunity):**

The Qi core stabilizes the entire body, including cognitive function. Core Formation
cultivators can set aside a skill for years and pick it up with only a brief
reacclimation period (days to weeks of practice to shake off rust, not months to relearn).
- Physical skills: ~1 level per decade of complete disuse
- Mental/social/craft skills: effectively no decay

**Nascent Soul (functionally immune):**

The nascent soul preserves all learned patterns with near-perfect fidelity. A Nascent Soul
cultivator who hasn't held a sword in 30 years can pick one up and fight at perhaps 1 level
below their peak within minutes. Knowledge, languages, social skills: no measurable decay.
This is one of the subtle but profound advantages of high-realm cultivation that mortals
rarely appreciate.

**Narrative implication:** This means long-lived cultivators accumulate skills without losing
them. A 160-year-old Nascent Soul cultivator who learned navigation as a young man, studied
medicine for a decade in his 50s, and spent 30 years on diplomacy still has all three at or
near their peak levels. This is part of why cultivators become so dangerous politically: they
don't just live longer, they accumulate capabilities that mortals can't match because mortals
lose skills as fast as they gain new ones.


### Cultivation Progression

Cultivation follows different rules than mundane skills because it's a physiological
transformation. See `cultivation-mechanics.md` for the full experiential guide (what
cultivation feels like, meridian architecture, Qi states, tradition-specific approaches,
and how to narrate breakthroughs). This section covers the mechanical progression rules.

#### What Drives Cultivation Progress

**Daily meditation (the baseline):** All cultivators meditate daily. This is the minimum
required to maintain their current level and make incremental progress. Without daily
meditation, a cultivator doesn't advance and may slowly regress. Daily meditation alone
produces the slowest possible advancement.

**Spirit Stone access:** Meditating with Spirit Stones dramatically accelerates Qi
absorption and refinement. The higher the realm, the more critical this becomes. A
Foundation cultivator without Spirit Stones advances at maybe 30-40% the speed of one
with adequate supply. A Core Formation cultivator without them barely advances at all.

**Technique quality:** Better techniques (as developed by each tradition) use Qi more
efficiently. A Seijin analytical technique might achieve the same result in 70% of the
time of a crude self-taught method. Technique matters most at Foundation and Core
Formation where the complexity of Qi manipulation increases.

**Environmental Qi density:** Meditating in a Qi-rich location (near Spirit Stone
deposits, old-growth forests with subsoil deposits, high-altitude mountain caves)
accelerates progress. This is why sects control Qi-rich territory and why training
grounds are strategic assets.

**Combat and crisis:** Actual combat with Qi usage can trigger breakthroughs or
consolidate recent gains. The stress of life-threatening Qi expenditure sometimes
forces the body to adapt in ways that peaceful meditation doesn't. This is not reliable
and can also cause injury, but it explains why combat cultivators sometimes advance
faster than cloistered ones.

**Alchemy (proto-state):** Current proto-alchemical preparations offer +1-2% improvement
(barely measurable). If the alchemy breakthrough occurs during the campaign, first-gen
pills might offer +3-4% to advancement speed. This is marginal but meaningful over years.

#### Realm Progression Timescales

These are baseline timescales for someone with bright spiritual roots, decent technique,
and adequate (not exceptional) Spirit Stone access. Modify for root quality, tradition,
resources, and aptitude.

**Qi Condensation (cultivation power 1-5):**
- Full realm: 1-5 years
- Per level within realm: 1-6 months at early levels, 6-12 months at later levels
- The "easy" realm. Anyone with spiritual roots and basic instruction gets through this.
  Dim roots: 2-8 years. Radiant roots: 6 months to 2 years.

**Foundation Establishment (cultivation power 6-15):**
- Full realm: 5-15 years
- Per level: 6-18 months
- This is where most cultivators spend the bulk of their career. Dim roots plateau at
  level 5-8 of Foundation (cultivation power 10-13). Bright roots can push through but
  it takes the full 15 years. The body transformation is physically demanding.
- Breakthrough to Core Formation: ~10% failure rate. Failed breakthrough may result in
  stalling (stuck at peak Foundation) or meridian damage (regression).

**Core Formation (cultivation power 16-30):**
- Full realm: 15-30 years
- Per level: 1.5-3 years
- Every level represents years of deep, focused work. Progress requires Spirit Stones
  (not optional at this realm), quality technique, and long periods of meditation in
  Qi-rich environments. Bright roots slow significantly in late Core Formation.
- Breakthrough to Nascent Soul: ~25% failure rate (reduced 3-4% with first-gen alchemy
  pills if available). Failed breakthrough is potentially lethal. Many Core Formation
  cultivators choose never to attempt it.

**Nascent Soul (cultivation power 31-50):**
- Full realm: 30-60+ years
- Per level: 3-6+ years
- The longest and most demanding realm. Progress at this level is not just about Qi
  accumulation but about deepening the nascent soul's coherence and understanding.
  Only radiant and transcendent roots reach this realm. Beast cores are commonly used
  as catalysts for advancement.
- Breakthrough to Fifth Realm: unknown failure rate (probably near-certain death on
  failure). No confirmed attempts. The requirement (personal Dao affinity discovery)
  is unknown to all living cultivators.

**Fifth Realm (cultivation power 51-80, theoretical):**
- No data exists. If achieved, progression timescales are unknown.
- Claude should narrate fifth-realm advancement (if it ever occurs) as fundamentally
  different from lower realms: not accumulation but deepening alignment with natural
  law. Each advance changes the cultivator's relationship with reality itself.

#### Root Quality and Sub-Tiers

Each root quality (dim, bright, radiant, transcendent) has four sub-tiers: **low, mid,
high, and peak**. Sub-tier affects advancement speed, how close to the ceiling the
cultivator can realistically reach, breakthrough success rates, and Qi absorption
efficiency. Two cultivators with the same root quality but different sub-tiers will
have noticeably different trajectories over decades.

**Dim Roots (~50% of root-holders)**

| Sub-Tier | QC Time | Foundation Time | Realistic Ceiling | Notes |
|----------|---------|-----------------|-------------------|-------|
| Low Dim | 4-8 yr | Stalls early-mid Foundation (3-5) | Foundation 3-5 | Barely functional. Many abandon cultivation. |
| Mid Dim | 3-6 yr | 12-20 yr, stalls mid Foundation (5-7) | Foundation 5-7 | Typical dim root. Useful for manual/utility cultivation. |
| High Dim | 2-5 yr | 10-15 yr, stalls late Foundation (7-9) | Foundation 7-9 | Best dim outcomes. Solid Foundation cultivator with effort. |
| Peak Dim | 2-4 yr | 8-14 yr, can push to Foundation 10 | Foundation 10, vanishingly rare CF breakthrough | Borderline bright. With exceptional technique and resources, might attempt CF breakthrough (very high failure rate). |

**Bright Roots (~35% of root-holders)**

| Sub-Tier | QC Time | Foundation Time | Core Formation Time | Realistic Ceiling | Notes |
|----------|---------|-----------------|---------------------|-------------------|-------|
| Low Bright | 2-4 yr | 8-15 yr | 20-30 yr, often stalls mid CF | Mid Core Formation (4-6) | Reaches CF but struggles to advance within it. |
| Mid Bright | 1-3 yr | 6-12 yr | 15-25 yr | Late Core Formation (7-9) | Solid CF cultivator with sustained effort. |
| High Bright | 1-2 yr | 5-10 yr | 12-22 yr | Peak Core Formation (10) | Can fully realize CF potential. Theoretical NS breakthrough possible but extremely unlikely (~5-10% success). |
| Peak Bright | 6mo-2 yr | 4-8 yr | 10-20 yr | CF 10, rare NS breakthrough possible | Borderline radiant. With Heaven-grade techniques and decades of preparation, NS breakthrough becomes a real gamble (~15-20% success). |

**Radiant Roots (~12% of root-holders)**

| Sub-Tier | QC Time | Foundation Time | Core Formation Time | Nascent Soul Time | Realistic Ceiling | Notes |
|----------|---------|-----------------|---------------------|-------------------|-------------------|-------|
| Low Radiant | 1-2 yr | 5-10 yr | 12-25 yr | 40-60+ yr, often stalls | Early-mid Nascent Soul (3-6) | Reaches NS but may never consolidate. |
| Mid Radiant | 6mo-1.5 yr | 4-8 yr | 10-20 yr | 30-50 yr | Mid-late Nascent Soul (5-8) | Solid NS cultivator with proper resources. |
| High Radiant | 6mo-1 yr | 3-7 yr | 8-18 yr | 25-45 yr | Late-peak Nascent Soul (8-10) | Can fully realize NS potential. |
| Peak Radiant | 3mo-1 yr | 2-6 yr | 7-15 yr | 20-40 yr | NS 10, theoretical 5th realm candidate | Borderline transcendent. Among the best non-transcendent cultivators possible. |

**Transcendent Roots (~3% of root-holders, ~1 in 300,000-400,000 total population)**

| Sub-Tier | QC Time | Foundation Time | Core Formation Time | Nascent Soul Time | Ceiling | Notes |
|----------|---------|-----------------|---------------------|-------------------|---------|-------|
| Low Transcendent | 3mo-1 yr | 3-7 yr | 8-18 yr | 25-45 yr | Peak NS, possible 5th realm | Fast but not dramatically faster than peak radiant. Advantage is in ceiling, not speed. |
| Mid Transcendent | 2-8 mo | 2-5 yr | 6-15 yr | 20-35 yr | 5th realm accessible | The "expected" transcendent. With proper technique and resources, 5th realm is a realistic lifetime goal. |
| High Transcendent | 1-6 mo | 1-4 yr | 5-12 yr | 15-30 yr | 5th realm likely | Progression noticeably faster at every stage. Fewer bottlenecks. |
| Peak Transcendent | 1-4 mo | 1-3 yr | 4-10 yr | 10-25 yr | 5th realm and possibly beyond | Once-in-an-era talent. Renqai, Vasherai, and Deshani likely had peak or high transcendent roots. |

**How sub-tiers affect gameplay:**

Sub-tier is NEVER revealed numerically to the player. They experience it through:
- **Speed of progress:** A high-bright cultivator notices they advance faster than peers
  of the same root quality. "The technique that took your training partner three months
  clicks for you in six weeks."
- **Ceiling friction:** A low-bright cultivator hits resistance earlier in Core Formation.
  "The meditation that worked at Foundation level produces diminishing returns. Your Qi
  circulation feels like it's pushing against something that won't give."
- **Breakthrough risk:** Higher sub-tiers have slightly better breakthrough odds. The
  difference between low and peak within a tier is roughly 5-10% on breakthrough success.
- **Qi absorption rate:** Higher sub-tiers absorb ambient Qi and Spirit Stone energy more
  efficiently. Same resources, faster results.

**Sub-tier is fixed at birth.** Herbal preparations, training quality, and technique
can push a cultivator toward the upper end of what their sub-tier allows, but cannot
change the sub-tier itself. A mid-bright cultivator with perfect training reaches
their mid-bright ceiling faster and more reliably, but they don't become high-bright.

**Claude assigns sub-tier during character creation** (or screening, for cultivator
characters) based on narrative context and the world's distribution. Within each root
quality, the sub-tier distribution is roughly: 30% low, 35% mid, 25% high, 10% peak.
This means peak sub-tiers are rare even within their root quality: a peak-bright
cultivator is roughly 10% of 35% of 1% of the population, or about 1 in 30,000 people.

#### How the Player Experiences Cultivation Progress

Never announce advancement numerically. Narrate it through physical changes ("your grip
leaves finger-shaped dents in the wood"), perception shifts ("the merchant's Qi signature
reads differently today"), and combat differences ("the bandit's sword swings feel slower").
Realm breakthroughs are the most significant narrative events in a cultivator's life. See
`cultivation-mechanics.md` for full narration guidance by realm and tradition.

#### Cultivation vs Mundane Skill Growth

A cultivator has BOTH cultivation power AND mundane skills. They grow independently:

- **Cultivation power** grows through meditation, Spirit Stones, Qi-rich environments,
  and combat. It's a physiological transformation.
- **Mundane skills** (sword technique, negotiation, herbalism) grow through practice,
  just like anyone else's. Being a powerful cultivator doesn't make you a skilled
  negotiator.

A cultivator who meditates for a year and fights occasionally will advance in cultivation
power but may not improve their sword technique much (routine meditation doesn't challenge
technique). A cultivator who spends a year as a merchant will improve their negotiation
and trade skills but advance in cultivation only as fast as daily meditation allows.

The player must make choices about how to spend their time. Everything has an opportunity
cost. This is by design.

---

## Part 2: Narrative Experience

What a cultivator physically DOES at each realm, what they experience internally, how
breakthroughs work, what can go wrong, and where traditions diverge. This is the GM's
guide to narrating the lived experience of cultivation.

## Universal Principles

Before diving into realms, these principles apply to ALL cultivation in Othara:

### The Body Is the Instrument

Cultivation is not abstract. It happens IN the body. Qi flows through physical pathways
(meridians), pools in a physical location (the dantian, located in the lower abdomen),
and transforms physical tissue (bones, organs, muscles, nerves). A cultivator's daily
practice is as physical as a blacksmith's work at the forge. They sweat. Their muscles
ache. Their bones feel pressure. The process is intimate, uncomfortable, and deeply
personal. No two bodies respond to Qi in exactly the same way.

### Meridians Are the Architecture

The human body contains 12 primary meridians and 8 extraordinary meridians. Primary
meridians are the major highways of Qi flow, connecting the dantian to the limbs, organs,
and sensory centers. Extraordinary meridians are deeper, slower channels that regulate
the overall balance and capacity of the system.

In a mortal, all meridians are closed (dormant). Spiritual roots are the innate capacity
for meridians to OPEN. Root quality (dim through transcendent) determines how many
meridians can fully open, how wide they become, and how efficiently they carry Qi.
Sub-tier (low through peak) determines the refinement of that capacity.

Meridian opening is not binary. A meridian progresses from sealed → cracked → partially
open → fully open → refined → tempered. Each stage changes how Qi flows through it.
A partially open meridian leaks Qi. A fully open one carries it cleanly. A tempered one
carries it with amplified efficiency. This gradient is what makes cultivation a process
of years, not moments.

### The Dantian Is the Core

The dantian is a physical location in the lower abdomen (roughly three finger-widths
below the navel, centered in the body). In mortals it is inert. In cultivators it
becomes an active Qi reservoir, processor, and eventually generator.

The dantian's development tracks realm progression:
- **Qi Condensation:** Dantian awakens, begins storing gaseous Qi
- **Foundation Establishment:** Dantian expands, Qi liquefies under compression
- **Core Formation:** Liquid Qi solidifies into a self-sustaining core within the dantian
- **Nascent Soul:** The core develops a coherent spiritual entity (the nascent soul)
- **Fifth Realm:** The nascent soul resonates with natural law (Dao alignment)

### Qi Has States

Like matter, Qi exists in states that correspond to density and refinement:
- **Ambient Qi:** Gaseous, diffuse, present in the environment. What cultivators absorb.
- **Condensed Qi:** Compressed gas. What fills meridians during Qi Condensation.
- **Liquid Qi:** Further compressed. What fills the dantian during Foundation. Denser,
  more potent, harder to control.
- **Solid Qi (Core):** Crystallized into a self-sustaining structure during Core Formation.
  Generates its own Qi, making the cultivator partially independent of ambient supply.
- **Ensouled Qi:** Qi that carries spiritual imprint. The nascent soul's substance.

Each state transition is a qualitative leap, not just a quantitative increase. Going from
gas to liquid isn't "more Qi." It's a fundamentally different relationship with energy.

### Techniques Are Instructions for the Body

A cultivation technique is a set of instructions that tells the body how to:
- Absorb ambient Qi (breathing patterns, meditation postures, movement forms)
- Route Qi through specific meridian sequences (circulation patterns)
- Process Qi in the dantian (refinement methods)
- Expel waste Qi (purification cycles)
- Apply Qi externally (combat techniques, technical skills)

Different techniques produce different results even with the same body and roots because
they route Qi differently, prioritize different meridians, and refine Qi toward different
qualities (dense vs. fluid, hot vs. cold, sharp vs. smooth). This is why tradition matters:
a Jade Throne military technique produces a different kind of cultivator than a Shulvani
healing technique, even at the same realm.

---

## Realm 1: Qi Condensation

### What the Cultivator Does

**Daily practice (1-4 hours):**
The cultivator sits in a meditation posture (cross-legged, spine straight, hands in a
specific mudra defined by their technique). They breathe according to a prescribed pattern
(each tradition's pattern is different). The breathing pattern creates a rhythm that the
body uses to draw ambient Qi inward through the skin and route it toward the meridians.

In early QC, this feels like nothing. The cultivator sits, breathes, and wonders if
anything is happening. Most of the first weeks or months are this: discipline without
feedback. The body is learning to perceive Qi, and perception develops slowly.

**What opens first:**
The 12 primary meridians open in a sequence determined by the cultivation technique. Most
techniques start with the meridians closest to the dantian (core meridians) and work
outward toward the limbs. The Jade Throne starts with the arm meridians (martial focus).
The Shulvani start with the organ meridians (healing focus). The steppe shamans start with
the leg meridians (mobility focus). The sequence matters because it shapes what capabilities
develop first.

**What the cultivator feels as meridians open:**

Early QC (levels 1-3):
- Warmth along specific paths in the body (the first meridian cracking open)
- Tingling in the extremities (Qi reaching the fingers and toes for the first time)
- Heightened sensory awareness (sounds seem sharper, colors slightly more vivid)
- Occasional muscle spasms or involuntary twitching (meridians adjusting)
- Deep fatigue after practice sessions (the body is rebuilding internal architecture)

Mid QC (levels 4-6):
- A definite sense of internal flow (Qi moving through open meridians like water in pipes)
- The ability to consciously direct Qi to specific body parts (strengthening a punch,
  sharpening vision, warming cold hands)
- Physical improvements: slightly faster reflexes, better endurance, quicker healing
  from minor injuries
- The first experience of Qi exhaustion: using too much Qi too fast and feeling drained,
  cold, and dizzy

Late QC (levels 7-9):
- All or most primary meridians open and carrying Qi
- The dantian is an active reservoir, refilling from ambient Qi during meditation
- The cultivator can sense other cultivators' Qi signatures (faint, imprecise)
- Physical capabilities noticeably superhuman: can run faster, hit harder, endure more
  than any mortal
- The body's transformation is visible to an observant eye: skin clearer, posture
  straighter, eyes brighter. Not dramatic, but present.

Peak QC (level 10):
- All 12 primary meridians open and stable
- Dantian full of condensed gaseous Qi, pressing against its current capacity
- The cultivator feels "full" in a way that is uncomfortable, like a balloon stretched
  near its limit. This pressure is the signal that breakthrough is approaching.
- The extraordinary meridians begin to resonate (felt as deep, slow pulses)

### The Foundation Breakthrough

**What happens:**
The transition from QC to Foundation is the first realm breakthrough. It involves opening
the 8 extraordinary meridians simultaneously (or near-simultaneously) while flooding them
with Qi from the dantian. This flood of Qi triggers a phase transition: the gaseous Qi in
the dantian begins to compress into liquid under the pressure.

**What the cultivator experiences:**
- Intense internal pressure, starting in the lower abdomen and radiating outward
- Heat, sometimes extreme, as the extraordinary meridians resist opening
- Pain in the bones and organs as liquid Qi begins to wash through tissues that have
  only known gaseous Qi
- A sensation of the body "settling" or "clicking into place" when the breakthrough
  succeeds, like a dislocated joint being reset, but across the entire body
- Exhaustion and hunger afterward. The body has just rebuilt its fundamental architecture.
  Most cultivators sleep 12-24 hours after a successful Foundation breakthrough.

**What can go wrong:**
- **Meridian rupture:** An extraordinary meridian tears under the Qi pressure. Intensely
  painful. Can be healed if treated quickly, but may leave permanent scarring (narrowed
  meridian, reduced flow). This is the most common failure mode (~60% of failures).
- **Qi deviation:** The Qi flood becomes chaotic, circulating in wrong directions,
  damaging organs and tissues. Requires immediate intervention by a senior cultivator
  to stabilize. Can be fatal if no help is available. (~25% of failures)
- **Incomplete transition:** The extraordinary meridians open partially but the liquid
  phase transition doesn't complete. The cultivator is stuck between realms: QC-level
  meridians but with partially liquefied Qi they can't control. Treatable with time and
  careful remediation, but may result in permanent stalling. (~15% of failures)

**Tradition variation in breakthrough approach:**
- **Jade Throne:** Structured, institutional. The breakthrough happens in a controlled
  environment with senior cultivators monitoring. Spirit Stones provided to boost Qi
  density. Formation members may assist with Qi stabilization. Safest method.
- **Seijin:** Analytical. The cultivator spends months studying their own meridian
  structure before attempting. They know exactly which meridian will resist most and
  prepare specific countermeasures. Second safest.
- **Steppe shamanic:** Trial by ordeal. The cultivator is placed in a high-Qi
  environment (sacred cave, steppe lightning grounds) and pushes through alone. High
  failure rate, but survivors are exceptionally robust.
- **Shulvani:** Gradual. The breakthrough is spread across days or weeks of progressive
  deepening rather than a single dramatic push. Slowest but gentlest on the body.
- **Ashari:** Contemplative. The breakthrough happens when it happens. No forcing. The
  cultivator meditates until the body decides it's ready. Can take years of "hovering"
  at peak QC. Produces the most stable Foundations.

---

## Realm 2: Foundation Establishment

### What Changes

The cultivator's body is fundamentally different from a mortal's now. Liquid Qi flows
through all 20 meridians (12 primary + 8 extraordinary), the dantian is an active
liquid reservoir, and the body has begun its transformation.

**Body transformation progression:**

Early Foundation (levels 1-3):
- Bone density increases. Falls that would break a mortal's arm leave bruises.
- Muscle fiber changes: denser, more efficient, capable of sustained output that
  would exhaust a mortal in minutes.
- The skin toughens subtly. Not armor, but resistant to casual cuts and scrapes.
- Internal organs strengthen. The cultivator gets sick less often, heals faster,
  can tolerate temperature extremes better.

Mid Foundation (levels 4-6):
- External Qi projection develops. The cultivator can push Qi outside their body:
  through a weapon (Qi-enhanced strike), through their palm (Qi blast, short range),
  or as a thin defensive layer (Qi reinforcement).
- Spiritual perception sharpens. Can sense cultivators within 50-100 meters, identify
  realm and approximate level. Can detect Qi-active materials (Spirit Stones, beast
  cores) at close range.
- Physical capabilities reach clearly superhuman levels. Can leap building heights,
  run at horse speed for short bursts, punch through wooden walls.

Late Foundation (levels 7-9):
- Body transformation nears completion. The cultivator's physique is optimized for Qi
  circulation. Muscle, bone, organ, and meridian are working as an integrated system.
- Qi projection becomes reliable enough for sustained combat use. Can maintain Qi
  reinforcement during an extended fight without immediate exhaustion.
- Spiritual perception extends to hundreds of meters. Can read surface emotions through
  Qi fluctuations. Can estimate opponent's Qi reserves by sensing their signature.

Peak Foundation (level 10):
- All body systems are fully transformed and stable.
- The dantian is full of high-quality liquid Qi, compressed to its maximum density.
- A sensation of pressure begins in the dantian, similar to peak QC but deeper, more
  central. The liquid Qi wants to solidify. The core wants to form.

### What the Cultivator Does Daily

**Meditation (2-6 hours daily):**
Seated meditation remains the core practice, but the focus shifts from absorption to
refinement. The cultivator draws in ambient Qi, but now the work is purifying it:
removing impurities, compressing it further, aligning it with their meridian structure.
The technique determines HOW this refinement happens:
- Jade Throne: Martial cycling. Qi circulates through combat-relevant meridians
  repeatedly, building Qi density in combat pathways. Feels like internal exercise.
- Seijin: Analytical refinement. The cultivator examines their Qi at a granular level,
  identifying and removing impurities one by one. Slow but precise.
- Shulvani: Body-spirit harmonization. Qi is circulated through organ meridians with
  emphasis on equilibrium. The body and Qi teach each other.

**Physical training (1-3 hours daily):**
Cultivation doesn't replace physical training at Foundation. The body's transformation
responds to demand: a cultivator who only meditates develops a body optimized for sitting.
A cultivator who also trains martial forms, runs, or practices weapon work develops a body
optimized for combat. The Qi follows the physical demand and reinforces whatever the body
is being asked to do. This is why the Jade Throne insists on martial training alongside
meditation, and why the Ashari (who don't fight) develop bodies optimized for longevity
and perception rather than combat.

**Technique practice (1-2 hours daily):**
At Foundation, cultivators begin learning active Qi techniques: projection, reinforcement,
perception expansion, and tradition-specific applications (formation linking for Jade
Throne, healing touch for Shulvani, weather reading for Tideborn, etc.). These are the
cultivation technical skills tracked on the 0-50+ scale.

### The Core Formation Breakthrough

**What happens:**
The liquid Qi in the dantian begins to solidify around a nucleation point, forming a
self-sustaining energy structure (the core). This is the most dangerous breakthrough
below Nascent Soul because the core formation process, once started, cannot be stopped.
Either it completes or the cultivator suffers catastrophic failure.

**What the cultivator experiences:**
- Begins with an involuntary deepening of meditation. The cultivator feels pulled inward,
  attention narrowing to the dantian. External awareness dims.
- Intense heat in the lower abdomen as liquid Qi begins phase transition to solid.
- A sensation of crystallization: the Qi isn't just solidifying, it's organizing itself
  into a structure. The cultivator can feel the pattern forming, feel it reaching for
  completion. The technique they've practiced determines the shape and characteristics
  of the core.
- If the core forms successfully: a profound click, a sense of something locking into
  place permanently. The core begins generating Qi immediately, and the cultivator feels
  a flood of fresh energy unlike anything they've experienced. It's like breathing for
  the first time after a lifetime of holding your breath.
- Physical aftermath: 2-7 days of adjustment. The body reorganizes around the core.
  Meridians widen. Organs shift slightly. The cultivator may experience fever, chills,
  altered perception, and intense hunger as the body recalibrates.

**What can go wrong:**
- **Core fracture:** The solidifying core develops cracks. Produces an unstable core that
  generates Qi erratically. Can be lived with (reduced capacity, inconsistent power) but
  limits future advancement severely. Some fractured cores can be healed over decades.
- **Core collapse:** The solidification fails entirely. All the compressed liquid Qi
  releases at once inside the dantian. Equivalent to an internal explosion. Potentially
  lethal. Survivors may regress to early Foundation or lose cultivation entirely.
- **Impure core:** Impurities in the liquid Qi get trapped in the solid core. The core
  functions but is less efficient, generates lower-quality Qi, and creates a ceiling
  within Core Formation. This is why refinement during Foundation matters so much.

**Tradition variation:**
- **Jade Throne:** Formation-assisted. Other cultivators channel supportive Qi during the
  breakthrough, stabilizing the core as it forms. Reduces fracture risk significantly.
  This is one reason formation cultivation is so valuable.
- **Seijin:** Preparation-focused. Months of pre-breakthrough analysis. The cultivator
  enters the breakthrough with a mental map of exactly how their core should form.
  Reduces impure core risk.
- **Steppe:** Alone, in crisis. Some traditions deliberately trigger breakthrough during
  combat or physical extremity, believing the adrenaline and survival instinct produces
  a stronger core. Highest failure rate but cores that survive are exceptionally dense.

---

## Realm 3: Core Formation

### What Changes

Core Formation is a qualitative leap beyond Foundation. The core is a self-sustaining
Qi generator. The cultivator no longer depends on ambient Qi for basic function (though
ambient Qi and Spirit Stones still accelerate advancement). They can fight, heal, and
project Qi from their own internal supply.

**Core characteristics:**
The core's shape, color, and behavior reflect the technique used to form it and the
cultivator's elemental affinity (which develops during Foundation based on the dominant
Qi type they've refined):
- Jade Throne cores tend to be dense, compact, martial: optimized for burst output
  and Qi reinforcement. Often described as metallic or jade-colored.
- Seijin cores tend to be complex, multi-layered: optimized for analysis and precise
  manipulation. Often described as crystalline with visible internal structure.
- Shulvani cores tend to be warm, fluid: optimized for sustained output and fine
  control. Often described as luminous or golden.
- Steppe cores tend to be raw, dense, simple: optimized for physical reinforcement
  and brute Qi output. Often described as like a hot coal or molten metal.

**Spiritual perception upgrade:**
At Core Formation, spiritual perception becomes a reliable sixth sense. The cultivator
can scan their surroundings in a hemisphere extending hundreds of meters to a kilometer.
They can identify individuals by Qi signature, detect concealed cultivators, sense
Spirit Stone deposits, and read the ambient Qi density of an area. At higher CF levels,
they can project killing intent (spiritual pressure that panics lower cultivators and
terrifies mortals) and detect when they're being observed by another cultivator's
spiritual perception.

**The longevity shift:**
Core Formation extends lifespan to 200-300 years. The cultivator's aging slows
dramatically. A cultivator who reaches CF at age 30 may still look 40 at age 100.
Physical decay effectively stops at CF; the body is maintained by the core's constant
Qi output. This is where the longevity time bomb begins: CF cultivators outlive mortal
institutions, and the political implications start to matter.

### What the Cultivator Does Daily

**Core cultivation (3-8 hours daily):**
The focus shifts to growing and refining the core itself. The cultivator draws ambient
Qi (and Spirit Stone energy, which becomes essential at this realm) into the core, where
it's compressed and integrated. The core grows in density and output, not in physical
size. A level 1 core and a level 10 core might be the same size; the difference is the
quality and volume of Qi they produce.

This feels different from Foundation meditation. Instead of circulating Qi through
meridians, the cultivator focuses inward on the core, feeding it, listening to it,
learning its rhythms. The core has a pulse (not the heartbeat, something slower, deeper).
Attuning to this pulse is essential for advancement.

**Technique deepening:**
Core Formation is where cultivation technical skills (0-50+ scale) develop rapidly.
The cultivator has enough Qi and control to practice demanding techniques: Qi forging,
medical cultivation, formation work, beast communion, alchemy (if available). Each
technique draws on the core's output, so the cultivator must balance technique practice
against core growth. Time spent on techniques is time not spent on pure cultivation.
This is a meaningful player choice.

**Combat refinement:**
At CF, combat is Qi-intensive. Fights between CF cultivators involve Qi projection,
reinforcement, spiritual pressure, and technique application, all drawing on finite
core reserves. A cultivator who spends their daily Qi budget on training has less
available for emergencies. Resource management becomes critical.

### Core Formation Sub-Levels (1-10)

**Early CF (1-3):** The core is new and fragile. The cultivator is learning its rhythms,
discovering its strengths and limitations. Qi output is modest. The cultivator is
significantly stronger than peak Foundation but not yet the walking weapon that late CF
represents. This is the period of highest vulnerability to other CF cultivators who are
more established.

**Mid CF (4-6):** The core is stable and growing. The cultivator has developed reliable
combat capabilities and one or more cultivation technical skills. Their spiritual
perception is a significant intelligence asset. They begin to be a meaningful political
actor: someone sects track, someone states consider when making decisions.

**Late CF (7-9):** The core approaches its maximum potential. The cultivator is a major
asset to any institution: a one-person army, a strategic resource. Qi output is massive.
Techniques that were strenuous at early CF are now routine. The cultivator may begin
sensing the nascent soul stirring inside the core, a faint consciousness-within-
consciousness that signals the next breakthrough is approaching.

**Peak CF (10):** The core is at capacity. It pulses with a rhythm that is no longer just
energy but carries intent, awareness, the first whisper of something that is almost alive.
The cultivator feels a presence inside the core, separate from themselves, waiting. This
is the nascent soul beginning to coalesce. The question now is whether to attempt the
most dangerous breakthrough in cultivation.

---

## Realm 4: Nascent Soul

### The Breakthrough

The Nascent Soul breakthrough is the most feared event in a cultivator's life. 40-50%
failure rate (modified by root quality, sub-tier, technique grade, and preparation).
Failure is often lethal. Even successful breakthroughs are traumatic.

**What happens:**
The core must crack open. Not shatter (that's failure), but crack deliberately, creating
space for the nascent soul to emerge from within. This is analogous to a chick breaking
out of an egg, except the egg is made of crystallized Qi inside the cultivator's body,
and if the crack goes wrong, the explosion destroys the cultivator from the inside.

**What the cultivator experiences:**
- The process begins with extended meditation (days to weeks) in a Qi-rich environment.
  The core's pulse strengthens until it becomes a second heartbeat, audible inside the
  cultivator's awareness.
- A sensation of internal dialogue: the cultivator's consciousness and the core's proto-
  consciousness communicating, not in words but in Qi rhythms. Agreement must be reached.
  The core must be willing to open. Forcing it is the fastest path to catastrophic failure.
- When the crack begins: blinding internal pain centered in the dantian but radiating
  through every meridian simultaneously. The cultivator's body convulses. Blood may flow
  from the nose, ears, or mouth as Qi pressure spikes.
- The nascent soul emerges: a coherent spiritual entity, infant-like in its awareness
  but carrying the full weight of the cultivator's accumulated Qi. The sensation is
  described by those who've experienced it as "meeting yourself for the first time" or
  "hearing your own name spoken by someone who has known you longer than you've been alive."
- Aftermath: 1-4 weeks of adjustment. The relationship between the cultivator's
  consciousness and the nascent soul must stabilize. Dual perception (physical + spiritual)
  is disorienting. Many cultivators experience identity confusion, mood swings, and altered
  sleep patterns during this period.

**What can go wrong:**
- **Core detonation:** The crack propagates uncontrollably and the core shatters. All
  stored Qi releases at once. Often fatal. Survivors are crippled, reduced to near-mortal
  state. This is the most feared outcome. (~50% of failures)
- **Stillborn soul:** The core opens but the nascent soul fails to coalesce. The cultivator
  survives but is stuck with a cracked core that can never reform and never produce a soul.
  A living death for a cultivator: full awareness of what they've lost. (~30% of failures)
- **Fractured soul:** The nascent soul forms but is incomplete or unstable. The cultivator
  gains some NS abilities but cannot advance further and may experience progressive
  mental deterioration as the fractured soul degrades. (~20% of failures)

### Nascent Soul Capabilities

**Dual perception:**
The cultivator perceives the world through two overlapping senses: physical (eyes, ears,
touch) and spiritual (the nascent soul's direct awareness of Qi). Everything is richer,
more detailed, more present. The cultivator can "see" through walls (Qi doesn't stop at
stone), sense emotions as Qi fluctuations, and detect lies by reading the speaker's Qi
pattern. This is not mind-reading (they can't read thoughts), but it's close enough to
be deeply unsettling to everyone around them.

**Soul projection:**
The nascent soul can leave the body temporarily, projecting outward as an invisible
spiritual presence. Range: ~1 km for experienced NS, 2-3 km for peak. Duration: 15-30
minutes before significant depletion. The body is vulnerable during projection (trance
state, slowed reactions). Detection: CF+ cultivators can sense the projection as a Qi
disturbance. This is the cultivation world's most powerful intelligence tool.

**Spiritual pressure:**
The nascent soul's presence creates an ambient pressure that affects all living things
nearby. Lower cultivators feel dread, nausea, and compulsion to flee. Mortals may
panic or lose consciousness. The cultivator can modulate this deliberately, from subtle
unease to overwhelming terror. This is the primary mechanism of authority: a Nascent Soul
cultivator doesn't need to threaten. Their presence IS the threat.

**Self-sustaining Qi:**
The nascent soul generates Qi independently of the core (which still exists but is now
subordinate). A NS cultivator in a Qi-dead zone can still function for extended periods.
Recovery from Qi exhaustion is faster. The cultivator is effectively a walking Qi
generator, which makes them enormously valuable for formation cultivation, alchemy,
healing, and any process that requires large Qi input.

### What the Cultivator Does Daily

**Soul cultivation (4-12 hours daily):**
The practice at NS is fundamentally different from all lower realms. The cultivator is no
longer building Qi infrastructure (meridians, dantian, core). They are deepening the
nascent soul's coherence and capabilities. This involves extended meditation that feels
more like introspection than energy work: the cultivator and the nascent soul learn each
other, develop trust, expand the boundaries of what the soul can perceive and influence.

**Comprehension work:**
At NS, raw Qi accumulation matters less than understanding. A NS cultivator who
meditates in a Qi-rich cave for a decade without comprehending anything about Qi's
fundamental nature will advance far less than one who spends five years in active study,
experimentation, and cross-tradition comparison. This is why Keisho (analytical, research-
focused) advances faster than her combat power would suggest, and why Vasherai (210 years
of contemplation) has reached skill 49 despite minimal combat experience.

**The fifth realm question:**
At peak NS, the cultivator confronts the barrier that no one on the continent has
crossed. The nascent soul is complete, powerful, coherent. It generates more Qi than the
cultivator can use. It perceives the world with stunning clarity. And yet it cannot
advance. There is a wall. Not a wall of power (more Qi won't help) or technique (no
technique addresses this). Something else is required. Something personal, unique,
undiscoverable through any existing curriculum.

This is the Dao affinity requirement (see Layer 13, S-17). The cultivator must identify
and align with a specific aspect of natural law that resonates with their individual Qi
signature. It cannot be taught. It can only be discovered.

---

## Realm 5: The Theoretical Fifth (Dao Communion / Law Integration)

### What Is Known (publicly)

Nothing confirmed. Various traditions theorize:
- **Ashari "Dao Communion":** The nascent soul stops being separate from the world and
  begins breathing WITH the world's own patterns.
- **Seijin "Law Integration":** The cultivator identifies a fundamental law of nature
  and becomes an expression of it.
- **Steppe "Becoming the Sky":** The soul expands beyond the body and merges with the
  horizon.

All theories point toward the same idea: the cultivator stops manipulating Qi and starts
BEING Qi. The separation between self and world dissolves at a specific point.

### What Is True (Layer 13, GM-only)

The fifth realm requires personal Dao affinity discovery. The ascending Qi cycle (S-01)
is making this progressively easier. Deshani is closest because her unmediated Zhouric
cultivation gives her the broadest perceptual foundation. Vasherai understands the
philosophy but can't commit to the attempt. Renqai's martial approach is wrong for this
requirement.

For narration: if a player character approaches this boundary, Claude should draw on
S-17 from the secrets layer. The experience should feel like the sword cut that
Chénrán discovered in the courtyard, scaled up to cosmic proportions: the moment when
control becomes interference, and releasing it reveals something that was always there.

---

## Tradition-Specific Approaches

Each tradition's approach creates cultivators with different strengths, weaknesses, and
internal experiences. These are broad strokes. Specific techniques are discoverable
during play.

### Jade Throne (Thuveshan)
- **Philosophy:** Cultivation serves the state. Power through structure and hierarchy.
- **Emphasis:** Combat capability, formation coordination, institutional loyalty.
- **Meditation style:** Martial cycling (Qi flows through combat pathways repeatedly).
- **Body transformation:** Optimized for burst output, physical reinforcement, durability.
- **Unique feature:** Formation cultivation (linking Qi between practitioners for
  amplification). Must be trained from day one. Cannot be added later.
- **Strength:** Best combat cultivators. Best institutional support. Safest breakthroughs.
- **Weakness:** Rigid technique structure. Poor adaptability. Cultivators who question the
  hierarchy struggle because the techniques are designed around obedience to the formation.

### Seijin Academy (Hetsuvar)
- **Philosophy:** Understanding through analysis. Qi as a phenomenon to be studied.
- **Emphasis:** Theoretical comprehension, experimental technique, individual development.
- **Meditation style:** Analytical refinement (granular Qi examination and optimization).
- **Body transformation:** Optimized for precision, perception, and sustained control.
- **Unique feature:** Spiritual root resonance testing (most precise screening method).
  Research Faculty creates new techniques systematically.
- **Strength:** Most innovative. Best theoretical understanding. Best crippled-cultivator
  treatment. Most precise sub-tier assessment.
- **Weakness:** Less raw combat power than Jade Throne. Individual focus makes formation
  work weak. Can overthink breakthroughs (analysis paralysis).

### Shulvani (Vedhapur)
- **Philosophy:** Cultivation is healing. The body and spirit teach each other.
- **Emphasis:** Medical cultivation, body-spirit harmony, non-combat applications.
- **Meditation style:** Breath-body harmonization (Qi follows the breath through organs).
- **Body transformation:** Optimized for fine control, sustained output, sensitivity.
- **Unique feature:** Meridian resonance reading (sensing Qi compatibility between
  materials). This is half the alchemy breakthrough (combined with Seijin methodology).
- **Strength:** Best healers. Most diverse non-combat applications. Gentlest on the body.
- **Weakness:** Lowest combat capability relative to realm. Slow advancement.

### Steppe Shamanic (Olkhunar)
- **Philosophy:** Cultivation through ordeal. The body learns by being pushed to its limits.
- **Emphasis:** Physical hardiness, instinctive combat, survival under extreme conditions.
- **Meditation style:** Active meditation through physical extremity (running, fighting,
  enduring cold/heat). Oral tradition, no written texts.
- **Body transformation:** Exceptionally robust. Highest raw physical reinforcement.
- **Unique feature:** Ordeal-triggered breakthroughs. The steppe tradition deliberately
  pushes cultivators into crisis to trigger advancement. Dangerous but produces
  cultivators who are hardened in ways institutional training cannot replicate.
- **Strength:** Punch above their weight in raw combat. Best physical resilience.
  Instinctive Qi use requires less conscious thought.
- **Weakness:** No path beyond Core Formation (no NS-level techniques exist in the
  tradition). High failure/death rate. Oral tradition means knowledge loss is permanent.

### Ashari (Lassaran)
- **Philosophy:** Cultivation is understanding. Patience is the path.
- **Emphasis:** Longevity, sensory refinement, contemplative depth.
- **Meditation style:** Pure stillness. Extended sessions (8-16 hours). No movement forms.
  The slowest method, producing the deepest Foundation.
- **Body transformation:** Optimized for longevity and perception. Aging slows more than
  any other tradition at equivalent realm.
- **Unique feature:** Longest lifespan at any given realm (10-15% better than baseline).
  Deepest spiritual perception. Living institutional memory.
- **Strength:** Best longevity. Deepest perception. Most stable cultivation.
- **Weakness:** Worst combat capability. Extremely slow advancement. Some Ashari spend
  decades at a single level because they refuse to advance until understanding is complete.

### Tideborn (Tennaru)
- **Philosophy:** Cultivation is adaptation. Water finds its way.
- **Emphasis:** Team-based maritime cultivation, water-element, environmental attunement.
- **Meditation style:** Rhythmic, often using chanting or song as the breathing pattern
  (derived from Tessavai navigation chants).
- **Body transformation:** Adapted for water: underwater breathing, pressure resistance,
  temperature tolerance.
- **Unique feature:** Ship reinforcement (channeling Qi into vessel structure), weather
  reading, team-based Qi circulation (similar to formation cultivation but less rigid).
- **Strength:** Best naval cultivators. Excellent team coordination.
- **Weakness:** Below average on land. Techniques optimized for maritime environment lose
  effectiveness inland.

### Reshal (Khevari/Eshurath)
- **Philosophy:** Cultivation is utility. Build what is needed.
- **Emphasis:** Earth/water manipulation, infrastructure, collective projects.
- **Meditation style:** Work-integrated (Qi cultivation happens DURING canal construction,
  well-digging, architectural work).
- **Body transformation:** Optimized for sustained output and material interaction.
- **Unique feature:** The only tradition where cultivation is seamlessly integrated with
  daily labor. A Reshal cultivator building a canal IS cultivating.
- **Strength:** Unmatched infrastructure applications. Best architectural reinforcement.
  No stigma around dim roots (useful at every level).
- **Weakness:** Below average combat. Techniques are specialized for construction, not
  fighting. Individual advancement slower because practice is collective.

---

## Player Choices Within Each Realm

At each realm, the cultivator makes decisions that shape their long-term trajectory.
Claude should present these as opportunities, not menus.

### Qi Condensation
- **Meridian opening sequence:** Which meridians open first shapes early capabilities.
  The assigned technique usually dictates this, but creative cultivators (or those with
  access to multiple traditions) might influence the sequence.
- **Auxiliary practices:** Physical training alongside meditation creates a different
  body than meditation alone. Chénrán's sword practice opened meridians nobody planned.

### Foundation Establishment
- **Refinement quality vs speed:** A cultivator who rushes through Foundation reaches CF
  faster but with lower-quality liquid Qi (more impurities in the future core). A
  cultivator who takes decades to refine meticulously forms a cleaner core.
- **Specialization vs breadth:** Time spent on cultivation technical skills (Qi forging,
  medical cultivation, etc.) is time not spent on pure advancement. Both paths have value.
- **Extraordinary meridian cultivation:** The 8 extraordinary meridians can be further
  developed beyond "open." Each additional refinement level increases Qi storage capacity
  and flow stability. Some cultivators focus heavily on this; others don't bother.

### Core Formation
- **Core quality vs advancement speed:** Same trade-off as Foundation, magnified.
  Rushing produces a functional core with limitations. Patience produces excellence.
- **Technique expansion:** CF opens access to demanding techniques. The cultivator must
  decide which cultivation technical skills to develop. Each choice is years of investment.
- **The NS decision:** At peak CF, the cultivator decides whether to attempt the Nascent
  Soul breakthrough. This is the most consequential choice in a cultivator's life. Many
  choose not to, living comfortably at CF for 200-300 years rather than risking a 40-50%
  chance of death or crippling.

### Nascent Soul
- **Comprehension focus:** The cultivator decides what aspect of Qi and reality to study.
  This shapes what they understand, what they can do, and potentially what Dao affinity
  they might discover.
- **Institutional vs independent:** A NS cultivator has enough power to operate
  independently. Staying within a sect provides resources and protection. Leaving provides
  freedom and broader exposure. Deshani chose independence. Renqai chose institution.
  Both paths lead somewhere different.

---

## GM Notes: Narrating Cultivation

### Show, don't explain
Never say "your Qi Condensation advanced to level 4." Instead: "The warmth that used to
stop at your elbows now reaches your fingertips. When you grip the practice sword, you
can feel the grain of the wood with a clarity that wasn't there yesterday."

### Breakthroughs are events, not notifications
A realm breakthrough should be narrated as one of the most intense experiences of the
character's life. Pain, risk, transformation, and the world looking different afterward.
Take multiple paragraphs. Let the player feel it.

### Tradition shapes perception
A Jade Throne cultivator describes their Qi as "flowing through channels." An Ashari
cultivator says "the breath deepened." A steppe shaman says "the fire burned hotter."
Same phenomenon, different frameworks. The narration should use the language of the
character's tradition.

### Failure is possible and should be respected
If the character attempts a breakthrough with inadequate preparation, poor technique
quality, or rushed timing, Claude should allow failure. Not every failure is catastrophic.
Some failures teach more than success. The character regroups, prepares better, and tries
again. That process IS the story.

### Cultivation is boring most of the time
The daily practice is repetitive. The progress is incremental. The breakthroughs are rare.
Don't narrate every meditation session. Summarize routine practice and play the moments
that matter: the first time something new is felt, the insight that changes understanding,
the breakthrough attempt, the failure, the recovery.
