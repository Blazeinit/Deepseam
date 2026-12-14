// Deepseam Character Studio — the standalone creator page (glb-character-creator skill).
// Left: name, four origins, 6 attribute points, three major skills. Right: model preset, gear
// toggles, colour tints, height/build bone sliders (+ morph sliders if the model has morphs).
// Centre: the 3D studio with action previews. Confirm saves the character JSON to localStorage.

import { Studio } from './studio.js';
import { discoverModels, GlbRig, FigureRig, PersonRig, makeItem } from './assets.js';
import {
  ORIGINS, ATTRIBUTES, ATTR_BASE, ATTR_MIN, ATTR_MAX, BONUS_POINTS, SKILL_POOL, MAJOR_COUNT, MAJOR_RANK, MINOR_RANK,
  SKIN_TINTS, HAIR_TINTS, OUTFIT_TINTS, STORAGE_KEY,
} from './data.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// --- a little diegetic sound (its own page, so its own AudioContext) -----------------------------
let actx = null;
function audio() { if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } } if (actx.state === 'suspended') actx.resume().catch(() => {}); return actx; }
function blip(kind) {
  const ctx = audio(); if (!ctx) return;
  const now = ctx.currentTime, g = ctx.createGain();
  g.connect(ctx.destination);
  if (kind === 'thud') {
    const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(120, now); o.frequency.exponentialRampToValueAtTime(48, now + 0.22);
    g.gain.setValueAtTime(0.22, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.26); o.connect(g); o.start(now); o.stop(now + 0.27);
    const n = ctx.createBufferSource(), b = ctx.createBuffer(1, ctx.sampleRate * 0.12, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700; n.buffer = b; const g2 = ctx.createGain(); g2.gain.value = 0.18; n.connect(f).connect(g2).connect(ctx.destination); n.start(now);
  } else if (kind === 'confirm') {
    for (const [f0, t] of [[392, 0], [523, 0.1], [784, 0.2]]) { const o = ctx.createOscillator(), gg = ctx.createGain(); o.type = 'triangle'; o.frequency.value = f0; gg.gain.setValueAtTime(0.0001, now + t); gg.gain.exponentialRampToValueAtTime(0.12, now + t + 0.02); gg.gain.exponentialRampToValueAtTime(0.0001, now + t + 0.5); o.connect(gg).connect(ctx.destination); o.start(now + t); o.stop(now + t + 0.55); }
  } else {
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(1800, now); o.frequency.exponentialRampToValueAtTime(900, now + 0.04);
    g.gain.setValueAtTime(0.06, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.05); o.connect(g); o.start(now); o.stop(now + 0.06);
  }
}

// --- state -----------------------------------------------------------------------------------------
const S = {
  name: '', origin: 'miner', alloc: { might: 0, agility: 0, mind: 0, grit: 0 }, majors: ['blade', 'athletics', 'block'],
  model: 'q-male-peasant', hair: 'short', beard: true, gear: { helmet: false, hood: false, cape: false },
  tints: { skin: SKIN_TINTS[1], hair: HAIR_TINTS[1], outfit: OUTFIT_TINTS[1] }, height: 1, build: 1, anim: 'idle',
};
const studio = new Studio($('st-canvas'));
let found = { characters: [], weapons: {} };
let rig = null, rigToken = 0;

const origin = () => ORIGINS.find((o) => o.id === S.origin);
const attrValue = (id) => ATTR_BASE + (origin().attr === id ? 2 : 0) + S.alloc[id];
const pointsLeft = () => BONUS_POINTS - Object.values(S.alloc).reduce((a, b) => a + b, 0);

// --- rig handling ----------------------------------------------------------------------------------
function modelList() {
  return [
    { id: 'q-male-peasant', name: 'Labourer', pack: 'quaternius', sub: 'male', q: { sex: 'male', outfit: 'peasant' } },
    { id: 'q-female-peasant', name: 'Labourer', pack: 'quaternius', sub: 'female', q: { sex: 'female', outfit: 'peasant' } },
    { id: 'q-male-ranger', name: 'Ranger', pack: 'quaternius', sub: 'male', q: { sex: 'male', outfit: 'ranger' } },
    { id: 'q-female-ranger', name: 'Ranger', pack: 'quaternius', sub: 'female', q: { sex: 'female', outfit: 'ranger' } },
    ...found.characters.map((c) => ({ id: c.id, name: c.name, pack: c.pack, entry: c })),
    { id: 'figure-m', name: 'Deepseam figure', pack: 'procedural', sub: 'male' },
    { id: 'figure-f', name: 'Deepseam figure', pack: 'procedural', sub: 'female' },
  ];
}

async function loadRig() {
  const token = ++rigToken;
  const m = modelList().find((x) => x.id === S.model) || modelList()[0];
  let next;
  if (m.q) {
    try { next = await PersonRig.create(m.q, { hair: S.hair, beard: S.beard, gear: S.gear, tints: S.tints }); }
    catch (e) { console.warn(`[studio] character models failed to load (${e && e.message}); using the procedural figure.`); next = new FigureRig({ female: m.q.sex === 'female', gear: S.gear }); }
  } else if (m.entry) {
    try { next = await GlbRig.load(m.entry); } catch (e) {
      console.warn(`[studio] ${m.entry.url} failed to load (${e.message}); falling back to the procedural figure.`);
      next = new FigureRig({ female: false, gear: S.gear });
    }
  } else next = new FigureRig({ female: m.sub === 'female', gear: S.gear });
  if (token !== rigToken) return;           // a newer choice won
  rig = next;
  studio.setRig(rig);
  rig.setGear(S.gear);
  rig.setTints(S.tints);
  rig.setBody(S.height, S.build);
  await equipOrigin();
  rig.play(S.anim);
  $('st-model-label').innerHTML = `<b>${esc(rig.entry.name)}</b><small>${rig.kind === 'glb' ? esc(rig.entry.pack) + ' · ' + esc(rig.entry.file) : 'procedural fallback'}</small>`;
  renderGear(); renderMorphs();
}

async function equipOrigin() {
  if (!rig) return;
  const o = origin(), r = rig;
  const [right, left] = await Promise.all([makeItem(o.right, found.weapons), makeItem(o.left, found.weapons)]);
  if (r !== rig) return;
  r.equip('rightHand', right, o.right);
  r.equip('leftHand', left, o.left);
}

// --- left panel ------------------------------------------------------------------------------------
function renderOrigins() {
  $('st-origins').innerHTML = ORIGINS.map((o) => `
    <button class="st-card ${S.origin === o.id ? 'on' : ''}" data-origin="${o.id}">
      <b>${o.name}</b><i>${esc(o.blurb)}</i>
      <em>+2 ${ATTRIBUTES.find((a) => a.id === o.attr).name} · starts with ${o.item}</em>
    </button>`).join('');
}
function renderAttrs() {
  $('st-points').textContent = `${pointsLeft()} point${pointsLeft() === 1 ? '' : 's'} left`;
  $('st-attrs').innerHTML = ATTRIBUTES.map((a) => {
    const v = attrValue(a.id);
    return `<div class="st-attr"><div><b>${a.name}</b><small>${a.hint}</small></div>
      <button data-attr="${a.id}" data-d="-1" ${v <= ATTR_MIN ? 'disabled' : ''} aria-label="Lower ${a.name}">−</button>
      <span class="st-pips">${Array.from({ length: ATTR_MAX }, (_, i) => `<i class="${i < v ? 'f' : ''} ${origin().attr === a.id && i >= v - 2 && i < v && S.alloc[a.id] >= 0 ? 'o' : ''}"></i>`).join('')}</span>
      <b class="st-val">${v}</b>
      <button data-attr="${a.id}" data-d="1" ${v >= ATTR_MAX || pointsLeft() <= 0 ? 'disabled' : ''} aria-label="Raise ${a.name}">+</button></div>`;
  }).join('');
}
function renderSkills() {
  const left = MAJOR_COUNT - S.majors.length;
  $('st-majors-left').textContent = left ? `pick ${left} more` : 'chosen';
  $('st-skills').innerHTML = SKILL_POOL.map((k) => {
    const on = S.majors.includes(k.id);
    return `<button class="st-chip ${on ? 'on' : ''} k-${k.kind}" data-skill="${k.id}" ${!on && !left ? 'disabled' : ''}>${k.name}<small>${on ? MAJOR_RANK : MINOR_RANK}</small></button>`;
  }).join('');
}

// --- right panel -----------------------------------------------------------------------------------
function renderModels() {
  const list = modelList();
  $('st-models').innerHTML = list.map((m) => `<button class="st-model ${S.model === m.id ? 'on' : ''}" data-model="${m.id}"><b>${esc(m.name)}</b><small>${esc(m.sub || m.pack)}</small></button>`).join('');
  $('st-models-note').innerHTML = found.characters.length
    ? `${found.characters.length} model${found.characters.length === 1 ? '' : 's'} found in <code>/models</code>.`
    : 'Labourer and Ranger are Quaternius CC0 characters. Drop more <code>.glb</code> models into <code>public/models/</code> (see the README there) and they appear here too.';
}
function renderGear() {
  const avail = rig ? rig.gearAvailable() : { helmet: true, hood: true, cape: true };
  $('st-gear').innerHTML = [['helmet', 'Helmet'], ['hood', 'Hood'], ['cape', 'Cape']].map(([k, t]) =>
    `<button class="st-chip ${S.gear[k] ? 'on' : ''}" data-gear="${k}" ${avail[k] ? '' : 'disabled title="This model has no ' + t.toLowerCase() + ' mesh"'}>${t}</button>`).join('');
}
function renderHair() {
  const el = $('st-hair-style'); if (!el) return;
  const female = /female|figure-f/.test(S.model);
  el.innerHTML = [['short', 'Parted'], ['buzzed', 'Buzzed'], ['long', 'Long'], ['bun', 'Buns'], ['bald', 'Shaved']].map(([k, t]) => `<button class="st-chip ${S.hair === k ? 'on' : ''}" data-hair="${k}">${t}</button>`).join('') +
    (female ? '' : `<button class="st-chip ${S.beard ? 'on' : ''}" data-beard="1">Beard</button>`);
}
function renderSwatches() {
  const sw = (id, list, key) => {
    $(id).innerHTML = list.map((c) => `<button class="st-sw ${S.tints[key] === c ? 'on' : ''}" data-tint="${key}" data-c="${c}" style="--c:${c}" aria-label="${key} ${c}"></button>`).join('') +
      `<label class="st-sw st-pick" title="Any colour"><input type="color" data-tint="${key}" value="${S.tints[key]}"></label>`;
  };
  sw('st-skin', SKIN_TINTS, 'skin'); sw('st-hair', HAIR_TINTS, 'hair'); sw('st-outfit', OUTFIT_TINTS, 'outfit');
}
/** Morph targets, if the model ships any, get their own sliders (glb-character-creator §2). */
function renderMorphs() {
  const el = $('st-morphs');
  if (!rig || !rig.morphs || !rig.morphs.length) { el.innerHTML = ''; return; }
  const names = [...new Set(rig.morphs.map((m) => m.name))].slice(0, 8);
  el.innerHTML = names.map((n) => `<label class="st-slider"><span>${esc(n)}</span><input type="range" min="0" max="1" step="0.01" value="0" data-morph="${esc(n)}"><b></b></label>`).join('');
}

// --- events -----------------------------------------------------------------------------------------
document.addEventListener('click', async (e) => {
  const t = e.target.closest('button'); if (!t || t.disabled) return;
  if (t.dataset.panel) { document.querySelector('.st-grid').classList.toggle('show-look', t.dataset.panel === 'look'); blip('click'); return; }
  if (t.dataset.origin) {
    S.origin = t.dataset.origin;
    const o = origin();
    S.alloc = { might: 0, agility: 0, mind: 0, grit: 0 };
    S.gear = { helmet: false, hood: o.head === 'hood', cape: false };
    // A matching model, if the pack has one.
    const pref = found.characters.find((c) => o.model.some((n) => c.name.replace(/ /g, '_').toLowerCase() === n.toLowerCase()));
    blip('thud');
    renderOrigins(); renderAttrs(); renderGear();
    if (pref && S.model !== pref.id) { S.model = pref.id; renderModels(); await loadRig(); }
    else if (rig) { rig.setGear(S.gear); await equipOrigin(); }
    setAnim(o.anim);
  } else if (t.dataset.attr) {
    const id = t.dataset.attr, d = +t.dataset.d, v = attrValue(id);
    if (d > 0 && (v >= ATTR_MAX || pointsLeft() <= 0)) return;
    if (d < 0 && v <= ATTR_MIN) return;
    S.alloc[id] += d; blip('click'); renderAttrs();
  } else if (t.dataset.skill) {
    const id = t.dataset.skill;
    if (S.majors.includes(id)) S.majors = S.majors.filter((x) => x !== id);
    else if (S.majors.length < MAJOR_COUNT) S.majors.push(id);
    blip('click'); renderSkills();
  } else if (t.dataset.hair) {
    S.hair = t.dataset.hair; blip('click'); renderHair(); if (/^q-/.test(S.model)) await loadRig();
  } else if (t.dataset.beard) {
    S.beard = !S.beard; blip('click'); renderHair(); if (/^q-/.test(S.model)) await loadRig();
  } else if (t.dataset.model) {
    S.model = t.dataset.model; if (/female/.test(S.model) && S.hair === 'short') S.hair = 'bun'; blip('thud'); renderModels(); renderHair(); await loadRig();
  } else if (t.dataset.gear) {
    const k = t.dataset.gear;
    S.gear[k] = !S.gear[k];
    if (k === 'helmet' && S.gear.helmet) S.gear.hood = false;
    if (k === 'hood' && S.gear.hood) S.gear.helmet = false;
    blip('thud'); renderGear(); if (rig) { rig.setGear(S.gear); await equipOrigin(); }
  } else if (t.dataset.tint && t.dataset.c) {
    S.tints[t.dataset.tint] = t.dataset.c; blip('click'); renderSwatches(); if (rig) rig.setTints(S.tints);
  } else if (t.dataset.anim) {
    setAnim(t.dataset.anim); blip('click');
  } else if (t.id === 'st-confirm') confirmCharacter();
  else if (t.id === 'st-again') $('st-saved').classList.add('hidden');
});
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.type === 'color' && t.dataset.tint) { S.tints[t.dataset.tint] = t.value; if (rig) rig.setTints(S.tints); }
  else if (t.id === 'st-height' || t.id === 'st-build') {
    S[t.id === 'st-height' ? 'height' : 'build'] = +t.value;
    $(t.id + '-v').textContent = (+t.value).toFixed(2);
    if (rig) rig.setBody(S.height, S.build);
  } else if (t.dataset.morph && rig) {
    for (const m of rig.morphs) if (m.name === t.dataset.morph) m.mesh.morphTargetInfluences[m.idx] = +t.value;
  } else if (t.id === 'st-name') S.name = t.value;
});
document.addEventListener('change', (e) => { if (e.target.type === 'color') renderSwatches(); });

