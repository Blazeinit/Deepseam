// Deepseam — quest state: flags, skills, inventory, a tiny condition/effect
// language used by dialogue and notes, Garrick's perception rules, and the
// three endings.
//
// Everything story-related reads from and writes to the single `quest` object
// below, so dialogue can react to light level, items, skills and past choices.

// ---------------------------------------------------------------------------
import { CLOCKS } from './lore.js';

// ---------------------------------------------------------------------------
// Items
// Items live in items.js (single source of truth); re-exported here for older imports.
import { ITEMS } from './items.js';
export { ITEMS };

/** Pack capacity (kg). Over 75% you slow down; over 100% you can barely move. */
export const CARRY_CAPACITY = 30;

// ---------------------------------------------------------------------------
// Use-based skills. Levels start at 1; XP thresholds are cumulative.
export const SKILLS = ['blade', 'sneak', 'magic', 'lockpicking'];
export const SPEC_SKILLS = { combat: ['blade'], magic: ['magic'], stealth: ['sneak', 'lockpicking'] };
export const SKILL_NAMES = { blade: 'Blade', sneak: 'Sneak', magic: 'Magic', lockpicking: 'Lockpicking' };
const LEVEL_XP = [0, 0, 4, 10, 18, 28]; // xp needed for level 1..5
export const MAX_SKILL_LEVEL = 5;

/** How much XP each kind of use is worth (tune here, not in game code). */
export const XP_RULES = {
  sneakPerSecond: 0.5,   // moving, unlit, within range of an awake enemy
  magicPerCast: 1,
  lockpickPerLock: 2,
  bladePerHit: 0.6,      // landing a weapon hit on a living target
};

// ---------------------------------------------------------------------------
// The live state
function freshState() {
  return {
    // World-facing values the game keeps in sync every frame.
    torchLit: true,
    hp: 55,
    room: 'flooded_tunnel',
    elapsed: 0,                  // seconds of play (journal timestamps)
    clocks: { flood: 0, air: 0 }, // seconds advanced per clock (rates can change)
    focus: 100,                  // spell resource

    flags: {
      // Bram
      metBram: false,
      bramTrusts: false,         // you met him with your torch out
      bramFed: false,
      knowsLedgerLocation: false,
      knowsSlagVents: false,
      heardCollapseRumor: false,
      // Maren
      metMaren: false,
      enteredSideFlue: false,    // set by a trigger volume in the Foundry (Session 3)
      marenAllied: false,
      greatCavernReached: false,
      bramGuided: false,
      knowsEastCrack: false,
      bramGaveBandages: false,
      tollPaid: false,
      keepGateOpen: false,
      keepShortcutOpen: false,
      keepLoot0: false,
      keepLoot1: false,
      keepLoot2: false,
      duskholdReached: false,
      tallowQuayReached: false,
      grottoReached: false,
      hollowdeepReached: false,
      barrowReached: false,
      marenCampBurned: false,    // set when Spark burns her barricade
      marenGaveVitriol: false,
      knowsGarrickFearsDark: false,
      // Garrick
      metGarrick: false,
      garrickBrazierLit: true,   // doused by water jug / Shove on the sand bucket
      garrickExposed: false,
      garrickHostile: false,
      garrickFled: false,
      garrickKilled: false,
      ledgerSurrendered: false,
      seenByGarrick: false,      // he spotted you during the escape
      // Notes / knowledge
      knowsSkittererRule: false,
      knowsHingeWeakness: false,
      knowsVitriolRecipe: false,
      knowsBrazierWeakness: false,
      knowsVentRoute: false,
      // Clues found by turning items over in the inspector (items.js `clue`)
      clueHollis: false,
      clueSaber: false,
      clueSpareKey: false,
      clueTally: false,
      // World / rooms (Sessions 2-4)
      shaftBarricadeBurned: false, // Spark burns the timber barricade in the shaft
      floodgateOpened: false,    // the lower floodgate valve slows the flood
      knowsFloodgate: false,
      foundryReached: false,
      foundryBrazierLit: false,
      supplyCageOpened: false,
      toolChestOpened: false,
      ventGrateRemoved: false,
      guardPostReached: false,
      gateUnlocked: false,       // picked the lock or used the key
      gateHingesMelted: false,
      spikePulled: false,
      // Ending
      escapeMethod: null,        // 'lockpick' | 'acid' | 'vent' | 'key'
      escaped: false,
    },

    skills: {
      blade: { xp: 0 },
      sneak: { xp: 0 },
      magic: { xp: 0 },
      lockpicking: { xp: 0 },
    },

    inventory: {},               // itemId -> count
    equipped: { weapon: null, hands: null, body: null },
    topicsHeard: [],             // keyword topics learned by hearing them (topics.js)
    disposition: { bram: 35, maren: 20, garrick: 10, quartermaster: 50, alchemist: 50, fence: 40, tollguard: 40 }, // 0-100
    scrip: 9,                    // coin (Bram presses a few into your hand)
    stolen: {},                  // item id -> units carrying a 'stolen' tag (fences only)
    merchants: {},               // economy/trade.js runtime stock + purses
    notesRead: [],
    journalLog: [],              // [{ id, at }] knowledge entries in the order learned
  };
}

