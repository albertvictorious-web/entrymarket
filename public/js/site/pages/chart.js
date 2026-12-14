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

    view.innerHTML = `<div class="chart-full">
      <button class="chart-back" id="chart-back" type="button" aria-label="Kembali ke pasar">${icons.chevronLeft}</button>
      <div class="chart-full-body" id="tv-chart"></div>
    </div>`;

    view.querySelector('#chart-back').addEventListener('click', () => ctx.navigate('market'));
    mountTradingViewChart(view.querySelector('#tv-chart'), q.chart || q.short, { interval: '60' });
    return () => {};
  } catch (e) {
    view.innerHTML = `<div class="page"><div class="empty">${esc(e.message)}</div></div>`;
  }
}
