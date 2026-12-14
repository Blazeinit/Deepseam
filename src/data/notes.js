// Deepseam — readable notes. Each one teaches a practical trick.
//
// `room`     — where the note is placed (world builders look notes up by id).
// `material` — controls how the reader overlay is styled.
// `onRead`   — quest effects applied the first time it is read.
// `hint`     — one-line summary shown as a toast after reading.

export const NOTES = {
  // --- Memory fragments (the Deeps): your past, in pieces. Ambiguous on purpose. -------------
  memory_lift: {
    title: 'A Water-Stained Scrap',
    room: 'glowcap_grotto',
    material: 'memo',
    body: [
      'The paper is blank. But holding it, something comes back:',
      'The great lift going down — not a winch cage, the great lift, the one the traders ride. Lamps passing upward, one every breath.',
      'A hand on your shoulder. A voice: "Don\'t look up. Whatever you do, don\'t look up."',
      'You looked up. That is the last of it.',
    ],
    signature: '— a memory, not a message',
    hint: 'A memory: you came down the great lift, and someone was with you.',
  },
  memory_order: {
    title: 'A Torn Transfer Order',
    room: 'hollowdeep',
    material: 'memo',
    body: [
      '"...tally Nº 0417 to be transferred below the Great Cavern without delay, by order of—"',
      'The rest is torn away. Your number. Someone sent you down here on purpose.',
      'On the back, in a hand you somehow know is yours: FIVE. COUNT FIVE. THEN RUN.',
    ],
    signature: '— found in the Maw\'s leavings',
    hint: 'Someone sent you below on purpose. You left yourself a warning.',
  },
  memory_lantern: {
    title: 'Words Under the Lantern-Hook',
    room: 'barrow',
    material: 'memo',
    body: [
      'Scratched into the stone beneath the Warden\'s lantern-hook, small and careful:',
      '"If you are reading this, you got further than I did. The way goes on, down below the Barrow. I left the rest of it there."',
      'The letters lean the way yours do.',
    ],
    signature: '— scratched with a knife point',
    hint: 'Someone who writes like you came this far before.',
  },

  slate: {
    title: 'Scratched Slate',
    room: 'flooded_tunnel',
    material: 'slate',
    body: [
      'Bugs hate the heat on their faces, but they chase every lantern down the hall.',
      "Keep your flame low till you're right on top of them.",
    ],
    signature: '— scratched with a nail, letters shaky',
    hint: 'Skitterers flee flame up close but swarm distant lights. Keep the torch out until they are near (F).',
    onRead: [{ set: { knowsSkittererRule: true } }],
  },

  ledger: {
    title: "Surveyor Vane's Ledger",
    room: 'old_foundry',          // inside the locked tool chest (Unbind or Lockpicking)
    material: 'ledger',
    body: [
      'Survey of lower shaft supports, third week of the Ash Moon. Pillars 4 and 5 hollowed to less than a third of rated bearing. Cause: repeated deep-vein blasting, not natural pressure.',
      'CHARGES PLACED, by order of the Watch Command:',
      '  Pillar 4 — three half-casks of black powder, north face, fused to the main lift relay.',
      '  Pillar 5 — two half-casks, packed in the drill bore at its base.',
      '  Main lift tunnel — five charges at twenty-pace intervals.',
      'Signed and sealed: Captain Garrick, Commander of the Deepseam Watch.',
      'I have told him I will carry this up to the Crown Hold. If you are reading this, I did not make it.',
    ],
    margin: 'Lift gate hinges are cheap pig-iron — one jar of yellow vitriol from Vat #2 will eat right through them.',
    signature: '— O. Vane, Chief Surveyor',
    hint: 'Proof of the cave-in. The lift gate hinges are pig-iron: vitriol will melt them.',
    onRead: [{ set: { knowsHingeWeakness: true, heardCollapseRumor: true } }],
  },

  chalkboard: {
    title: "Smelter's Chalkboard",
    room: 'old_foundry',
    material: 'chalk',
    body: [
      'VITRIOL RECIPE',
      '1 part Sulfur Powder (yellow bin)',
      '+ 1 part Brine Jar (cooling trough)',
      'Do NOT ignite near oil spills.',
    ],
    signature: '— chalk, smudged by a sleeve',
    hint: 'You can brew vitriol yourself: Sulfur Powder + Brine Jar.',
    onRead: [{ set: { knowsVitriolRecipe: true } }],
  },

  memo: {
    title: "Watchman's Torn Memo",
    room: 'guard_stairwell',
    material: 'paper',
    body: [
      "Garrick's nerves are shot. Keep the brass brazier lit at all times —",
      'if that room goes pitch black, he starts shooting at shadows.',
    ],
    signature: '— torn off at the bottom',
    hint: "Douse Garrick's brazier and your torch: in true darkness he can barely see or aim.",
    onRead: [{ set: { knowsBrazierWeakness: true } }],
  },

  blueprint: {
    title: 'Ventilation Blueprint',
    room: 'old_foundry',          // behind the stacked crates
    material: 'blueprint',
    body: [
      'DEEPSEAM — VENT RUN C (Foundry to Watch Post)',
      'Crate alcove ▸ rusted shaft mouth (approx. 3 m up) ▸ crawlway ▸ grate behind guard booth.',
      'Grate bolts sheared in last inspection. NOT SECURE.',
    ],
    diagram: true,                // the reader draws a dotted route
    signature: '— stamped: Survey Office',
    hint: 'Stack crates in the Foundry alcove to reach a vent that drops in behind the guard booth.',
    onRead: [{ set: { knowsVentRoute: true } }],
  },
};