const listeners = new Set();

export const quest = {
  state: freshState(),

  reset() { this.state = freshState(); emit('reset'); },

  // --- events ------------------------------------------------------------------
  /** Subscribe to quest events: (type, payload) => void. Returns an unsubscribe fn. */
  on(fn) { listeners.add(fn); return () => listeners.delete(fn); },

  // --- flags -------------------------------------------------------------------
  flag(name) { return this.state.flags[name]; },
  setFlag(name, value = true) {
    if (!(name in this.state.flags)) console.warn(`[quest] unknown flag "${name}"`);
    const old = this.state.flags[name];
    this.state.flags[name] = value;
    if (old !== value) emit('flag', { name, value });
  },

  /** Notify listeners of a state change that isn't a flag/item (e.g. equipment). */
  emitChange(type, payload) { emit(type, payload); },

  // --- inventory ---------------------------------------------------------------
  count(id) { return this.state.inventory[id] || 0; },
  hasItem(id) { return this.count(id) > 0; },
  giveItem(id, n = 1) {
    if (!ITEMS[id]) console.warn(`[quest] unknown item "${id}"`);
    this.state.inventory[id] = this.count(id) + n;
    emit('item', { id, delta: n });
  },
  takeItem(id, n = 1) {
    if (this.count(id) < n) return false;
    this.state.inventory[id] -= n;
    if (this.state.inventory[id] <= 0) delete this.state.inventory[id];
    emit('item', { id, delta: -n });
    return true;
  },

  carryWeight() {
    let w = 0;
    for (const id in this.state.inventory) w += (ITEMS[id] ? ITEMS[id].weight : 0) * this.state.inventory[id];
    return w;
  },
  /** Movement multiplier from encumbrance. */
  encumbrance() {
    const r = this.carryWeight() / CARRY_CAPACITY;
    return r < 0.75 ? 1 : r <= 1 ? 0.7 : 0.25;
  },

  // --- journal log -------------------------------------------------------------
  /** Record a journal entry id with the in-world time it was learned. */
  logEntry(id) {
    if (this.state.journalLog.some((e) => e.id === id)) return false;
    this.state.journalLog.push({ id, at: this.state.elapsed });
    emit('journal', { id });
    return true;
  },

  // --- skills ------------------------------------------------------------------
  /** Level earned through use, before item bonuses. */
  baseSkill(name) {
    const xp = this.state.skills[name].xp;
    let lvl = 1;
    for (let i = 2; i <= MAX_SKILL_LEVEL; i++) if (xp >= LEVEL_XP[i]) lvl = i;
    return lvl;
  },
  /** Effective level including bonuses from carried items (e.g. Iron Lockpick). */
  skill(name) {
    let lvl = this.baseSkill(name);
    for (const id in this.state.inventory) {
      const bonus = ITEMS[id] && ITEMS[id].skillBonus;
      if (bonus && bonus[name]) lvl += bonus[name];
    }
    return lvl;
  },
  skillProgress(name) {
    const lvl = this.baseSkill(name);
    if (lvl >= MAX_SKILL_LEVEL) return 1;
    const xp = this.state.skills[name].xp;
    return (xp - LEVEL_XP[lvl]) / (LEVEL_XP[lvl + 1] - LEVEL_XP[lvl]);
  },
  addXP(name, amount, { silent = false } = {}) {
    // Skills of your calling's specialization are learned a quarter faster (not creation bonuses).
    if (!silent && this.state.specialization && (SPEC_SKILLS[this.state.specialization] || []).includes(name)) amount *= 1.25;
    const before = this.baseSkill(name);
    this.state.skills[name].xp += amount;
    const after = this.baseSkill(name);
    if (after > before && !silent) emit('skillUp', { name, level: this.skill(name) });
  },

  // --- notes -------------------------------------------------------------------
  markNoteRead(id) {
    if (this.state.notesRead.includes(id)) return false;
    this.state.notesRead.push(id);
    emit('noteRead', { id });
    return true;
  },

  // --- world clocks ---------------------------------------------------------------
  /** Progress 0..1 of a ticking world clock ('flood', 'air'). The world doesn't wait. */
  clock(name) {
    const c = CLOCKS[name];
    if (!c) { console.warn(`[quest] unknown clock "${name}"`); return 0; }
    return Math.min(1, (this.state.clocks[name] || 0) / (c.minutesToFull * 60));
  },
  /** Advance time. Opening the lower floodgate slows the flood to 40%. */
  tick(dt) {
    this.state.elapsed += dt;
    this.state.clocks.flood += dt * (this.state.flags.floodgateOpened ? 0.4 : 1);
    this.state.clocks.air += dt;
  },
  /** Jump a clock forward (tests / dev). */
  setClock(name, progress) { this.state.clocks[name] = progress * CLOCKS[name].minutesToFull * 60; },

  // --- conditions & effects -------------------------------------------------------
  /**
   * Evaluate a declarative condition. Supported shapes:
   *   undefined / null              -> true
   *   [c1, c2]                      -> all must pass
   *   { all: [...] } / { any: [...] } / { not: c }
   *   { flag: 'bramFed' }           -> truthy flag
   *   { flag: 'escapeMethod', eq: 'vent' }
   *   { notFlag: 'bramFed' }        -> falsy flag
   *   { item: 'vanes_ledger' }      -> has at least one
   *   { noItem: 'vitriol_flask' }
   *   { skill: 'magic', min: 2 }    -> effective level >= min
   *   { torchLit: true|false }
   *   { noteRead: 'slate' }
   *   { hpBelow: 50 }
   *   { clock: 'flood', min: 0.5 }  -> world clock progress (0..1)
   */
  check(cond) {
    if (cond == null) return true;
    if (Array.isArray(cond)) return cond.every((c) => this.check(c));
    if (cond.all) return cond.all.every((c) => this.check(c));
    if (cond.any) return cond.any.some((c) => this.check(c));
    if (cond.not) return !this.check(cond.not);
    if ('flag' in cond) return 'eq' in cond ? this.flag(cond.flag) === cond.eq : !!this.flag(cond.flag);
    if ('notFlag' in cond) return !this.flag(cond.notFlag);
    if ('item' in cond) return this.hasItem(cond.item);
    if ('noItem' in cond) return !this.hasItem(cond.noItem);
    if ('skill' in cond) return this.skill(cond.skill) >= cond.min;
    if ('torchLit' in cond) return this.state.torchLit === cond.torchLit;
    if ('noteRead' in cond) return this.state.notesRead.includes(cond.noteRead);
    if ('hpBelow' in cond) return this.state.hp < cond.hpBelow;
    if ('clock' in cond) return this.clock(cond.clock) >= cond.min;
    console.warn('[quest] unknown condition', cond);
    return false;
  },

  /**
   * Apply a list of declarative effects:
   *   { set: { bramFed: true, ... } }
   *   { give: 'iron_lockpick' } | { give: ['cooked_meat', 2] }
   *   { take: 'cooked_meat' }
   *   { xp: ['sneak', 2] }
   *   { event: 'torchOff' }      -> forwarded to the game (world reactions)
   */
  apply(effects) {
    if (!effects) return;
    for (const e of Array.isArray(effects) ? effects : [effects]) {
      if (e.when && !this.check(e.when)) continue; // conditional effect (e.g. a one-time gift)
      if (e.set) for (const k in e.set) this.setFlag(k, e.set[k]);
      if (e.give) { const [id, n] = Array.isArray(e.give) ? e.give : [e.give, 1]; this.giveItem(id, n); }
      if (e.take) { const [id, n] = Array.isArray(e.take) ? e.take : [e.take, 1]; this.takeItem(id, n); }
      if (e.xp) this.addXP(e.xp[0], e.xp[1]);
      if (e.event) emit('event', { name: e.event, data: e.data });
    }
  },
};

