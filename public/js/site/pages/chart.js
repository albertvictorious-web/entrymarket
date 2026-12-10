import { getQuotes } from '../data.js';
import { icons } from '../icons.js';
import { esc, fmtPrice } from '../utils.js';
import { mountTradingViewChart } from '../../tv-chart.js';

export async function renderChart(view, ctx) {
  const parts = location.hash.replace('#/', '').split('/');
  const short = (parts[1] || 'XAUUSD').toUpperCase();

  view.innerHTML = `<div class="page"><div class="skeleton" style="height:240px"></div></div>`;

  try {
    const quotes = await getQuotes(true);
    const q = quotes.find((x) => x.short.toUpperCase() === short);
    if (!q) throw new Error('Simbol tidak ditemukan');

    view.innerHTML = `<div class="page">
      <button class="link-more" id="chart-back" style="margin-bottom:10px">${icons.chevronLeft} Kembali ke Pasar</button>
      <div class="chart-head">
        <div>
          <h1>${esc(q.short)}</h1>
          <p>${esc(q.label || '')}</p>
        </div>
        <div class="chart-price">
          <strong>${fmtPrice(q.price)}</strong>
          <span class="${q.percent >= 0 ? 'up' : 'down'}">${q.percent >= 0 ? '+' : ''}${Number(q.percent || 0).toFixed(2)}%</span>
        </div>
      </div>
      <div class="card chart-card"><div id="tv-chart"></div></div>
      <p class="source-note">Chart by TradingView · untuk analisa, bukan eksekusi order</p>
    </div>`;

    view.querySelector('#chart-back').addEventListener('click', () => ctx.navigate('market'));
    mountTradingViewChart(view.querySelector('#tv-chart'), q.chart || q.short, { interval: '60' });
    return () => {};
  } catch (e) {
    view.innerHTML = `<div class="page"><div class="empty">${esc(e.message)}</div></div>`;
  }
}
