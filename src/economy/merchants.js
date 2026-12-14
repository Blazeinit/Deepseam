// Deepseam — Duskhold's merchants (rpg-store + underground-castle skills).
//
// Each merchant: who they are, where their stall is, what they stock (item id -> count, the
// restock target), what they like to buy (category affinities: price multiplier on what they
// pay you), their coin purse, how often they restock (seconds of play), whether they touch
// stolen goods, and a small chance of rotating rare stock. Runtime state (current stock, purse,
// last restock) lives in quest.state.merchants so it saves with everything else.

export const MERCHANTS = {
  quartermaster: {
    name: 'Odile Brask', title: 'Quartermaster', voice: 'warden',
    blurb: 'Rations, steel, picks, the odd bit of armour. Buys ore and honest salvage.',
    purse: 220,
    restockEvery: 600,
    stock: { tin_ration: 6, linen_bandage: 5, iron_lockpick: 3, clean_water: 4, iron_longsword: 1, leather_cuirass: 1, work_gloves: 1 },
    rare: [{ id: 'watch_saber', chance: 0.3 }],
    buys: { weapon: 1.0, apparel: 1.0, ingredient: 0.55, consumable: 0.7, tool: 0.6 },
    likes: { iron_ore: 1.35, silver_ore: 1.2 },
    acceptsStolen: false,
    greeting: 'Coin first, questions never. What do you need?',
  },
  alchemist: {
    name: 'Ysolde Marr', title: 'Alchemist', voice: 'smelter',
    blurb: 'Draughts and tonics. Pays well for glowcaps, crystal and anything that oozes.',
    purse: 180,
    restockEvery: 480,
    stock: { healing_draught: 4, focus_tonic: 4, stamina_brew: 5, linen_bandage: 3 },
    rare: [{ id: 'vitriol_flask', chance: 0.5 }],
    buys: { ingredient: 1.0, consumable: 0.8 },
    likes: { glowcap: 1.5, crystal_shard: 1.3, brood_chitin: 1.4, maw_tooth: 1.2 },
    acceptsStolen: false,
    greeting: 'Mind the shelves. Everything on them burns, or cures, or both.',
  },
  fence: {
    name: 'Quill', title: 'Cistern Fence', voice: 'miner',
    blurb: 'Down in the cistern, where the Watch never looks. Buys what others will not.',
    purse: 300,
    restockEvery: 900,
    stock: { iron_lockpick: 4, healing_draught: 1, keep_key: 1 },
    rare: [{ id: 'silver_candlestick', chance: 0.2 }],
    buys: { weapon: 0.6, apparel: 0.6, ingredient: 0.5, consumable: 0.5, tool: 0.75, key: 0.5 },
    likes: {},
    acceptsStolen: true,
    stolenRate: 0.45, // pays this fraction for hot goods
    greeting: "Quiet feet. Good. Show me what you've got and don't tell me where it came from.",
  },
};
