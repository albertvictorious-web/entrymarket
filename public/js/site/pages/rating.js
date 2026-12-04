import { getRatings } from '../data.js';
import { icons } from '../icons.js';
import { esc, fmtPrice } from '../utils.js';
import { skeleton, openSheet } from '../ui.js';
import { t } from '../i18n.js';

const GROUPS = [
  { id: 'forex', label: 'Forex' },
  { id: 'commodity', label: 'Komoditas' },
  { id: 'crypto', label: 'Kripto' },
];

const FRAME_LABEL = { '5': '5m', '15': '15m', '60': '1J', '240': '4J', '1W': '1M', '1M': '1B' };

/* Nilai indikator: presisi menyesuaikan besaran agar tidak tampil 0.00. */
function fmtInd(v) {
  if (v === null || v === undefined) return '—';
  const n = Number(v);
  if (!Number.isFinite(n)) return '—';
  const abs = Math.abs(n);
  if (abs === 0) return '0';
  if (abs < 0.01) return n.toExponential(2);
  if (abs < 1) return n.toFixed(4);
  if (abs < 100) return n.toFixed(2);
  return n.toFixed(2);
}

function pill(rating) {
  return `<span class="pill ${rating.cls}">${t(rating.label)}</span>`;
}

function gauge(score) {
  /* Jarum penilaian: -1 (jual kuat) … +1 (beli kuat). */
  const pct = Math.round(((Number(score) || 0) + 1) * 50);
  return `<div class="tr-gauge"><span class="tr-gauge-fill" style="width:${pct}%"></span><span class="tr-gauge-dot" style="left:${pct}%"></span></div>`;
}

export async function renderRating(view) {
  view.innerHTML = `<div class="page">
    <div class="page-head">
      <h1>${t('Technical Rating')}</h1>
      <p>${t('Ringkasan bias teknikal multi-timeframe dari indikator dan moving average.')}</p>
    </div>
    <div id="rating-body">${skeleton(220)}</div>
  </div>`;

  const body = view.querySelector('#rating-body');

  try {
    const data = await getRatings();
    const items = data.items || [];
    if (!items.length) { body.innerHTML = `<div class="empty">${t('Rating belum tersedia')}</div>`; return; }

    body.innerHTML = GROUPS.map((g) => {
      const list = items.filter((i) => i.group === g.id);
      if (!list.length) return '';
      return `<section class="section">
        <div class="section-head"><h2>${t(g.label)}</h2></div>
        <div class="tr-list">
          ${list.map((i) => `
            <button class="tr-row" data-rating="${esc(i.short)}">
              <div class="tr-main">
                <div class="tr-id">
                  <strong>${esc(i.short)}</strong>
                  <span>${esc(i.label)}</span>
                </div>
                <div class="tr-quote">
                  <strong>${fmtPrice(i.price)}</strong>
                  <span class="${i.change >= 0 ? 'up' : 'down'}">${i.change >= 0 ? '+' : ''}${Number(i.change || 0).toFixed(2)}%</span>
                </div>
              </div>
              <div class="tr-frames">
                ${i.frames.map((f) => `<span class="tr-frame ${f.cls}">
                  <em>${FRAME_LABEL[f.id] || f.label}</em>
                  <b>${t(f.label)}</b>
                </span>`).join('')}
              </div>
              ${gauge(i.score)}
            </button>`).join('')}
        </div>
      </section>`;
    }).join('') + `<div class="source-note">${t('Rating dihitung otomatis dari indikator teknikal · bukan rekomendasi trading')}</div>`;

    body.querySelectorAll('[data-rating]').forEach((b) => {
      b.addEventListener('click', () => {
        const item = items.find((x) => x.short === b.dataset.rating);
        if (item) openRating(item);
      });
    });
  } catch (e) {
    body.innerHTML = `<div class="empty">${esc(e.message)}</div>`;
  }
}

export function openRating(item) {
  const oscBuy = item.oscillators.filter((o) => o.score > 0).length;
  const oscSell = item.oscillators.filter((o) => o.score < 0).length;
  const maBuy = item.movingAverages.filter((o) => o.score > 0).length;
  const maSell = item.movingAverages.filter((o) => o.score < 0).length;

  openSheet({
    title: `${item.short} · ${t('Technical Rating')}`,
    body: `<div class="tr-detail">
      <div class="trd-head">
        <div>
          <strong class="trd-price">${fmtPrice(item.price)}</strong>
          <span class="${item.change >= 0 ? 'up' : 'down'}">${item.change >= 0 ? '+' : ''}${Number(item.change || 0).toFixed(2)}%</span>
        </div>
        ${pill({ label: item.rating, cls: item.cls })}
      </div>

      <div class="trd-frames">
        ${item.frames.map((f) => `<div class="trd-frame">
          <span>${FRAME_LABEL[f.id] || f.label}</span>
          <b class="${f.cls}">${t(f.label)}</b>
        </div>`).join('')}
      </div>

      <div class="trd-summary">
        <div><span>${t('Oscillator')}</span><strong>${oscBuy} ${t('Beli')} · ${oscSell} ${t('Jual')}</strong></div>
        <div><span>${t('Moving Average')}</span><strong>${maBuy} ${t('Beli')} · ${maSell} ${t('Jual')}</strong></div>
      </div>

      <h4 class="trd-title">${t('Oscillator')}</h4>
      <div class="trd-table">
        ${item.oscillators.map((o) => `<div class="trd-line">
          <span>${esc(o.name)}</span>
          <em>${fmtInd(o.value)}</em>
          <b class="${o.cls}">${t(o.label)}</b>
        </div>`).join('')}
      </div>

      <h4 class="trd-title">${t('Moving Average')}</h4>
      <div class="trd-table">
        ${item.movingAverages.map((o) => `<div class="trd-line">
          <span>${esc(o.name)}</span>
          <em>${o.value === null ? '—' : fmtPrice(o.value)}</em>
          <b class="${o.cls}">${t(o.label)}</b>
        </div>`).join('')}
      </div>

      <h4 class="trd-title">${t('Pivot Klasik')}</h4>
      <div class="trd-pivot">
        <div><span>S1</span><strong>${fmtPrice(item.pivot.s1)}</strong></div>
        <div><span>Pivot</span><strong>${fmtPrice(item.pivot.middle)}</strong></div>
        <div><span>R1</span><strong>${fmtPrice(item.pivot.r1)}</strong></div>
      </div>

      <p class="detail-note">${t('Rating dihitung otomatis dari indikator teknikal · bukan rekomendasi trading')}</p>
    </div>`,
  });
}
