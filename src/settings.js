// Deepseam — player settings (accessibility + comfort), persisted locally.
// Text size, safe zone and reduce-motion follow the game-ui-design guidance;
// reduce-motion defaults to the OS preference.

import { IS_TOUCH } from './input/touch.js';

const KEY = 'deepseam.settings.v1';

const DEFAULTS = {
  sensitivity: 1,
  fov: 72,
  volume: 0.8,
  textScale: 1,
  safeZone: 2,        // % inset for HUD
  viewBob: true,
  quality: IS_TOUCH ? 'medium' : 'high', // low | medium | high (pixel ratio, shadows, bloom)
  touchLook: 1.6,     // touch look speed (multiplies sensitivity)
  reduceMotion: typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches,
};

export const settings = { ...DEFAULTS };

export function loadSettings() {
  try { Object.assign(settings, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* ignore */ }
  return settings;
}

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* private mode */ }
}

/** Bind the pause-screen controls. `apply` is called with the settings after every change. */
export function bindSettingsUI(apply) {
  const bind = (id, key, parse = Number, prop = 'value') => {
    const el = document.getElementById(id);
    el[prop] = settings[key];
    el.addEventListener('input', () => { settings[key] = parse(el[prop]); save(); apply(settings); });
    el.addEventListener('click', (e) => e.stopPropagation());
  };
  bind('set-sens', 'sensitivity');
  bind('set-fov', 'fov');
  bind('set-vol', 'volume');
  bind('set-text', 'textScale');
  bind('set-safe', 'safeZone');
  bind('set-quality', 'quality', String);
  bind('set-touchlook', 'touchLook');
  bind('set-bob', 'viewBob', Boolean, 'checked');
  bind('set-motion', 'reduceMotion', Boolean, 'checked');
  apply(settings);
}

/** CSS-side settings. */
export function applyCssSettings(s) {
  const root = document.documentElement.style;
  root.setProperty('--text-scale', String(s.textScale));
  root.setProperty('--safe', `max(2vmin, ${s.safeZone}vmin)`);
  document.body.classList.toggle('reduce-motion', !!s.reduceMotion);
}
