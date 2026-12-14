// Deepseam Character Studio — data (glb-character-creator + character-creator skills).
// Plain data only: origins, skills, model-pack conventions, the saved character schema.

export const STORAGE_KEY = 'deepseam.studio.character';

/** Four origins: +2 to one attribute, one signature item, a default gear set and animation. */
export const ORIGINS = [
  { id: 'miner', name: 'Miner', blurb: 'Grew up on the hewing face. Your back is iron; your hands know a pick.', attr: 'grit',
    item: 'Hewing Pick', right: 'pick', left: 'lantern', head: 'none', anim: 'attack', model: ['Barbarian', 'Knight'] },
  { id: 'runescholar', name: 'Runescholar', blurb: 'Read the old marks in the barrow walls until they read you back.', attr: 'mind',
    item: 'Lantern-staff', right: 'staff', left: 'lantern', head: 'hood', anim: 'celebrate', model: ['Mage'] },
  { id: 'outrider', name: 'Outrider', blurb: 'Scout of the long galleries. First in, last heard, never lost.', attr: 'agility',
    item: 'Gallery Knife', right: 'dagger', left: 'none', head: 'hood', anim: 'walk', model: ['Rogue_Hooded', 'Rogue'] },
  { id: 'smuggler', name: 'Smuggler', blurb: 'Ran salt and scrip past the Duskhold toll. Quick blade, quicker talk.', attr: 'might',
    item: 'Watch Saber', right: 'sword', left: 'shield', head: 'none', anim: 'attack', model: ['Knight', 'Barbarian'] },
];

export const ATTRIBUTES = [
  { id: 'might', name: 'Might', hint: 'Blow strength, carry weight' },
  { id: 'agility', name: 'Agility', hint: 'Footwork, aim, quiet steps' },
  { id: 'mind', name: 'Mind', hint: 'Runes, alchemy, reading the dark' },
  { id: 'grit', name: 'Grit', hint: 'Health, stamina, stubbornness' },
];
export const ATTR_BASE = 5, ATTR_MIN = 3, ATTR_MAX = 10, BONUS_POINTS = 6;

/** Skill pool: pick three majors (start at rank 15, learn 25% faster). */
export const SKILL_POOL = [
  { id: 'blade', name: 'Blade', kind: 'combat' }, { id: 'blunt', name: 'Blunt', kind: 'combat' },
  { id: 'marksman', name: 'Marksman', kind: 'combat' }, { id: 'block', name: 'Block', kind: 'combat' },
  { id: 'stealth', name: 'Stealth', kind: 'stealth' }, { id: 'lockpicking', name: 'Lockpicking', kind: 'stealth' },
  { id: 'athletics', name: 'Athletics', kind: 'stealth' }, { id: 'runecraft', name: 'Runecraft', kind: 'magic' },
  { id: 'alchemy', name: 'Alchemy', kind: 'magic' }, { id: 'mercantile', name: 'Mercantile', kind: 'magic' },
];
export const MAJOR_COUNT = 3, MAJOR_RANK = 15, MINOR_RANK = 5;

/**
 * Where to look for models. A `manifest.json` in /models wins; otherwise these common file names
 * from KayKit Adventurers and Quaternius packs are probed (missing ones are skipped quietly).
 */
export const CHARACTER_CANDIDATES = [
  'Knight.glb', 'Barbarian.glb', 'Mage.glb', 'Rogue.glb', 'Rogue_Hooded.glb',             // KayKit Adventurers
  'characters/Knight.glb', 'characters/Barbarian.glb', 'characters/Mage.glb', 'characters/Rogue.glb', 'characters/Rogue_Hooded.glb',
  'Adventurer.glb', 'Rogue_Male.glb', 'Wizard.glb', 'Warrior.glb', 'Ranger.glb',          // Quaternius
  'character.glb', 'player.glb',
];
export const WEAPON_CANDIDATES = {
  sword: ['sword_1handed.gltf', 'sword_1handed.glb', 'Sword.glb', 'weapons/sword_1handed.gltf'],
  dagger: ['dagger.gltf', 'dagger.glb', 'Dagger.glb', 'weapons/dagger.gltf'],
  staff: ['staff.gltf', 'staff.glb', 'Staff.glb', 'weapons/staff.gltf'],
  pick: ['pickaxe.glb', 'Pickaxe.glb', 'axe_1handed.gltf', 'axe_1handed.glb', 'weapons/axe_1handed.gltf'],
  shield: ['shield_round.gltf', 'shield_round.glb', 'Shield.glb', 'weapons/shield_round.gltf'],
  lantern: ['lantern.glb', 'Lantern.glb', 'torch.glb'],
};

/** Bone-name conventions for sockets (KayKit, Mixamo, Quaternius, generic). */
export const SOCKET_BONES = {
  rightHand: ['handslot.r', 'handslotr', 'hand_r', 'handr', 'mixamorigrighthand', 'righthand', 'hand.r', 'wristr'],
  leftHand: ['handslot.l', 'handslotl', 'hand_l', 'handl', 'mixamoriglefthand', 'lefthand', 'hand.l', 'wristl'],
  head: ['head', 'mixamorighead', 'head_end'],
};
/** Bones scaled by the build / height sliders. */
export const SCALE_BONES = { spine: /spine|chest|torso/i, arms: /upperarm|arm\.(l|r)|shoulder/i, legs: /thigh|upperleg|upleg/i };
/** Sub-mesh name patterns for the gear toggles and tint groups. */
export const MESH_GROUPS = {
  helmet: /helm|helmet/i, hood: /hood|cowl/i, cape: /cape|cloak/i,
  hair: /hair|beard/i, skin: /head|face|hand|arm(?!or)/i,
};
/** Animation clip name patterns. */
export const CLIPS = { idle: /idle/i, walk: /walk|run/i, attack: /attack|slash|chop|stab|melee|swing/i, celebrate: /cheer|celebrat|victory|interact|spell/i };

export const SKIN_TINTS = ['#e8c8b0', '#d8b49a', '#c28a68', '#a86e4e', '#8a5a3c', '#5e3c28'];
export const HAIR_TINTS = ['#1c1612', '#3b2d22', '#6a4a2e', '#c9a46a', '#7a2e1c', '#d8d4cc'];
export const OUTFIT_TINTS = ['#ffffff', '#6b5a44', '#4a5a4a', '#5a4a5e', '#7a3a2a', '#3a4658'];