function emit(type, payload) {
  for (const fn of listeners) fn(type, payload);
}

// ---------------------------------------------------------------------------
// Captain Garrick's perception — consumed by the guard AI in Session 4.
// Wide, accurate vision while you carry light or stand near his brazier;
// with the brazier doused AND your torch out, detection and accuracy drop 75%.
export const GARRICK_BASE = {
  visionRange: 18,        // metres
  visionConeDeg: 110,
  hearingRange: 6,        // footsteps (halved while sneaking)
  accuracy: 0.8,          // chance a crossbow bolt lands
};

export function getGarrickPerception({ playerNearBrazier = false } = {}) {
  const s = quest.state;
  const brazierLit = s.flags.garrickBrazierLit;
  let mult = 1;
  let cone = GARRICK_BASE.visionConeDeg;
  if (s.torchLit || (brazierLit && playerNearBrazier)) cone = 160; // you're lit up: wide cone
  if (!brazierLit && !s.torchLit) mult = 0.25;                     // pitch black: -75%
  return {
    visionRange: GARRICK_BASE.visionRange * mult,
    visionConeDeg: cone,
    hearingRange: GARRICK_BASE.hearingRange * (mult < 1 ? 0.5 : 1),
    accuracy: GARRICK_BASE.accuracy * mult,
    panicked: !brazierLit,   // shoots at shadows when the room goes black
  };
}

