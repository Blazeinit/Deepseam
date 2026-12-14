# Character Generation Reference

The single authoritative source for creating a player character. Used by the roleplay skill
during conversational character creation. Every aspect of the
character (aptitudes, skills, knowledge, wealth, relationships, reputation) is derived from
the choices made during creation through a coherent, traceable process.

## Quick Reference

**Source of truth for all skill mechanics:** `references/skill-system.md`
**Source of truth for cultivation mechanics:** `references/cultivation-mechanics.md`

Summary of key values for character creation (see source files for full details):

**10 Aptitudes** (scale 1-10, 5-6 average): Strength, Dexterity, Endurance, Reflexes,
Perception, Reasoning, Memory, Creativity, Charisma, Empathy.
Scale: 1-2 poor, 3-4 below avg, 5-6 avg, 7-8 above avg, 9 exceptional (~1/50),
10 extraordinary (~1/500).

**Mundane Skill Scale: 0-20** (hidden from player):
0 Untrained | 1-3 Novice | 4-6 Competent | 7-10 Skilled | 11-15 Expert | 16-20 Master

**Starting baselines by class (mundane 0-20):**
Nobility: etiquette 6-7, riding 3-4, literacy 6-7, weapon 3-4 |
Merchant: negotiation 6-7, appraisal 6-7, languages 3-4 |
Military: weapon 6-8, endurance 5-6, tactics 3-4 |
Clergy: literacy 7-8, religion 6-7, rhetoric 3-4 |
Commoner: labor 6-7, endurance 5-6, local geo 5-6 |
Outcast: survival 5-6, stealth 3-4, reading people 5-6

Most starting characters: Competent-to-Skilled (4-9) for primary skills. Nobody starts
Expert (11+) without decades of focused dedication in their background.

For cultivation combat power scale (1-50+), spiritual root quality and sub-tiers,
cultivation technical skills, and progression timescales, see
`references/cultivation-mechanics.md` Part 1.

## Generation Pipeline

Character creation follows a strict pipeline. Each step feeds into the next.

### Step 1: Core Identity

