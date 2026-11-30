import { api } from '../api.js';
import { toast } from '../ui.js';
import { esc, money, num, fmtDateTime } from '../utils.js';
import { card, empty, loading, errorCard } from '../components.js';

export async function renderPositions(root, ctx) {
  root.innerHTML = loading('Memuat posisi…');
  let positions = [];

  async function paint() {
    try {
      const [pos, tr] = await Promise.all([api.get('/ai-trading/positions'), api.get('/ai-trading/trades')]);
      positions = pos.positions || [];
      const trades = tr.trades || [];
      root.innerHTML = `
        ${card('Posisi Terbuka', `${positions.length} posisi`, positions.length ? `<div class="table-wrap"><table>
          <thead><tr><th>Simbol</th><th>Arah</th><th>Lot</th><th>Entry</th><th>SL</th><th>TP</th><th>Dibuka</th><th></th></tr></thead>
          <tbody>${positions.map((p) => `<tr>
            <td><strong>${esc(p.symbol)}</strong></td>
            <td><span class="pill ${p.direction === 'BUY' ? 'ok' : 'danger'}">${p.direction}</span></td>
            <td>${num(p.lot)}</td>
            <td>${num(p.entry, 4)}</td>
            <td>${num(p.stopLoss, 4)}</td>
            <td>${num(p.takeProfit, 4)}</td>
            <td class="hint">${fmtDateTime(p.openedAt)}</td>
            <td><button class="btn btn-ghost btn-sm" data-close="${p._id}">Close</button></td>
          </tr>`).join('')}</tbody>
        </table></div>` : empty('Tidak ada posisi terbuka.'))}

        ${card('Riwayat Trade', `${trades.length} trade`, trades.length ? `<div class="table-wrap"><table>
          <thead><tr><th>Simbol</th><th>Arah</th><th>Lot</th><th>Entry</th><th>Exit</th><th>P/L</th><th>Ditutup</th></tr></thead>
          <tbody>${trades.map((t) => `<tr>
            <td><strong>${esc(t.symbol)}</strong></td>
            <td>${t.direction}</td>
            <td>${num(t.lot)}</td>
            <td>${num(t.entry, 4)}</td>
            <td>${num(t.exit, 4)}</td>
            <td class="${t.pnl >= 0 ? 'up' : 'down'}">${money(t.pnl)}</td>
            <td class="hint">${fmtDateTime(t.closedAt)}</td>
          </tr>`).join('')}</tbody>
        </table></div>` : empty('Belum ada trade tertutup.'))}`;

      root.querySelectorAll('[data-close]').forEach((b) => {
        b.addEventListener('click', async () => {
          const p = positions.find((x) => x._id === b.dataset.close);
          b.disabled = true;
          try {
            await api.post(`/ai-trading/positions/${b.dataset.close}/close`, { price: p.entry });
            toast('Posisi ditutup', 'success');
            paint();
          } catch (e) {
            toast(e.message, 'error');
            b.disabled = false;
          }
        });
      });
    } catch (e) {
      root.innerHTML = errorCard(e.message);
    }
  }

  await paint();
}
