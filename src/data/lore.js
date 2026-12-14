// Deepseam — world bible (GM layer). Built with the world-builder skill's
// schemas, scaled down from a continent to one mine:
//   geography -> resources -> factions (reactive profiles) -> timeline ->
//   tensions (ticking clocks) -> NPCs (agendas, voice, knowledge) -> secrets
//   -> knowledge map (what the PLAYER can learn, and how reliably).
//
// Rule of the house: the world does not wait for the player. The flood and the
// air clocks advance in real play time; Garrick's agenda advances whether or not
// you ever climb to the Guard Post.
//
// Nothing in this file is shown to the player directly. The game reveals it
// through dialogue, notes, and the journal's KNOWLEDGE entries (bottom of file).

// ---------------------------------------------------------------------------
// Anchor: the moment play begins.
export const ANCHOR = {
  date: 'Third night after the collapse, late in the Ash Moon',
  summary: 'Deepseam lower works, cut off from the Crown Hold since the main lift tunnel came down. Four people are alive below. One of them caused it.',
  // The world: there is a world above (sun, sky, towns) and most folk of the Deeps know it, but the
  // story is down here. You remember nothing of either: not your name, not how you got down here.
  world: 'The Deeps are a world under the world: mines, cisterns, castles and ruins stacked down through the rock, with the Great Cavern at their heart and the Crown Hold near the top. Above it all is the Upside — sun, sky, wind, towns — real enough: traders ride the great lifts down, and a few old folk like Bram have been up once. You remember none of it. You woke at the bottom of the Deeps with a knock on the head, a run-ink tally card in your pocket, and no idea how you got there.',
};

// ---------------------------------------------------------------------------
// Geography (the three tiers, bottom to top).
export const GEOGRAPHY = {
  flooded_tunnel: {
    name: 'Flooded Tunnel',
    tier: 'bottom',
    depth: '~140 m below the Crown Hold',
    description: 'The lowest drainage gallery and cistern access. Seep-water collects along the south wall; the one working drainage pump is losing the fight. Glowcap colonies feed on the wet stone.',
    hazards: ['rising flood water', 'Skitterers (blind, heat-sensing beetles) in the side drains'],
    exits: ['upward shaft from the north ledge (rubble-choked) -> Old Foundry'],
  },
  old_foundry: {
    name: 'Old Foundry',
    tier: 'middle',
    depth: '~95 m',
    description: 'Where raw sulfur was refined and salt brine evaporated. Cold smelting hearths, oil barrels, locked supply cages and the chemical vats Maren still tends. Old slag-vents run upward through the rock.',
    hazards: ['oil spills', 'vat fumes', 'acid'],
    exits: ['stairwell -> Guard Post', 'slag-vent / Vent Run C -> behind the guard booth'],
  },
  guard_post: {
    name: 'Guard Post',
    tier: 'top',
    depth: '~50 m',
    description: 'The Watch post at the foot of the Crown Hold winch. A brass brazier is the only light. The Exit Lift Gate is iron with cheap pig-iron hinges.',
    hazards: ['Captain Garrick and his crossbow'],
    exits: ['Exit Lift Gate -> the winch up to the Crown Hold'],
  },
};

// ---------------------------------------------------------------------------
// Resources: what is down here, and why it matters to the story.
export const RESOURCES = {
  sulfur: { status: 'abundant (raw)', note: 'The point of the mine. Yellow ore spills from every overturned cart. Half of the vitriol recipe.' },
  salt_brine: { status: 'abundant', note: 'Cooling troughs in the Foundry. The other half of vitriol.' },
  lamp_oil: { status: 'scarce', note: 'Barrels in the Foundry; Maren soaked her barricade in it. Burns fast — dangerous near Spark.' },
  clean_water: { status: 'desperate', note: "Maren's canteen and a few sealed jars. The flood is undrinkable sulfur-water." },
  food: { status: 'desperate', note: 'Supply sacks of cured cave meat on the bottom tier. Raw it will make you sick; cooked it heals.' },
  air: { status: 'declining', note: 'With the lift tunnel sealed, only Vent Run C and the slag-vents move air. See CLOCKS.air.' },
  light: { status: 'scarce', note: "Your torch, Bram's driftwood fire, the glowcaps, Garrick's brazier. Light is both safety and exposure." },
};

