// Deepseam — entry point. Owns the renderer, the single requestAnimationFrame
// loop, game modes, and the glue between systems. Gameplay rules live in the
// modules; story rules live in src/data/.

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

import { Input } from './input.js';
import { TouchControls, IS_TOUCH } from './input/touch.js';
import { iconFor } from './icons.js';
import { CharacterPreview } from './ui/CharacterPreview.js';
import { PhysicsWorld } from './physics.js';
import { World, PLAYER_SPAWN, FIREPIT_POS, LEDGE_HEIGHT } from './world.js';
import { Player } from './player.js';
import { HandTorch } from './torch.js';
import { PropManager, COOKED_MEAT_HEAL, COOK_TIME } from './props.js';
import { NPCManager } from './npc.js';
import { AmbientFX } from './fx.js';
import { LivingWorld } from './livingWorld.js';
import { buildDeeps } from './deeps/index.js';
import { initLevels } from './blender/levelLoader.js';
import { TradeWindow } from './economy/tradeUI.js';
import { PerfOverlay } from './ui/perfOverlay.js';
import { RoomCulling } from './rooms/roomCulling.js';
import { AudioEngine } from './audio/engine.js';
import { Interaction } from './interaction.js';
import { HUD, currentObjective } from './hud.js';
import { DialogueRunner } from './dialogueRunner.js';
import { Cutscene, OPENING } from './cutscene.js';
import { PhysicsDebug } from './debug.js';
import { shaderUniforms, GradeShader, buildCaveReflection } from './shaders.js';
import { registerLight, getLightLevelAt, visibilityLabel, initLightPool, updateLightPool } from './lighting.js';
import { settings, loadSettings, bindSettingsUI, applyCssSettings } from './settings.js';
import { quest, resolveEnding, ITEMS, SKILL_NAMES, XP_RULES } from './data/questState.js';
import { NOTES } from './data/notes.js';
import { KNOWLEDGE } from './data/lore.js';
import { RECIPES } from './data/recipes.js';
import { G } from './game.js';
import { RoomManager } from './rooms/rooms.js';
import { buildTunnelExtras } from './rooms/tunnelExtras.js';
import { buildFoundry } from './rooms/foundry.js';
import { buildGuardPost } from './rooms/guardPost.js';
import { SpellSystem } from './spells/spells.js';
import { Skitterers } from './enemies/skitterers.js';
import { EndingSequence } from './ending.js';
import { Melee } from './combat/melee.js';
import { inventory } from './inventory.js';
import { placeLoot } from './rooms/loot.js';
import { spawnBurrowers } from './ai/burrower.js';
import { ITEMS as ITEM_DEFS } from './data/items.js';
import { initProgression, applyDerived, rest as restAndRecover } from './progression.js';
import { Menu } from './ui/menu.js';
import { ask as askTopic, learnFrom } from './dialogueTopics.js';
import { TOPICS } from './data/topics.js';
import { Awakening } from './awaken.js';
import { OpeningScore } from './audio/score.js';
import { TraversalController } from './TraversalController.js';
import { SaveManager } from './save.js';
import { CaveGenerator } from './CaveGenerator.js';
import { wallMeshes } from './WallSnapper.js';
import { MAT } from './world.js';
import { Viewmodel } from './viewmodel/viewmodel.js';
import { ItemInspector } from './ItemInspector.js';
import { VoiceActing } from './audio/voice.js';
import { buildModel } from './models.js';

// ---------------------------------------------------------------------------
// Renderer, scene, post-processing
const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x030202);
scene.fog = new THREE.FogExp2(0x060403, 0.06);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.03, 600);
scene.add(camera); // the torch view-model is parented to the camera

// Soft bloom so flames, embers and glowcaps glow; then tone map; then the grade.
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.42, 0.55, 0.82);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());
const grade = new ShaderPass(GradeShader);
composer.addPass(grade);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});

// ---------------------------------------------------------------------------
// Systems
initLightPool(scene); // fixed set of real lights shared by all minor emitters
const input = new Input(canvas);
const touch = new TouchControls(input);
const physics = new PhysicsWorld();
const world = new World(scene, physics);
world.water.material.envMap = buildCaveReflection(renderer);
world.water.material.envMapIntensity = 1.0;
const player = new Player(camera);
const torch = new HandTorch(camera);
registerLight(torch.light, 2.5);
const props = new PropManager(scene, physics);
const npcs = new NPCManager(scene, physics);
const fx = new AmbientFX(scene, FIREPIT_POS);
const audio = new AudioEngine();
const hud = new HUD();
const dialogue = new DialogueRunner();
const interaction = new Interaction(camera, [world.group, props.group, npcs.group]);
const debugView = new PhysicsDebug(scene, physics, player);
const perf = new PerfOverlay(renderer);
let debugLevel = 0; // F3 cycles: 0 off, 1 stats, 2 stats + colliders
const cutscene = new Cutscene(camera, hud, OPENING);

const DRIP_POINTS = [{ x: 8.55, y: 0.1, z: 7.25 }, { x: -7, y: 0.1, z: 8.1 }, { x: 2.4, y: 0.1, z: 8.4 }, { x: -2.6, y: 0.1, z: 7.0 }, { x: -6, y: 0.2, z: -6 }];
const PUMP_POS = { x: 9.0, y: 1.0, z: 7.6 };

physics.extraSolids.push(player.box);
player.spawn(PLAYER_SPAWN);

// ---------------------------------------------------------------------------
// Shared context for room / spell / enemy modules (see game.js).
Object.assign(G, { scene, camera, renderer, physics, world, player, torch, props, npcs, hud, audio, input, quest, fx, interaction, touch });
G.toast = (text, kind = '', ms) => hud.toast(text, kind, ms);
G.mode = () => mode;
G.setTorch = (lit) => setTorch(lit);
G.die = (source) => die(source);
G.openDialogue = (id) => openDialogue(id);
G.lightLevel = () => lightLevel;
G.setMode = (m) => setMode(m);
G.readNote = (id) => openNote(id);
initProgression();
applyDerived();
const melee = new Melee(); // before rooms/enemies: they register hurtboxes with it
const viewmodel = new Viewmodel(camera); // hands: torch in the left, sword/runes in the right
G.viewmodel = viewmodel;
const traversal = new TraversalController(player, viewmodel);
G.traversal = traversal;
player.onSlide = () => { audio.footstep({ soft: false }); audio.swing(0.6, 0.1); };
viewmodel.hidden = true; // no hands on the title screen
const inspector = new ItemInspector(renderer);
G.inspector = inspector;
G.inspectItem = (id, mesh) => inspectItem(id, mesh);
const voice = new VoiceActing(audio);
G.voice = voice;
const saves = new SaveManager();
G.saves = saves;
const menu = new Menu();
G.menu = menu;
G.charPreview = new CharacterPreview(); // the 3D you: character creator mirror + Pack paper doll
G.iconFor = iconFor;
G.closeMenu = () => closeMenu();
const rooms = new RoomManager();
G.rooms = rooms;
rooms.addShadowLight('flooded_tunnel', world.fireLight);
rooms.onEnter = (room) => {
  const hint = {
    shaft: 'A ladder ahead. Walk into it and hold W to climb, S to descend.',
    duct: 'Low iron duct. Hold Shift to crawl; climb ladders crouched.',
    guard_post: null,
  }[room.id];
  if (hint && !hintsShown.has(room.id)) { hintsShown.add(room.id); setTimeout(() => hud.toast(hint, '', 5000), 600); }
};
const spells = new SpellSystem();
G.spells = spells;
buildTunnelExtras();
buildFoundry();
buildGuardPost();

