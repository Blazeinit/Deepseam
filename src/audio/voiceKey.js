// Stable key for a recorded voice line: FNV-1a over "npc|text" (whitespace-normalised).
// Shared by the game (src/audio/voice.js) and the generator (tools/voices/extract.mjs).
export function voiceKey(npc, text) {
  const s = `${npc}|${String(text).replace(/\s+/g, ' ').trim()}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return `${npc}_${(h >>> 0).toString(16).padStart(8, '0')}`;
}