// ---------------------------------------------------------------------------
// Factions, each with a reactive profile (how it behaves under pressure).
export const FACTIONS = {
  crown_trade_guild: {
    name: 'Crown Trade Guild',
    role: 'Owns the Deepseam charter. Sets quarterly quotas from the Crown Hold.',
    reactive_profile: {
      strategic_priorities: ['protect the royal charter', 'meet quota', 'avoid scandal'],
      resource_constraints: { abundant: ['money', 'lawyers'], scarce: ['honest reports from the field'] },
      decision_tendencies: { risk_tolerance: 'low', pragmatism_vs_ideology: 'pragmatic', notes: 'Will sacrifice a Governor before it sacrifices the charter.' },
      breaking_points: [
        { condition: "Vane's ledger reaches a magistrate (flag escaped && has vanes_ledger)", response: 'Disowns the Governor, arrests Garrick, funds a visible rescue to save face.' },
      ],
    },
  },
  governors_office: {
    name: "The Hold-Governor's Office",
    role: 'Runs the mine town. Ordered the illegal deep-vein blasting to hit quota.',
    reactive_profile: {
      strategic_priorities: ['keep the blasting orders secret', 'keep the Guild pleased'],
      decision_tendencies: { aggression: 'moderate', risk_tolerance: 'high', notes: 'Already accepted the gas-pocket story because it suits him.' },
      breaking_points: [
        { condition: 'Any survivor reaches the Crown Hold', response: 'Tries to buy silence first, then discredit. A debt-labourer is easy to call a liar.' },
      ],
    },
  },
  deepseam_watch: {
    name: 'The Deepseam Watch',
    role: 'Mine security. Captain Garrick commands; most of the night watch was above ground when the charges went.',
    reactive_profile: {
      strategic_priorities: ['obey Garrick', 'collect pay'],
      decision_tendencies: { notes: 'Rank-and-file suspect Garrick (see the torn memo) but fear him more.' },
      breaking_points: [{ condition: 'Garrick is exposed with proof', response: 'They turn on him at once.' }],
    },
  },
  night_shift: {
    name: 'The Night Shift (labourers and debt-workers)',
    role: 'The people buried below. Mostly dead. Bram and Maren are what is left of them — and you.',
    reactive_profile: {
      strategic_priorities: ['survive', 'get out', 'make someone pay'],
      resource_constraints: { desperate: ['water', 'food', 'air'] },
      decision_tendencies: { notes: 'Distrust anyone in Watch colours. Help anyone who shares food or light.' },
    },
  },
};

// ---------------------------------------------------------------------------
// Timeline (GM truth). Day 0 = the collapse.
export const TIMELINE = [
  { when: 'Two seasons ago', event: 'Quota raised by the Guild. The Governor quietly authorises deep-vein blasting below the safe line.' },
  { when: 'Third week of the Ash Moon', event: 'Chief Surveyor Oren Vane measures Pillars 4 and 5 at under a third of rated bearing. Records the charges in his ledger.' },
  { when: 'Day -1', event: 'Vane confronts Garrick at the lift and threatens to carry his ledger up to the Crown Hold. Bram witnesses the shouting, not the words.' },
  { when: 'Day -1, night', event: 'Vane locks his ledger in the Foundry tool chest. Tells Bram, in passing, that "somebody has to read it".' },
  { when: 'Day 0, second bell', event: 'Garrick fires five charges up the main lift tunnel. Pillars 4 and 5 fail. Vane dies in the lower shaft. The night shift is sealed in.' },
  { when: 'Day 0, dawn', event: 'Garrick, trapped below himself by bad timing, reaches the Guard Post. He drives an iron spike into the winch gears so no one else can leave first.' },
  { when: 'Day 1', event: 'The Crown Hold is told a gas pocket blew and all hands were lost. The Governor accepts the report.' },
  { when: 'Day 3 (now)', event: 'You crawl out of the drainage culvert.' },
];

