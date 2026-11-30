import { api } from '../api.js';
import { icons } from '../icons.js';
import { toast } from '../ui.js';
import { esc, money, num } from '../utils.js';
import { statCard, card, empty, loading, errorCard } from '../components.js';

export async function renderOverview(root, ctx) {
  root.innerHTML = loading('Memuat overview…');
  try {
    const data = await api.get('/ai-trading/overview');
    const s = data.stats;
    ctx.setStatus(s.aiStatus);

    root.innerHTML = `
      <div class="grid grid-4">
        ${statCard('Total Balance', money(s.totalBalance), `${s.connected}/${s.totalAccounts} akun terhubung`, 'building')}
        ${statCard('Total Equity', money(s.totalEquity), `Floating ${money(s.floatingPnl)}`, 'chart')}
        ${statCard('P/L Hari Ini', money(s.todayPnl), `${s.openPositions} posisi terbuka`, 'wallet')}
        ${statCard('Win Rate', `${num(s.winRate, 1)}%`, `PF ${num(s.profitFactor)} · DD ${money(s.maxDrawdown)}`, 'trophy')}
      </div>

      <div class="grid grid-2" style="margin-top:16px">
        ${card('Status Akun MT5', `${s.totalAccounts} akun`, data.accounts.length ? `<div class="acc-list">
          ${data.accounts.map((a) => `
            <div class="acc-row">
              <span class="dot ${a.status === 'connected' ? 'on' : 'off'}"></span>
              <div class="acc-info">
                <strong>${esc(a.name)}</strong>
                <span>${esc(a.broker)} · ${esc(a.login)}</span>
              </div>
              <div class="acc-num">
                <strong>${money(a.equity, a.currency)}</strong>
                <span>${a.autoTrading ? 'Auto ON' : 'Auto OFF'}</span>
              </div>
            </div>`).join('')}
        </div>` : empty('Belum ada akun demo. Tambahkan di menu Akun MT5.'))}

        ${card('Kontrol Cepat', '', `<div class="quick">
          <button class="btn btn-primary" id="ov-scan">${icons.sparkle} Scan Sinyal Sekarang</button>
          <button class="btn btn-ghost" id="ov-auto">${data.settings.autoTrading ? 'Pause Auto Trading' : 'Aktifkan Auto Trading'}</button>
          <button class="btn btn-danger" id="ov-stop">${icons.shield} Emergency Stop</button>
        </div>
        <p class="hint" style="margin-top:14px">Semua eksekusi berjalan pada mode DEMO. Tidak ada order nyata yang dikirim ke broker.</p>`)}
      </div>

      ${card('Ringkasan Sistem', '', `<div class="kv-grid">
        <div><span>Total Trade</span><strong>${s.totalTrades}</strong></div>
        <div><span>Profit Factor</span><strong>${num(s.profitFactor)}</strong></div>
        <div><span>Max Drawdown</span><strong>${money(s.maxDrawdown)}</strong></div>
        <div><span>Risk / Trade</span><strong>${num(data.settings.riskPerTrade, 1)}%</strong></div>
        <div><span>Min Score Entry</span><strong>${data.settings.minScore}</strong></div>
        <div><span>Max Open</span><strong>${data.settings.maxOpenPositions}</strong></div>
      </div>`)}`;

    root.querySelector('#ov-scan').addEventListener('click', () => ctx.navigate('signals'));
    root.querySelector('#ov-auto').addEventListener('click', async () => {
      await api.patch('/ai-trading/settings', { autoTrading: !data.settings.autoTrading });
      toast(`Auto trading ${!data.settings.autoTrading ? 'diaktifkan' : 'dijeda'}`, 'success');
      renderOverview(root, ctx);
    });
    root.querySelector('#ov-stop').addEventListener('click', async () => {
      await api.patch('/ai-trading/settings', { emergencyStop: true, autoTrading: false });
      toast('Emergency stop aktif — semua eksekusi diblokir', 'error');
      renderOverview(root, ctx);
    });
  } catch (e) {
    root.innerHTML = errorCard(e.message);
  }
}
