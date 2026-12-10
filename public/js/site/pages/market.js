import { getQuotes, getSignals } from '../data.js';
import { startLive, stopLive, subscribe, fmtLive } from '../live.js';
import { icons } from '../icons.js';
import { esc, fmtPrice, timeAgo } from '../utils.js';
import { skeleton } from '../ui.js';
import { t } from '../i18n.js';
import { openSignal } from '../signal.js';

const SIGNAL = {
  buy: { label: 'Buy', cls: 'up' },
  sell: { label: 'Sell', cls: 'down' },
  neutral: { label: 'Netral', cls: 'flat' },
};

const TREND_LABEL = { uptrend: 'Uptrend', downtrend: 'Downtrend', sideways: 'Sideways' };

export async function renderMarket(view, ctx) {
  view.innerHTML = `<div class="page">
    <div class="page-head">
      <h1>${t('Pasar')}</h1>
      <p>${t('Harga realtime, analisis teknikal, dan ringkasan pasar.')}</p>
    </div>

    <div class="seg-tabs" id="market-tabs">
      <button class="seg-tab active" data-tab="harga">${t('Harga')}</button>
      <button class="seg-tab" data-tab="analisis">${t('Analisis')}</button>
    </div>

    <div id="market-body"></div>
  </div>`;

  const body = view.querySelector('#market-body');
  let tab = 'harga';
  let offLive = null;

  view.querySelectorAll('.seg-tab').forEach((b) => {
    b.addEventListener('click', () => {
      tab = b.dataset.tab;
      view.querySelectorAll('.seg-tab').forEach((x) => x.classList.toggle('active', x === b));
      paint();
    });
  });

  function paint() {
    if (tab === 'harga') renderQuotes();
    else renderAnalysis();
  }

  async function renderQuotes() {
    body.innerHTML = `<div class="card">${skeleton(220)}</div>`;
    try {
      const quotes = await getQuotes(true);
      const groups = [
        { id: 'commodity', label: 'Komoditas' },
        { id: 'forex', label: 'Forex' },
        { id: 'crypto', label: 'Kripto' },
      ];
      body.innerHTML = groups.map((g) => {
        const list = quotes.filter((q) => q.group === g.id);
        if (!list.length) return '';
        return `<section class="section">
          <div class="section-head"><h2>${t(g.label)}</h2></div>
          <div class="card quote-list">
            ${list.map((q) => {
              const up = q.percent >= 0;
              return `<button class="quote-row" data-tick="${esc(q.short)}" data-open="${esc(q.short)}">
                <div class="qr-left">
                  <strong>${esc(q.short)}</strong>
                  <span>${esc(q.label)}</span>
                </div>
                <div class="qr-right">
                  <strong data-price>${fmtPrice(q.price)}</strong>
                  <span class="${up ? 'up' : 'down'}" data-chg>${up ? '+' : ''}${q.percent.toFixed(2)}%</span>
                </div>
              </button>`;
            }).join('')}
          </div>
        </section>`;
      }).join('') + `<div class="source-note">${t('Harga indikatif · klik simbol untuk membuka chart')}</div>`;

      body.querySelectorAll('[data-open]').forEach((row) => {
        row.addEventListener('click', () => ctx?.navigate?.(`chart/${row.dataset.open}`));
      });

      startLive();
      if (typeof offLive === 'function') offLive();
      offLive = subscribe((state) => {
        body.querySelectorAll('[data-tick]').forEach((row) => {
          const q = state.get(row.dataset.tick);
          if (!q) return;
          const priceEl = row.querySelector('[data-price]');
          const chgEl = row.querySelector('[data-chg]');
          const prev = Number(priceEl.dataset.raw || 0);
          priceEl.textContent = fmtLive(q.price, q.digits);
          priceEl.dataset.raw = String(q.price);
          priceEl.classList.remove('tick-up', 'tick-down');
          if (prev && q.price > prev) priceEl.classList.add('tick-up');
          else if (prev && q.price < prev) priceEl.classList.add('tick-down');
          const up = q.percent >= 0;
          chgEl.textContent = `${up ? '+' : ''}${q.percent.toFixed(2)}%`;
          chgEl.className = `${up ? 'up' : 'down'}`;
        });
      });
    } catch (e) {
      body.innerHTML = `<div class="empty">${esc(e.message)}</div>`;
    }
  }

  async function renderAnalysis() {
    body.innerHTML = `<div class="card">${skeleton(200)}</div>`;
    try {
      const data = await getSignals(true);
      const items = data.items;
      if (!items.length) { body.innerHTML = `<div class="empty">${t('Analisis belum tersedia')}</div>`; return; }
      body.innerHTML = `<div class="analysis-list">
        ${items.map((a) => {
          const sig = SIGNAL[a.signal] || SIGNAL.neutral;
          return `<button class="analysis-row" data-signal="${a.id}">
            <div class="ar-top">
              <div>
                <strong>${esc(a.symbol)}</strong>
                <span class="ar-label">${esc(a.term || 'Intraday')}</span>
              </div>
              <span class="pill ${sig.cls}">${t(sig.label)}</span>
            </div>
            <div class="ar-title">${esc(a.title)}</div>
            <div class="ar-summary">${esc(a.summary)}</div>
            <div class="ar-meta">
              <span>${esc(a.author)}</span>
              <span>${timeAgo(a.published)}</span>
            </div>
          </button>`;
        }).join('')}
      </div>
      <div class="source-note">${t('Signal & analisis harian · bukan rekomendasi trading')}</div>`;

      body.querySelectorAll('[data-signal]').forEach((b) => {
        b.addEventListener('click', () => openSignal(b.dataset.signal));
      });
    } catch (e) {
      body.innerHTML = `<div class="empty">${esc(e.message)}</div>`;
    }
  }

  paint();

  return () => {
    if (typeof offLive === 'function') offLive();
    stopLive();
  };
}
