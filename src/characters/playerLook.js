// Deepseam — who you are: heritage, calling (class), birth sign and looks (character creator).
//
// Morrowind-shaped, Deepseam-sized: a heritage (race) adjusts attributes and grants a skill,
// a calling (class) has a specialization (faster learning in its skills), two favoured
// attributes, a major and a minor skill; a birth sign adds a smaller gift. Skills run 1-5
// (LEVEL_XP in questState: 4 xp = level 2, 10 = level 3), attributes 1-100.
// Everything here is plain data + pure functions; the creator UI is ui/characterCreator.js,
// the 3D model comes from characters/CharacterBuilder.js via lookOptions().

import { MaterialLibrary as ML } from '../graphics/MaterialLibrary.js';

export const BASE_ATTRS = { strength: 40, endurance: 40, agility: 40, willpower: 40, personality: 40 };

export const HERITAGES = [
  { id: 'deepborn', name: 'Deepborn', blurb: 'Born below the lifts. Pale, wide-eyed, light on your feet; the dark has always been home.',
    attrs: { agility: 8, willpower: 4, personality: -2 }, xp: { sneak: 4 }, gift: 'Sneak +1', skin: 2 },
  { id: 'upsider', name: 'Upsider', blurb: "Sun-browned skin, though you can't remember the sun. People below trust a face from the Upside.",
    attrs: { personality: 10, endurance: 4, willpower: -2 }, xp: { lockpicking: 4 }, gift: 'Lockpicking +1', skin: 5 },
  { id: 'forgekin', name: 'Forge-kin', blurb: "Duskhold smith-blood: broad hands, burn-scarred forearms, a bellows' chest.",
    attrs: { strength: 10, endurance: 6, agility: -4 }, xp: { blade: 4 }, gift: 'Blade +1', skin: 4 },
  { id: 'glowtouched', name: 'Glowtouched', blurb: 'Glowcap light took you before you were born. Your veins shine faintly in the dark; runes come easily.',
    attrs: { willpower: 10, agility: 2, endurance: -4 }, xp: { magic: 4 }, gift: 'Magic +1 · eyes that glow', skin: 1, eyes: 0x7ff0dc },
];

export const SPECIALIZATIONS = {
  combat: { name: 'Combat', skills: ['blade'] },
  magic: { name: 'Magic', skills: ['magic'] },
  stealth: { name: 'Stealth', skills: ['sneak', 'lockpicking'] },
};

export const CLASSES = [
  { id: 'sellsword', name: 'Sellsword', spec: 'combat', favored: ['strength', 'endurance'], major: 'blade', minor: 'sneak', blurb: 'Steel for scrip. You read a fight before it starts.' },
  { id: 'hedgeknight', name: 'Hedge-knight', spec: 'combat', favored: ['strength', 'willpower'], major: 'blade', minor: 'magic', blurb: 'A sword hand and a rune hand, sworn to nobody now.' },
  { id: 'runewright', name: 'Runewright', spec: 'magic', favored: ['willpower', 'personality'], major: 'magic', minor: 'lockpicking', blurb: 'Fingertips stained blue. Marks come to you without thinking.', give: null },
  { id: 'apothecary', name: 'Apothecary', spec: 'magic', favored: ['willpower', 'endurance'], major: 'magic', minor: 'sneak', blurb: 'Salts, smokes and the three old marks. You know what burns.' },
  { id: 'cutpurse', name: 'Cutpurse', spec: 'stealth', favored: ['agility', 'personality'], major: 'lockpicking', minor: 'sneak', blurb: 'Your fingers find the wards of every lock you pass.', give: 'iron_lockpick' },
  { id: 'tunnelscout', name: 'Tunnel Scout', spec: 'stealth', favored: ['agility', 'endurance'], major: 'sneak', minor: 'blade', blurb: 'First down every new gallery, last to be heard.' },
];

export const BIRTHSIGNS = [
  { id: 'lantern', name: 'The Lantern', text: 'Born while the shift-lamps burned.', gift: 'Willpower +6', attrs: { willpower: 6 }, stars: [[20, 6], [14, 14], [26, 14], [20, 22], [20, 34]] },
  { id: 'pick', name: 'The Pick', text: 'Born on a hewing day, to the sound of iron.', gift: 'Endurance +6 · +10 health', attrs: { endurance: 6 }, hp: 10, stars: [[6, 12], [14, 8], [22, 7], [30, 9], [20, 16], [20, 26], [20, 35]] },
  { id: 'rat', name: 'The Rat', text: 'Born in a blackout, quiet as the dark.', gift: 'Agility +4 · Sneak +1', attrs: { agility: 4 }, xp: { sneak: 4 }, stars: [[8, 26], [14, 20], [22, 18], [30, 22], [34, 30], [24, 28]] },
  { id: 'anvil', name: 'The Anvil', text: 'Born to the forge-bells of Duskhold.', gift: 'Strength +6', attrs: { strength: 6 }, stars: [[6, 14], [34, 14], [26, 20], [14, 20], [16, 30], [24, 30]] },
  { id: 'moth', name: 'The Moth', text: 'Born when the moths came to the lamps.', gift: 'Personality +6', attrs: { personality: 6 }, stars: [[20, 10], [20, 30], [10, 14], [6, 24], [30, 14], [34, 24]] },
  { id: 'seam', name: 'The Seam', text: 'Born the night a glowing vein was struck.', gift: 'Magic +1 · Willpower +2', attrs: { willpower: 2 }, xp: { magic: 4 }, stars: [[6, 6], [12, 14], [16, 20], [24, 24], [28, 30], [34, 36]] },
];