// ---------------------------------------------------------------------------
// Tensions with ticking clocks. The game advances these in real play time.
export const CLOCKS = {
  flood: {
    name: 'The lower tunnel floods',
    minutesToFull: 40,
    description: 'The pump is failing. Water climbs the south wall and creeps north across the cavern floor.',
    stages: [
      { at: 0.0, text: 'Ankle-deep along the south wall.' },
      { at: 0.5, text: "Over the culvert lip; Bram's log is wet." },
      { at: 1.0, text: 'The bottom tier is lost. Anyone left there drowns within the day.' },
    ],
    outcome_if_unresolved: 'Bram cannot climb. If no one sends rescuers, he drowns.',
  },
  air: {
    name: 'The air runs out',
    minutesToFull: 60,
    description: 'Without the lift tunnel, the only draught comes up the slag-vents. Every hour it thins.',
    stages: [
      { at: 0.0, text: 'Stale, sulfurous, breathable.' },
      { at: 0.6, text: 'Headaches; torches burn low and blue.' },
      { at: 1.0, text: 'Garrick only has to wait.' },
    ],
    outcome_if_unresolved: 'Garrick winches himself up alone and the gas-pocket story becomes history.',
  },
};

// ---------------------------------------------------------------------------
// NPCs (Layer 12 schema).
export const NPCS = {
  bram: {
    name: 'Bram Tallow',
    title: 'Timber-brace worker, lower shafts',
    age: 52,
    appearance: 'Broad, grey-bearded, leather cap and vest; right leg splinted and bound in stained bandage.',
    location: 'flooded_tunnel',
    faction: 'night_shift',
    personality: {
      strengths: ['practical', 'loyal once fed or helped', 'knows every brace and floodgate on the bottom tier'],
      flaws: ['suspicious of light and of strangers', 'will not accuse a captain out loud'],
      mannerisms: 'Rubs his hands over the coals. Measures everything in beams and spans.',
      wants: 'A hot meal and to stop being afraid.',
      needs: 'Someone to carry word up, because he cannot climb.',
      fears: 'Drowning in the dark; Skitterers drawn by careless light.',
    },
    position: { official_role: 'brace-man', real_power: 'none above ground; total knowledge of the lower works', power_source: 'personal' },
    relationships: [
      { with: 'vane', type: 'respect', notes: 'Vane always checked his bracing and thanked him.' },
      { with: 'garrick', type: 'fear', notes: 'Saw him arguing with Vane the day before.' },
      { with: 'maren', type: 'acquaintance', notes: 'Knows her by her singing in the Foundry.' },
    ],
    current_agenda: {
      immediate: 'Keep the fire alive and the bugs away.',
      next: 'Find someone who can climb and give them what he knows.',
      goal: 'Get word up to the Hold so someone comes down for him.',
      obstacles: ['his leg', 'the flood', 'distrust of strangers'],
      contingencies: 'If no one helps, he will try to crawl to the ledge — and fail.',
    },
    secrets: ['Vane told him where the ledger is hidden. He has told no one.'],
    voice: {
      vocabulary_level: 'simple',
      verbal_habits: ['short declaratives', 'timber and load metaphors', 'trails into "...anyhow"'],
      emotional_default: 'guarded',
      speech_rhythm: 'clipped',
      cultural_voice_notes: 'Lower-shaft dialect: "aye", drops words when tired.',
    },
    knowledge: {
      firsthand: ['the Skitterers flee flame up close but chase far lights', 'five blasts in a row on the night', 'Vane and Garrick argued'],
      trusted: ["the ledger's hiding place (Vane told him)", 'slag-vents reach the Guard Post'],
      wrong: ['He believes Garrick is dead in the collapse.'],
    },
    reactive_profile: {
      decision_tendencies: { trust: 'earned through action, not words' },
      breaking_points: [
        { condition: 'torchLit while talking', response: 'Refuses to talk until you douse it.' },
        { condition: 'bramFed', response: 'Gives the Iron Lockpick and the ledger location.' },
        { condition: 'flood clock >= 0.5 and not bramFed', response: 'Begs you to hurry; his lines grow desperate.' },
      ],
    },
  },

  maren: {
    name: 'Maren Holloway',
    title: 'Smelter technician',
    age: 34,
    appearance: 'Lean, soot-streaked, scarred forearms from vat burns; poker never out of reach.',
    location: 'old_foundry',
    faction: 'night_shift',
    personality: {
      strengths: ['brilliant with chemistry', 'brave', 'blunt'],
      flaws: ['paranoid after three days alone', 'holds grudges'],
      mannerisms: 'Talks in measures and reactions. Taps the canteen to check how much is left.',
      wants: 'Proof she is not about to be murdered.',
      needs: 'Water and an ally.',
      fears: "That Garrick's men are coming down to finish it.",
    },
    position: { official_role: 'vat technician', real_power: 'controls the only acid that can open the gate', power_source: 'economic' },
    relationships: [
      { with: 'garrick', type: 'enemy', notes: 'Suspects him without proof.' },
      { with: 'bram', type: 'acquaintance', notes: 'Does not know he survived.' },
    ],
    current_agenda: {
      immediate: 'Hold the barricade.',
      next: 'Ration the canteen; keep Vat Two stable.',
      goal: 'Get out alive and see Garrick hang.',
      obstacles: ['no proof', 'no way past the Guard Post'],
      contingencies: 'If burned out, she hides and refuses all help.',
    },
    secrets: ['She has a full flask of vitriol already mixed, kept for the gate.'],
    voice: {
      vocabulary_level: 'educated',
      verbal_habits: ['chemical metaphors ("that\'ll react badly")', 'precise numbers', 'sharp questions'],
      emotional_default: 'guarded',
      speech_rhythm: 'measured, then clipped under stress',
      cultural_voice_notes: 'Guild-trained: formal words she drops when angry.',
    },
    knowledge: {
      firsthand: ['the vitriol recipe', 'Garrick lost his lantern and crawled out screaming for light', 'she counted five blasts'],
      trusted: [],
      wrong: ['She believes rescue crews will come if word reaches the Crown Hold — true only if someone carries proof.'],
    },
    reactive_profile: {
      breaking_points: [
        { condition: 'shown vanes_ledger', response: 'Allies at once.' },
        { condition: 'approached via side-flue with Sneak >= 3', response: 'Respects you; allies.' },
        { condition: 'marenCampBurned', response: 'Permanently hostile. Will not help.' },
      ],
    },
  },

  garrick: {
    name: 'Captain Ulric Garrick',
    title: 'Commander of the Deepseam Watch',
    age: 47,
    appearance: 'Heavyset, watch coat singed, crossbow always spanned. Eyes that never stop moving past the brazier light.',
    location: 'guard_post',
    faction: 'deepseam_watch',
    personality: {
      strengths: ['decisive', 'good shot', 'cunning'],
      flaws: ['coward under the bluster', 'terrified of the dark since the blast'],
      mannerisms: 'Gives orders as questions he answers himself. Keeps glancing at the brazier.',
      wants: 'To outlast everyone below and go up alone.',
      needs: 'The ledger destroyed.',
      fears: 'Darkness; the Crown Hold magistrates; Vane\'s ledger.',
    },
    position: { official_role: 'Watch commander', real_power: 'controls the only way out', power_source: 'military' },
    relationships: [
      { with: 'governors_office', type: 'patron', notes: 'Paid to keep the blasting quiet.' },
      { with: 'vane', type: 'enemy', notes: 'Killed him by collapse.' },
    ],
    current_agenda: {
      immediate: 'Keep the brazier burning; guard the gate.',
      next: 'Wait for the air below to run out.',
      goal: 'Pull the spike, winch up alone, confirm the gas story.',
      obstacles: ['the dark', 'any survivor with proof'],
      contingencies: 'If cornered with proof and outsmarted, he panics and hides.',
    },
    secrets: ['He spiked the winch himself.', 'He fired the five charges.'],
    voice: {
      vocabulary_level: 'mixed',
      verbal_habits: ['orders and commands', 'formal register when lying', 'cracks into shouting in darkness'],
      emotional_default: 'blustering',
      speech_rhythm: 'clipped commands',
      cultural_voice_notes: 'Watch drill-speak: "Halt", "Get. Down."',
    },
    knowledge: { firsthand: ['everything about the cave-in'], trusted: [], wrong: ['He believes Vane died with the ledger on him.'] },
    reactive_profile: {
      breaking_points: [
        { condition: 'brazier doused and torch out', response: 'Detection and accuracy -75%; he shoots at shadows.' },
        { condition: 'ledger + (Lockpicking 3 or Magic 3) spike call-out', response: 'Throws the Gate Key and locks himself in the closet.' },
        { condition: 'ledger confrontation refused', response: 'Turns hostile.' },
      ],
    },
  },
};

