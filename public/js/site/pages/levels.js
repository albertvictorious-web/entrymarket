import { getLevels } from '../data.js';
import { esc, fmtPrice } from '../utils.js';
import { skeleton, openSheet } from '../ui.js';
import { t } from '../i18n.js';

const GROUPS = [
  { id: 'forex', label: 'Forex' },
  { id: 'commodity', label: 'Komoditas' },
  { id: 'crypto', label: 'Kripto' },
];

/* Posisi harga dalam rentang support–resistance terdekat (0–100%). */
function positionPct(price, support, resistance) {
  if (!Number.isFinite(support) || !Number.isFinite(resistance) || resistance <= support) return 50;
  const pct = ((price - support) / (resistance - support)) * 100;
  return Math.max(0, Math.min(100, pct));
}

function rangeBar(item) {
  const sup = item.nearest.support?.value;
  const res = item.nearest.resistance?.value;
  const pct = positionPct(item.price, sup, res);
  return `<div class="sr-bar">
    <span class="sr-bar-fill" style="width:${pct}%"></span>
    <span class="sr-bar-dot" style="left:${pct}%"></span>
  </div>`;
}

export async function renderLevels(view) {
  view.innerHTML = `<div class="page">
    <div class="page-head">
      <h1>${t('Support & Resistance')}</h1>
      <p>${t('Level kunci per simbol: pivot, Fibonacci, Camarilla, dan rentang harga.')}</p>
    </div>
    <div id="levels-body">${skeleton(220)}</div>
  </div>`;

  const body = view.querySelector('#levels-body');

  try {
    const data = await getLevels();
    const items = data.items || [];
    if (!items.length) { body.innerHTML = `<div class="empty">${t('Level belum tersedia')}</div>`; return; }

    body.innerHTML = GROUPS.map((g) => {
      const list = items.filter((i) => i.group === g.id);
      if (!list.length) return '';
      return `<section class="section">
        <div class="section-head"><h2>${t(g.label)}</h2></div>
        <div class="sr-list">
          ${list.map((i) => `
            <button class="sr-row" data-levels="${esc(i.short)}">
              <div class="sr-top">
                <div class="sr-id">
                  <strong>${esc(i.short)}</strong>
                  <span>${esc(i.label)}</span>
                </div>
                <div class="sr-quote">
                  <strong>${fmtPrice(i.price)}</strong>
                  <span class="${i.change >= 0 ? 'up' : 'down'}">${i.change >= 0 ? '+' : ''}${Number(i.change || 0).toFixed(2)}%</span>
                </div>
              </div>
              <div class="sr-levels">
                <div class="sr-lv res">
                  <span>${t('Resistance')}</span>
                  <strong>${fmtPrice(i.nearest.resistance?.value)}</strong>
                  <em>${esc(i.nearest.resistance?.name || '—')}</em>
                </div>
                <div class="sr-lv sup">
                  <span>${t('Support')}</span>
                  <strong>${fmtPrice(i.nearest.support?.value)}</strong>
                  <em>${esc(i.nearest.support?.name || '—')}</em>
                </div>
              </div>
              ${rangeBar(i)}
            </button>`).join('')}
        </div>
      </section>`;
    }).join('') + `<div class="source-note">${t('Level dihitung otomatis dari data pasar · bukan rekomendasi trading')}</div>`;

    body.querySelectorAll('[data-levels]').forEach((b) => {
      b.addEventListener('click', () => {
        const item = items.find((x) => x.short === b.dataset.levels);
        if (item) openLevels(item);
      });
    });
  } catch (e) {
    body.innerHTML = `<div class="empty">${esc(e.message)}</div>`;
  }
}

function levelRow(label, value, price) {
  const cls = value === null ? '' : value > price ? 'res' : 'sup';
  return `<div class="srd-line ${cls}">
    <span>${esc(label)}</span>
    <strong>${fmtPrice(value)}</strong>
  </div>`;
}

