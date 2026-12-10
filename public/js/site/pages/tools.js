import { SESSIONS, sessionState, PRODUCTS, CURRENCIES, RATES } from '../data.js';
import { icons } from '../icons.js';
import { esc } from '../utils.js';
import { t, i18n } from '../i18n.js';

export async function renderTools(view, ctx) {
  view.innerHTML = `<div class="page">
    <div class="page-head">
      <h1>${t('Tools Trader')}</h1>
      <p>${t('Jam sesi pasar dan kalkulator profit.')}</p>
    </div>

    <button class="tools-banner" id="tools-copy">
      <span class="tb-ico">${icons.user}</span>
      <span class="tb-txt"><strong>${t('Copy Trade')}</strong><span>${t('Ikuti strategi trader profesional')}</span></span>
      <span class="tb-arrow">${icons.chevronRight}</span>
    </button>

    <div class="seg-tabs" id="tool-tabs">
      <button class="seg-tab active" data-tab="sesi">${t('Jam Sesi')}</button>
      <button class="seg-tab" data-tab="kalkulator">${t('Kalkulator')}</button>
    </div>

    <div id="tool-body"></div>
  </div>`;

  const body = view.querySelector('#tool-body');
  view.querySelector('#tools-copy').addEventListener('click', () => ctx?.navigate?.('copy'));
  let tab = 'sesi';
  let timer = null;

  view.querySelectorAll('.seg-tab').forEach((b) => {
    b.addEventListener('click', () => {
      tab = b.dataset.tab;
      view.querySelectorAll('.seg-tab').forEach((x) => x.classList.toggle('active', x === b));
      paint();
    });
  });

  function paint() {
    if (timer) { clearInterval(timer); timer = null; }
    if (tab === 'sesi') renderSessions();
    else renderCalculator();
  }

  function renderSessions() {
    body.innerHTML = `
      <div class="card session-card">
        <div class="sc-head">
          <div>
            <h3>${t('Jam Sesi Pasar')}</h3>
            <span class="hint" id="sess-clock"></span>
          </div>
          <span class="live-dot">${t('Live')}</span>
        </div>
        <div class="session-map">
          <img src="/img/world-map.svg" alt="${t('Peta dunia')}" />
          ${SESSIONS.map((s) => `<span class="map-pin" data-pin="${s.id}" style="left:${((s.lng + 180) / 360) * 100}%;top:${((90 - s.lat) / 180) * 100}%"><i></i><b>${s.city}</b></span>`).join('')}
        </div>
        <div class="session-rows" id="sess-rows"></div>
      </div>
      <div class="card">
        <h3 class="card-title">${t('Garis Waktu 24 Jam (WIB)')}</h3>
        <div class="session-bars" id="sess-bars"></div>
      </div>`;

    const paintState = () => {
      const now = new Date();
      const clock = body.querySelector('#sess-clock');
      if (!clock) return;
      clock.textContent = `${now.toLocaleTimeString(i18n.locale, { hour: '2-digit', minute: '2-digit', second: '2-digit' })} WIB`;

      body.querySelectorAll('[data-pin]').forEach((pin) => {
        const s = SESSIONS.find((x) => x.id === pin.dataset.pin);
        pin.classList.toggle('open', sessionState(s, now).isOpen);
      });

      const rows = body.querySelector('#sess-rows');
      rows.innerHTML = SESSIONS.map((s) => {
        const { isOpen } = sessionState(s, now);
        const local = new Date(now.toLocaleString('en-US', { timeZone: s.tz }))
          .toLocaleTimeString(i18n.locale, { hour: '2-digit', minute: '2-digit' });
        const openWib = ((s.open + 7) % 24 + 24) % 24;
        const closeWib = ((s.close + 7) % 24 + 24) % 24;
        return `<div class="session-row ${isOpen ? 'open' : ''}">
          <span class="sr-flag">${s.flag}</span>
          <div class="sr-info">
            <strong>${s.name}</strong>
            <span>${String(openWib).padStart(2, '0')}:00–${String(closeWib).padStart(2, '0')}:00 WIB · ${t('lokal')} ${local}</span>
          </div>
          <span class="sr-state">${isOpen ? t('Open') : t('Closed')}</span>
        </div>`;
      }).join('');

      const bars = body.querySelector('#sess-bars');
      const utcH = now.getUTCHours() + now.getUTCMinutes() / 60;
      bars.innerHTML = SESSIONS.map((s) => {
        const start = ((s.open + 7) % 24 + 24) % 24;
        const dur = ((s.close - s.open + 24) % 24) || 24;
        const segs = start + dur <= 24
          ? [{ left: start, width: dur }]
          : [{ left: start, width: 24 - start }, { left: 0, width: start + dur - 24 }];
        return `<div class="sb-row">
          <span class="sb-name">${s.flag} ${s.name}</span>
          <div class="sb-track">
            ${segs.map((g) => `<span class="sb-fill" style="left:${(g.left / 24) * 100}%;width:${(g.width / 24) * 100}%"></span>`).join('')}
            <span class="sb-now" style="left:${(((utcH + 7) % 24) / 24) * 100}%"></span>
          </div>
        </div>`;
      }).join('');
    };

    paintState();
    timer = setInterval(paintState, 1000);
  }

  function renderCalculator() {
    body.innerHTML = `
      <div class="card calc-card">
        <h3 class="card-title">${t('Kalkulator Profit')}</h3>
        <div class="field">
          <label>${t('Produk')}</label>
          <select id="c-product">${PRODUCTS.map((p) => `<option value="${p.id}">${p.label}</option>`).join('')}</select>
        </div>
        <div class="field">
          <label>${t('Mata Uang Akun')}</label>
          <select id="c-currency">${CURRENCIES.map((c) => `<option value="${c.id}">${c.label}</option>`).join('')}</select>
        </div>
        <div class="field">
          <label>${t('Jumlah Lot')}</label>
          <input id="c-lot" type="number" step="0.01" min="0" value="0.10" inputmode="decimal" />
        </div>
        <div class="field">
          <label>${t('Arah Posisi')}</label>
          <div class="side-toggle" id="c-side">
            <button type="button" data-side="buy" class="active">${t('Buy')}</button>
            <button type="button" data-side="sell">${t('Sell')}</button>
          </div>
        </div>
        <div class="field-row">
          <div class="field">
            <label>${t('Open Price')}</label>
            <input id="c-open" type="number" step="any" min="0" placeholder="0.00" inputmode="decimal" />
          </div>
          <div class="field">
            <label>${t('Close Price')}</label>
            <input id="c-close" type="number" step="any" min="0" placeholder="0.00" inputmode="decimal" />
          </div>
        </div>
        <div class="calc-actions">
          <button class="btn btn-primary" id="c-run">${icons.target} ${t('Hitung')}</button>
          <button class="btn btn-ghost" id="c-reset">${icons.refresh} ${t('Reset')}</button>
        </div>
      </div>
      <div id="c-result"></div>`;

    let side = 'buy';
    const $ = (sel) => body.querySelector(sel);

    body.querySelectorAll('#c-side button').forEach((b) => {
      b.addEventListener('click', () => {
        side = b.dataset.side;
        body.querySelectorAll('#c-side button').forEach((x) => x.classList.toggle('active', x === b));
        if ($('#c-open').value && $('#c-close').value) compute();
      });
    });

    function compute() {
      const product = PRODUCTS.find((p) => p.id === $('#c-product').value);
      const currency = $('#c-currency').value;
      const lot = Number($('#c-lot').value) || 0;
      const open = Number($('#c-open').value) || 0;
      const close = Number($('#c-close').value) || 0;
      const out = $('#c-result');

      if (!lot || !open || !close) {
        out.innerHTML = `<div class="calc-empty">${t('Isi lot, open price, dan close price untuk melihat hasil.')}</div>`;
        return;
      }

      const diff = side === 'buy' ? close - open : open - close;
      const pips = diff / (product.digits >= 4 ? 0.0001 : product.digits === 3 ? 0.001 : 0.01);
      const profitQuote = diff * product.contract * lot;
      let profit = profitQuote;
      if (product.quote !== currency) {
        profit = (profitQuote / (RATES[product.quote] || 1)) * (RATES[currency] || 1);
      }
      const sym = CURRENCIES.find((c) => c.id === currency)?.symbol || '';
      const fmt = (v) => `${v < 0 ? '-' : ''}${sym}${Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      const win = profit >= 0;

      out.innerHTML = `<div class="calc-out ${win ? 'win' : 'loss'}">
        <span class="co-label">${win ? t('Estimasi Profit') : t('Estimasi Loss')}</span>
        <strong class="co-value">${fmt(profit)}</strong>
        <span class="co-sub">${side === 'buy' ? t('Buy') : t('Sell')} ${product.id} · ${lot} lot</span>
      </div>
      <div class="card calc-detail">
        <div class="cd-row"><span>${t('Selisih harga')}</span><b>${diff.toFixed(product.digits)}</b></div>
        <div class="cd-row"><span>${t('Pips')}</span><b>${pips.toLocaleString('en-US', { maximumFractionDigits: 1 })}</b></div>
        <div class="cd-row"><span>${t('Nilai per pip')}</span><b>${fmt(Math.abs(profit) / Math.max(Math.abs(pips), 1))}</b></div>
        <div class="cd-row"><span>${t('Kontrak')}</span><b>${product.contract.toLocaleString('en-US')} / lot</b></div>
        <div class="cd-row"><span>${t('Profit kotor ({quote})', { quote: product.quote })}</span><b>${product.quote === currency ? fmt(profitQuote) : `${product.quote} ${profitQuote.toLocaleString('en-US', { maximumFractionDigits: 2 })}`}</b></div>
      </div>
      <p class="source-note">${t('Estimasi memakai kurs indikatif. Profit sebenarnya mengikuti harga broker Anda.')}</p>`;
    }

    $('#c-run').addEventListener('click', compute);
    $('#c-reset').addEventListener('click', () => {
      $('#c-lot').value = '0.10';
      $('#c-open').value = '';
      $('#c-close').value = '';
      side = 'buy';
      body.querySelectorAll('#c-side button').forEach((x) => x.classList.toggle('active', x.dataset.side === 'buy'));
      $('#c-result').innerHTML = '';
    });
    ['#c-lot', '#c-open', '#c-close'].forEach((sel) => {
      $(sel).addEventListener('input', () => {
        if ($('#c-open').value && $('#c-close').value) compute();
      });
    });
    $('#c-product').addEventListener('change', () => {
      if ($('#c-open').value && $('#c-close').value) compute();
    });
    $('#c-currency').addEventListener('change', () => {
      if ($('#c-open').value && $('#c-close').value) compute();
    });
  }

  paint();
  return () => { if (timer) clearInterval(timer); };
}
