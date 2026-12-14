// Deepseam — collect every line an NPC speaks, for offline voice generation.
// Run: node tools/voices/extract.mjs  -> tools/voices/lines.json
// Each line is keyed by voiceKey(npc, text) (FNV-1a), the same function the game uses to
// find a recording, so changed text simply falls back to speech synthesis until regenerated.
import { writeFileSync } from 'node:fs';
import { DIALOGUE } from '../../src/data/dialogue.js';
import { RESPONSES } from '../../src/data/topics.js';
import { voiceKey } from '../../src/audio/voiceKey.js';
import { BARKS, GARRICK_BARKS, CASTLE_LINES } from '../../src/data/barks.js';

const lines = new Map();
const add = (npc, text) => {
  if (!text || /^\(.*\)$/.test(text.trim())) return; // stage directions are never spoken
  const id = voiceKey(npc, text);
  if (!lines.has(id)) lines.set(id, { id, npc, text });
};
for (const [npc, d] of Object.entries(DIALOGUE)) {
  for (const node of Object.values(d.nodes)) {
    for (const l of node.lines || []) {
      if (typeof l === 'string') add(npc, l);
      else if (!l.who || l.who === 'npc') add(npc, l.text);
    }
  }
}
for (const [npc, topics] of Object.entries(RESPONSES)) for (const rules of Object.values(topics)) for (const r of rules) add(npc, r.text);
// Lines spoken outside the dialogue window (cutscene, waking, barks).
for (const [npc, t] of [
  ['bram', "Three nights. Nobody's coming down for us, old man. Keep it lit anyway."],
  ['bram', 'Hello? Is somebody back in that pipe? I heard you. Come toward the fire, slow. Mind the water.'],
  ['bram', 'Oi! Put that thing away before you take my good leg too!'],
  ['maren', "Touch me with that and you'll be drinking vitriol."],
  ['maren', 'Off my bed.'],
  ['maren', 'Get that torch AWAY from my boards!'],
]) add(npc, t);
for (const [npc, b] of Object.entries(BARKS)) for (const l of b.lines) add(npc, l.text);
for (const t of GARRICK_BARKS) add('garrick', t);
for (const [npc, b] of Object.entries(BARKS)) for (const h of b.hints || []) add(npc, h.text);
for (const [npc, ls] of Object.entries(CASTLE_LINES)) for (const t of ls) add(npc, t);
const out = [...lines.values()];
writeFileSync(new URL('./lines.json', import.meta.url), JSON.stringify(out, null, 1));
console.log(out.length, 'lines', Object.entries(out.reduce((a, l) => ((a[l.npc] = (a[l.npc] || 0) + 1), a), {})));
