import { getSignalDetail } from './data.js';
import { esc, timeAgo } from './utils.js';
import { skeleton, openSheet } from './ui.js';
import { t } from './i18n.js';

const SIGNAL = {
  buy: { label: 'Buy', cls: 'up' },
  sell: { label: 'Sell', cls: 'down' },
  neutral: { label: 'Netral', cls: 'flat' },
};

/* Detail signal KVB Analyst: ringkasan, chart, dan skenario lengkap. */
export function openSignal(id) {
  openSheet({
    title: t('Signal KVB Analyst'),
    body: `<div id="signal-body">${skeleton(180)}</div>`,
    onMount: async (sheet) => {
      const box = sheet.querySelector('#signal-body');
      try {
        const a = await getSignalDetail(id);
        const sig = SIGNAL[a.signal] || SIGNAL.neutral;
        const content = String(a.content || '')
          .replace(/<br\s*\/?>/gi, '\n')
          .replace(/<[^>]+>/g, '')
          .trim();
        box.innerHTML = `
          <div class="signal-hero">
            <div class="sh-top">
              <strong>${esc(a.symbol)}</strong>
              <span class="pill ${sig.cls}">${t(sig.label)}</span>
            </div>
            <h3>${esc(a.title)}</h3>
            <p>${esc(a.summary)}</p>
            <span class="sh-meta">${esc(a.term || 'Intraday')} · ${esc(a.author)} · ${timeAgo(a.published)}</span>
          </div>
          ${a.image ? `<img class="signal-chart" src="${esc(a.image)}" alt="${esc(a.symbol)}" loading="lazy" referrerpolicy="no-referrer" />` : ''}
          ${content ? `<div class="signal-content">${esc(content).replace(/\n/g, '<br/>')}</div>` : ''}
          <p class="detail-note">${t('Sumber: KVB Analyst (portal.kvb.co.id). Bukan rekomendasi trading.')}</p>`;
      } catch (e) {
        box.innerHTML = `<div class="empty">${esc(e.message)}</div>`;
      }
    },
  });
}