// ---------------------------------------------------------------------------
// The player character's starting knowledge (who you are shapes what you know).
export const PLAYER_START = {
  background: 'Unknown. Bram pulled you out of the drainage culvert after the blast; you remember nothing before the fire.',
  knows: [
    'What your hands remember (your trade): runes, locks, or blades.',
    'Five blasts in the dark — maybe a memory, maybe a dream.',
  ],
  does_not_know: ['your own name', 'how you came to the Deeps', 'the Upside', 'Watch politics', 'that anyone else survived'],
};

// ---------------------------------------------------------------------------
// Knowledge map -> the journal. Each entry unlocks when its flag is set, and
// carries the quality of the information (firsthand / trusted / hearsay).
export const KNOWLEDGE = [
  { id: 'the_upside', when: null, quality: 'hearsay', title: 'The Upside', text: "There is a world above the Deeps — sky, sun, towns. You know the words, but nothing of it comes back to you. Bram says he went up once as a boy, and couldn't wait to get back down." },
  { id: 'amnesia', when: null, quality: 'firsthand', title: 'Who you are', text: "You don't know. Bram found you half-drowned in the culvert three nights after the blasts. The only thing in your pockets was a Guild tally card with the ink run." },
  { id: 'culvert', when: null, quality: 'trusted', title: 'The culvert', text: 'Bram says you came out of the reinforced drainage culvert with the flood at your chin. Whoever else was in there is under the rubble.' },
  { id: 'vitriol_lore', when: null, quality: 'firsthand', title: 'Yellow vitriol', text: "You know this without knowing how: vitriol eats iron — and lungs. Never near open flame or oil." },
  { id: 'runes', when: null, quality: 'firsthand', title: 'Rune-marks', text: 'Your hands know three marks, drawn in the air with intent (hold right mouse): a triangle for Spark, a line for Shove (draw away to push, toward you to pull), a circle for Unbind. Each one costs Focus.' },
  { id: 'floodgate', when: { flag: 'knowsFloodgate' }, quality: 'trusted', title: 'The lower floodgate', text: 'Bram says a valve by the pump can divert the seep-water into the old sump. The Watch locked its box to save pump oil.' },
  { id: 'spike', when: { flag: 'spikePulled' }, quality: 'firsthand', title: 'The spiked winch', text: "A watchman's iron spike was hammered into the winch gears. It was never jammed. Garrick was waiting for the air below to run out." },
  { id: 'skitterers', when: { flag: 'knowsSkittererRule' }, quality: 'trusted', title: 'Skitterers', text: 'Blind, heat-sensing. They scatter from flame up close but swarm toward lights seen from afar. Keep the torch dark until they are on you.' },
  { id: 'five_blasts', when: { flag: 'heardCollapseRumor' }, quality: 'hearsay', title: 'Five blasts', text: 'Bram heard five booms in a row up the lift tunnel. Gas does not count. Vane argued with Captain Garrick the day before.' },
  { id: 'ledger_location', when: { flag: 'knowsLedgerLocation' }, quality: 'trusted', title: "Vane's ledger", text: 'Locked in the brass-cornered tool chest in the Old Foundry. Pick it or Unbind it.' },
  { id: 'slag_vents', when: { flag: 'knowsSlagVents' }, quality: 'trusted', title: 'The slag-vents', text: "The Foundry's slag-vents climb to the Guard Post ceiling. Heavy iron grates: Shove them, or stack crates and pry." },
  { id: 'garrick_dark', when: { flag: 'knowsGarrickFearsDark' }, quality: 'trusted', title: 'Garrick fears the dark', text: 'He lost his lantern in the blast. Snuff his brazier and he will shoot at shadows.' },
  { id: 'hinges', when: { flag: 'knowsHingeWeakness' }, quality: 'firsthand', title: 'Pig-iron hinges', text: 'The lift gate hinges are cheap pig-iron. One flask of vitriol will eat through them.' },
  { id: 'recipe', when: { flag: 'knowsVitriolRecipe' }, quality: 'firsthand', title: 'Vitriol recipe', text: '1 part Sulfur Powder (yellow bin) + 1 part Brine Jar (cooling trough). Not near oil.' },
  { id: 'brazier', when: { flag: 'knowsBrazierWeakness' }, quality: 'hearsay', title: 'The brass brazier', text: 'A watchman wrote that the brazier must stay lit or Garrick panics.' },
  { id: 'vent_route', when: { flag: 'knowsVentRoute' }, quality: 'firsthand', title: 'Vent Run C', text: 'From the Foundry crate alcove, about 3 m up, a crawlway drops behind the guard booth.' },
  { id: 'hollis', when: { flag: 'clueHollis' }, quality: 'firsthand', title: 'Tom Hollis', text: "The shortblade by the culvert was Tom Hollis's, from your own gang. He was right behind you when the roof came down." },
  { id: 'five_marks', when: { flag: 'clueSaber' }, quality: 'firsthand', title: 'Five marks', text: "Garrick's own saber carries five fresh scratches under his name. Five, like the five blasts Bram counted." },
  { id: 'tally_back', when: { flag: 'clueTally' }, quality: 'firsthand', title: 'Crew 4 → Culvert 3', text: 'The back of your own tally card: your crew was posted to the culvert on the night of the blasts, initialled R.G. Someone wanted Crew 4 kept below.' },
  { id: 'spare_key', when: { flag: 'clueSpareKey' }, quality: 'firsthand', title: 'WINCH 3 · SPARE', text: 'The gate key is a spare. The Watch could have opened the lift for the trapped crews at any time.' },
];

