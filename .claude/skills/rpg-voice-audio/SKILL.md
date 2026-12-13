---
name: rpg-voice-audio
description: Implement Morrowind/Skyrim-style NPC voice acting, proximity greeting barks, dialogue TTS profiles, and procedural Web Audio combat grunts/monster vocalizations in Three.js.
---

# RPG Voice Acting & Creature Vocalizations

## 1. Hybrid Voice Pipeline (Zero External Audio Files)
* **NPC Dialogue (`window.speechSynthesis`):** Assign every NPC a persistent `voiceProfile` (`warden`, `scholar`, `smuggler`, `spirit`, `elder`) that sets pitch, speaking rate, and English voice selection. Strip `[Bracketed Topic]` syntax before speaking so hyperlinks read smoothly.
* **Spatial Proximity Barks:** When the player walks within `4.5m` of a non-hostile NPC (with a `25s` cooldown per NPC), trigger a short contextual greeting (*"Keep your torch close down here."*, *"Seen any sign of Garrick?"*) attenuated by distance.
* **Subtitles Always On:** Display clean bottom-center subtitles with the speaker's name alongside all spoken lines and barks.

## 2. Procedural Combat & Monster Vocalizations (Web Audio API)
* **Player & Humanoid Grunts:** Trigger short low-pass filtered triangle/sawtooth vocal formants on Power Attacks (`145Hz -> 75Hz`), heavy hits taken, and Guard Breaks.
* **Creature Audio:** Synthesize low sawtooth growls for golems/beasts and high-Q bandpass noise hisses (`3.4kHz`) for cave spiders on aggro and attack telegraphs.
* **Settings Hook:** Expose a Voice Volume slider and Mute toggle in the System menu that immediately calls `speechSynthesis.cancel()`.

## Revision (latest)
* Subtitles show the speaker name; `NpcLipSync` jaw rotation is driven by `SpeechSynthesisUtterance.onboundary`.
