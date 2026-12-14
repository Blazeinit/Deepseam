// Deepseam — ambient barks: things people say when you are near but not talking to them.
//
// rpg-voice-audio: barks are short, voiced (Kokoro, see tools/voices), captioned, rate-limited
// per speaker, and gated on world state so nobody comments on a fire that has gone out.
// The Upside exists (traders, the great lifts); you just don't remember it. Bram is your guide.

export const BARKS = {
  bram: {
    range: 5.5,
    cooldown: [38, 60],
    // Bram the guide: one-time calls across the cave when you wander somewhere he has advice for.
    hints: [
      { id: 'water', range: 20, when: (f, p) => p.z > 5.8 && p.y < 0.6 && p.x < 9, text: "Out of the water! It's rising, and it's colder than it looks." },
      { id: 'ledge', range: 20, when: (f, p) => p.z < -3.6 && p.x < 3 && p.y < 1 && !f.shaftBarricadeBurned, text: "That ledge is too high to jump. Stack a couple of those crates and climb." },
      { id: 'crack', range: 22, when: (f, p) => p.x > 7.5 && Math.abs(p.z + 0.5) < 3.2 && p.y < 2 && !f.greatCavernReached, text: "That crack runs east, all the way down to the Great Cavern. Long walk in the dark. Take the torch, and come back if it gets bad." },
      { id: 'blade', range: 22, when: (f, p, q) => Math.hypot(p.x + 5.6, p.z - 6.4) < 4.5 && p.y < 1.5 && !q.hasItem('rusty_shortblade'), text: "That's a blade at your feet, by the culvert. Take it. You'll want an edge down here." },
      { id: 'talk', range: 9, when: (f, p) => !f.metBram && !f.bramGuided, text: "Easy. Easy now. Come and sit. You've been asleep three days." },
    ],
    lines: [
      { text: "Fire's the only thing down here that talks back. Don't tell it I said so." },
      { text: "Water's up another finger since you woke. I mark it on the post." },
      { text: 'My father swore he heard rain once, all the way down the great lift shaft. Rain. On stone. Mad old goat.' },
      { text: "Sit if you like. The fire isn't mine. It belongs to the tunnel." },
      { text: "Hear that groan in the rock? That's the Deeps settling. Means she's still breathing." },
      { when: (f) => f.foundryReached, text: "You've been up the shaft. Smell of sulfur on you. Maren still alive up there?" },
    ],
  },
  maren: {
    range: 6,
    cooldown: [42, 70],
    gone: (f) => f.marenCampBurned,
    lines: [
      { when: (f) => !f.marenAllied, text: 'I can hear you pacing. Either knock or go away.' },
      { when: (f) => !f.marenAllied, text: "That barricade is oak and iron. Don't get ideas." },
      { when: (f) => f.marenAllied, text: 'Bellows need a new skin. Everything down here needs a new skin.' },
      { when: (f) => f.marenAllied, text: "If Garrick asks, you never saw me. If he doesn't ask, even better." },
      { text: 'Sulfur and soot. Smells like home, gods help me.' },
    ],
  },
};

/** Duskhold voices: what merchants and the gate guard say when you open trade or pay the toll. */
export const CASTLE_LINES = {
  quartermaster: ['Coin first, questions never. What do you need?'],
  alchemist: ['Mind the shelves. Everything on them burns, or cures, or both.'],
  fence: ["Quiet feet. Good. Show me what you've got and don't tell me where it came from."],
  tollguard: ['Five scrip to enter Duskhold. No exceptions.', 'Mind yourself in the Bailey.'],
};

/** Garrick's alarm barks (enemies/garrick.js), voiced through the same recordings. */
export const GARRICK_BARKS = [
  "Who's there?!",
  'Show yourself — I can hear you breathing!',
  'Who goes there?',
  'I SEE YOU!',
  'Step away from that gate. Last warning.',
  'HALT! Stay right where you are!',
];
