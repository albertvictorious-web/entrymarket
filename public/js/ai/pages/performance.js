import { api } from '../api.js';
import { esc, money, num } from '../utils.js';
import { statCard, card, empty, loading, errorCard } from '../components.js';

export async function renderPerformance(root, ctx) {
  root.innerHTML = loading('Menghitung performa…');
  try {
    const p = await api.get('/ai-trading/performance');
    root.innerHTML = `
      <div class="grid grid-4">
        ${statCard('Total Trade', String(p.totalTrades), `${p.wins} win · ${p.losses} loss`, 'chart')}
        ${statCard('Win Rate', `${num(p.winRate, 1)}%`, `Expectancy ${money(p.expectancy)}`, 'trophy')}
        ${statCard('Net Profit', money(p.netProfit), `GP ${money(p.grossProfit)} · GL ${money(p.grossLoss)}`, 'wallet')}
        ${statCard('Profit Factor', num(p.profitFactor), 'Gross profit / gross loss', 'target')}
      </div>

      <div class="grid grid-2" style="margin-top:16px">
        ${card('Per Simbol', '', Object.keys(p.bySymbol).length ? `<div class="table-wrap"><table>
          <thead><tr><th>Simbol</th><th>Trade</th><th>Win</th><th>P/L</th></tr></thead>
          <tbody>${Object.entries(p.bySymbol).map(([k, v]) => `<tr>
            <td><strong>${esc(k)}</strong></td><td>${v.trades}</td><td>${v.wins}</td>
            <td class="${v.pnl >= 0 ? 'up' : 'down'}">${money(v.pnl)}</td>
          </tr>`).join('')}</tbody>
        </table></div>` : empty('Belum ada data.'))}

        ${card('Per Sesi', '', `<div class="acc-list">
          ${Object.entries(p.bySession).map(([k, v]) => `<div class="acc-row">
            <span class="dot ${v >= 0 ? 'on' : 'off'}"></span>
            <div class="acc-info"><strong>${k}</strong></div>
            <div class="acc-num"><strong class="${v >= 0 ? 'up' : 'down'}">${money(v)}</strong></div>
          </div>`).join('')}
        </div>`)}
      </div>`;
  } catch (e) {
    root.innerHTML = errorCard(e.message);
  }
}
