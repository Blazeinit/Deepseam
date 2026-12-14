// Deepseam — barter: deterministic prices and atomic transactions (rpg-store skill).
//
//   price = baseValue * dispositionMod * skillMod * conditionMod * demandMod   (min 1 scrip)
//
// Selling to a merchant pays less than buying (the spread), limited by the merchant's purse.
// Stolen units (quest.state.stolen[id]) are refused by honest merchants; the fence takes them
// at a steep discount. Every check happens before anything moves; then both sides change and a
// 'trade' event fires (journal, disposition, audio).

import { ITEMS, } from '../data/items.js';
import { CARRY_CAPACITY } from '../data/questState.js';
import { MERCHANTS } from './merchants.js';
import { G } from '../game.js';

const SPREAD = 0.45;        // merchants pay this fraction of their selling price, before affinities

/** Runtime state for a merchant (created on first use; lives in quest.state.merchants). */
export function merchantState(id) {
  const st = G.quest.state;
  st.merchants = st.merchants || {};
  if (!st.merchants[id]) {
    const m = MERCHANTS[id];
    st.merchants[id] = { gold: m.purse, stock: { ...m.stock }, lastRestock: st.elapsed || 0 };
  }
  return st.merchants[id];
}

/** Restock if enough play time has passed (counts back up to the template; purse refills). */
export function maybeRestock(id) {
  const m = MERCHANTS[id], s = merchantState(id), now = G.quest.state.elapsed || 0;
  if (now - s.lastRestock < m.restockEvery) return false;
  s.lastRestock = now;
  for (const [item, n] of Object.entries(m.stock)) s.stock[item] = Math.max(s.stock[item] || 0, n);
  s.gold = Math.max(s.gold, m.purse);
  for (const r of m.rare || []) if (Math.random() < r.chance) s.stock[r.id] = (s.stock[r.id] || 0) + 1;
  emitTrade('vendor:restock', { merchant: id });
  return true;
}

export function stolenCount(id) { return (G.quest.state.stolen && G.quest.state.stolen[id]) || 0; }
export function markStolen(id, n = 1) {
  const st = G.quest.state;
  st.stolen = st.stolen || {};
  st.stolen[id] = (st.stolen[id] || 0) + n;
}

function dispositionMod(id) {
  const d = (G.quest.state.disposition && G.quest.state.disposition[id]) ?? 50;
  return 1.15 - (Math.max(0, Math.min(100, d)) / 100) * 0.3;   // 1.15 (hostile) .. 0.85 (friendly)
}
function skillMod() {
  // Persuasion isn't a skill here; Willpower (attributes) stands in for haggling nerve.
  const wp = (G.quest.state.attributes && G.quest.state.attributes.willpower) || 40;
  return 1.08 - Math.min(0.16, (wp - 40) * 0.004);
}

/** What the merchant charges you for one unit. */
export function buyPrice(merchantId, itemId) {
  const it = ITEMS[itemId];
  const base = it.value || 1;
  const demand = 1 + Math.max(0, 2 - (merchantState(merchantId).stock[itemId] || 0)) * 0.06; // scarce = dearer
  return Math.max(1, Math.round(base * dispositionMod(merchantId) * skillMod() * demand));
}

/** What the merchant pays you for one unit (0 = won't buy). stolen: price the hot unit. */
export function sellPrice(merchantId, itemId, stolen = false) {
  const m = MERCHANTS[merchantId], it = ITEMS[itemId];
  if (!it || !it.value) return 0;
  if (stolen && !m.acceptsStolen) return 0;
  const cat = m.buys[it.kind];
  if (cat == null && !m.likes[itemId]) return 0;
  const like = m.likes[itemId] || cat || 0.5;
  const rate = stolen ? (m.stolenRate || 0.4) : SPREAD;
  const back = 2 - dispositionMod(merchantId) - (skillMod() - 1); // friendlier -> pays more
  return Math.max(1, Math.round(it.value * rate * like * back));
}

/** Can you carry `delta` more kilograms? */
function canCarry(delta) { return G.quest.carryWeight() + delta <= CARRY_CAPACITY + 1e-6; }

/** Buy one unit. Returns { ok, reason }. */
export function buy(merchantId, itemId) {
  const q = G.quest, ms = merchantState(merchantId), it = ITEMS[itemId];
  const price = buyPrice(merchantId, itemId);
  if (!it) return { ok: false, reason: 'Unknown item.' };
  if ((ms.stock[itemId] || 0) <= 0) return { ok: false, reason: 'Sold out.' };
  if ((q.state.scrip || 0) < price) return { ok: false, reason: `You need ${price} scrip.` };
  if (!canCarry(it.weight)) return { ok: false, reason: `Too heavy: +${it.weight} kg would put you over ${CARRY_CAPACITY} kg.` };
  // All checks passed: move everything at once.
  q.state.scrip -= price;
  ms.gold += price;
  ms.stock[itemId] -= 1;
  if (ms.stock[itemId] <= 0) delete ms.stock[itemId];
  q.giveItem(itemId, 1);
  emitTrade('trade:buy', { merchant: merchantId, item: itemId, price });
  return { ok: true, price };
}

/** Sell one unit (a stolen one first, if this merchant fences). */
export function sell(merchantId, itemId) {
  const q = G.quest, ms = merchantState(merchantId), m = MERCHANTS[merchantId], it = ITEMS[itemId];
  if (!it || q.count(itemId) <= 0) return { ok: false, reason: "You don't have that." };
  if (G.inventory && G.inventory.isEquipped(itemId) && q.count(itemId) <= 1) return { ok: false, reason: 'Unequip it first.' };
  const hot = stolenCount(itemId);
  const clean = q.count(itemId) - hot;
  let stolen = false;
  if (m.acceptsStolen && hot > 0) stolen = true;
  else if (clean <= 0) return { ok: false, reason: `${m.name} won't touch that. It's stolen — try someone less particular.` };
  const price = sellPrice(merchantId, itemId, stolen);
  if (price <= 0) return { ok: false, reason: `${m.name} doesn't deal in ${it.kind}s.` };
  if (ms.gold < price) return { ok: false, reason: `${m.name} can't afford it (purse: ${ms.gold}).` };
  if (!it.value) return { ok: false, reason: 'Worthless to a trader.' };
  ms.gold -= price;
  q.state.scrip = (q.state.scrip || 0) + price;
  q.takeItem(itemId, 1);
  if (stolen) q.state.stolen[itemId] -= 1;
  else if (hot > q.count(itemId)) q.state.stolen[itemId] = q.count(itemId);
  ms.stock[itemId] = (ms.stock[itemId] || 0) + 1;
  emitTrade('trade:sell', { merchant: merchantId, item: itemId, price, stolen });
  return { ok: true, price };
}

const listeners = [];
export function onTrade(fn) { listeners.push(fn); }
function emitTrade(type, data) { for (const fn of listeners) fn(type, data); }
