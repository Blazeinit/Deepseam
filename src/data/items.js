// Deepseam — item definitions: the single source of truth (build-game-inventory skill).
//
// Runtime systems reference items by id only. Fields:
//   name, kind      weapon | apparel | consumable | ingredient | tool | key | readable
//   weight (kg), value (scrip), desc, stackable
//   slot            equipment slot: 'weapon' | 'hands' | 'body'
//   weapon          { type: 'blade'|'blunt', dmg: [min, max], reach (m), speed (x), stamina }
//   armor           armor rating while worn
//   use             { heal, stamina, focus, over (seconds) } for consumables
//   skillBonus      { skill: +n } while carried
//   model           procedural model key (models.js)
//   note            readable note id (notes.js)

export const ITEMS = {
  // --- weapons ---------------------------------------------------------------------
  rusty_shortblade: {
    name: 'Rusted Shortblade', kind: 'weapon', slot: 'weapon', weight: 1.4, value: 6, model: 'shortblade',
    weapon: { type: 'blade', dmg: [5, 9], reach: 1.6, speed: 1.15, stamina: 9 },
    desc: "A night-shift man's knife-sword. Pitted, but it still holds an edge.",
    clue: { flag: 'clueHollis', text: 'Scratched into the tang under the grip wrap: T. HOLLIS · GANG 4. Your gang. Tom Hollis was the last man through the culvert hatch behind you.' },
  },
  miners_pick: {
    name: "Miner's Pick", kind: 'weapon', slot: 'weapon', weight: 3.2, value: 10, model: 'pick',
    weapon: { type: 'blunt', dmg: [8, 15], reach: 1.75, speed: 0.75, stamina: 16 },
    desc: 'Heavy and slow. It splits rock, and it would split a helmet.',
  },
  watch_saber: {
    name: 'Watch Saber', kind: 'weapon', slot: 'weapon', weight: 2.0, value: 40, model: 'saber',
    weapon: { type: 'blade', dmg: [9, 14], reach: 1.95, speed: 1.0, stamina: 11 },
    desc: 'Deepseam Watch issue. Balanced, oiled, and kept far better than the mine.',
    clue: { flag: 'clueSaber', text: 'Etched on the back of the guard: ISSUED R. GARRICK, CPT. Below it, newer and cruder, someone has scored five short marks in a row.' },
  },
  // --- apparel -----------------------------------------------------------------------
  work_gloves: {
    name: 'Smelter Gloves', kind: 'apparel', slot: 'hands', weight: 0.6, value: 8, model: 'gloves', armor: 2,
    desc: 'Thick leather, scorched at the fingertips. Armor 2.',
  },
  watch_jerkin: {
    name: 'Watch Jerkin', kind: 'apparel', slot: 'body', weight: 4.5, value: 35, model: 'jerkin', armor: 6,
    desc: 'Boiled leather over quilting, Watch grey. Armor 6.',
  },
  // --- consumables -------------------------------------------------------------------
  cooked_meat: { name: 'Cooked Cave Meat', kind: 'consumable', weight: 0.5, value: 2, stackable: true, model: 'meat', use: { heal: 35 }, desc: 'Charred and chewy. Restores 35 HP.' },
  tin_ration: { name: 'Tinned Ration', kind: 'consumable', weight: 0.4, value: 3, stackable: true, model: 'ration', use: { heal: 15, stamina: 40 }, desc: 'Salt pork and hard biscuit. +15 HP, +40 stamina.' },
  linen_bandage: { name: 'Linen Bandage', kind: 'consumable', weight: 0.1, value: 2, stackable: true, model: 'bandage', use: { heal: 30, over: 6 }, desc: 'Clean enough. Restores 30 HP over 6 seconds.' },
  clean_water: { name: 'Stoppered Water', kind: 'consumable', weight: 0.6, value: 4, stackable: true, model: 'water', use: { stamina: 100, focus: 30 }, desc: 'Clean water. Down here, worth more than scrip. Restores stamina and focus.' },
  // --- story items ---------------------------------------------------------------------
  iron_lockpick: { name: 'Iron Lockpick', kind: 'tool', weight: 0.1, value: 5, model: 'lockpick', skillBonus: { lockpicking: 1 }, desc: "Bram's rusty pick. +1 Lockpicking." },
  vanes_ledger: { name: "Vane's Ledger", kind: 'readable', weight: 1, value: 0, model: 'ledger', note: 'ledger', desc: 'Waterproof survey ledger. Contains the blasting orders, signed by Garrick.' },
  vitriol_flask: { name: 'Concentrated Vitriol', kind: 'tool', weight: 1, value: 15, model: 'vitriol', desc: 'Yellow, fuming. Eats through pig-iron hinges.' },
  sulfur_powder: { name: 'Sulfur Powder', kind: 'ingredient', weight: 1, value: 1, stackable: true, model: 'sulfur', desc: 'From the yellow bin. Half of the vitriol recipe.' },
  brine_jar: { name: 'Brine Jar', kind: 'ingredient', weight: 1.5, value: 1, stackable: true, model: 'brine', desc: 'From the cooling trough. Half of the vitriol recipe.' },
  tally_card: { name: 'Tally Card Nº 0417', kind: 'readable', weight: 0, value: 0, model: 'tallycard',
    desc: 'Your debt-labour tally, soft with damp. Someone has chalked on the back.',
    clue: { flag: 'clueTally', text: 'In a hard grease-pencil hand: CREW 4 → CULVERT 3, NIGHT OF THE 14th. KEEP THEM THERE. — R.G. Your gang was posted to the culvert on purpose, the night the charges went off.' } },
  gate_key: { name: 'Gate Key', kind: 'key', weight: 0.2, value: 0, model: 'key', desc: 'Heavy iron key to the Exit Lift Gate.',
    clue: { flag: 'clueSpareKey', text: 'The bow is stamped WINCH 3 · SPARE. A spare. Someone else in the Watch could have opened this gate all along.' } },

  // --- the Deeps: trade goods, loot, Duskhold stock -----------------------------------------
  iron_longsword: {
    name: 'Duskhold Longsword', kind: 'weapon', slot: 'weapon', weight: 2.6, value: 75, model: 'longsword',
    weapon: { type: 'blade', dmg: [11, 17], reach: 2.05, speed: 0.95, stamina: 12 },
    desc: 'Castle-forged, straight and heavy. The Quartermaster keeps three and sells one a year.',
  },
  leather_cuirass: { name: 'Riveted Cuirass', kind: 'apparel', slot: 'body', weight: 5.5, value: 60, model: 'jerkin', armor: 9, desc: 'Boiled leather, iron rivets, a Duskhold stamp. Armor 9.' },
  healing_draught: { name: 'Healing Draught', kind: 'consumable', weight: 0.3, value: 18, stackable: true, model: 'potion_red', use: { heal: 60 }, desc: 'Bitter and red as rust. Restores 60 HP.' },
  focus_tonic: { name: 'Focus Tonic', kind: 'consumable', weight: 0.3, value: 15, stackable: true, model: 'potion_blue', use: { focus: 70 }, desc: 'Glowcap spirit. Restores 70 Focus.' },
  stamina_brew: { name: 'Stamina Brew', kind: 'consumable', weight: 0.3, value: 9, stackable: true, model: 'potion_green', use: { stamina: 100, heal: 5 }, desc: 'Mushroom beer with a kick. Restores stamina.' },
  glowcap: { name: 'Glowcap', kind: 'ingredient', weight: 0.1, value: 3, stackable: true, model: 'glowcap', use: { focus: 10 }, desc: 'A pale teal cave mushroom. Alchemists pay for them; you can eat one in a pinch (+10 Focus).' },
  crystal_shard: { name: 'Crystal Shard', kind: 'ingredient', weight: 0.3, value: 12, stackable: true, model: 'shard', desc: 'Broken from a glowing spire. Still warm, still faintly lit.' },
  iron_ore: { name: 'Iron Ore', kind: 'ingredient', weight: 1.5, value: 6, stackable: true, model: 'ore', desc: 'Rust-red rock from a mine vein. The Quartermaster buys it.' },
  silver_ore: { name: 'Silver Ore', kind: 'ingredient', weight: 1.5, value: 22, stackable: true, model: 'ore_silver', desc: 'Grey ore with a bright seam through it.' },
  noble_signet: { name: 'Signet Ring', kind: 'tool', weight: 0.05, value: 90, model: 'ring', tags: ['heirloom'], desc: 'Gold, heavy, with a hound-and-tower seal. Somebody in the Keep will miss it.' },
  silver_candlestick: { name: 'Silver Candlestick', kind: 'tool', weight: 1.2, value: 45, stackable: true, model: 'candlestick', tags: ['heirloom'], desc: 'Keep plate. Every standard merchant will know where it came from.' },
  keep_key: { name: 'Keep Gate Key', kind: 'key', weight: 0.2, value: 0, model: 'key', desc: 'Opens the barred gate at the top of the Keep stair.' },
  brood_chitin: { name: 'Brood-Mother Chitin', kind: 'ingredient', weight: 2, value: 70, model: 'chitin', tags: ['trophy'], desc: 'A plate of the Brood Mother\'s shell, still oily. The Alchemist will want it.' },
  maw_tooth: { name: 'Pale Maw Tooth', kind: 'ingredient', weight: 1.4, value: 85, model: 'tooth', tags: ['trophy'], desc: 'As long as your forearm, translucent, warm.' },
  warden_lantern: { name: "Warden's Lantern", kind: 'tool', weight: 1.8, value: 160, model: 'lantern', tags: ['trophy'], skillBonus: { magic: 1 }, desc: 'The guardian\'s lantern. Its cold flame never goes out. +1 Magic while carried.' },
};

export const KIND_TABS = [
  { id: 'all', label: 'All' },
  { id: 'weapon', label: 'Weapons' },
  { id: 'apparel', label: 'Apparel' },
  { id: 'consumable', label: 'Consumables' },
  { id: 'misc', label: 'Misc', kinds: ['ingredient', 'tool', 'key', 'readable'] },
];

export const SLOTS = ['weapon', 'hands', 'body'];