/** Journal objective for the current state (first match wins). */
export const OBJECTIVES = [
  { when: { flag: 'escaped' }, text: 'You are out.' },
  { when: { flag: 'spikePulled' }, text: 'Haul on the winch and ride up to the Crown Hold.' },
  { when: { any: [{ flag: 'gateUnlocked' }, { flag: 'gateHingesMelted' }] }, text: "Work Garrick's spike out of the winch gears." },
  { when: { item: 'gate_key' }, text: 'Open the Exit Lift Gate with the key.' },
  { when: { flag: 'guardPostReached' }, text: 'Get past Captain Garrick: pick the gate, melt its hinges, or slip through the vent above it.' },
  { when: [{ flag: 'marenAllied' }, { item: 'vitriol_flask' }], text: 'Climb the stairwell to the Guard Post. The vitriol will eat the gate hinges.' },
  { when: { item: 'vanes_ledger' }, text: 'Find a survivor who will believe you. Someone is barricaded in the Foundry.' },
  { when: [{ flag: 'foundryReached' }, { flag: 'knowsLedgerLocation' }], text: "Find Vane's ledger: the brass-cornered tool chest by the hearths." },
  { when: { flag: 'foundryReached' }, text: 'Search the Old Foundry for survivors, and for a way up.' },
  { when: { flag: 'shaftBarricadeBurned' }, text: 'Climb the shaft beyond the burned barricade.' },
  { when: { flag: 'bramFed' }, text: 'Climb to the ledge (stack two crates) and burn the barricade: draw a triangle with right mouse.' },
  { when: { flag: 'metBram' }, text: 'Cook some cave meat for Bram, and find a way up.' },
  { when: null, text: 'Find out who else survived. Follow the firelight.' },
];
