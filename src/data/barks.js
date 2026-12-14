// Deepseam — ambient barks: things people say when you are near but not talking to them.
//
// rpg-voice-audio: barks are short, voiced (Kokoro, see tools/voices), captioned, rate-limited
// per speaker, and gated on world state so nobody comments on a fire that has gone out.
// Never resolve the Seal mystery here: people guess, nobody knows.

export const BARKS = {
  bram: {
    range: 5.5,
    cooldown: [38, 60],
    lines: [
      { text: "Fire's the only thing down here that talks back. Don't tell it I said so." },
      { text: "Water's up another finger since you woke. I mark it on the post." },
      { text: 'My father swore he heard rain once, through the Seal. Rain. On stone. Mad old goat.' },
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

/** Garrick's alarm barks (enemies/garrick.js), voiced through the same recordings. */
export const GARRICK_BARKS = [
  "Who's there?!",
  'Show yourself — I can hear you breathing!',
  'Who goes there?',
  'I SEE YOU!',
  'Step away from that gate. Last warning.',
  'HALT! Stay right where you are!',
];
