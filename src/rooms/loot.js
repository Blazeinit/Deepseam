// Deepseam — physical items placed in the world. Everything here is a real
// physics prop: take it (E), carry it in hand (Q), throw it, drop it back.

import { G } from '../game.js';

const LOOT = [
  // Flooded Tunnel
  ['rusty_shortblade', -5.6, 0.25, 6.4, 0.6],   // by the culvert, where its owner fell
  ['miners_pick', -3.3, 0.1, 0.4, 1.2],          // at the foot of Support Pillar 2
  ['tin_ration', 6.9, 0.55, 4.3],                // on the supply stone
  ['linen_bandage', 5.4, 0.1, 3.6],              // by Bram's log
  // Shaft
  ['clean_water', -5.9, 2.7, -16.5],
  // Old Foundry
  ['work_gloves', -9.6, 9.1, -31.2],
  ['linen_bandage', -11.2, 9.1, -24.4],
  ['tin_ration', -12.2, 9.1, -24.0],
  ['clean_water', 3.4, 9.6, -22.6],              // Maren's stash on her cot
  // Guard Post
  ['watch_saber', 9.9, 18.95, -61.1, 0.3],       // on the table beside the jug
  ['watch_jerkin', 11.2, 18.45, -71.5],          // folded on the cot
  ['tin_ration', 9.2, 18.95, -61.9],
];

export function placeLoot() {
  for (const [id, x, y, z, yaw = 0] of LOOT) G.props.spawnItem(id, x, y, z, yaw);
}
