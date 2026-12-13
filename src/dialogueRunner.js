// Deepseam — walks the data-driven dialogue trees in data/dialogue.js against
// the live quest state. Pure logic: the overlay only renders what this returns.

import { DIALOGUE } from './data/dialogue.js';
import { quest, SKILL_NAMES } from './data/questState.js';

/** "[Magic 2]" or "[Lockpicking 3 / Magic 3]" for a skill-check condition. */
function checkLabel(cond) {
  const parts = [];
  const walk = (c) => {
    if (!c) return;
    if (Array.isArray(c)) return c.forEach(walk);
    if (c.any) return c.any.forEach(walk);
    if (c.all) return c.all.forEach(walk);
    if (c.skill) parts.push(`${SKILL_NAMES[c.skill]} ${c.min}`);
  };
  walk(cond);
  return parts.length ? `[${parts.join(' / ')}]` : '';
}

function resolveNext(next) {
  if (next == null) return null;
  if (typeof next === 'string') return next;
  for (const rule of next) if (quest.check(rule.when)) return rule.node;
  return null;
}

export class DialogueRunner {
  constructor() {
    this.npcId = null;
    this.npc = null;
    this.view = null;
  }

  get active() { return this.npc !== null; }

  start(npcId) {
    const npc = DIALOGUE[npcId];
    if (!npc) { console.warn(`[dialogue] no tree for "${npcId}"`); return null; }
    this.npcId = npcId;
    this.npc = npc;
    return this._enter(resolveNext(npc.entry));
  }

  /** Pick the i-th visible choice. Returns the new view, or null when the talk ends. */
  choose(index) {
    if (!this.view) return null;
    const choice = this.view.choices[index];
    if (!choice || choice.locked) return this.view;
    quest.apply(choice.effects);
    return this._enter(resolveNext(choice.next));
  }

  end() {
    this.npc = null;
    this.npcId = null;
    this.view = null;
    return null;
  }

  _enter(nodeId) {
    if (!nodeId) return this.end();
    const node = this.npc.nodes[nodeId];
    if (!node) { console.warn(`[dialogue] missing node "${nodeId}" for ${this.npcId}`); return this.end(); }

    // Lines are chosen first, then the node's effects fire, so a node can
    // greet you differently the first time and still mark itself as seen.
    const lines = [];
    for (const l of node.lines || []) {
      if (typeof l === 'string') lines.push({ who: 'npc', text: l });
      else if (quest.check(l.when)) lines.push({ who: l.who || 'npc', text: l.text });
    }
    quest.apply(node.effects);

    const choices = [];
    for (const c of node.choices || []) {
      if (!quest.check(c.when)) continue;
      const locked = c.check ? !quest.check(c.check) : false;
      const tag = c.check ? checkLabel(c.check) + ' ' : '';
      choices.push({ text: tag + c.text, locked, effects: c.effects, next: c.next });
    }
    if (choices.length === 0) choices.push({ text: '(Leave)', locked: false, next: null });

    this.view = { npcId: this.npcId, name: this.npc.name, role: this.npc.role, nodeId, lines, choices };
    return this.view;
  }
}
