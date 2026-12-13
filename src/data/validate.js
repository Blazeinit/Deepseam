// Deepseam — content consistency checker (the world-builder skill's
// "cross-layer consistency audit", applied to game data).
//
// Verifies that every flag, item, skill, note, clock and dialogue node that the
// data files reference actually exists, so a typo can't silently break a quest.
// Runs in the browser console during `npm run dev`, and from the shell:
//   npm run validate

import { DIALOGUE } from './dialogue.js';
import { NOTES } from './notes.js';
import { quest, ITEMS, SKILLS } from './questState.js';
import { NPCS, KNOWLEDGE, OBJECTIVES, CLOCKS } from './lore.js';

export function validateContent() {
  const errors = [];
  const flags = new Set(Object.keys(quest.state.flags));

  const checkCond = (c, where) => {
    if (c == null) return;
    if (Array.isArray(c)) return c.forEach((x) => checkCond(x, where));
    if (c.all) return checkCond(c.all, where);
    if (c.any) return checkCond(c.any, where);
    if (c.not) return checkCond(c.not, where);
    if ('flag' in c && !flags.has(c.flag)) errors.push(`${where}: unknown flag "${c.flag}"`);
    if ('notFlag' in c && !flags.has(c.notFlag)) errors.push(`${where}: unknown flag "${c.notFlag}"`);
    if ('item' in c && !ITEMS[c.item]) errors.push(`${where}: unknown item "${c.item}"`);
    if ('noItem' in c && !ITEMS[c.noItem]) errors.push(`${where}: unknown item "${c.noItem}"`);
    if ('skill' in c && !SKILLS.includes(c.skill)) errors.push(`${where}: unknown skill "${c.skill}"`);
    if ('noteRead' in c && !NOTES[c.noteRead]) errors.push(`${where}: unknown note "${c.noteRead}"`);
    if ('clock' in c && !CLOCKS[c.clock]) errors.push(`${where}: unknown clock "${c.clock}"`);
  };
  const checkEffects = (effects, where) => {
    for (const e of [].concat(effects || [])) {
      if (e.set) for (const k in e.set) if (!flags.has(k)) errors.push(`${where}: sets unknown flag "${k}"`);
      for (const key of ['give', 'take']) {
        if (!e[key]) continue;
        const id = Array.isArray(e[key]) ? e[key][0] : e[key];
        if (!ITEMS[id]) errors.push(`${where}: ${key} unknown item "${id}"`);
      }
      if (e.xp && !SKILLS.includes(e.xp[0])) errors.push(`${where}: xp for unknown skill "${e.xp[0]}"`);
    }
  };
  const checkNext = (npcId, next, where) => {
    if (next == null) return;
    const targets = typeof next === 'string' ? [next] : next.map((r) => { checkCond(r.when, where); return r.node; });
    for (const t of targets) if (!DIALOGUE[npcId].nodes[t]) errors.push(`${where}: missing node "${t}"`);
  };

  for (const [npcId, npc] of Object.entries(DIALOGUE)) {
    if (!NPCS[npcId]) errors.push(`dialogue "${npcId}" has no NPC profile in lore.js`);
    checkNext(npcId, npc.entry, `${npcId}.entry`);
    const reachable = new Set();
    for (const r of npc.entry) reachable.add(r.node);
    for (const [nodeId, node] of Object.entries(npc.nodes)) {
      const where = `${npcId}.${nodeId}`;
      for (const l of node.lines || []) if (typeof l !== 'string') checkCond(l.when, where);
      checkEffects(node.effects, where);
      for (const c of node.choices || []) {
        checkCond(c.when, where); checkCond(c.check, where); checkEffects(c.effects, where);
        checkNext(npcId, c.next, where);
        if (typeof c.next === 'string') reachable.add(c.next);
        else if (Array.isArray(c.next)) c.next.forEach((r) => reachable.add(r.node));
      }
    }
    for (const nodeId of Object.keys(npc.nodes)) if (!reachable.has(nodeId)) errors.push(`${npcId}.${nodeId}: unreachable node`);
  }
  for (const [id, n] of Object.entries(NOTES)) checkEffects(n.onRead, `note.${id}`);
  for (const [id, it] of Object.entries(ITEMS)) if (it.note && !NOTES[it.note]) errors.push(`item.${id}: unknown note "${it.note}"`);
  for (const k of KNOWLEDGE) checkCond(k.when, `knowledge.${k.id}`);
  OBJECTIVES.forEach((o, i) => checkCond(o.when, `objective[${i}]`));
  return errors;
}

// Shell entry point: `node src/data/validate.js`
if (typeof process !== 'undefined' && process.argv && process.argv[1] && process.argv[1].endsWith('validate.js')) {
  const errors = validateContent();
  if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
  console.log('Deepseam content OK: all flags, items, skills, notes, clocks and dialogue nodes resolve.');
}