Player chooses:
- Name (or generates one culturally appropriate)
- Species/race (if applicable)
- Starting nation
- Starting city
- Age (or age range)
- Gender (if relevant to the setting's social mechanics)

**Derived automatically:**
- Native language(s) based on nation/city
- Cultural identity and baseline cultural knowledge
- Physical appearance range (consistent with ethnicity and region)

### Step 2: Social Class

Player chooses one of:
- Nobility (minor) — land, influence, expectations, obligations
- Merchant class — wealth, connections, mobility, risk
- Commoner — freedom, anonymity, resourcefulness, limited resources
- Clergy/Scholar — knowledge, institutional access, obligations, limited worldly power
- Military — training, discipline, reputation, chain of command
- Outcast/Wanderer — no ties, no safety net, total freedom, social stigma

**Derived automatically from class + nation + city:**
- Starting wealth bracket (see Wealth section below)
- Social access circles (who the character naturally interacts with)
- Baseline reputation per faction (a noble starts with recognition; a commoner starts invisible)
- Legal status and rights in their home nation
- Literacy (class and culture dependent: not all settings have literate commoners)

### Step 3: Background Flavor

Claude generates 3-4 background options based on class + nation + city. Each background
is a 2-3 sentence life story that implies specific experiences.

**Example backgrounds for a Merchant in a coastal city:**
- "Third-generation olive oil trader. Your family's name is known at every port between here
  and the southern coast. Comfortable, but the competition is getting fierce."
- "Self-made. You started hauling cargo on the docks at fourteen. Now you own a small
  warehouse and two boats. Everything you have, you built."
- "Foreign-born. You arrived five years ago from across the sea, following a trade route your
  father mapped. You know two worlds, but belong fully to neither."
- "Fallen. Your family was wealthy until a bad investment and a worse storm wiped everything
  out three years ago. You're rebuilding from almost nothing, and some people remember your
  old name."

Each background implies different:
- Skill levels (a third-generation trader has formal training; a self-made one has street skill)
- Social connections (family name vs self-built network vs foreign contacts)
- Starting wealth (comfortable vs modest vs rebuilding)
- Emotional stakes (maintaining legacy vs proving yourself vs bridging two worlds vs redemption)

### Step 3.5: Supernatural Potential (conditional)

**Skip this step if the world has no supernatural system (Layer 9).**

If the world has a supernatural system, determine the character's relationship to it
during character creation. The determination must be consistent with the character's
background, class, and the world's social structure around the supernatural system.

**Cultivation worlds:**
- Determine spiritual root quality (dim/bright/radiant/transcendent) and sub-tier
  (low/mid/high/peak) based on the world's population distribution
- If the character's background involves sect membership or cultivation training, narrate
  the screening scene (how were their roots discovered? sect testing ceremony, wandering
  master, self-discovery during crisis)
- If the character is a non-cultivator, note that their root status is unknown (they were
  never tested, or tested and found rootless). They may discover latent roots during play
- Root quality and sub-tier go in hidden GM data, never shown to the player. The player
  experiences it as "the sect elder paused, then nodded slowly" or "the testing stone
  barely flickered"
- Assign starting cultivation realm and combat power if the character has been cultivating.
  See `cultivation-mechanics.md` Part 1 for progression timescales: how far they'd have
  gotten given their age, root quality, technique grade, and training conditions

**Magic/psionic worlds:**
- Determine magical aptitude or psionic strength using the world's Layer 9 access rules
- If access is genetic/innate: assign during Step 4 (Aptitudes) as a supernatural aptitude
- If access is learned: determine whether the character has trained, how long, and under
  whom. Assign starting ability levels per `skill-system.md`
- If access requires selection/event: the character either has been selected (narrate the
  backstory) or hasn't yet (potential discovery during play)

**Divine worlds:**
- Determine the character's patron deity or tradition (if any)
- Assign starting divine connection strength based on devotion history in their background
- Characters can be non-practitioners in divine worlds without issues

**Tech-based worlds:**
- Determine augmentation level based on wealth, background, and access
- Assign specific augmentations with capabilities and limitations

### Step 4: Aptitude Generation

Based on Steps 1-3, generate the 10 aptitude scores (1-10 scale, see Quick Reference above):

**Class baseline tendencies** (not deterministic, just starting weights):
- Nobility: +Charisma, +Reasoning, average physical
- Merchant: +Perception, +Reasoning, +Empathy, average physical
- Military: +Strength, +Endurance, +Reflexes, average mental
- Clergy/Scholar: +Reasoning, +Memory, average everything else
- Commoner: +Endurance, +Strength, average everything else
- Outcast: +Perception, +Reflexes, varied everything else

**Background modifiers:**
- "Third-generation trader" → +Memory (institutional knowledge), +Charisma (raised for it)
- "Self-made from the docks" → +Strength, +Endurance (physical youth), +Perception (street smart)
- "Foreign-born" → +Memory (bilingual from youth), +Creativity (adapted to new culture)
- "Fallen family" → +Reasoning (learned hard lessons), +Empathy (understands loss)

**Age modifiers:**
- Young (15-20): all aptitudes slightly more extreme (more 3s and 8s, fewer 5s). The
  character hasn't settled into a groove yet.
- Prime (20-35): aptitudes as generated. Peak physical potential.
- Mature (35-50): physical aptitudes may decrease by 0.5-1. Mental aptitudes stable or +0.5.
  Social aptitudes potentially +0.5 (experience compensates).
- Older (50+): physical aptitudes decrease by 1-2. Mental aptitudes stable. Social aptitudes
  may increase by 1 (wisdom, reputation).

**Random variation:**
After applying all modifiers, add +/- 1 random variation to 2-3 aptitudes to prevent
characters from being perfectly predictable. This creates the interesting unexpected
strengths and weaknesses that make characters memorable.

**Final range check:** no aptitude below 1 or above 10 after all modifiers.

### Step 5: Skill Assignment

Based on class + background + age + aptitudes, assign starting skills. See Quick Reference
above for the level definitions and class baselines.

**Process:**
1. Assign class baseline skills (from Quick Reference above)
2. Apply background flavor modifiers (each background adds 2-4 specific skill adjustments)
3. Apply age modifiers:
   - Young characters: fewer skills, lower levels, but more room to grow
   - Prime characters: skills match background expectations
   - Mature/older characters: higher skill levels in their domain (they've had more practice),
     potentially broader skill set from varied life experience
4. Apply aptitude influence: if a character has a high relevant aptitude, nudge related
   skills up by 0.5. If low aptitude, nudge down by 0.5. This reflects natural talent's
   effect on how far they've gotten with the same amount of practice time.
5. Assign 1-2 "life detail" skills that don't come from class or background: a minor hobby,
   a random competence picked up from life. A merchant who can play a musical instrument.
   A soldier who cooks well. These humanize the character.

### Step 6: Knowledge Profile

Build the initial knowledge profile for the fog of war system (see knowledge-map.md and
the Knowledge Visibility System in world-builder SKILL.md).

**Derive from all previous steps:**
- **Lived locations:** home city, plus any second location implied by background
- **Visited locations:** trade route ports (merchant), posting locations (military), pilgrimage
  sites (clergy), wandering path (outcast). Derived from background, typically 2-5 locations.
- **Corresponded locations:** places the character has contacts but hasn't visited. Derived
  from social circle.
- **Heard-of locations:** famous places, cultural landmarks, locations mentioned in the
  character's education or rumor environment. 5-10 typically.
- **Professional knowledge scope:** what specific commodities, techniques, or institutional
  knowledge this character has, and where it applies geographically.
- **Social circle:** 3-8 named NPCs the character knows personally. At least 1-2 from the
  pre-generated NPC list (Layer 12) if plausible, plus newly generated contacts specific to
  the character's background.
- **Rumor pool:** 5-8 rumors seeded from the character's social access. Mix of true,
  distorted, and false.
- **Cultural biases:** 2-4 specific misconceptions the character's culture holds about other
  peoples or places.

### Step 7: Starting Wealth

Wealth depends on class, background, nation's economic level, and specific circumstances.

**Class brackets** (relative to the world's economic baseline):
- Nobility: moderate to high (land and title, but may be cash-poor if estates are mismanaged)
- Merchant: varies enormously. "Third-generation trader" is wealthy. "Rebuilding from ruin"
  has almost nothing. Background determines position within the bracket.
- Military: low to moderate (regular pay, institutional support, few personal assets)
- Clergy/Scholar: low personal wealth (institution provides housing, food), but institutional
  access to resources
- Commoner: low (subsistence to modest savings)
- Outcast: very low (whatever they carry)

**Wealth is tracked as:**
- Liquid assets (coins, tradeable goods on hand)
- Fixed assets (property, inventory, livestock, ships, tools of trade)
- Income sources (salary, trade profits, rents, stipends)
- Debts and obligations (loans, tribute, tithes)
- The player sees a qualitative sense of this unless they invest in financial tracking
  (steward, bookkeeper) per the roleplay skill's wealth system.

### Step 8: Reputation Initialization

**Home faction:** starts with a baseline reputation appropriate to class.
- Nobility: recognized, expected to behave as befits rank. Positive baseline.
- Merchant: known in trade circles, neutral to positive in home port.
- Military: known within their unit/garrison. Neutral elsewhere.
- Clergy: respected within their religious community. Neutral outside it.
- Commoner: anonymous. Zero reputation. Nobody knows or cares who they are (yet).
- Outcast: slightly negative or suspicious. People are wary.

**Other factions:** generally unknown unless background creates a specific connection
(foreign-born merchant has reputation in both home cultures).

### Step 9: Character Summary

Assemble everything into the character data structure stored at
`world:{worldId}:player-char`:

```json
{
  "name": "",
  "age": 0,
  "gender": "",
  "species": "",
  "nation": "entity-id",
  "city": "city-id",
  "socialClass": "",
  "background": "chosen background text",
  "appearance": "generated from species + nation + age + gender",
  "nativeLanguages": [],
  "culturalIdentity": "",
  "personalHistory": "2-3 paragraph expansion of the background flavor"
}
```

And the hidden GM data at `world:{worldId}:gm-state`:

```json
{
  "characterStats": {
    "health": "healthy",
    "aptitudes": { ... 10 scores ... },
    "skills": { ... all starting skills with levels ... },
    "wealth": { "liquid": ..., "fixed": ..., "income": ..., "debts": ... },
    "reputation": { ... per-faction ... },
    "relationships": { ... per-NPC from social circle ... }
  }
}
```

And the knowledge profile at `world:{worldId}:player-know` (see Step 6).

## NPC Social Circle Generation

The character's starting social circle (3-8 named NPCs) should be generated with enough
depth to be immediately playable. For each starting contact:

- Name (culturally appropriate)
- Relationship to the character (family, business partner, mentor, friend, rival, debtor)
- Brief personality (1-2 sentences)
- What they know that's useful to the character
- What they want from the character
- Reliability (how trustworthy is their information and their loyalty)
- Location (usually the character's home city, but some may be elsewhere)

Where possible, connect starting contacts to pre-generated Layer 12 NPCs. The character's
uncle might work for a powerful merchant house run by a Layer 12 NPC. Their military
commander might report to a Layer 12 general. These connections integrate the character into
the existing power structure without making them artificially important.
