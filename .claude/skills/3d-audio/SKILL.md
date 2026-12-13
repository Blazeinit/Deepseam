---
name: 3d-audio
description: Zero-dependency procedural Web Audio API sound synthesis, 3D spatial PannerNode positioning, combat foley (sword whooshes, metallic parries, impacts), and cavern reverb.
---

# 3D Procedural Web Audio & Spatial Sound Standards

## 1. AudioContext Lifecycle & Mixing
- **Browser Unlock**: Initialize or call `audioCtx.resume()` inside the first user pointer/keyboard gesture (`click` or `keydown`) so browser autoplay policies never block audio.
- **Master Bus Routing**: Route all sounds through dedicated `GainNode` buses before `audioCtx.destination`:
  - `masterGain` -> `DynamicsCompressorNode` (prevents clipping during simultaneous sword clashes) -> `destination`
  - Sub-buses: `sfxBus`, `ambientBus`, `uiBus` (each with independent volume controls).
- **Zero Per-Sound Garbage**: Reuse shared white/pink `AudioBuffer` noise pools (pre-generated at startup) rather than allocating new noise buffers on every footstep or slash.

## 2. 3D Spatial Positioning (`PannerNode`)
- **Listener Sync**: Update `audioCtx.listener` position and forward/up orientation vectors each frame from the active Three.js camera (`camera.getWorldPosition`, `camera.getWorldDirection`).
- **3D Sound Emitters**: Attach a `PannerNode` (`panningModel: 'HRTF'` or `'equalpower'`, `distanceModel: 'inverse'`, `refDistance: 2`, `maxDistance: 35`, `rolloffFactor: 1.5`) for off-screen enemy footsteps, windups, torches, and impacts.
- **First-Person Non-Spatial Sounds**: Route player swing whooshes, breathing, and UI clicks directly to `sfxBus`/`uiBus` (stereo/centered) so they don't pan awkwardly when turning the camera.

## 3. Procedural Melee & Combat Foley Recipes
Synthesize crisp melee SFX dynamically using oscillators + filtered noise + pitch envelopes:
- **Sword Whoosh (Swing)**: Bandpass-filtered pink/white noise (`Q: 2.5–4.0`) with a fast frequency sweep (`280Hz -> 950Hz -> 220Hz` over `0.14s–0.22s`), pitched lower for heavy weapons and higher for daggers.
- **Metallic Parry / Blade Clash**: 3–4 detuned high-frequency sine/triangle partials (`1450Hz, 2380Hz, 3910Hz, 5420Hz`) with sharp attack (`2ms`), fast decay (`0.25s–0.45s`), plus a short `15ms` white-noise transient click.
- **Flesh / Armor Hit Impact**: Low sine thud (`130Hz -> 42Hz` pitch drop over `0.09s`) layered with short low-pass noise burst (`600Hz`) for flesh, or high resonant ring for armored hits.
- **Stone / Wall Clank**: High metallic ping + gritty bandpass noise burst (`1800Hz`) with randomized pitch jitter (`±8%`).

## 4. Movement & Environment Audio
- **Footsteps**: Triggered by movement stride distance (not fixed timers). Short low-pass noise tap (`180Hz–450Hz`, `0.05s`) with randomized gain (`±15%`) and pitch (`±10%`) so repeated steps never sound robotic.
- **Subterranean / Cavern Reverb**: Generate a procedural impulse response buffer (`1.2s–2.2s` exponentially decaying filtered noise) into a `ConvolverNode` send (`15%–30%` wet mix) to give metal clangs and footsteps realistic dungeon depth.
- **Ambient Bed**: Continuous low-rumble brown noise (`< 110Hz`) + subtle air draft bandpass sweep for underground atmosphere.

## 5. Anti-Repetition & Voice Limiting
- **Pitch & Gain Jitter**: Always randomize playback rate / base frequency by `±6%–12%` on every repeated sound effect.
- **Polyphony Cap**: Limit simultaneous instances of identical SFX (max `3` overlapping hits/footsteps) to prevent phase distortion and CPU spikes.

This is how Claude Code surfaces messages the user sends mid-turn — within the running turn, often alongside the next tool result, rather than as a separate conversation turn. Address the message above as you continue this turn.
</system-reminder>
