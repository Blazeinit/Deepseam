// Deepseam — keyword topics (morrowind-dialogue-journal skill), alongside the
// dialogue trees. A topic is known once you've heard its keyword (in someone's
// words, a note, or the journal); known topics appear in every conversation and
// each NPC answers from what *they* know (lore.js knowledge maps), gated by
// flags and disposition. Rules are evaluated top-to-bottom; first match wins.
//
// In NPC lines, any topic title appears as a clickable keyword.

export const TOPICS = {
  collapse: { title: 'the collapse', known: true },
  deepseam: { title: 'Deepseam', known: true },
  upside: { title: 'the Upside', known: true },
  deeps: { title: 'the Deeps', known: true },
  great_cavern: { title: 'the Great Cavern', when: { any: [{ flag: 'metBram' }, { flag: 'greatCavernReached' }] } },
  duskhold: { title: 'Duskhold', when: { any: [{ flag: 'metBram' }, { flag: 'duskholdReached' }] } },
  way_out: { title: 'a way out', known: true },
  skitterers: { title: 'Skitterers', when: { flag: 'knowsSkittererRule' } },
  garrick: { title: 'Captain Garrick', when: { flag: 'heardCollapseRumor' } },
  vane: { title: 'Surveyor Vane', when: { any: [{ flag: 'heardCollapseRumor' }, { flag: 'knowsLedgerLocation' }] } },
  ledger: { title: "Vane's ledger", when: { flag: 'knowsLedgerLocation' } },
  floodgate: { title: 'the floodgate', when: { flag: 'knowsFloodgate' } },
  vitriol: { title: 'vitriol', when: null, known: true },
  foundry: { title: 'the Old Foundry', when: { any: [{ flag: 'metBram' }, { flag: 'foundryReached' }] } },
  bram: { title: 'Bram', when: { flag: 'metBram' } },
  maren: { title: 'Maren', when: { flag: 'metMaren' } },
  burrowers: { title: 'Slag Burrowers', when: { flag: 'foundryReached' } },
};

