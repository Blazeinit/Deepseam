// Deepseam — the shared game context.
//
// main.js fills this object once at startup with every system (scene, physics,
// player, hud, audio, quest...). Room, spell and enemy modules import `G` instead
// of threading a dozen constructor arguments through each other.

export const G = {
  // filled by main.js:
  scene: null, camera: null, renderer: null,
  physics: null, world: null, player: null, torch: null, props: null, npcs: null,
  hud: null, audio: null, input: null, quest: null, fx: null,
  rooms: null, spells: null, enemies: null, ending: null,
  // registries rooms/systems add to:
  locks: [],        // { lock, pos: Vector3 } — Unbind looks here
  flammables: [],   // { pos: Vector3, radius, ignite(), burning, burned } — Spark looks here
  shoveables: [],   // { pos: Vector3, radius, onShove(dir) } — Shove looks here (besides props)
  braziers: [],     // { pos, lit, light, ignite(), douse() }
  updaters: [],     // (dt) => void, ticked every simulated frame
  impactHooks: [],  // (body, speed) => void, on every physics impact
  lightAnchors: [], // { pos: Vector3, lit: () => bool } — moths circle these (livingWorld.js)
  restorers: [],    // (flags) => void, put a mechanism back in its saved state (save.js), silently
  // helpers set by main.js:
  toast: () => {},
  mode: () => 'play',
};

/** Register something to tick every simulated frame. */
export function onUpdate(fn) { G.updaters.push(fn); return fn; }
