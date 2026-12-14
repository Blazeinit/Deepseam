// Deepseam — the Deeps: every streamed region beyond the three hand-built rooms.

import { DeepsStreamer, Region } from './streamer.js';
import { ROOMS } from '../rooms/rooms.js';
import { GREAT_CAVERN } from './regions/greatCavern.js';

export const REGION_SPECS = [GREAT_CAVERN];

export function buildDeeps(scene, physics) {
  const streamer = new DeepsStreamer(scene, physics);
  let deepest = 0;
  for (const spec of REGION_SPECS) {
    const r = streamer.add(new Region(spec));
    deepest = Math.min(deepest, r.field.yMin);
    // Atmosphere zones (fog, drone, title card, checkpoint) join the room list after the
    // hand-built rooms, sub-zones first so they win over their region's general zone.
    for (const z of spec.zones || []) ROOMS.push(z);
  }
  physics.killY = deepest - 40;
  return streamer;
}