export function openLevels(item) {
  const p = item.price;
  openSheet({
    title: `${item.short} · ${t('Support & Resistance')}`,
    body: `<div class="srd">
      <div class="srd-head">
        <div>
          <strong class="srd-price">${fmtPrice(p)}</strong>
          <span class="${item.change >= 0 ? 'up' : 'down'}">${item.change >= 0 ? '+' : ''}${Number(item.change || 0).toFixed(2)}%</span>
        </div>
        <span class="srd-label">${esc(item.label)}</span>
      </div>

      <div class="srd-nearest">
        <div class="res"><span>${t('Resistance terdekat')}</span><strong>${fmtPrice(item.nearest.resistance?.value)}</strong><em>${esc(item.nearest.resistance?.name || '—')}</em></div>
        <div class="sup"><span>${t('Support terdekat')}</span><strong>${fmtPrice(item.nearest.support?.value)}</strong><em>${esc(item.nearest.support?.name || '—')}</em></div>
      </div>

      <h4 class="srd-title">${t('Pivot Klasik')}</h4>
      <div class="srd-table">
        ${levelRow('R3', item.classic.r3, p)}
        ${levelRow('R2', item.classic.r2, p)}
        ${levelRow('R1', item.classic.r1, p)}
        ${levelRow('Pivot', item.classic.pivot, p)}
        ${levelRow('S1', item.classic.s1, p)}
        ${levelRow('S2', item.classic.s2, p)}
        ${levelRow('S3', item.classic.s3, p)}
      </div>

      <h4 class="srd-title">${t('Pivot Fibonacci')}</h4>
      <div class="srd-table">
        ${levelRow('R3', item.fibonacci.r3, p)}
        ${levelRow('R2', item.fibonacci.r2, p)}
        ${levelRow('R1', item.fibonacci.r1, p)}
        ${levelRow('S1', item.fibonacci.s1, p)}
        ${levelRow('S2', item.fibonacci.s2, p)}
        ${levelRow('S3', item.fibonacci.s3, p)}
      </div>

      <h4 class="srd-title">${t('Pivot Camarilla')}</h4>
      <div class="srd-table">
        ${levelRow('R3', item.camarilla.r3, p)}
        ${levelRow('R2', item.camarilla.r2, p)}
        ${levelRow('R1', item.camarilla.r1, p)}
        ${levelRow('S1', item.camarilla.s1, p)}
        ${levelRow('S2', item.camarilla.s2, p)}
        ${levelRow('S3', item.camarilla.s3, p)}
      </div>

      <h4 class="srd-title">${t('Pivot per Timeframe')}</h4>
      <div class="srd-frames">
        ${item.frames.map((f) => `<div class="srd-frame">
          <span>${f.label}</span>
          <div><em>R1</em><b>${fmtPrice(f.r1)}</b></div>
          <div><em>P</em><b>${fmtPrice(f.pivot)}</b></div>
          <div><em>S1</em><b>${fmtPrice(f.s1)}</b></div>
        </div>`).join('')}
      </div>

      <h4 class="srd-title">${t('Rentang Harga')}</h4>
      <div class="srd-table">
        ${item.ranges.map((r) => `<div class="srd-line range">
          <span>${esc(r.label)}</span>
          <strong><em class="hi">${fmtPrice(r.high)}</em> / <em class="lo">${fmtPrice(r.low)}</em></strong>
        </div>`).join('')}
      </div>

      <h4 class="srd-title">${t('Volatilitas (ATR)')}</h4>
      <div class="srd-atr">
        <div><span>ATR 1J</span><strong>${fmtPrice(item.atr.h1)}</strong></div>
        <div><span>ATR 4J</span><strong>${fmtPrice(item.atr.h4)}</strong></div>
      </div>

      <p class="detail-note">${t('Level dihitung otomatis dari data pasar · bukan rekomendasi trading')}</p>
    </div>`,
  });
}
