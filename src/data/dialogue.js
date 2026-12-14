// Deepseam — dialogue trees for the three survivors.
//
// Shape of an NPC entry:
//   name, role         — shown in the dialogue panel
//   entry: [rules]     — first rule whose `when` passes picks the opening node
//   nodes: { id: node }
//
// A node:
//   lines:   ['text' | { text, who?: 'you' | 'narration', when? }]
//   effects: quest effects applied when the node is shown (after its lines are chosen)
//   choices: [{ text, when?, check?, effects?, next }]
//
// Choices:
//   when   — hidden unless the condition passes (items, flags, light...)
//   check  — a skill check: always shown with a [Skill N] tag, greyed out until met
//   next   — a node id, an array of {when, node} rules, or null to end the talk
//
// Conditions and effects use the small language documented in questState.js.

// Where "back" goes for each NPC once the opening is over.
const BRAM_HUB = [{ when: { flag: 'bramFed' }, node: 'fed_hub' }, { node: 'hub' }];
const LEAVE = { text: '(Leave)', next: null };

export const DIALOGUE = {
  // =========================================================================
  // BRAM — bottom tier, Flooded Tunnel. Pinned leg, rusty lockpick, knows the
  // lower floodgates. Distrusts anyone waving a lit torch around.
  // =========================================================================
  bram: {
    name: 'Bram',
    role: 'Timber-brace worker',
    entry: [
      { when: { flag: 'bramFed' }, node: 'fed_hub' },
      { when: { torchLit: true }, node: 'torch_warning' },
      { when: { flag: 'bramTrusts' }, node: 'hub' },
      { node: 'dark_greeting' },
    ],
    nodes: {
      torch_warning: {
        lines: [
          { when: { notFlag: 'metBram' }, text: "Oi! Kill that flame — you're ringing a dinner bell down the whole drain!" },
          { when: { flag: 'metBram' }, text: 'That torch again. You want the Skitterers sitting in our laps?' },
          "They're blind, the Skitterers, but they feel heat the way a hound smells blood. Douse it, then we talk.",
        ],
        effects: [{ set: { metBram: true } }],
        choices: [
          { text: '[Douse your torch]', effects: [{ event: 'torchOff' }], next: 'dark_greeting' },
          { text: 'I need the light to see. Who are you?', next: 'torch_stubborn' },
          LEAVE,
        ],
      },

      torch_stubborn: {
        lines: [
          'Bram. Brace-man — fourteen years setting timber in the lower shafts.',
          "Keep that thing burning and you'll be chatting with the bugs, not me.",
        ],
        choices: [
          { text: '[Douse your torch]', effects: [{ event: 'torchOff' }], next: 'dark_greeting' },
          LEAVE,
        ],
      },

      dark_greeting: {
        lines: [
          { when: { notFlag: 'bramTrusts' }, text: "...Smart. Dark's the only friend we've got left down here." },
          { when: { flag: 'bramTrusts' }, text: 'Better. Keep it that way.' },
          { when: { notFlag: 'bramTrusts' }, text: "Name's Bram. Leg's pinned and swollen — couldn't climb a ladder if the Guild paid me double." },
          'Listen close: Skitterers hate open flame up close. Shove a torch in their faces and they scatter.',
          "But a light bobbing down a far tunnel? They swarm it. Carry it dark. Light it when they're on you.",
        ],
        effects: [{ set: { metBram: true, bramTrusts: true, knowsSkittererRule: true } }],
        choices: [
          { text: 'Where am I? I don\'t remember anything.', when: { notFlag: 'bramGuided' }, next: 'guide_found' },
          { text: 'Thanks for the warning.', next: BRAM_HUB },
        ],
      },

      // --- Bram the guide: what he can tell someone who remembers nothing -------------------
      guide_found: {
        lines: [
          "Three nights you lay by this fire. I fished you out of the culvert with the flood at your chin. You'd wake, ask where you were, and drop off again.",
          "Don't remember? No. Thought not. That knock to the head took more than blood.",
        ],
        effects: [{ set: { bramGuided: true } }],
        choices: [
          { text: 'Who am I?', next: 'guide_who' },
          { text: 'Where is this place?', next: 'guide_where' },
          { text: "What's up there — outside?", next: 'guide_upside' },
          { text: 'Where should I go?', next: 'guide_go' },
        ],
      },
      guide_who: {
        lines: [
          "Wish I could tell you. You weren't on my gang — I'd know the face. You came down that drain from somewhere, and the water doesn't say where.",
          "There was a Guild tally card in your pocket. Ink's run. Whatever name you read off it, that's yours now.",
        ],
        choices: [
          { text: 'Where is this place?', next: 'guide_where' },
          { text: "What's up there — outside?", next: 'guide_upside' },
          { text: 'Where should I go?', next: 'guide_go' },
          { text: 'Thanks, Bram.', next: BRAM_HUB },
        ],
      },
      guide_where: {
        lines: [
          "You're in the Deeps, friend. Under everything. This is a drain at the bottom of Deepseam mine, and the mine's one pocket in a hundred.",
          "Past that crack in the east wall the rock opens into the Great Cavern. Big enough to lose a town in. There's a castle in the far cliff — Duskhold. People. Trade. The Watch.",
        ],
        effects: [{ set: { knowsEastCrack: true } }],
        choices: [
          { text: 'Who am I?', next: 'guide_who' },
          { text: "What's up there — outside?", next: 'guide_upside' },
          { text: 'Where should I go?', next: 'guide_go' },
          { text: 'Thanks, Bram.', next: BRAM_HUB },
        ],
      },
      guide_upside: {
        lines: [
          "Up top? There's a world up there, sure. Sun, wind, rain, folk who never saw a tunnel. Traders ride the great lifts down now and then, smelling of grass.",
          "I went up once, as a boy. Light so bright it hurt. Couldn't wait to get back down.",
          "But that's not your road. Whatever brought you here is down here, not up there.",
        ],
        choices: [
          { text: 'Who am I?', next: 'guide_who' },
          { text: 'Where is this place?', next: 'guide_where' },
          { text: 'Where should I go?', next: 'guide_go' },
          { text: 'Thanks, Bram.', next: BRAM_HUB },
        ],
      },
      guide_go: {
        lines: [
          "Two ways out. Up the old shaft on the ledge: the Foundry, Maren if she's alive, the Watch post, the lift to the Hold.",
          "Or east through the crack, down into the Great Cavern and Duskhold. If I were young and had both legs, I'd go east. Duskhold buys what you find and sells what you need.",
          "The Deeps are full of old things. Mines nobody works, barrows older than the Guild, and things living in them that don't like visitors. Go careful. Come back to the fire if it gets bad.",
          { when: { noItem: 'rusty_shortblade' }, text: "And take that blade lying by the culvert where I found you. Whoever owned it won't need it now. Press R to draw it." },
          "Mind the West Bay, just past where the crack comes out. Bandits camp there and rob the river road. And the Barrow's full of old bones that don't stay down unless you break them.",
        ],
        effects: [{ set: { knowsEastCrack: true } }, { when: { notFlag: 'bramGaveBandages' }, give: ['linen_bandage', 2] }, { set: { bramGaveBandages: true } }],
        choices: [
          { text: 'Who am I?', next: 'guide_who' },
          { text: "What's up there — outside?", next: 'guide_upside' },
          { text: 'Thanks, Bram.', next: BRAM_HUB },
        ],
      },

      hub: {
        lines: [
          "Don't stand there gawping. What do you need?",
          { when: { hpBelow: 40 }, text: "You're bleeding through your sleeve. Get some hot food in you." },
          { when: [{ clock: 'flood', min: 0.5 }, { notFlag: 'floodgateOpened' }], text: "Water's lapping at my log now. Whatever you're doing — do it faster." },
          { when: { flag: 'floodgateOpened' }, text: "You found the floodgate valve. I can hear it draining off into the sump. You bought me a day." },
        ],
        choices: [
          { text: 'Tell me again — where am I?', next: 'guide_where' },
          { text: 'What happened down here?', next: 'collapse' },
          { text: 'How do I get up out of here?', next: 'way_up' },
          { text: 'Can the flooding be stopped?', when: { notFlag: 'floodgateOpened' }, next: 'floodgate' },
          { text: '[Give Cooked Cave Meat]', when: { item: 'cooked_meat' }, next: 'fed' },
          { text: 'You look starved.', when: { noItem: 'cooked_meat' }, next: 'hungry' },
          { text: 'Why do you keep staring at my hands?', check: { skill: 'magic', min: 2 }, when: { notFlag: 'knowsSlagVents' }, next: 'slag_vents' },
          { text: "I'll be back.", next: null },
        ],
      },

      collapse: {
        lines: [
          "The watch'll tell the Hold it was a gas pocket. Funny sort of gas — went off in a neat row up the main lift tunnel. Boom. Boom. Boom. Five times.",
          "Gas doesn't count. Charges do.",
          'Day before, Surveyor Vane was shouting at Captain Garrick by the lift. Something about the pillars on the lower shafts. Next night, the roof came down on all of us.',
        ],
        effects: [{ set: { heardCollapseRumor: true } }],
        choices: [
          { text: 'Garrick did this on purpose?', next: 'collapse_accuse' },
          { text: 'Let me ask you something else.', next: BRAM_HUB },
        ],
      },

      collapse_accuse: {
        lines: [
          "I didn't say that. I set timber. I don't accuse captains.",
          "...But if I were you, I wouldn't walk up to that man with empty hands.",
        ],
        choices: [{ text: 'Understood.', next: BRAM_HUB }],
      },

      way_up: {
        lines: [
          'The old shaft on the ledge leads up toward the Foundry — if the rubble lets you through.',
          "Ledge is too high to jump. Stack a couple of those supply crates and climb. I'd do it myself if my leg weren't wrapped round a beam.",
          { when: { notFlag: 'shaftBarricadeBurned' }, text: "Watch nailed a barricade across it years back. Dry timber. Fire'd go through it like it owed you money." },
        ],
        choices: [{ text: 'Got it.', next: BRAM_HUB }],
      },

      hungry: {
        lines: [
          'Starved and frozen both. There\'s raw cave meat on the supply stone, by the sacks.',
          "Drop it beside the firepit and let it brown — I can't drag myself to the coals. Bring me a cooked piece and I'll make it worth your while.",
        ],
        choices: [{ text: "I'll see what I can do.", next: BRAM_HUB }],
      },

      fed: {
        lines: [
          { who: 'narration', text: '(Bram tears into the meat with both hands.)' },
          "...Hot. Gods, it's actually hot. I'd forgotten.",
          "Here — my iron pick. Rusty, but it's opened every tool locker on this level. Your hands are steadier than mine.",
          'And hear this: Surveyor Vane came through before the blast, white as chalk. He locked his waterproof ledger in a tool chest up in the Old Foundry.',
          'Said if anything happened to him, somebody had to read it.',
        ],
        effects: [
          { take: 'cooked_meat' },
          { give: 'iron_lockpick' },
          { set: { bramFed: true, knowsLedgerLocation: true } },
        ],
        choices: [
          { text: "I'll find it.", next: 'fed_hub' },
          { text: 'Why would Vane hide a ledger?', next: 'ledger_why' },
        ],
      },

      ledger_why: {
        lines: [
          'Vane measured things. Pillars, cracks, how much powder went where. A man like that writes it all down.',
          'Whatever\'s in that book, somebody up top wanted it buried with us.',
        ],
        choices: [{ text: 'Then I\'ll dig it up.', next: 'fed_hub' }],
      },

      fed_hub: {
        lines: [
          "Go on. Don't waste my supper.",
          { when: { hpBelow: 40 }, text: "And eat something yourself — you look worse than me." },
          { when: [{ clock: 'flood', min: 0.5 }, { notFlag: 'floodgateOpened' }], text: "Pump's losing. I can hear it choking. Go." },
        ],
        choices: [
          { text: 'Where was the ledger again?', next: 'ledger_reminder' },
          { text: 'Can the flooding be stopped?', when: { notFlag: 'floodgateOpened' }, next: 'floodgate' },
          { text: 'How do I get up out of here?', next: 'way_up' },
          { text: 'What happened down here?', next: 'collapse' },
          { text: 'Why do you keep staring at my hands?', check: { skill: 'magic', min: 2 }, when: { notFlag: 'knowsSlagVents' }, next: 'slag_vents' },
          { text: 'Rest easy, Bram.', next: null },
        ],
      },

      floodgate: {
        lines: [
          "Stopped? No. Slowed. There's a floodgate valve on the east wall by the pump — turns the seep into the old sump.",
          "The Watch locked the box on it to save pump oil. Course they did. Pick it, or whatever witchery you've got.",
        ],
        effects: [{ set: { knowsFloodgate: true } }],
        choices: [{ text: "I'll find it.", next: BRAM_HUB }],
      },

      ledger_reminder: {
        lines: [
          'Old Foundry. Tool chest with the brass corners. It\'s locked — use the pick, or whatever witchery you\'ve got in those fingers.',
        ],
        choices: [{ text: 'Right.', next: 'fed_hub' }],
      },

      slag_vents: {
        lines: [
          'Those blue scorch-marks on your fingertips. Rune-burn. My gran had the same from drawing wards on the coop door.',
          "So hear this: the Foundry's old slag-vents run straight up to the Guard Post ceiling. Iron grates on 'em, heavy as sin.",
          "Shove those grates loose with your tricks — or stack enough crates to pry them by hand. Either way you'd come out over the captain's head.",
        ],
        effects: [{ set: { knowsSlagVents: true } }],
        choices: [{ text: "I'll remember that.", next: BRAM_HUB }],
      },
    },
  },

  // =========================================================================
  // MAREN — middle tier, Old Foundry. Barricaded behind oil-soaked boards,
  // guarding the chemical vats. Needs proof you aren't Garrick's.
  // =========================================================================
  maren: {
    name: 'Maren',
    role: 'Smelter technician',
    entry: [
      { when: { flag: 'marenCampBurned' }, node: 'hostile' },
      { when: { flag: 'marenAllied' }, node: 'allied_hub' },
      { when: [{ flag: 'enteredSideFlue' }, { skill: 'sneak', min: 3 }], node: 'startled' },
      { when: { flag: 'enteredSideFlue' }, node: 'heard_you' },
      { node: 'barricade' },
    ],
    nodes: {
      barricade: {
        lines: [
          { when: { notFlag: 'metMaren' }, text: 'Stay on that side of the boards! One more step and this poker goes through your ribs.' },
          { when: { flag: 'metMaren' }, text: 'You again. Still on the wrong side of my boards.' },
          "You walk like one of Garrick's. How do I know he didn't send you down to finish the job?",
        ],
        effects: [{ set: { metMaren: true } }],
        choices: [
          { text: "[Show Vane's Ledger]", when: { item: 'vanes_ledger' }, next: 'ledger_proof' },
          { text: "I don't know who I am. Bram pulled me out of the drainage culvert after it blew.", next: 'not_convinced' },
          { text: "Bram says the blast went off five times in a row. Gas doesn't do that.", when: { flag: 'heardCollapseRumor' }, next: 'rumor' },
          { text: 'Open up, or I burn this barricade down.', next: 'threat' },
          LEAVE,
        ],
      },

      not_convinced: {
        lines: [
          "No name, no story? That's convenient. Garrick's men wore cistern rags when it suited them.",
          'Bring me proof. Something with his name on it.',
        ],
        choices: [{ text: 'Fine.', next: 'barricade' }, LEAVE],
      },

      rumor: {
        lines: [
          'Five, was it. I counted five too.',
          "...It's not enough. Counting booms won't stop a crossbow. Bring me something with his name on it.",
        ],
        choices: [{ text: 'I will.', next: 'barricade' }, LEAVE],
      },

      threat: {
        lines: [
          "Try it. These boards are soaked in lamp oil, and so's the floor you're standing on.",
          "Burn me out and you'll be mixing your own poison. Alone. In the dark.",
        ],
        choices: [{ text: '...', next: 'barricade' }, LEAVE],
      },

      heard_you: {
        lines: [
          'Nice try. I heard you scraping through that flue like a coal cart.',
          'Back out where I can see you.',
        ],
        choices: [{ text: '(Back away)', next: 'barricade' }],
      },

      ledger_proof: {
        lines: [
          { who: 'narration', text: '(Maren snatches the ledger through a gap in the boards and reads it by the vat-glow.)' },
          "Pillar Four, three half-casks... Pillar Five... the main lift... 'by order of the Watch Command.' His seal. His own seal.",
          "He didn't lose the lift. He buried it. With us under it.",
          { who: 'narration', text: '(She slides the ledger back and drags the barricade aside.)' },
        ],
        effects: [{ set: { marenAllied: true } }],
        choices: [{ text: 'Now you believe me.', next: 'allied_reward' }],
      },

      startled: {
        lines: [
          { who: 'narration', text: '(You slip out of the side-flue behind her. She whirls, poker raised — then freezes.)' },
          "How did you — I've watched that gap for two days straight.",
          "Garrick's lot stomp around in hobnailed boots. You move like smoke.",
          "Fine. You're not one of his.",
        ],
        effects: [{ set: { marenAllied: true, metMaren: true } }, { xp: ['sneak', 2] }],
        choices: [{ text: 'Easy. I need your help.', next: 'allied_reward' }],
      },

      allied_reward: {
        lines: [
          "Here. Concentrated vitriol from Vat Two. Pour it on the lift-gate hinges — cheap pig-iron, it'll chew through in under a minute.",
          "Don't uncork it near an oil spill unless you fancy a new face.",
          "And one more thing. Garrick lost his lantern in the blast — I watched him crawl out of the smoke screaming for light. The man's terrified of the dark.",
          "Snuff his brazier and he'll be shooting at his own shadow.",
        ],
        effects: [
          { give: 'vitriol_flask' },
          { set: { marenGaveVitriol: true, knowsGarrickFearsDark: true, knowsHingeWeakness: true } },
        ],
        choices: [
          { text: 'Thank you, Maren.', next: 'allied_hub' },
          { text: 'Come with me.', next: 'come_with' },
        ],
      },

      come_with: {
        lines: [
          "On these legs? I've been breathing vat fumes for three days. I'd never make the climb.",
          'Get out. Get that ledger to someone who can read. Then send people down for us.',
        ],
        choices: [{ text: 'I will.', next: 'allied_hub' }],
      },

      allied_hub: {
        lines: ['Keep your voice down. The vats hiss when they cool.'],
        choices: [
          { text: 'How do I get past Garrick?', next: 'garrick_tips' },
          { text: 'I lost the vitriol. Can you mix more?', when: [{ flag: 'marenGaveVitriol' }, { noItem: 'vitriol_flask' }, { notFlag: 'escaped' }], next: 'remix' },
          { text: 'Will you be all right down here?', next: 'come_with' },
          LEAVE,
        ],
      },

      garrick_tips: {
        lines: [
          "He stands by the brass brazier — the only fire left up there. While it's lit he sees everything, and he doesn't miss.",
          "Douse that brazier and kill your own light, and he's half-blind and twice as scared. Then it's the gate: pick it, melt it, or go over it.",
          { when: { flag: 'knowsVentRoute' }, text: 'You found the vent run? Good. That drop lands right behind his booth.' },
        ],
        choices: [{ text: 'Thanks.', next: 'allied_hub' }],
      },

      remix: {
        lines: [
          { who: 'narration', text: '(Maren sighs, ladles from Vat Two, and corks a fresh flask.)' },
          'That was the last of the good sulfur. Drop this one and you\'re brewing your own.',
        ],
        effects: [{ give: 'vitriol_flask' }],
        choices: [{ text: "I won't.", next: 'allied_hub' }],
      },

      hostile: {
        lines: [
          'You burned my camp. My canteen, my bedroll — the last clean water on this level.',
          "Take your fire and get out. I'm not mixing anything for you.",
          { when: { notFlag: 'knowsVitriolRecipe' }, who: 'narration', text: '(Despite herself, she glances at the chalkboard on the far wall.)' },
        ],
        choices: [
          { text: "I'm sorry.", next: 'hostile_sorry' },
          LEAVE,
        ],
      },

      hostile_sorry: {
        lines: ["Sorry won't refill a canteen."],
        choices: [LEAVE],
      },
    },
  },

  // =========================================================================
  // CAPTAIN GARRICK — top tier, Guard Post. Crossbow, brass brazier, and the
  // only working winch. Sabotaged it himself and is waiting you all out.
  // =========================================================================
  garrick: {
    name: 'Captain Garrick',
    role: 'Commander of the Deepseam Watch',
    entry: [
      { when: { flag: 'garrickFled' }, node: 'fled' },
      { when: { flag: 'garrickHostile' }, node: 'hostile' },
      { node: 'confront' },
    ],
    nodes: {
      confront: {
        lines: [
          { when: { flag: 'garrickBrazierLit' }, text: 'Halt! Stay right there — hands where I can see them.' },
          { when: { notFlag: 'garrickBrazierLit' }, text: "Who's there?! Show yourself — I can hear you breathing!" },
          'The winch is jammed. Nobody goes up. Get back down to the Foundry and wait for the rescue crews like everyone else.',
        ],
        effects: [{ set: { metGarrick: true } }],
        choices: [
          { text: 'There are no rescue crews. You told the Hold we were all dead.', next: 'deny' },
          { text: "[Vane's Ledger] I've read the blasting orders. Your seal is on every page.", when: { item: 'vanes_ledger' }, next: 'ledger_confront' },
          { text: '(Back away)', next: null },
        ],
      },

      deny: {
        lines: [
          'Watch your tongue, convict. A gas pocket blew. A tragedy. The Guild will hold a lovely service.',
          'Now. Get. Down.',
          { when: { notFlag: 'garrickBrazierLit' }, who: 'narration', text: '(His crossbow wavers, searching the dark a foot to your left.)' },
        ],
        choices: [
          { text: "[Vane's Ledger] Then explain the blasting orders.", when: { item: 'vanes_ledger' }, next: 'ledger_confront' },
          { text: '(Back away)', next: null },
        ],
      },

      ledger_confront: {
        lines: [
          { who: 'narration', text: "(You hold up the ledger. Garrick's face goes the colour of tallow.)" },
          "Where did you get that? Vane's dead. Vane is under a hundred tons of rock.",
          'Give it here. Give it here, and maybe I find the winch working after all.',
        ],
        effects: [{ set: { garrickExposed: true } }],
        choices: [
          {
            text: "The winch isn't jammed. You wedged an iron spike in the gear teeth.",
            check: { any: [{ skill: 'lockpicking', min: 3 }, { skill: 'magic', min: 3 }] },
            next: 'spike_callout',
          },
          { text: 'Never. The whole Crown Hold will read every word.', next: 'standoff' },
          { text: '[Hand over the ledger]', next: 'surrender' },
        ],
      },

      spike_callout: {
        lines: [
          { who: 'you', text: "I've seen the gears. That's a watchman's spike jammed between the teeth. You can't go up because you won't." },
          { who: 'you', text: "(You step to the open air shaft and hold the ledger over the drop.) One more step and this lands at the Hold inspectors' feet." },
          'Wait — WAIT! Take it! Take the cursed key and go!',
          { who: 'narration', text: '(He hurls an iron key at your boots, backs into the guard closet, and slams the bolt home.)' },
        ],
        effects: [
          { give: 'gate_key' },
          { set: { garrickFled: true } },
          { event: 'garrickFlees' },
        ],
        choices: [LEAVE],
      },

      standoff: {
        lines: [
          'Then you can read it to the worms.',
          { who: 'narration', text: '(He shoulders the crossbow.)' },
        ],
        effects: [{ set: { garrickHostile: true } }, { event: 'garrickHostile' }],
        choices: [LEAVE],
      },

      surrender: {
        lines: [
          { when: { flag: 'garrickBrazierLit' }, who: 'narration', text: '(Garrick snatches the ledger and feeds it, page by page, to the brazier.)' },
          { when: { notFlag: 'garrickBrazierLit' }, who: 'narration', text: '(Garrick snatches the ledger and stuffs it inside his coat, hands shaking.)' },
          'Sensible. Very sensible.',
          '...The winch is still jammed, of course. Back down you go.',
        ],
        effects: [{ take: 'vanes_ledger' }, { set: { ledgerSurrendered: true } }],
        choices: [LEAVE],
      },

      fled: {
        lines: [
          { who: 'narration', text: '(Muffled, through the closet door:)' },
          "Leave me alone! The lift's yours — take it and go!",
        ],
        choices: [LEAVE],
      },

      hostile: {
        lines: ['Not one more step! I swear I\'ll put a bolt through you!'],
        choices: [LEAVE],
      },
    },
  },
};
