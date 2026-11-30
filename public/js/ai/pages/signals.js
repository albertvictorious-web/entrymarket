import { api } from '../api.js';
import { icons } from '../icons.js';
import { toast } from '../ui.js';
import { esc, num } from '../utils.js';
import { card, empty, loading, errorCard } from '../components.js';

const STATUS_CLASS = { ELIGIBLE: 'ok', WAIT: 'warn', NO_TRADE: 'muted' };

export async function renderSignals(root, ctx) {
  root.innerHTML = loading('Menganalisis M15 + H1 + H4…');
  let signals = [];
  let busy = false;

  try {
    const data = await api.get('/ai-trading/signals');
    signals = data.signals || [];
    const settings = data.settings;

    root.innerHTML = `
      ${card('AI Signals', `Ambang entry ${settings.minScore} · wait ${settings.waitScore}`, signals.length ? `<div class="signal-list">
        ${signals.map((s) => `
          <div class="signal ${STATUS_CLASS[s.status] || ''}">
            <div class="sig-top">
              <div class="sig-sym">
                <strong>${esc(s.symbol)}</strong>
                <span>${esc(s.label)} · ${s.timeframe} + ${s.confirmations.join('/')}</span>
              </div>
              <span class="sig-dir ${s.direction === 'BUY' ? 'buy' : s.direction === 'SELL' ? 'sell' : 'none'}">${s.direction}</span>
            </div>
            <div class="sig-score">
              <div class="sig-bar"><i style="width:${s.score}%"></i></div>
              <span>${s.score}/100 · ${s.status}</span>
            </div>
            <div class="sig-grid">
              <div><span>Entry</span><strong>${num(s.entry, 4)}</strong></div>
              <div><span>SL</span><strong>${s.stopLoss ? num(s.stopLoss, 4) : '—'}</strong></div>
              <div><span>TP</span><strong>${s.takeProfit ? num(s.takeProfit, 4) : '—'}</strong></div>
              <div><span>R:R</span><strong>${s.riskReward}</strong></div>
              <div><span>ML Prob</span><strong>${(s.mlProbability * 100).toFixed(1)}%</strong></div>
              <div><span>Regime</span><strong>${esc(s.marketRegime)}</strong></div>
            </div>
            <p class="sig-note">${esc(s.explanation)}</p>
            <div class="sig-actions">
              <button class="btn btn-primary btn-sm" data-exec="${esc(s.id)}" ${s.status !== 'ELIGIBLE' ? 'disabled' : ''}>${icons.target} Kirim ke Akun</button>
            </div>
          </div>`).join('')}
      </div>` : empty('Belum ada sinyal. Coba muat ulang.'))}
      <p class="hint" style="margin-top:14px">ML Probability adalah proxy yang dikalibrasi dari skor sinyal, bukan model machine learning terlatih dan bukan jaminan profit.</p>`;

    root.querySelectorAll('[data-exec]').forEach((b) => {
      b.addEventListener('click', async () => {
        if (busy) return;
        const signal = signals.find((s) => s.id === b.dataset.exec);
        if (!signal) return;
        busy = true;
        b.disabled = true;
        try {
          const res = await api.post(`/ai-trading/signals/${signal.id}/execute`, { signal });
          const ok = res.results.filter((x) => x.approved).length;
          toast(`${ok} akun mengeksekusi ${signal.symbol} ${signal.direction}`, ok ? 'success' : 'error');
          if (ok) ctx.navigate('positions');
        } catch (e) {
          toast(e.message, 'error');
        } finally {
          busy = false;
          b.disabled = false;
        }
      });
    });
  } catch (e) {
    root.innerHTML = errorCard(e.message);
  }
}
