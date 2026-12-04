import { getQuotes, getAnalysisList, getAnalysis } from '../data.js';
import { startLive, stopLive, subscribe, fmtLive } from '../live.js';
import { icons } from '../icons.js';
import { esc, fmtPrice, fmtDate } from '../utils.js';
import { sparkline, skeleton, openSheet } from '../ui.js';
import { t } from '../i18n.js';

const SIGNAL = {
  buy: { label: 'Buy', cls: 'up' },
  sell: { label: 'Sell', cls: 'down' },
  neutral: { label: 'Netral', cls: 'flat' },
};

const TREND_LABEL = { uptrend: 'Uptrend', downtrend: 'Downtrend', sideways: 'Sideways' };

export async function renderMarket(view) {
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
              return `<div class="quote-row" data-tick="${esc(q.short)}">
                <div class="qr-left">
                  <strong>${esc(q.short)}</strong>
                  <span>${esc(q.label)}</span>
                </div>
                <div class="qr-right">
                  <strong data-price>${fmtPrice(q.price)}</strong>
                  <span class="${up ? 'up' : 'down'}" data-chg>${up ? '+' : ''}${q.percent.toFixed(2)}%</span>
                </div>
              </div>`;
            }).join('')}
          </div>
        </section>`;
      }).join('') + `<div class="source-note">${t('Sumber: Twelve Data · diperbarui otomatis')}</div>`;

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
      const items = await getAnalysisList(true);
      if (!items.length) { body.innerHTML = `<div class="empty">${t('Analisis belum tersedia')}</div>`; return; }
      body.innerHTML = `<div class="analysis-list">
        ${items.map((a) => {
          const sig = SIGNAL[a.signal] || SIGNAL.neutral;
          return `<button class="analysis-row" data-symbol="${esc(a.short)}">
            <div class="ar-top">
              <div>
                <strong>${esc(a.short)}</strong>
                <span class="ar-label">${esc(a.label)}</span>
              </div>
              <span class="pill ${sig.cls}">${t(sig.label)}</span>
            </div>
            <div class="ar-mid">
              <span class="ar-price">${fmtPrice(a.price)}</span>
              <span class="${a.percent >= 0 ? 'up' : 'down'}">${a.percent >= 0 ? '+' : ''}${a.percent}%</span>
            </div>
            <div class="ar-spark">${sparkline(a.series, { width: 300, height: 60, id: `m-${a.short}`, color: a.percent >= 0 ? '#16a34a' : '#e11d48' })}</div>
            <div class="ar-meta">
              <span>${t(TREND_LABEL[a.trend] || a.trend)}</span>
              <span>RSI ${a.rsi14 ?? '—'}</span>
              <span>S/R ${fmtPrice(a.support)} / ${fmtPrice(a.resistance)}</span>
            </div>
          </button>`;
        }).join('')}
      </div>
      <div class="source-note">${t('Analisis indikator harian (SMA20/50, RSI14) · bukan rekomendasi trading')}</div>`;

      body.querySelectorAll('[data-symbol]').forEach((b) => {
        b.addEventListener('click', () => openDetail(b.dataset.symbol));
      });
    } catch (e) {
      body.innerHTML = `<div class="empty">${esc(e.message)}</div>`;
    }
  }

  async function openDetail(symbol) {
    openSheet({
      title: t('Analisis {symbol}', { symbol }),
      body: `<div id="detail-body">${skeleton(200)}</div>`,
      onMount: async (sheet) => {
        const box = sheet.querySelector('#detail-body');
        try {
          const a = await getAnalysis(symbol);
          const sig = SIGNAL[a.signal] || SIGNAL.neutral;
          box.innerHTML = `
            <div class="detail-hero">
              <div>
                <span class="dh-sym">${esc(a.symbol)}</span>
                <strong class="dh-price">${fmtPrice(a.price)}</strong>
                <span class="${a.percent >= 0 ? 'up' : 'down'}">${a.percent >= 0 ? '+' : ''}${a.percent}%</span>
              </div>
              <span class="pill ${sig.cls}">${t(sig.label)}</span>
            </div>
            <div class="detail-chart">${sparkline(a.series, { width: 320, height: 110, id: `d-${a.short}`, color: a.percent >= 0 ? '#16a34a' : '#e11d48' })}</div>
            <div class="detail-grid">
              <div><span>${t('SMA 20')}</span><strong>${fmtPrice(a.sma20)}</strong></div>
              <div><span>${t('SMA 50')}</span><strong>${fmtPrice(a.sma50)}</strong></div>
              <div><span>${t('RSI 14')}</span><strong>${a.rsi14 ?? '—'}</strong></div>
              <div><span>${t('Tren')}</span><strong>${t(TREND_LABEL[a.trend] || a.trend)}</strong></div>
              <div><span>${t('Support')}</span><strong>${fmtPrice(a.support)}</strong></div>
              <div><span>${t('Resistance')}</span><strong>${fmtPrice(a.resistance)}</strong></div>
            </div>
            <p class="detail-note">${t('Data harian per {date} · sumber {source}. Analisis indikator otomatis, bukan rekomendasi trading.', { date: a.updatedAt ? fmtDate(a.updatedAt) : '—', source: esc(a.source) })}</p>`;
        } catch (e) {
          box.innerHTML = `<div class="empty">${esc(e.message)}</div>`;
        }
      },
    });
  }

  paint();

  return () => {
    if (typeof offLive === 'function') offLive();
    stopLive();
  };
}
