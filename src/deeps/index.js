// Deepseam — the Deeps: every streamed region beyond the three hand-built rooms.
//
//   Great Cavern (hub, Duskhold castle) -- East Crack from Bram's cave
//   Glowcap Grotto (south-west; the Brood Mother)
//   The Hollowdeep (east; generated timber mine; the Pale Maw)
//   Barrow of the First Diggers (south-east; generated ruin; the Lantern Warden)

import { DeepsStreamer, Region } from './streamer.js';
import { ROOMS } from '../rooms/rooms.js';
import { GREAT_CAVERN } from './regions/greatCavern.js';
import { GROTTO } from './regions/grotto.js';
import { EAST_GALLERY, SE_STAIR } from './links.js';
import { generateMine } from '../generators/mine.js';
import { generateRuin } from '../generators/ruin.js';
import { WORLD_SEED } from './links.js';

export function regionSpecs() {
  const eg = EAST_GALLERY.pts, se = SE_STAIR.pts;
  return [
    GREAT_CAVERN,
    GROTTO,
    generateMine({ id: 'hollowdeep', seed: 11, start: eg[eg.length - 1].slice(0, 3), seam: EAST_GALLERY, bounds: [396, -120, 640, 160], title: 'The Hollowdeep', sub: 'A timber mine nobody works anymore' }),
    generateRuin({ id: 'barrow', seed: 23, start: se[se.length - 1].slice(0, 3), seam: SE_STAIR, bounds: [200, 150, 420, 400], title: 'The Barrow of the First Diggers', sub: 'Older than the Guild, older than the mine' }),
  ].map((s) => ({ ...s, seed: s.seed === WORLD_SEED ? s.seed : WORLD_SEED, shapeSeed: s.seed }));
}

export function buildDeeps(scene, physics) {
  const streamer = new DeepsStreamer(scene, physics);
  let deepest = 0;
  for (const spec of regionSpecs()) {
    const r = streamer.add(new Region(spec));
    deepest = Math.min(deepest, r.field.yMin);
    // Atmosphere zones (fog, drone, title card, checkpoint) join the room list after the
    // hand-built rooms, sub-zones first so they win over their region's general zone.
    for (const z of spec.zones || []) ROOMS.push({ ...z, deeps: true });
  }
  physics.killY = deepest - 40;
  return streamer;
}