// ---------------------------------------------------------------------------
// Endings. Called when the player rides the top lift out (Session 4).
// Each ending is three sentences; each sentence picks the variant that
// matches what the player actually did, so the epilogue never lies.

const ESCAPE_LINES = {
  lockpick: 'The lift gate\'s lock gave with a dry click under your pick',
  acid:     'The vitriol hissed through the pig-iron hinges until the gate sagged off its frame',
  vent:     'You climbed your crate stack into the rusted air vent and dropped down behind the guard booth',
  key:      'Garrick\'s own key turned in the lift gate while he cowered behind the closet door',
};

export function resolveEnding(s = quest.state) {
  const f = s.flags;
  const hasLedger = (s.inventory.vanes_ledger || 0) > 0;
  const how = ESCAPE_LINES[f.escapeMethod] || 'You forced the lift gate open';

  // A — The Reckoning: proof in hand, both survivors kept on your side.
  if (hasLedger && f.bramFed && f.marenAllied && !f.marenCampBurned) {
    return {
      id: 'A',
      title: 'The Reckoning',
      sentences: [
        `${how}, and you rode the winch up into the lamp-markets of the Crown Hold with Vane's ledger buttoned inside your coat.`,
        f.garrickKilled ? 'Hold magistrates read the blasting orders and quietly bury the captain you cut down in the dark.' : 'Hold magistrates read the blasting orders, and Captain Garrick is in irons within the hour.',
        'Rescue crews follow your directions down the shaft and pull Bram and Maren out before the lower tunnel floods completely.',
        'Far above the Hold, the great shaft opens onto daylight. You don\'t remember ever standing in it. The Deeps go down further than anyone has mapped, and whatever brought you here is still somewhere below.',
      ],
    };
  }

  // C — Cold Survival: you harmed or abandoned the others to get out.
  if (f.marenCampBurned || (!f.bramFed && (f.seenByGarrick || f.garrickHostile))) {
    const harm = f.marenCampBurned && !f.bramFed
      ? 'Maren\'s camp is ash, Bram is still waiting by his fire, and you never looked back'
      : f.marenCampBurned
        ? 'Bram ate your meat and blessed you for it, but Maren\'s camp is ash behind you'
        : 'Bram is still waiting by his fire for a meal that never came';
    return {
      id: 'C',
      title: 'Cold Survival',
      sentences: [
        `${how}, and you hauled yourself up into the Crown Hold with ${f.seenByGarrick ? 'crossbow bolts' : 'nothing'} chasing you.`,
        `${harm}.`,
        'You breathe the Hold\'s warm, crowded air at last, haunted by the echoes of the three people still trapped below.',
        'Far above the Hold, the great shaft opens onto daylight. You don\'t remember ever standing in it. The Deeps go down further than anyone has mapped, and whatever brought you here is still somewhere below.',
      ],
    };
  }

  // B — Quiet Ghost: you got out alive, but the truth stays in the dark.
  const truth = f.garrickKilled
    ? 'Garrick never tells his gas-pocket story. They find only his body below, and no one ever learns why the Watch captain died in the dark.'
    : hasLedger
    ? 'Vane\'s ledger stays wrapped in your coat — with no witness at your side to back it up, you never find a magistrate who will listen, and Garrick\'s gas-pocket story becomes the official one.'
    : 'Garrick tells the Hold a gas pocket blew, the Guild files the report, and the truth stays buried with Pillars Four and Five.';
  return {
    id: 'B',
    title: 'Quiet Ghost',
    sentences: [
      `${how}, ${f.seenByGarrick ? 'his bolts snapping blind into the dark behind you' : 'without Garrick ever seeing your face'}.`,
      'You reach the Crown Hold alive, a shadow nobody remembers sending down.',
      truth,
      'Far above the Hold, the great shaft opens onto daylight. You don\'t remember ever standing in it. The Deeps go down further than anyone has mapped, and whatever brought you here is still somewhere below.',
    ],
  };
}