// The Deeps: the vast streamed underground beyond Bram's cave (deeps/).
const deeps = buildDeeps(scene, physics);
rooms.addShadowLight('flooded_tunnel', world.fireLight); // refresh its shadows only while you're in the cave
let shadowTick = 0;
let legacyHidden = false, propCullT = 0;

// --- Stuck safety net: remember the last safe footing; if you drop well below it and can't make
// headway for a while (moving or jumping, getting nowhere), haul you back up. Esc menu has a button.
const lastSafe = new THREE.Vector3(PLAYER_SPAWN.x, PLAYER_SPAWN.y, PLAYER_SPAWN.z);
const stuckAnchor = new THREE.Vector3();
let safeT = 0, stuckT = 0, lastSafeYaw = 0;
function getUnstuck(auto = false) {
  player.spawn({ x: lastSafe.x, y: lastSafe.y + 0.05, z: lastSafe.z, yaw: lastSafeYaw });
  player.vel.x = player.vel.y = player.vel.z = 0;
  stuckT = 0;
  hud.toast(auto ? 'You find a handhold and haul yourself back up.' : 'You climb back to where you last stood firm.', 'item', 2600);
}
G.getUnstuck = getUnstuck;
function updateSafety(dt) {
  if (mode !== 'play' || player.hp <= 0) return;
  const f = player.feet;
  safeT -= dt;
  if (safeT <= 0 && player.grounded && !player.climbing && !player.wading) {
    safeT = 0.5;
    // Level with (or above) the last safe footing, or walked well away from where you dropped:
    // either way this ground is fine.
    if (f.y >= lastSafe.y - 0.6 || Math.hypot(f.x - stuckAnchor.x, f.z - stuckAnchor.z) > 6) {
      lastSafe.copy(f); lastSafeYaw = player.yaw; stuckAnchor.copy(f); stuckT = 0;
    }
  }
  const trying = input.down('KeyW') || input.down('KeyA') || input.down('KeyS') || input.down('KeyD') || input.down('Space');
  if (f.y < lastSafe.y - 1.5 && trying) {
    stuckT += dt;
    if (stuckT > 7) getUnstuck(true);
  }
}
const roomCulling = new RoomCulling([world.group]);
G.deeps = deeps;

// The living world: moths at the lights, rats on the floors, the mine settling, barks.
// Rat homes sit on open floor in each room (they range ~3 m and bolt for cracks in the rock).
const living = new LivingWorld({
  firePos: FIREPIT_POS,
  ratHomes: [
    new THREE.Vector3(-8, 0, -4), new THREE.Vector3(8, 0, -4),
    new THREE.Vector3(-12, 9, -29), new THREE.Vector3(1.5, 9, -40),
    new THREE.Vector3(6, 18, -67),
  ],
});
G.living = living;
npcs.onRoutine = (n) => {
  if (n.id === 'bram') {
    fx.burst();
    for (let i = 0; i < 3; i++) audio.crackle(FIREPIT_POS);
  } else {
    _routinePos.copy(n.root.position);
    audio.stoneClank(_routinePos);
  }
};
const skitterers = new Skitterers();
G.enemies = skitterers;
const ending = new EndingSequence();
G.ending = ending;
G.inventory = inventory;
placeLoot();
// Natural-cavern detail: stalactites in the Flooded Tunnel roof and glowcap clusters, each
// probed onto the real (sculpted) rock so nothing floats. Kept clear of the fire, Bram,
// the culvert and the ladder shaft.
new CaveGenerator(scene, MAT.rockDark).populateCaveDetails(world.group, {
  area: [-10, -9, 10, 9], seed: 11, stalactites: 22, mushrooms: 5, surfaces: wallMeshes(world.group), probeY: 4.5,
  avoid: [[FIREPIT_POS.x, FIREPIT_POS.z, 2.4], [4.4, 2.7, 1.4], [-7, 7.6, 1.8], [-6.5, -9, 2]],
});
// Friendly NPCs: a swing stops short of them; they object and think less of you.
for (const [id, x, z, y, h] of [['bram', 4.4, 2.7, 0, 1.3]]) {
  melee.addTarget({
    friendly: true, alive: () => true, aware: () => true, name: 'Bram',
    box: (out) => { out.min.x = x - 0.5; out.max.x = x + 0.5; out.min.y = y; out.max.y = y + h; out.min.z = z - 0.5; out.max.z = z + 0.5; },
    onHit: () => { hud.toast('Bram: "Oi! Put that thing away before you take my good leg too!"', 'warn', 2600); G.voice && G.voice.say('bram', 'Oi! Put that thing away before you take my good leg too!', { lip: npcs.lipFor('bram') }); quest.state.disposition[id] = Math.max(0, quest.state.disposition[id] - 10); },
  });
}
if (G.maren) {
  melee.addTarget({
    friendly: true, alive: () => !quest.flag('marenCampBurned'), aware: () => true, name: 'Maren',
    box: (out) => { const p = G.maren.root.position; out.min.x = p.x - 0.4; out.max.x = p.x + 0.4; out.min.y = p.y; out.max.y = p.y + 1.8; out.min.z = p.z - 0.4; out.max.z = p.z + 0.4; },
    onHit: () => { hud.toast('Maren: "Touch me with that and you\'ll be drinking vitriol."', 'warn', 2600); G.voice && G.voice.say('maren', "Touch me with that and you'll be drinking vitriol.", { lip: npcs.lipFor('maren') }); quest.state.disposition.maren = Math.max(0, quest.state.disposition.maren - 15); },
  });
}
// Two Slag Burrowers in the Foundry's warm slag (one by the hearth runnel, one by the vats).
spawnBurrowers([[-12.2, -29.5, 9], [-3.2, -39.2, 9]]);
initLevels(); // levels authored in Blender (public/levels/, docs/BLENDER.md)
// Heal-over-time (bandages): a small list of active effects.
const regenEffects = [];
G.healOverTime = (amount, seconds) => regenEffects.push({ rate: amount / seconds, left: seconds });

// --- Session 1 content ----------------------------------------------------------
// Crates: four around the cavern. Stack two against the ledge and mantle up.
props.spawnCrate(-2.0, 0, -2.6);
props.spawnCrate(-5.6, 0, 3.0);
props.spawnCrate(5.2, 0, -3.2);
props.spawnCrate(0.6, 0, 5.4);
// Raw meat: two on the supply stone, one on the ledge as a reward for climbing.
props.spawnMeat(6.5, 0.5, 4.4);
props.spawnMeat(7.0, 0.5, 4.8);
props.spawnMeat(-1.2, LEDGE_HEIGHT, -7.4);
// Bram sits on a log on the far side of the firepit, facing the flames.
const BRAM_POS = { x: 4.4, z: 2.7 };
npcs.spawnBram(BRAM_POS.x, BRAM_POS.z, Math.atan2(FIREPIT_POS.x - BRAM_POS.x, FIREPIT_POS.z - BRAM_POS.z));

let sackMeatLeft = 3; // the supply sacks can be searched for a few more pieces