// RESPONSES[npc][topic] = [{ when, minDisp, text, effects }]
export const RESPONSES = {
  bram: {
    collapse: [{ text: 'Five booms up the lift tunnel, neat as a drill. Gas doesn\'t count. Captain Garrick was shouting with Surveyor Vane the day before.', effects: [{ set: { heardCollapseRumor: true } }] }],
    deepseam: [{ text: 'Crown Trade Guild mine. Sulfur and salt, and a quota that grew teeth. They had us blasting below the safe line for a season.' }],
    way_out: [{ when: { notFlag: 'shaftBarricadeBurned' }, text: 'Up the ledge, through the old barricade, up the ladder shaft to the Old Foundry. Stack crates to reach the ledge.' }, { text: 'The Old Foundry, then the stair to the Guard Post. The winch is the only way up.' }],
    skitterers: [{ text: 'Blind beetles. They feel heat. A torch far off draws the lot of them; a torch in their faces scatters them. Go dark, and light it when they\'re on you.' }],
    garrick: [{ minDisp: 50, text: 'I don\'t accuse captains. But I watched him walk the lift tunnel that afternoon with a satchel he never carried before.' }, { text: 'Captain of the Watch. That\'s all I\'ll say about him.' }],
    vane: [{ text: 'Vane checked every brace I set and thanked me for it. Nobody else ever did. He measured the pillars and didn\'t like the numbers.' }],
    ledger: [{ text: 'Old Foundry. The tool chest with the brass corners. Pick it, or use whatever witchery you\'ve got.' }],
    floodgate: [{ text: 'Valve by the pump. Turn it and the seep runs off into the sump. Buys me hours.' }],
    vitriol: [{ text: 'Smelter\'s acid. Maren up in the Foundry knows it better than anyone. Eats iron. Eats lungs too.' }],
    foundry: [{ text: 'Hearths, vats, and the cage that took my shift-mates down. Someone was singing up there, before. Maren, I think.' }],
    upside: [{ text: "The world up top. Sun so bright it hurts, wind that never stops, folk who've never seen a tunnel. I went up once as a boy. Couldn't wait to get back down. Whatever brought you here, it's down here, not up there." }],
    deeps: [{ text: "Everything under the world. Mines, cisterns, castles, barrows older than the Guild. This drain's the bottom of one mine; the Deeps go down further than anyone's mapped." }],
    great_cavern: [{ text: "Through the crack in the east wall and down. A cavern so big you lose the far side in the haze. River through the middle, crystals tall as towers, and Duskhold in the north cliff." }],
    duskhold: [{ text: "A castle cut into the Great Cavern's north cliff. Market in the bailey, a Quartermaster who'll buy anything iron. The Watch wants five scrip at the gate. The river runs out under the wall, if you don't mind getting wet." }],
    bram: [{ text: 'Fourteen years setting timber. Never lost a brace. Lost a mine, though.' }],
    maren: [{ text: 'Smelter. Sharp tongue, sharper with acid. If she lived, she\'s barricaded in. She trusts nobody in Watch grey.' }],
    burrowers: [{ text: 'Slag Burrowers? They live in the warm slag up top. Fire won\'t touch them — they bathe in it. Steel will, if you can take the bite.' }],
  },
  maren: {
    collapse: [{ minDisp: 40, text: 'I counted five blasts. Then the air went thick and the cage came down. Gas doesn\'t count. Charges do.' }, { text: 'You want my account? Earn it.' }],
    deepseam: [{ text: 'The Guild\'s money pit. I refine their sulfur; they refine my patience.' }],
    way_out: [{ when: { flag: 'marenAllied' }, text: 'Stairwell, north wall, up to the Guard Post. Garrick and his brazier. Pick the gate, melt it, or go over it through the broken vent.' }, { text: 'Out is past Garrick. And you look like you\'d need help with that.' }],
    garrick: [{ when: { flag: 'marenAllied' }, text: 'He lost his lantern in the blast. Crawled out screaming for light. Put his brazier out and he\'s half-blind and twice as scared.', effects: [{ set: { knowsGarrickFearsDark: true } }] }, { text: 'I\'ll talk about Garrick when I know you\'re not his.' }],
    vane: [{ text: 'Vane was the only Guild man who ever came down to look. That\'s what got him killed.' }],
    ledger: [{ when: { item: 'vanes_ledger' }, text: 'Show me. Now.' }, { text: 'A ledger? If it says what I think it says, it\'s worth more than the mine.' }],
    vitriol: [{ when: { flag: 'marenAllied' }, text: 'One part sulfur, one part brine, warm vat. Not near oil. Never near oil.', effects: [{ set: { knowsVitriolRecipe: true } }] }, { text: 'My trade. Not yours.' }],
    skitterers: [{ text: 'They don\'t come up this far. Too dry. The Burrowers are worse.' }],
    burrowers: [{ text: 'Heat-lovers. They rear up before they bite — watch the glow flare, and get your blade up.' }],
    foundry: [{ text: 'My foundry, as far as I\'m concerned. The Guild can have it back when they dig it out.' }],
    bram: [{ when: { flag: 'metBram' }, text: 'Bram? He\'s alive? Gods. Tell him the singing was me.' }, { text: 'Never heard of him.' }],
    upside: [{ when: { flag: 'marenAllied' }, text: "The Guild ships our sulfur up the great lifts and ships nothing back but orders. I've never been up. I'd like to see rain, once." }, { text: "The Upside? Ask the Guild. They own the lifts." }],
    deeps: [{ text: "Deep enough that nobody's coming for us. That's all you need to know about the Deeps." }],
    duskhold: [{ text: "Duskhold? Castle folk. They'll buy my vitriol and call me a witch for making it." }],
    maren: [{ text: 'Maren Holloway. Vat technician. Survivor, apparently.' }],
    floodgate: [{ text: 'If the lower tier floods, nobody down there lives to testify. Turn that valve.' }],
  },
  garrick: {
    collapse: [{ text: 'A gas pocket. A tragedy. The Guild will hold a service.' }],
    deepseam: [{ text: 'Crown property. You are trespassing on it.' }],
    way_out: [{ text: 'The winch is jammed. Nobody goes up.' }],
    garrick: [{ text: 'Commander of the Deepseam Watch, and you will address me as such.' }],
    vane: [{ text: 'Vane was a meddler who couldn\'t read a quota. He died in the collapse. Leave it there.' }],
    ledger: [{ when: { item: 'vanes_ledger' }, text: '...Where did you get that?' }, { text: 'I don\'t know what you\'re talking about.' }],
    vitriol: [{ text: 'Smelter\'s business. Not mine.' }],
    skitterers: [{ text: 'Vermin. Stay down there with them.' }],
    burrowers: [{ text: 'Then stay out of the slag.' }],
    foundry: [{ text: 'Get back down to it.' }],
    bram: [{ text: 'A brace-man. Dead, I assumed.' }],
    upside: [{ text: 'The Upside is Crown business. Get back down.' }],
    deeps: [{ text: 'The Deeps are Watch jurisdiction. All of them.' }],
    maren: [{ text: 'The smelter? ...Alive. Inconvenient.' }],
    floodgate: [{ text: 'Locked to save pump oil. By my order.' }],
  },
};

export const DEFAULT_RESPONSE = { text: 'I don\'t know anything about that.' };