function setAnim(name) {
  S.anim = name;
  for (const b of document.querySelectorAll('.st-actions [data-anim]')) b.classList.toggle('on', b.dataset.anim === name);
  if (rig && !rig.play(name)) toast(`This model has no ${name} animation.`);
}

let toastT = 0;
function toast(msg) { const el = $('st-toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 2200); }

// --- confirm: the character payload -----------------------------------------------------------------
function confirmCharacter() {
  const name = S.name.trim();
  if (!name) { toast('Give your character a name.'); $('st-name').focus(); return; }
  if (S.majors.length !== MAJOR_COUNT) { toast(`Pick ${MAJOR_COUNT} major skills.`); return; }
  if (pointsLeft() > 0) { toast(`You still have ${pointsLeft()} attribute point${pointsLeft() === 1 ? '' : 's'} to spend.`); return; }
  const o = origin();
  const held = (slot) => { const h = rig && rig.held[slot]; return h ? (h.userData.glb || `procedural:${slot === 'rightHand' ? o.right : o.left}`) : null; };
  const payload = {
    name,
    modelPack: rig && rig.kind === 'glb' ? rig.entry.pack : 'deepseam-procedural',
    baseModel: rig && rig.kind === 'glb' ? rig.entry.file : (S.model === 'figure-f' ? 'deepseam-figure-female' : 'deepseam-figure-male'),
    hair: { style: S.hair, beard: S.beard },
    origin: o.name,
    appearance: { skinTint: S.tints.skin, hairTint: S.tints.hair, outfitTint: S.tints.outfit, height: S.height, build: S.build },
    equipment: { rightHand: held('rightHand'), leftHand: held('leftHand'), head: S.gear.helmet ? 'helmet' : S.gear.hood ? 'hood' : 'none', cape: S.gear.cape },
    attributes: Object.fromEntries(ATTRIBUTES.map((a) => [a.id, attrValue(a.id)])),
    majorSkills: S.majors.map((id) => SKILL_POOL.find((k) => k.id === id).name),
    startingGear: [o.item],
    savedAt: new Date().toISOString(),
  };
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(payload)); } catch { toast('Could not write to this browser\'s storage.'); }
  console.info('[studio] character saved to localStorage["%s"]:\n%s', STORAGE_KEY, JSON.stringify(payload, null, 2));
  blip('confirm');
  setAnim('celebrate');
  $('st-json').textContent = JSON.stringify(payload, null, 2);
  $('st-saved').classList.remove('hidden');
}

