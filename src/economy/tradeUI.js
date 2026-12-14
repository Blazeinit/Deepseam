// Deepseam — the trade window: their wares on the left, your goods on the right.
//
// Click to buy or sell one unit. Every row shows the price, the weight it adds or removes, and
// why a merchant won't take something (stolen, not their trade, purse empty). The window
// freezes the world (mode 'trade') and frees the pointer, like the menu.

import { ITEMS } from '../data/items.js';
import { CARRY_CAPACITY } from '../data/questState.js';
import { MERCHANTS } from './merchants.js';
import { merchantState, maybeRestock, buyPrice, sellPrice, buy, sell, stolenCount } from './trade.js';
import { iconFor } from '../icons.js';
import { G } from '../game.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class TradeWindow {
  constructor() {
    const el = document.createElement('div');
    el.id = 'trade';
    el.className = 'win trade closed';
    el.innerHTML = `
      <header><span class="wt"></span><button class="wx" title="Close (Esc)">×</button></header>
      <div class="trade-who"></div>
      <div class="trade-cols">
        <section><h4>Their wares</h4><ul class="trade-list stock"></ul></section>
        <section><h4>Your goods</h4><ul class="trade-list yours"></ul></section>
      </div>
      <footer class="trade-foot"><span class="t-scrip"></span><span class="t-weight"></span><span class="t-purse"></span><span class="t-msg"></span></footer>`;
    document.getElementById('hud') ? document.getElementById('hud').appendChild(el) : document.body.appendChild(el);
    this.el = el;
    this.id = null;
    el.querySelector('.wx').onclick = () => this.onClose && this.onClose();
    el.addEventListener('click', (e) => {
      const li = e.target.closest('li[data-id]');
      if (!li || li.classList.contains('no')) return;
      const id = li.dataset.id;
      const res = li.closest('.stock') ? buy(this.id, id) : sell(this.id, id);
      if (res.ok) { G.audio.pickup ? G.audio.pickup() : G.audio.uiSelect(); this._msg(`${li.closest('.stock') ? 'Bought' : 'Sold'} ${ITEMS[id].name} for ${res.price} scrip.`); }
      else { G.audio.uiClick(); this._msg(res.reason, true); }
      this.render();
      if (G.hud && G.hud.renderPack) G.hud.renderPack(G.quest);
    });
    el.addEventListener('mouseover', (e) => { if (e.target.closest('li[data-id]')) G.audio.uiHover(); });
  }

  open(merchantId) {
    this.id = merchantId;
    maybeRestock(merchantId);
    const m = MERCHANTS[merchantId];
    this.el.querySelector('.wt').textContent = `${m.title} · ${m.name}`;
    this.el.querySelector('.trade-who').innerHTML = `<i>“${esc(m.greeting)}”</i><small>${esc(m.blurb)}</small>`;
    this._msg('');
    this.render();
    this.el.classList.remove('closed');
    G.audio.uiOpen();
    if (G.voice) G.voice.say(merchantId, m.greeting, { dist: 1.5 });
  }

  close() { this.el.classList.add('closed'); this.id = null; }
  get isOpen() { return !this.el.classList.contains('closed'); }

  _msg(t, bad = false) {
    const m = this.el.querySelector('.t-msg');
    m.textContent = t; m.classList.toggle('bad', bad);
  }

  render() {
    const id = this.id;
    if (!id) return;
    const q = G.quest, ms = merchantState(id), m = MERCHANTS[id];
    const scrip = q.state.scrip || 0, load = q.carryWeight();
    const stock = Object.entries(ms.stock).filter(([, n]) => n > 0).map(([it, n]) => {
      const d = ITEMS[it], p = buyPrice(id, it);
      const tooHeavy = load + d.weight > CARRY_CAPACITY, poor = p > scrip;
      const why = poor ? 'not enough scrip' : tooHeavy ? 'too heavy to carry' : '';
      return `<li data-id="${it}" class="${why ? 'no' : ''}" title="${esc(d.desc)}"><img src="${iconFor(it)}" alt=""><b>${esc(d.name)}</b><em>×${n}</em><span class="p">${p}</span><span class="w">+${d.weight} kg</span>${why ? `<small>${why}</small>` : ''}</li>`;
    }).join('') || '<li class="empty">Sold out — come back later.</li>';
    const yours = Object.entries(q.state.inventory).filter(([, n]) => n > 0).map(([it, n]) => {
      const d = ITEMS[it];
      if (!d) return '';
      const hot = stolenCount(it), clean = n - hot;
      const useHot = m.acceptsStolen && hot > 0;
      const p = useHot ? sellPrice(id, it, true) : clean > 0 ? sellPrice(id, it, false) : 0;
      const why = !d.value ? 'worthless to a trader' : clean <= 0 && !m.acceptsStolen ? 'stolen — they know' : p <= 0 ? 'not their trade' : p > ms.gold ? 'their purse is too light' : '';
      return `<li data-id="${it}" class="${why ? 'no' : ''}${hot ? ' hot' : ''}" title="${esc(d.desc)}"><img src="${iconFor(it)}" alt=""><b>${esc(d.name)}</b><em>×${n}${hot ? ` (${hot} stolen)` : ''}</em><span class="p">${why ? '—' : p}</span><span class="w">−${d.weight} kg</span>${why ? `<small>${why}</small>` : ''}</li>`;
    }).join('') || '<li class="empty">Your pack is empty.</li>';
    this.el.querySelector('.stock').innerHTML = stock;
    this.el.querySelector('.yours').innerHTML = yours;
    this.el.querySelector('.t-scrip').textContent = `Your scrip: ${scrip}`;
    this.el.querySelector('.t-weight').textContent = `Load: ${load.toFixed(1)} / ${CARRY_CAPACITY} kg`;
    this.el.querySelector('.t-purse').textContent = `${m.name}'s purse: ${ms.gold}`;
  }
}
