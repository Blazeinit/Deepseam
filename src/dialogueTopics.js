// Deepseam — keyword topics in conversation (morrowind-dialogue-journal skill).
//
// A topic is known if topics.js marks it known, its `when` passes, or you have heard its
// title in someone's words (every NPC line is scanned). Known topics are listed beside the
// conversation; asking one picks that NPC's first response rule whose `when` passes and whose
// `minDisp` the current disposition meets, applies its effects, and returns the line.

import { TOPICS, RESPONSES, DEFAULT_RESPONSE } from './data/topics.js';
import { quest } from './data/questState.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function knownTopics() {
  const heard = quest.state.topicsHeard || [];
  return Object.entries(TOPICS)
    .filter(([id, t]) => t.known || heard.includes(id) || (t.when && quest.check(t.when)))
    .map(([id, t]) => ({ id, title: t.title }));
}

/** Learn every topic whose title appears in `text`. Returns the ids newly learned. */
export function learnFrom(text) {
  const heard = quest.state.topicsHeard || (quest.state.topicsHeard = []);
  const low = String(text).toLowerCase();
  const fresh = [];
  for (const [id, t] of Object.entries(TOPICS)) {
    if (heard.includes(id) || t.known) continue;
    if (low.includes(t.title.toLowerCase().replace(/^the /, ''))) { heard.push(id); fresh.push(id); }
  }
  return fresh;
}

/** The NPC's answer about a topic (effects applied). */
export function ask(npc, topicId) {
  const rules = (RESPONSES[npc] && RESPONSES[npc][topicId]) || [];
  const disp = (quest.state.disposition && quest.state.disposition[npc]) ?? 50;
  const r = rules.find((x) => quest.check(x.when) && disp >= (x.minDisp || 0)) || DEFAULT_RESPONSE;
  if (r.effects) quest.apply(r.effects);
  learnFrom(r.text);
  return r.text;
}

/** NPC line HTML with known topic titles turned into clickable keywords. */
export function linkTopics(text) {
  let html = esc(text);
  for (const t of knownTopics()) {
    const word = t.title.replace(/^the /, '');
    const re = new RegExp(`\\b(${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})\\b`, 'i');
    html = html.replace(re, `<a class="kw" data-topic="${t.id}">$1</a>`);
  }
  return html;
}