// --- boot ---------------------------------------------------------------------------------------------
function restore() {
  try {
    const p = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (!p) return;
    S.name = p.name || '';
    const o = ORIGINS.find((x) => x.name === p.origin); if (o) S.origin = o.id;
    if (p.appearance) { S.tints = { skin: p.appearance.skinTint, hair: p.appearance.hairTint, outfit: p.appearance.outfitTint }; S.height = p.appearance.height || 1; S.build = p.appearance.build || 1; }
    if (p.attributes) for (const a of ATTRIBUTES) S.alloc[a.id] = (p.attributes[a.id] || ATTR_BASE) - ATTR_BASE - (origin().attr === a.id ? 2 : 0);
    if (p.majorSkills) S.majors = p.majorSkills.map((n) => (SKILL_POOL.find((k) => k.name === n) || {}).id).filter(Boolean).slice(0, MAJOR_COUNT);
    if (p.equipment) S.gear = { helmet: p.equipment.head === 'helmet', hood: p.equipment.head === 'hood', cape: !!p.equipment.cape };
    if (p.baseModel === 'deepseam-figure-female') S.model = 'figure-f';
    const qm = /^quaternius\/(male|female)_(peasant|ranger)$/.exec(p.baseModel || ''); if (qm) S.model = `q-${qm[1]}-${qm[2]}`;
    if (p.hair) { S.hair = p.hair.style || S.hair; S.beard = !!p.hair.beard; }
    S.restoredModel = p.baseModel;
  } catch { /* ignore a broken save */ }
}

(async () => {
  restore();
  $('st-name').value = S.name;
  $('st-height').value = S.height; $('st-height-v').textContent = S.height.toFixed(2);
  $('st-build').value = S.build; $('st-build-v').textContent = S.build.toFixed(2);
  renderOrigins(); renderAttrs(); renderSkills(); renderSwatches(); renderGear(); renderHair();
  await loadRig();                       // the procedural figure appears at once
  renderModels();
  found = await discoverModels();
  const n = found.characters.length;
  if ($('st-status')) $('st-status').textContent = `Quaternius CC0 characters${n ? ` · +${n} of your own model${n === 1 ? '' : 's'}` : ''}`;
  if (n && !/^q-/.test(S.model)) {
    const restored = found.characters.find((c) => c.file === S.restoredModel);
    const pref = restored || found.characters.find((c) => origin().model.some((m) => c.name.replace(/ /g, '_').toLowerCase() === m.toLowerCase())) || found.characters[0];
    S.model = pref.id;
    await loadRig();
  }
  renderModels();
  window.studio = { S, studio, get rig() { return rig; }, found };   // console / test hook
})();