// ---------------------------------------------------------------------------
// Settings
loadSettings();
/** Graphics preset: low (1x pixels, no shadows, no bloom) / medium (1.5x) / high (2x). */
let appliedQuality = null;
function applyQuality(q) {
  if (q === appliedQuality) return;
  appliedQuality = q;
  const dpr = window.devicePixelRatio || 1;
  const ratio = q === 'low' ? 1 : q === 'medium' ? Math.min(dpr, 1.5) : Math.min(dpr, 2);
  renderer.setPixelRatio(ratio);
  composer.setPixelRatio(ratio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  bloomPass.enabled = q !== 'low';
  const shadows = q !== 'low';
  if (renderer.shadowMap.enabled !== shadows) {
    renderer.shadowMap.enabled = shadows;
    // Shadow-map use is baked into compiled programs: recompile once.
    scene.traverse((o) => { const m = o.material; if (!m) return; if (Array.isArray(m)) m.forEach((x) => (x.needsUpdate = true)); else m.needsUpdate = true; });
  }
}

bindSettingsUI((s) => {
  applyQuality(s.quality);
  touch.lookSpeed = s.touchLook;
  player.sensitivity = s.sensitivity;
  player.viewBob = s.viewBob;
  camera.fov = s.fov;
  camera.updateProjectionMatrix();
  audio.setVolume(s.volume);
  applyCssSettings(s);
});

// ---------------------------------------------------------------------------
// Game modes:
//   title -> cutscene -> play <-> (dialogue | note | journal | paused) ; dead ; ending
// The world simulates in play, dialogue and cutscene. Journal, notes and pause
// freeze it (the scene stays visible behind a translucent frame).
let mode = 'title';
const SIMULATING = new Set(['play', 'dialogue', 'cutscene', 'title', 'waking', 'register']);
let fireHurtCooldown = 0;
let hurtSoundCooldown = 0;
let throwCharge = 0;
let lightLevel = 0;
let holdTarget = null, holdT = 0, holdLatch = false;
let titleT = 0;
// Title camera anchors (world space): the hovered menu item chooses where the camera drifts.
const TITLE_ANCHORS = {
  fire: { orbit: true },
  culvert: { pos: [-3.6, 1.5, 4.6], look: [-7, 0.5, 8.2] },
  bram: { pos: [6.4, 1.35, 4.9], look: [4.4, 1.0, 2.7] },
  shaft: { pos: [-1.5, 1.7, -3.5], look: [-6.4, 4.6, -20.5] },
};
let titleAnchor = 'fire';
const _tPos = new THREE.Vector3(), _tLook = new THREE.Vector3(), _tLookCur = new THREE.Vector3(2, 0.7, 1);
const hintsShown = new Set();

function setMode(m) {
  mode = m;
  document.body.dataset.mode = m; // CSS hides the HUD cluster under modal surfaces
  hud.setPaused(m === 'paused');
}

function startGame() {
  if (mode !== 'title') return;
  audio.init();
  input.lock();
  hud.hideTitle();
  G.score = G.score || new OpeningScore(audio);
  globalThis.__deepseamScore = G.score;
  voice.loadRecordings();
  G.score.start();
  torch.setLit(false);
  torch.root.visible = false;
  viewmodel.hidden = true;
  setMode('cutscene');
  cutscene.start();
}

const awakening = new Awakening();
G.applyDerived = applyDerived;
cutscene.onFinish = () => {
  // From the establishing shots into your own eyes: wake, remember, sign the tally card.
  torch.root.visible = false;
  player.spawn(PLAYER_SPAWN);
  setMode('waking');
  awakening.start();
};
awakening.onFinish = () => {
  torch.root.visible = true;
  hud.show();
  player.updateCamera();
  setMode(input.locked ? 'play' : 'paused');
  hud.toast('Bram\'s voice came from beyond the culvert. Follow the firelight.', '', 4500);
};

document.getElementById('start-btn').addEventListener('click', (e) => { e.stopPropagation(); audio.init(); audio.uiSelect(); startGame(); });
document.getElementById('resume-btn').addEventListener('click', (e) => {
  e.stopPropagation();
  if (mode === 'title') { hud.setPaused(false); return; } // settings opened from the title
  audio.init(); input.lock();
});
// --- Save / load ------------------------------------------------------------------------------
function quickLoad(slot = 'quick') {
  if (!saves.info(slot)) { hud.toast('No quick-save yet. Press F5 to make one.', 'warn', 2000); return false; }
  if (mode === 'menu') closeMenu();
  closeDialogue();
  if (!saves.load(slot)) return false;
  if (mode !== 'play') setMode(input.locked ? 'play' : 'paused');
  return true;
}
/** Title "Continue": straight into your latest save (no opening). */
function continueGame() {
  const latest = saves.latest();
  if (!latest || mode !== 'title') return;
  audio.init();
  input.lock();
  hud.hideTitle();
  hud.show();
  torch.root.visible = true;
  viewmodel.hidden = false;
  setMode('play');
  saves.load(latest.slot);
  player.updateCamera();
  setTimeout(() => { if (mode === 'play' && !input.locked) setMode('paused'); }, 1200); // slow devices confirm the lock late: don't flash the pause screen
}
{
  const cont = document.getElementById('continue-btn');
  const latest = saves.latest();
  if (latest) {
    cont.disabled = false;
    cont.removeAttribute('title');
    const when = new Date(latest.info.savedAt);
    cont.innerHTML = `Continue<small>${latest.info.name || 'You'} · ${latest.info.room || 'the Deeps'} · ${when.toLocaleDateString()} ${when.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small>`;
  }
  cont.addEventListener('click', (e) => { e.stopPropagation(); audio.init(); audio.uiSelect(); continueGame(); });
}
document.getElementById('save-btn').addEventListener('click', (e) => { e.stopPropagation(); audio.uiClick(); saves.save('quick'); });
document.getElementById('unstuck-btn').addEventListener('click', (e) => { e.stopPropagation(); audio.uiClick(); getUnstuck(false); audio.init(); input.lock(); });
document.getElementById('load-btn').addEventListener('click', (e) => { e.stopPropagation(); audio.uiClick(); if (quickLoad()) { audio.init(); input.lock(); } });
document.getElementById('title-settings').addEventListener('click', (e) => { e.stopPropagation(); audio.init(); audio.uiSelect(); hud.setPaused(true); });
document.getElementById('title-controls-card').addEventListener('click', (e) => { e.stopPropagation(); e.currentTarget.classList.add('hidden'); });
document.getElementById('title-controls').addEventListener('click', (e) => {
  e.stopPropagation(); audio.init(); audio.uiTab();
  document.getElementById('title-controls-card').classList.toggle('hidden');
});
for (const b of document.querySelectorAll('.nav-btn')) {
  b.addEventListener('pointerenter', () => { if (b.disabled) return; titleAnchor = b.dataset.anchor || 'fire'; audio.uiHover(); });
  b.addEventListener('focus', () => { titleAnchor = b.dataset.anchor || 'fire'; });
}
document.querySelector('.title-nav').addEventListener('pointerleave', () => { titleAnchor = 'fire'; });
// A subtle 3D tilt of the title panel following the cursor.
const titleWrap = document.querySelector('#title .title-wrap');
window.addEventListener('pointermove', (e) => {
  if (mode !== 'title') return;
  const nx = (e.clientX / window.innerWidth - 0.5) * 2, ny = (e.clientY / window.innerHeight - 0.5) * 2;
  titleWrap.style.transform = `perspective(900px) rotateY(${(nx * 4).toFixed(2)}deg) rotateX(${(-ny * 3).toFixed(2)}deg)`;
});
document.querySelector('#pause .panel').addEventListener('click', (e) => e.stopPropagation());
document.addEventListener('click', () => {
  audio.init();
  // Paused, or playing with the pointer released (lock lost or refused): a click takes it back.
  if (mode === 'paused' || (mode === 'play' && !input.locked)) input.lock();
});
window.addEventListener('keydown', () => audio.init(), { once: true });

input.onLockChange = (locked, self) => {
  if (!locked && self && mode === 'play') {
    // The game released the pointer for a window that has already closed again: take it back.
    input.lock();
    setTimeout(() => { if (mode === 'play' && !input.locked) setMode('paused'); }, 1200); // slow devices confirm the lock late: don't flash the pause screen
    return;
  }
  if (locked) {
    if (mode === 'paused') setMode('play');
    if (mode === 'waking' || mode === 'register') return;
    if (mode === 'journal') closeJournal();
    if (mode === 'menu') closeMenu();
    if (mode === 'trade') closeTrade();
    return;
  }
  // Pointer released. The journal releases it on purpose (so notes are clickable).
  if (mode === 'journal' || mode === 'dialogue' || mode === 'inspect' || mode === 'menu' || mode === 'trade' || mode === 'waking' || mode === 'register' || mode === 'title' || mode === 'cutscene' || mode === 'ending' || mode === 'dead') return;
  closeDialogue();
  closeNote();
  setMode('paused');
};

// Pause the simulation while the tab is hidden, so nothing explodes on return.
document.addEventListener('visibilitychange', () => { clock.getDelta(); acc = 0; });

// ---------------------------------------------------------------------------
// Quest events -> HUD / audio / world reactions
quest.on((type, p) => {
  if (type === 'item') {
    if (p.delta > 0) audio.pickup();
    const name = (ITEMS[p.id] || { name: p.id }).name;
    if (p.delta > 0) hud.toast(`Received: ${name}`, 'item');
    else if (p.id !== 'cooked_meat') hud.toast(`Lost: ${name}`, 'warn');
    hud.renderPack(quest);
  } else if (type === 'skillUp') {
    audio.skillUp();
    hud.toast(`Your ${SKILL_NAMES[p.name]} skill increased to ${p.level}`, 'skill');
  } else if (type === 'flag') {
    logNewKnowledge();
  } else if (type === 'event') {
    handleQuestEvent(p.name);
  }
});

function logNewKnowledge() {
  let any = false;
  for (const k of KNOWLEDGE) if (quest.check(k.when) && quest.logEntry(k.id)) any = true;
  if (any && mode !== 'title') hud.toast('Journal updated  ·  Tab', 'skill', 2600);
}

function handleQuestEvent(name) {
  switch (name) {
    case 'torchOff':
      if (torch.lit) audio.torchOff();
      setTorch(false);
      break;
    // Later sessions hook their world reactions here (Garrick flees, turns hostile...).
    default:
      console.info(`[deepseam] quest event: ${name}`);
  }
}

function setTorch(lit) {
  torch.setLit(lit);
  quest.state.torchLit = lit;
  hud.setTorch(lit);
}

// ---------------------------------------------------------------------------
// Dialogue, notes, journal
function showView(view) {
  view.disposition = quest.state.disposition[view.npcId] ?? 50;
  for (const l of view.lines) if (l.who === 'npc') learnFrom(l.text);
  hud.showDialogue(view);
}

/** Back to play with the mouse captured (if the browser refuses the lock, the pause screen shows). */
function relockToPlay() {
  setMode('play');
  if (!input.locked) {
    input.lock();
    setTimeout(() => { if (mode === 'play' && !input.locked) setMode('paused'); }, 1200); // slow devices confirm the lock late: don't flash the pause screen
  }
}

/** Close every modal surface (one at a time is the rule): used before opening another, and on death. */
function closeSurfaces(except = null) {
  const keep = new Set([].concat(except || []));
  except = { has: (k) => keep.has(k) };
  if (!except.has('note')) { hud.hideNote(); }
  if (!except.has('journal')) hud.hideJournal();
  if (!except.has('menu') && menu.open) menu.hide();
  if (!except.has('trade') && tradeWin.isOpen) tradeWin.close();
  if (!except.has('inspect') && inspector.active) { const cb = inspector.onClose; inspector.onClose = null; inspector.close(); inspector.onClose = cb; }
  if (!except.has('dialogue') && dialogue.view) { voice.stop(); dialogue.end(); hud.hideDialogue(); npcs.talkingTo = null; }
}

function openDialogue(npcId) {
  closeSurfaces('dialogue');
  const view = dialogue.start(npcId);
  if (!view) return;
  showView(view);
  speakView(view);
  hud.setPrompt(null);
  audio.dialogueOpen();
  npcs.talkingTo = npcId;
  living.hush();
  hud.setSubtitle(null);
  setMode('dialogue');
  input.unlock(); // free cursor: topics and answers are clickable
}

/** Ask the current speaker about a keyword topic. */
function askAbout(topicId) {
  const view = dialogue.view;
  if (!view || !TOPICS[topicId]) return;
  audio.uiTab && audio.uiTab();
  const text = askTopic(view.npcId, topicId);
  view.lines = [{ who: 'topic', text: TOPICS[topicId].title }, { who: 'npc', text }];
  showView(view);
  const lip = view.npcId === 'garrick' ? (G.garrick && G.garrick.lip) : npcs.lipFor(view.npcId);
  voice.say(view.npcId, text, { lip });
}
hud.onTopic = (id) => askAbout(id);
hud.onChoice = (i) => { if (mode === 'dialogue') chooseDialogue(i); };

function chooseDialogue(i) {
  audio.choice();
  const view = dialogue.choose(i);
  if (view) { showView(view); speakView(view); }
  else closeDialogue();
}

/** Voice the NPC's lines of a dialogue view (subtitles are the dialogue window itself). */
function speakView(view) {
  const lines = view.lines.filter((l) => l.who === 'npc').map((l) => l.text);
  const lip = view.npcId === 'garrick' ? (G.garrick && G.garrick.lip) : npcs.lipFor(view.npcId);
  if (lines.length) voice.speakLines(view.npcId, lines, { lip });
}

function closeDialogue() {
  voice.stop();
  dialogue.end();
  hud.hideDialogue();
  npcs.talkingTo = null;
  if (mode === 'dialogue') {
    setMode('play');
    if (!input.locked) {
      input.lock();
      setTimeout(() => { if (mode === 'play' && !input.locked) setMode('paused'); }, 1200); // slow devices confirm the lock late: don't flash the pause screen
    }
  }
}

let noteReturnMode = 'play';
G.openNote = (id) => openNote(id);
function openNote(id) {
  const note = NOTES[id];
  if (!note) return;
  noteReturnMode = mode === 'journal' ? 'journal' : mode === 'menu' ? 'menu' : mode === 'dialogue' && dialogue.view ? 'dialogue' : 'play';
  if (mode === 'journal') hud.hideJournal();
  if (mode === 'menu') menu.hide();
  if (noteReturnMode === 'dialogue') hud.hideDialogue();             // the conversation waits under the note
  closeSurfaces(['note', 'dialogue', 'journal', 'menu']);
  hud.showNote(note);
  hud.setPrompt(null);
  audio.noteOpen();
  setMode('note');
  if (quest.markNoteRead(id)) {
    quest.apply(note.onRead);
    if (note.hint) setTimeout(() => hud.toast(note.hint, 'skill', 6000), 300);
  }
}

function closeNote() {
  hud.hideNote();
  if (mode !== 'note') return;
  if (noteReturnMode === 'journal') { hud.showJournal(quest); setMode('journal'); }
  else if (noteReturnMode === 'menu') { menu.show('journal'); setMode('menu'); }
  else if (noteReturnMode === 'dialogue' && dialogue.view) { showView(dialogue.view); setMode('dialogue'); }
  else relockToPlay();
}

function openJournal() {
  closeSurfaces('journal');
  hud.showJournal(quest);
  hud.setPrompt(null);
  audio.noteOpen();
  setMode('journal');
  input.unlock(); // free the cursor so notes can be clicked
}

function closeJournal() {
  hud.hideJournal();
  if (mode === 'journal') setMode('play');
  if (!input.locked) {
    input.lock();
    // Some keys (Esc) don't count as a user gesture, so the lock can be refused:
    // fall back to the pause screen, where a click resumes.
    setTimeout(() => { if (mode === 'play' && !input.locked) setMode('paused'); }, 1200); // slow devices confirm the lock late: don't flash the pause screen
  }
}
hud.onNoteClick = (id) => openNote(id);

// --- The windowed menu (Character / Inventory / Map / Runes / Journal) -------------------------
function openMenu(focus = 'inventory') {
  closeSurfaces('menu');
  if (props.held) props.drop();
  menu.show(focus);
  hud.setPrompt(null);
  setMode('menu');
  input.unlock(); // free the cursor for the windows
}
function closeMenu() {
  menu.hide();
  if (mode !== 'menu') return;
  setMode('play');
  if (!input.locked) {
    input.lock();
    setTimeout(() => { if (mode === 'play' && !input.locked) setMode('paused'); }, 1200); // slow devices confirm the lock late: don't flash the pause screen
  }
}
// --- Trading (economy/tradeUI.js): merchants in Duskhold -----------------------------------
const tradeWin = new TradeWindow();
tradeWin.onClose = () => closeTrade();
G.openTrade = (merchantId) => {
  closeSurfaces('trade');
  if (props.held) props.drop();
  tradeWin.open(merchantId);
  hud.setPrompt(null);
  setMode('trade');
  input.unlock();
};
function closeTrade() {
  tradeWin.close();
  if (mode !== 'trade') return;
  setMode('play');
  if (!input.locked) {
    input.lock();
    setTimeout(() => { if (mode === 'play' && !input.locked) setMode('paused'); }, 1200); // slow devices confirm the lock late: don't flash the pause screen
  }
}

let menuDirty = false;
quest.on(() => { if (menu.open && !menuDirty) { menuDirty = true; requestAnimationFrame(() => { menuDirty = false; menu.render(); }); } });

/** Rest on a bedroll: heal, recover, let the clocks run on, and level up if earned. */
G.rest = () => {
  const threat = skitterers.threatNear(10) || (G.garrick && ['hostile', 'confront'].includes(G.garrick.state)) ||
    (G.burrowers || []).some((b) => b.state !== 'buried' && b.state !== 'dead' && Math.hypot(b.pos.x - player.feet.x, b.pos.z - player.feet.z) < 14);
  if (threat) { hud.toast(skitterers.threatNear(10) && torch.lit ? 'Skitterers are coming for your light. Douse the torch (F) or drive them off first.' : 'You cannot rest with something hunting you.', 'warn', 2600); return; }
  hud.setFade(1);
  setTimeout(() => hud.setFade(0), 900);
  regenEffects.length = 0;
  if (restAndRecover()) setTimeout(() => { openMenu('character'); menu.showLevelUp(); }, 950);
};

// --- Item inspection ([F] on a world item, right-click in the inventory) ---------------------
let inspectReturn = 'play';
function inspectItem(id, mesh = null) {
  const def = ITEM_DEFS[id];
  if (!def) return;
  inspectReturn = mode === 'menu' ? 'menu' : 'play';
  if (inspectReturn === 'menu' && G.menu) G.menu.hide();
  closeSurfaces('inspect');
  const clue = def.clue;
  inspector.open(mesh || buildModel(def.model), {
    name: def.name, kind: def.kind, description: def.desc,
    hiddenClue: clue ? clue.text : null, clueFound: clue ? quest.flag(clue.flag) : false,
  }, () => {
    quest.setFlag(clue.flag, true);
    audio.skillUp();
    hud.toast('You found something. Journal updated.', 'skill', 2600);
  });
  hud.setPrompt(null);
  audio.uiOpen();
  setMode('inspect');
  input.unlock();
}
inspector.onClose = () => {
  if (mode !== 'inspect') return;
  if (inspectReturn === 'menu' && G.menu) { G.menu.show(); setMode('menu'); return; }
  setMode('play');
  if (!input.locked) {
    input.lock();
    setTimeout(() => { if (mode === 'play' && !input.locked) setMode('paused'); }, 1200); // slow devices confirm the lock late: don't flash the pause screen
  }
};

// ---------------------------------------------------------------------------
// Interaction
function promptFor(target) {
  if (props.held) {
    const what = props.held.type === 'crate' ? 'crate' : props.held.cooked ? 'cooked meat' : 'raw meat';
    const sub = throwCharge > 0 ? `Throw power ${'▮'.repeat(Math.ceil(throwCharge * 5))}${'▯'.repeat(5 - Math.ceil(throwCharge * 5))}` : 'Hold left mouse to throw harder';
    return { text: `[E] Drop ${what}   [LMB] Throw`, sub };
  }
  if (!target) return null;
  switch (target.kind) {
    case 'prop': {
      const p = target.prop;
      if (p.type === 'item') {
        const d = ITEM_DEFS[p.itemId];
        const stat = d.weapon ? `${d.weapon.type === 'blade' ? 'Blade' : 'Blunt'} ${d.weapon.dmg[0]}-${d.weapon.dmg[1]} · reach ${d.weapon.reach} m` : d.armor ? `Armor ${d.armor}` : d.use ? d.desc : '';
        return { text: `[E] Take ${d.name}   [Q] Carry   [F] Examine`, sub: `${stat}${stat ? ' · ' : ''}${d.weight} kg` };
      }
      if (p.type === 'crate') return { text: '[E] Grab crate', sub: player.crouched ? 'Crouch-walk into it to push' : '' };
      if (p.cooked) return { text: '[E] Eat cooked meat   [Q] Pocket it', sub: `Restores ${COOKED_MEAT_HEAL} HP` };
      if (props.isNearFire(p)) return { text: '[E] Grab raw meat', sub: `Cooking... ${Math.round((p.cook / COOK_TIME) * 100)}%` };
      return { text: '[E] Grab raw meat', sub: p.cook > 0 ? 'Half-cooked. Put it back by the fire.' : 'Drop it beside the firepit to cook it' };
    }
    case 'note': return { text: `[E] Read ${NOTES[target.id].title}` };
    case 'npc': {
      const name = { bram: 'Bram', maren: 'Maren', garrick: 'Captain Garrick' }[target.id] || target.id;
      const sub = target.id === 'bram' && quest.state.torchLit && !quest.flag('bramFed') ? 'He is glaring at your torch.' : '';
      return { text: `[E] Talk to ${name}`, sub };
    }
    case 'sack': return { text: '[E] Search supply sack', sub: sackMeatLeft > 0 ? '' : 'Empty' };
    case 'inspect': return { text: `[E] ${target.label}` };
    case 'use': return target.prompt ? target.prompt() : null;
    default: return null;
  }
}

/** Hold time (s) for a usable target; 0 = tap. */
function holdTimeOf(target) {
  if (!target || target.kind !== 'use' || !target.hold) return 0;
  return typeof target.hold === 'function' ? target.hold() : target.hold;
}

function interact(target) {
  if (props.held) { props.drop(); return; }
  if (!target) return;
  viewmodel.interact();
  switch (target.kind) {
    case 'prop': {
      const p = target.prop;
      if (p.type === 'meat' && p.cooked) {
        if (player.hp >= player.maxHp) { hud.toast("You're not hungry. Maybe someone else is.", ''); return; }
        player.heal(COOKED_MEAT_HEAL);
        props.remove(p);
        audio.eat();
        hud.toast(`You eat the cooked meat. +${COOKED_MEAT_HEAL} HP`, 'item');
        return;
      }
      if (p.type === 'item') { inventory.run(inventory.pickup(p)); hud.renderPack(quest); return; }
      if (melee.drawn) melee.toggleDrawn();
      const reason = props.grab(p, player);
      if (reason) hud.toast(reason, 'warn', 1800);
      else audio.grab();
      return;
    }
    case 'note': openNote(target.id); return;
    case 'npc': openDialogue(target.id); return;
    case 'sack':
      if (sackMeatLeft > 0) {
        sackMeatLeft--;
        props.spawnMeat(6.4 + Math.random() * 0.8, 0.55, 4.3 + Math.random() * 0.6);
        audio.grab();
        hud.toast('You find a strip of raw cave meat and set it on the stone.', 'item');
      } else hud.toast('The sack is empty except for damp grit.', '');
      return;
    case 'inspect': hud.toast(target.text, '', 6000); return;
    case 'use': if (target.use) target.use(); return;
  }
}

function pocket(target) {
  if (props.held || !target || target.kind !== 'prop') return;
  const p = target.prop;
  if (p.type === 'item') { if (melee.drawn) melee.toggleDrawn(); const r = props.grab(p, player); if (r) hud.toast(r, 'warn', 1600); else audio.grab(); return; }
  if (p.type === 'meat' && p.cooked) {
    props.remove(p);
    quest.giveItem('cooked_meat');
  }
}

function eatPocketed() {
  if (!quest.hasItem('cooked_meat')) return;
  if (player.hp >= player.maxHp) { hud.toast("You're not hungry.", ''); return; }
  quest.takeItem('cooked_meat');
  player.heal(COOKED_MEAT_HEAL);
  audio.eat();
  hud.toast(`You eat the cooked meat. +${COOKED_MEAT_HEAL} HP`, 'item');
}

// ---------------------------------------------------------------------------
// Damage, death and respawn
player.onDamage = (amount, source) => {
  hud.flashDamage();
  if (hurtSoundCooldown <= 0) { audio.hurt(); if (amount >= 8) voice.playGrunt('human_hit'); hurtSoundCooldown = 0.6; }
  if (player.hp <= 0) die(source);
};
player.onLand = (speed) => { audio.land(speed); traversal.land(speed); };
physics.onImpact = (body, speed) => { audio.impact(body.kind, speed, body.pos); for (const h of G.impactHooks) h(body, speed); };
props.onCooked = () => {
  hud.toast(RECIPES.find((r) => r.id === 'cook_meat').message, 'item');
  audio.cooked();
};

function die(source) {
  if (mode === 'dead') return;
  props.drop();
  closeSurfaces();
  setMode('dead');
  const why = {
    fire: 'The flames took you.', fall: 'The fall knocked the air out of you.', bite: 'The Skitterers swarm over you in the dark.',
    bolt: "Garrick's bolt finds you. He doesn't come to look.", air: 'The air is too thin. Your torch and your thoughts go blue, then out.',
  }[source] || 'Your strength gives out.';
  hud.showMessage('You collapse in the dark', why, IS_TOUCH ? '' : 'Press E to try again from the last safe place.');
}

function respawn() {
  hud.hideMessage();
  player.hp = 40;
  player.spawn(rooms.checkpoint);
  if (G.onRespawn) G.onRespawn();
  relockToPlay();
}

// ---------------------------------------------------------------------------
// Main loop: one requestAnimationFrame, fixed 120 Hz physics with an
// accumulator, render interpolation between steps.
const STEP = 1 / 120;
const clock = new THREE.Clock();
let acc = 0;
const _fwd = new THREE.Vector3();
const _chest = new THREE.Vector3();
const _routinePos = new THREE.Vector3();

function handleInput(dt) {
  if (input.wasPressed('F3')) {
    debugLevel = (debugLevel + 1) % 3;
    perf.setVisible(debugLevel > 0);
    if ((debugLevel === 2) !== debugView.group.visible) debugView.toggle();
    hud.toast(['Debug off', 'Debug: stats (F3)', 'Debug: stats + colliders (F3)'][debugLevel], '', 1300);
  }

  if ((mode === 'play' || mode === 'menu') && input.wasPressed('F5')) saves.save('quick');
  if ((mode === 'play' || mode === 'menu') && input.wasPressed('F9')) { quickLoad(); return; }

  if (mode === 'play') {
    // Weapon readied: LMB/RMB belong to the sword. Sheathed: RMB draws runes, LMB throws.
    const armed = melee.handleInput(dt);
    if (!armed) spells.handleInput(dt);
    if (!spells.drawing) player.look(input);
    const look = interaction.current;
    if (input.wasPressed('KeyF') && look && look.kind === 'prop' && look.prop.type === 'item' && !props.held) {
      inspectItem(look.prop.itemId, look.prop.mesh.children[0]);
    } else if (input.wasPressed('KeyF')) {
      setTorch(torch.toggle());
      if (torch.lit) audio.torchOn(); else audio.torchOff();
    }
    // E: tap to interact; usable targets with a hold time fill a progress bar instead.
    const cur = interaction.current;
    const need = props.held ? 0 : holdTimeOf(cur);
    if (need > 0) {
      if (input.down('KeyE') && !holdLatch) {
        if (!holdTarget || holdTarget.object !== cur.object) { holdTarget = cur; holdT = 0; }
        holdT += dt;
        if (Math.random() < dt * 8) audio.pickTick();
        if (holdT >= need) { holdLatch = true; holdTarget = null; holdT = 0; cur.use(); }
      } else { holdTarget = null; holdT = 0; }
    } else if (input.wasPressed('KeyE')) interact(cur);
    if (!input.down('KeyE')) { holdLatch = false; if (need === 0) { holdTarget = null; holdT = 0; } }
    if (input.wasPressed('KeyQ')) pocket(interaction.current);
    if (input.wasPressed('KeyH')) eatPocketed();
    if (input.wasPressed('Tab')) { openMenu(menu.lastTab || 'inventory'); return; } // rpg-menu-builder: Tab reopens the last tab
    if (input.wasPressed('KeyI')) { openMenu('inventory'); return; }
    if (input.wasPressed('KeyJ')) { openMenu('journal'); return; }
    for (let n = 1; n <= 4; n++) if (input.wasPressed(`Digit${n}`)) menu.useQuick(n);
    // Charged throw: hold LMB, release to throw.
    if (props.held && input.leftDown) throwCharge = Math.min(1, throwCharge + dt / 0.8);
    if (input.leftReleased && !melee.drawn) {
      if (props.held) { props.throw(player.forward(_fwd), player.vel, throwCharge); audio.throwWhoosh(); }
      throwCharge = 0;
    }
    if (!props.held) throwCharge = 0;
  } else if (mode === 'dialogue') {
    for (let i = 0; i < 6; i++) {
      if (input.wasPressed(`Digit${i + 1}`) || input.wasPressed(`Numpad${i + 1}`)) { chooseDialogue(i); return; }
    }
    if (input.wasPressed('KeyE') && dialogue.view && dialogue.view.choices.length === 1) chooseDialogue(0);
    if (input.wasPressed('Escape')) closeDialogue();
  } else if (mode === 'note') {
    if (input.wasPressed('KeyE') || input.wasPressed('Escape')) closeNote();
  } else if (mode === 'journal') {
    if (input.wasPressed('Tab') || input.wasPressed('KeyJ') || input.wasPressed('Escape')) closeJournal();
  } else if (mode === 'menu') {
    if (input.wasPressed('Tab') || input.wasPressed('KeyI') || input.wasPressed('KeyJ') || input.wasPressed('Escape')) closeMenu();
  } else if (mode === 'trade') {
    if (input.wasPressed('Escape') || input.wasPressed('KeyE') || input.wasPressed('Tab')) closeTrade();
  } else if (mode === 'inspect') {
    if (input.wasPressed('Escape') || input.wasPressed('KeyE') || input.wasPressed('KeyF')) inspector.close();
  } else if (mode === 'waking') {
    if (input.wasPressed('Space') || input.wasPressed('Enter')) awakening.skip();
  } else if (mode === 'cutscene') {
    if (input.wasPressed('Space') || input.wasPressed('KeyE') || input.wasPressed('Enter') || input.leftClicked) cutscene.skip();
  } else if (mode === 'dead') {
    if (input.wasPressed('KeyE')) respawn();
  }
}

// Holding a lit torch against timber sets it alight: it smokes first (a warning), then catches.
let torchHeat = 0, torchHeatTarget = null;
const _torchTip = new THREE.Vector3();
function updateTorchIgnition(dt) {
  let near = null;
  if (torch.lit && mode === 'play' && torch.wrap) {
    torch.wrap.getWorldPosition(_torchTip);
    for (const f of G.flammables) {
      if (f.burning || f.burned || f.torchable === false) continue;
      if (_torchTip.distanceTo(f.pos) < f.radius * 0.6 + 0.55) { near = f; break; }
    }
  }
  if (near !== torchHeatTarget) { torchHeatTarget = near; torchHeat = 0; }
  if (!near) return;
  const before = torchHeat;
  torchHeat += dt;
  if (before < 0.35 && torchHeat >= 0.35) hud.toast(near.warn || 'The wood starts to smoke against your torch...', 'warn', 1800);
  if (torchHeat >= 1.2) { near.ignite(); torchHeat = 0; torchHeatTarget = null; }
}

function updateHazards(dt) {
  updateTorchIgnition(dt);
  // Standing in the coals hurts.
  const dx = Math.abs(player.feet.x - FIREPIT_POS.x), dz = Math.abs(player.feet.z - FIREPIT_POS.z);
  fireHurtCooldown -= dt;
  if (dx < 0.62 && dz < 0.62 && player.feet.y < 0.6 && mode === 'play') {
    player.damage(14 * dt, 'fire');
    if (fireHurtCooldown <= 0) { hud.toast('The coals sear your boots!', 'warn', 1200); fireHurtCooldown = 1.5; }
  }
  if (player.feet.y < Math.min(-10, physics.killY)) player.spawn(rooms.checkpoint);
  // The air clock: thin air dims your torch, then starts to suffocate you.
  const air = quest.clock('air');
  torch.airDim = 1 - Math.max(0, air - 0.6) * 1.4;
  if (air >= 0.6 && !hintsShown.has('air')) { hintsShown.add('air'); hud.toast('The air tastes thin. Your torch burns low and blue.', 'warn', 5000); }
  if (air >= 0.85 && mode === 'play') player.damage((air - 0.85) * 6 * dt, 'air');
}

/** Learn-by-doing Sneak: moving crouched, unlit, while an awake enemy is near. */
function updateSneakXP(dt) {
  const enemyNearby = skitterers.enemyNear(8) || (G.guardNear && G.guardNear()) || (G.burrowers || []).some((b) => b.state === 'buried' && Math.hypot(b.pos.x - player.feet.x, b.pos.z - player.feet.z) < 8);
  if (enemyNearby && player.crouched && player.moveAmount > 0.1 && !torch.lit && lightLevel < 0.12) {
    quest.addXP('sneak', XP_RULES.sneakPerSecond * dt);
  }
}

function frame() {
  const dt = Math.min(clock.getDelta(), 0.1);
  perf.beginFrame();
  handleInput(dt);

  const simulate = SIMULATING.has(mode) && !document.hidden;
  // Drawing a rune slows the world (not the UI) so you can draw under pressure.
  // Hit-stop freezes the simulation for a few frames on a solid hit (camera stays live).
  let simDt = dt * (spells.drawing ? 0.3 : 1);
  if (G.hitStop > 0) { G.hitStop -= dt; simDt *= 0.05; }
  if (simulate) {
    // Carrying a crate or an overloaded pack slows you down.
    player.speedMul = quest.encumbrance() * (props.held && props.held.type === 'crate' ? 0.8 : 1);
    props.updateHold(camera);
    acc += simDt;
    while (acc >= STEP) {
      player.step(STEP, input, physics, mode === 'play');
      physics.step(STEP);
      acc -= STEP;
    }
    if (mode === 'play' || mode === 'dialogue') quest.tick(simDt);
    updateHazards(simDt);
    for (const u of G.updaters) u(simDt);
    skitterers.update(simDt);
    melee.update(simDt);
    for (let i = regenEffects.length - 1; i >= 0; i--) {
      const e = regenEffects[i]; const k = Math.min(simDt, e.left);
      player.heal(e.rate * k); e.left -= k; if (e.left <= 0) regenEffects.splice(i, 1);
    }
    spells.update(simDt);
  }
  rooms.update(dt, player.feet);
  roomCulling.update(rooms.current);
  // Out in the Deeps (past the East Crack) the starting caves are hundreds of metres away: their
  // people, enemies and loose world pieces aren't drawn (the room culler hides the rooms).
  {
    const cur = rooms.current;
    const away = !!(cur && cur.deeps && cur.id !== 'east_crack');
    if (away !== legacyHidden) {
      legacyHidden = away;
      npcs.group.visible = !away;
      skitterers.group.visible = !away;
      world.group.visible = !away;
    }
    propCullT -= dt;
    if (propCullT <= 0) { propCullT = 0.25; props.cull(player.feet, Math.min(120, scene.fog && scene.fog.density ? 2.1 / scene.fog.density : 120)); }
  }
  updateSafety(dt);
  // Point-light shadows cost six passes: refresh the fire's every third frame (it barely moves).
  if (world.fireLight.shadow.autoUpdate || world.fireLight._throttle) {
    world.fireLight._throttle = rooms.current && rooms.current.id === 'flooded_tunnel';
    world.fireLight.shadow.autoUpdate = false;
    if (world.fireLight._throttle && (shadowTick++ % 3 === 0)) world.fireLight.shadow.needsUpdate = true;
  }
  hud.setFocus(quest.state.focus);
  hud.setStamina(player.stamina, player.maxStamina);
  const alpha = simulate ? acc / STEP : 1;
  physics.interpolate(alpha);
  if (mode === 'title') {
    // A slow orbit around the firepit behind the title (rpg-menu-builder: live title scene).
    titleT += dt;
    const an = TITLE_ANCHORS[titleAnchor];
    if (an.orbit) {
      const a = titleT * 0.06 + 2.2;
      _tPos.set(FIREPIT_POS.x + Math.cos(a) * 5.2, 1.7 + Math.sin(titleT * 0.13) * 0.15, FIREPIT_POS.z + Math.sin(a) * 5.2);
      _tLook.set(FIREPIT_POS.x, 0.7, FIREPIT_POS.z);
    } else {
      _tPos.fromArray(an.pos); _tPos.y += Math.sin(titleT * 0.4) * 0.04;
      _tLook.fromArray(an.look);
    }
    const k = 1 - Math.exp(-dt * 1.6); // a slow, weighty glide between anchors
    camera.position.lerp(_tPos, k);
    _tLookCur.lerp(_tLook, k);
    camera.lookAt(_tLookCur);
  } else if (mode === 'cutscene') cutscene.update(dt);
  else if (mode === 'waking' || mode === 'register') awakening.update(dt);
  else if (mode === 'ending') ending.update(dt);
  else player.updateCamera(dt, alpha);

  // World clocks: the flood rises whether or not you're ready.
  const flood = world.setFlood(quest.clock('flood'));
  shaderUniforms.uFloodLevel.value = flood.y;
  shaderUniforms.uFloodEdgeZ.value = flood.edge;

  world.update(simDt);
  props.update(simulate ? simDt : 0);
  npcs.update(dt, player.feet);
  if (simulate) living.update(simDt);
  deeps.update(dt, player.feet);
  fx.update(dt);
  torch.update(dt, player.moveAmount * (settings.viewBob ? 1 : 0.25), player.crouched);
  traversal.update(dt, mode === 'play');
  voice.update();
  viewmodel.update(dt);
  debugView.update();

  // How visible are you? (drives stealth now and guard perception later)
  _chest.set(player.feet.x, player.feet.y + 1.0, player.feet.z);
  lightLevel = getLightLevelAt(_chest);
  quest.state.torchLit = torch.lit;
  quest.state.hp = player.hp;
  updateSneakXP(dt);

  // Footsteps every ~1.9 m (shorter, softer strides while sneaking; splashy in the flood).
  hurtSoundCooldown -= dt;
  if (player.stepDistance >= (player.crouched ? 1.1 : 1.9)) {
    player.stepDistance = 0;
    audio.footstep({ wet: player.zones.has('flood'), soft: player.crouched });
  }
  audio.update(dt, {
    camera, firePos: FIREPIT_POS, pumpPos: PUMP_POS, drips: DRIP_POINTS,
    pumpSurge: Math.max(0, Math.sin(world.time * 1.3)) ** 3,
    torchLit: torch.lit && mode !== 'cutscene',
    cookingCount: props.props.filter((p) => p.type === 'meat' && !p.cooked && !p.body.held && props.isNearFire(p)).length,
  });

  if (mode === 'play') {
    const target = interaction.update(props.held ? props.held.mesh : null);
    const pr = spells.drawing ? null : promptFor(target);
    const need = holdTimeOf(target);
    hud.setPrompt(pr ? pr.text : null, pr ? pr.sub : '', need > 0 && holdTarget ? Math.min(1, holdT / need) : -1);
  } else hud.setPrompt(null);
  hud.setHP(player.hp, player.maxHp);
  hud.setTorch(torch.lit);
  hud.setObjective(currentObjective(quest));
  hud.setVisibility(visibilityLabel(lightLevel));
  hud.tick(dt);

  updateLightPool(camera.position);
  shaderUniforms.uTime.value += dt;
  grade.uniforms.uFrame.value = (grade.uniforms.uFrame.value + 1) % 65536;
  composer.render(dt);
  inspector.render(dt);
  touch.update();
  perf.endFrame(dt);
  input.endFrame();
  requestAnimationFrame(frame);
}

logNewKnowledge(); // starting knowledge (who you are)
hud.renderPack(quest);
requestAnimationFrame(frame);

// ---------------------------------------------------------------------------
// Dev helpers (only in `npm run dev`): poke at quest state from the console.
//   deepseam.quest.giveItem('cooked_meat')     deepseam.quest.addXP('magic', 10)
//   deepseam.ending('vent')                    deepseam.validate()
if (import.meta.env.DEV) {
  import('./data/validate.js').then(({ validateContent }) => {
    const errors = validateContent();
    if (errors.length) console.error('[deepseam] content errors:\n' + errors.join('\n'));
    window.deepseam.validate = validateContent;
  });
  window.deepseam = {
    quest, player, props, physics, scene, camera, world, audio,
    talk: openDialogue,
    read: openNote,
    journal: () => openMenu('journal'),
    menu: openMenu,
    lightLevel: () => lightLevel,
    mode: () => mode,
    target: () => interaction.current,
    ending(method = 'vent') {
      quest.setFlag('escapeMethod', method);
      quest.setFlag('escaped', true);
      setMode('ending');
      input.unlock();
      hud.showEnding(resolveEnding());
    },
    // Test helper: start playing without pointer lock or the cutscene.
    play() {
      hud.hideTitle(); hud.show();
      if (mode === 'cutscene') cutscene.skip();
      if (awakening.active) awakening.autoSign();
      viewmodel.hidden = false; torch.root.visible = true;
      setMode('play');
    },
    cutscene() { mode = 'title'; startGame(); },
    alwaysCast(on = true) { G.alwaysCast = on; },
    G,
    tp(x, y, z, yaw = player.yaw, pitch = 0) { const p = player; p.feet.x = p.prevFeet.x = x; p.feet.y = p.prevFeet.y = y; p.feet.z = p.prevFeet.z = z; p.vel.x = p.vel.y = p.vel.z = 0; p.yaw = yaw; p.pitch = pitch; },
    look(tx, ty, tz) { const p = player; const dx = tx - p.feet.x, dz = tz - p.feet.z, dy = ty - (p.feet.y + p.eyeHeight); p.yaw = Math.atan2(-dx, -dz); p.pitch = Math.atan2(dy, Math.hypot(dx, dz)); },
    async cast(shape) { const { sampleShape } = await import('./spells/recognizer.js'); return spells.release(sampleShape(shape, window.innerWidth / 2, window.innerHeight / 2)); },
    room: () => rooms.current && rooms.current.id,
    inspect: (id) => inspectItem(id),
    saves,
    quickLoad,
    awakening,
    exportGLB: (area) => import('./blender/exportArea.js').then((m) => m.exportGLB(area)), // area -> .glb for Blender
    wake() { hud.hideTitle(); audio.init(); torch.root.visible = false; setMode('waking'); awakening.start(); },
  };
}