export const SKIN_TONES = [0xd9b8a0, 0xc9ab9e, 0xe6cbb4, 0xc28a68, 0xa86e4e, 0x8a5a3c, 0x6a4430, 0x4e3226];
export const HAIR_COLORS = [0x1c1612, 0x3b2d22, 0x6a4a2e, 0x9a7048, 0xc9a46a, 0x7a2e1c, 0x8a8a86, 0xd8d4cc];
export const HAIR_STYLES = [['short', 'Cropped'], ['long', 'Long'], ['bun', 'Tied back'], ['bald', 'Shaved']];
export const EYE_COLORS = [0x4a3420, 0x2a1c12, 0x5a6a3a, 0x3a5a7a, 0x6a7a8a, 0x7a5a2a];
export const SHIRT_COLORS = [0x6b5a44, 0x4a5a4a, 0x5a4a5e, 0x6e4636, 0x44505e, 0x7a7262];

export function defaultLook(heritage = 'deepborn') {
  const h = HERITAGES.find((x) => x.id === heritage) || HERITAGES[0];
  return { sex: 'male', heritage: h.id, skin: h.skin, hair: 1, hairStyle: 'short', beard: true, face: 0.15, height: 1, build: 1, shirt: 0, eyes: 0 };
}

/** buildCharacter() options for a look and the current equipment. */
export function lookOptions(look = defaultLook(), equipped = {}) {
  const h = HERITAGES.find((x) => x.id === look.heritage) || HERITAGES[0];
  const female = look.sex === 'female';
  const o = {
    kit: 'commoner', cap: false, female, hiRes: true,
    irisColor: EYE_COLORS[look.eyes || 0],
    skin: SKIN_TONES[look.skin] ?? SKIN_TONES[0],
    hair: HAIR_COLORS[look.hair] ?? HAIR_COLORS[1],
    hairStyle: look.hairStyle || (female ? 'long' : 'short'),
    beard: !female && !!look.beard,
    gaunt: look.face || 0,
    height: (look.height || 1) * (female ? 0.96 : 1),
    bulk: (look.build || 1) * (female ? 0.92 : 1),
    shirt: SHIRT_COLORS[look.shirt || 0], trousers: 0x3b3a33, boots: 0x2a1d14,
    eyes: h.eyes,
    kitOverrides: {},
  };
  // Armour and clothing follow what you wear.
  if (equipped.body === 'watch_jerkin') { o.kitOverrides = { jerkin: 'leather', sleeves: 'long', shirt: 'wool', bracers: true }; o.vest = 0x2e3442; }
  else if (equipped.body === 'leather_cuirass') { o.kitOverrides = { cuirass: 'leather', pauldrons: 1, sleeves: 'long', shirt: 'wool', bracers: true, tassets: true }; o.vest = 0x4a3020; }
  if (equipped.hands) o.gloves = ML.get('leather', { color: 0x3a2a1c, repeat: [3, 3] });
  return o;
}

/** Final attributes and creation XP for a heritage + class + sign (shared by creator and review). */
export function computeStats({ heritage, cls, sign }) {
  const attrs = { ...BASE_ATTRS };
  const xp = { blade: 0, sneak: 0, magic: 0, lockpicking: 0 };
  const add = (src) => {
    if (!src) return;
    for (const [k, v] of Object.entries(src.attrs || {})) attrs[k] += v;
    for (const [k, v] of Object.entries(src.xp || {})) xp[k] += v;
  };
  add(HERITAGES.find((x) => x.id === heritage));
  if (cls) {
    for (const a of cls.favored || []) attrs[a] += 10;
    if (cls.major) xp[cls.major] += 6;
    if (cls.minor) xp[cls.minor] += 4;
  }
  add(sign);
  for (const k of Object.keys(attrs)) attrs[k] = Math.max(20, Math.min(100, attrs[k]));
  const hp = 90 + Math.round(attrs.endurance * 0.25) + (sign && sign.hp ? sign.hp : 0);
  return { attrs, xp, hp, stamina: 60 + attrs.endurance, focus: 100 };
}

/** Quaternius person spec (characters/quaternius.js) for a look + equipment. */
export function personSpec(look = defaultLook(), equipped = {}) {
  const h = HERITAGES.find((x) => x.id === look.heritage) || HERITAGES[0];
  const female = look.sex === 'female';
  const hex = (n) => '#' + (n >>> 0).toString(16).padStart(6, '0');
  return {
    sex: female ? 'female' : 'male',
    outfit: equipped.body ? 'ranger' : 'peasant',
    hood: false,
    hair: look.hairStyle || (female ? 'long' : 'short'),
    beard: !female && !!look.beard,
    eyes: h.eyes,
    tints: { skin: hex(SKIN_TONES[look.skin] ?? SKIN_TONES[0]), hair: hex(HAIR_COLORS[look.hair] ?? HAIR_COLORS[1]), outfit: hex(SHIRT_COLORS[look.shirt || 0]) },
  };
}
