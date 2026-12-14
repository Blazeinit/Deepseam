// Deepseam — attributes, rest-to-level, and the universal fatigue factor
// (morrowind-progression skill, scaled to Deepseam's short 1-5 skill ladder).
//
// Attributes (1-100): Strength (melee damage, carry weight), Endurance (max stamina,
// HP per level), Agility (stagger resistance, sneaking), Willpower (focus regen,
// rune cast chance), Personality (disposition, persuasion).
// Each skill-up counts toward its governing attribute; major/minor skill-ups (your calling)
// count toward the level. After 3 of those you can
// rest at a bedroll to level: pick 3 attributes, each raised by its multiplier
// (0 ups -> +1, 1 -> +2, 2 -> +3, 3+ -> +5). Resting costs time: the clocks advance.

import { G } from './game.js';

export const ATTRS = ['strength', 'endurance', 'agility', 'willpower', 'personality'];
export const ATTR_NAMES = { strength: 'Strength', endurance: 'Endurance', agility: 'Agility', willpower: 'Willpower', personality: 'Personality' };
export const GOVERNS = { blade: 'strength', sneak: 'agility', lockpicking: 'agility', magic: 'willpower' };
const UPS_TO_LEVEL = 3;

export function initProgression() {
  const s = G.quest.state;
  s.attributes = s.attributes || { strength: 40, endurance: 40, agility: 42, willpower: 45, personality: 48 };
  s.level = s.level || 1;
  s.levelUps = s.levelUps || 0;                     // skill-ups since last level
  s.attrUps = s.attrUps || { strength: 0, endurance: 0, agility: 0, willpower: 0, personality: 0 };
  G.quest.on((type, p) => {
    if (type !== 'skillUp') return;
    // morrowind-progression: only your calling's major and minor skills count toward the next
    // level; every skill-up still feeds its governing attribute's multiplier.
    const bg = s.background;
    const counts = !bg || !bg.major || p.name === bg.major || p.name === bg.minor;
    if (counts) s.levelUps++;
    const a = GOVERNS[p.name];
    if (a) s.attrUps[a]++;
    if (s.levelUps === UPS_TO_LEVEL) G.toast('You should rest and reflect on what you have learned.', 'skill', 4000);
  });
}

export const attr = (name) => G.quest.state.attributes[name];

/** 0.75 when exhausted .. 1.25 when fresh — applied to every skill roll. */
export function fatigueFactor() {
  const p = G.player;
  return 0.75 + 0.5 * (p.stamina / p.maxStamina);
}

export function derived() {
  const a = G.quest.state.attributes;
  return {
    carry: Math.round(a.strength * 0.75),           // kg
    maxStamina: 60 + a.endurance,
    meleeMul: 0.8 + a.strength / 200,
    focusRegen: 7 * (a.willpower / 45),
  };
}

export function canLevel() { return G.quest.state.levelUps >= UPS_TO_LEVEL; }
export function multiplier(name) {
  const n = G.quest.state.attrUps[name];
  return n >= 3 ? 5 : n + 1;
}

/** Apply a level-up with the three chosen attributes. */
export function levelUp(chosen) {
  const s = G.quest.state;
  if (!canLevel() || chosen.length !== 3) return false;
  for (const a of chosen) s.attributes[a] = Math.min(100, s.attributes[a] + multiplier(a));
  s.level++;
  s.levelUps = 0;
  for (const k of ATTRS) s.attrUps[k] = 0;
  G.player.maxHp += Math.round(s.attributes.endurance * 0.1);
  applyDerived();
  G.audio.skillUp();
  G.toast(`You are now level ${s.level}.`, 'skill', 3000);
  return true;
}

export function applyDerived() {
  const d = derived();
  G.player.maxStamina = d.maxStamina;
}

/** Rune cast chance (morrowind-magic formula adapted to Magic 1-5). */
export function castChance(cost) {
  const q = G.quest;
  const school = 30 + q.skill('magic') * 14;        // 44..100
  const raw = (school * 2 + attr('willpower') * 0.2 - cost * 1.5) / 100;
  return Math.max(0.2, Math.min(0.98, raw * fatigueFactor()));
}

/** Rest at a bedroll: heal, recover, and let the mine's clocks run on. */
export function rest() {
  const q = G.quest, p = G.player;
  const minutes = 10;
  q.state.clocks.flood += minutes * 60 * (q.flag('floodgateOpened') ? 0.4 : 1);
  q.state.clocks.air += minutes * 60;
  q.state.elapsed += minutes * 60;
  p.hp = p.maxHp;
  p.stamina = p.maxStamina;
  q.state.focus = 100;
  G.toast(`You rest a while. (${minutes} minutes pass. The water does not wait.)`, '', 3500);
  return canLevel();
}
