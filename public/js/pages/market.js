import { api } from '../api.js';
import { icons } from '../icons.js';
import { esc, timeAgo } from '../utils.js';

const TABS = [
  { id: 'harga', label: 'Harga Pasar', icon: 'chart' },
  { id: 'analisa', label: 'Analisa', icon: 'sparkle' },
  { id: 'rating', label: 'Technical Rating', icon: 'target' },
  { id: 'levels', label: 'Support & Resistance', icon: 'chart' },
];

const GROUPS = [
  { id: 'forex', label: 'Forex' },
  { id: 'commodity', label: 'Komoditas' },
  { id: 'crypto', label: 'Kripto' },
];

const FRAME_LABEL = { '5': '5m', '15': '15m', '60': '1J', '240': '4J', '1W': '1M', '1M': '1B' };

const SIGNAL = {
  buy: { label: 'Buy', cls: 'up' },
  sell: { label: 'Sell', cls: 'down' },
  neutral: { label: 'Netral', cls: 'flat' },
};

const ENDPOINTS = {
  harga: '/market/quotes',
  analisa: '/market/signals',
  rating: '/market/ratings',
  levels: '/market/levels',
};

const cache = {};

function fmtPrice(v) {
  if (v === null || v === undefined || Number.isNaN(Number(v))) return '—';
  const n = Number(v);
  const d = Math.abs(n) < 10 ? 4 : 2;
  return n.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
}

function load(kind) {
  if (!cache[kind]) cache[kind] = api.get(ENDPOINTS[kind]);
  return cache[kind];
}

export async function renderMarket(root, ctx) {
  const initial = new URLSearchParams(location.hash.split('?')[1] || '').get('tab');
  let tab = TABS.some((t) => t.id === initial) ? initial : 'harga';

  root.innerHTML = `<div class="page">
    <div class="em-market">
      <div class="page-head">
        <h1>Pasar &amp; Analisa</h1>
        <p>Harga pasar, analisa harian, rating teknikal, dan level kunci — semua di dalam dashboard.</p>
      </div>
      <div class="seg-tabs" id="mk-tabs">
        ${TABS.map((t) => `<button class="seg-tab${t.id === tab ? ' active' : ''}" data-mtab="${t.id}">${t.label}</button>`).join('')}
      </div>
      <div id="mk-body"><div class="skeleton" style="height:200px;border-radius:14px"></div></div>
    </div>
  </div>`;

  const body = root.querySelector('#mk-body');

  async function paint() {
    body.innerHTML = '<div class="skeleton" style="height:200px;border-radius:14px"></div>';
    try {
      const data = await load(tab);
      if (tab === 'harga') paintHarga(data);
      else if (tab === 'analisa') paintAnalisa(data);
      else if (tab === 'rating') paintRating(data);
      else paintLevels(data);
    } catch (e) {
      body.innerHTML = `<div class="empty">${esc(e.message)}</div>`;
    }
  }

  /* ================= HARGA PASAR ================= */
  function paintHarga(data) {
    const quotes = data.quotes || [];
    body.innerHTML = `
      <div class="card-head" style="padding:0 0 10px">
        <div><h3>Harga Pasar</h3><div class="hint" style="color:rgba(255,255,255,.42)">Realtime · Twelve Data</div></div>
        <button class="btn btn-sm btn-glass" id="mk-refresh" style="background:rgba(255,255,255,.08);color:#fff;border:1px solid rgba(255,255,255,.14)">${icons.refresh} Refresh</button>
      </div>
      ${GROUPS.map((g) => {
        const list = quotes.filter((q) => q.group === g.id);
        if (!list.length) return '';
        return `<div class="qgroup-label">${g.label}</div>
          <div class="grid grid-3" style="margin-bottom:16px">
            ${list.map((q) => `
              <div class="qcard">
                <div class="qcard-top">
                  <span class="qcard-sym">${esc(q.short)}</span>
                  <span class="live-dot" style="opacity:${q.isOpen ? 1 : 0.25}"></span>
                </div>
                <div class="qcard-name">${esc(q.label || q.short)}</div>
                <div class="qcard-px">${fmtPrice(q.price)}</div>
                <div class="qcard-foot">
                  <span class="${q.percent >= 0 ? 'up' : 'down'}">${q.percent >= 0 ? '+' : ''}${Number(q.percent || 0).toFixed(2)}%</span>
                  <span class="qcard-hl">H ${fmtPrice(q.high)} · L ${fmtPrice(q.low)}</span>
                </div>
              </div>`).join('')}
          </div>`;
      }).join('') || '<div class="empty">Harga belum tersedia</div>'}
      <div class="source-note">Harga indikatif dari Twelve Data · bukan harga eksekusi broker</div>`;

    body.querySelector('#mk-refresh')?.addEventListener('click', async () => {
      cache.harga = null;
      body.querySelector('#mk-refresh').disabled = true;
      await paint();
    });
  }

  /* ================= ANALISA ================= */
  function paintAnalisa(data) {
    const items = data.items || [];
    if (!items.length) { body.innerHTML = '<div class="empty">Analisa belum tersedia</div>'; return; }
    body.innerHTML = `<div class="analysis-list">
      ${items.map((a) => {
        const s = SIGNAL[a.signal] || SIGNAL.neutral;
        return `<div class="analysis-row">
          <div class="ar-top">
            <div>
              <strong>${esc(a.symbol)}</strong>
              <span class="ar-label">${esc(a.term || 'Intraday')}</span>
            </div>
            <span class="pill ${s.cls}">${s.label}</span>
          </div>
          <div class="ar-title">${esc(a.title)}</div>
          ${a.summary ? `<div class="ar-summary">${esc(a.summary)}</div>` : ''}
          <div class="ar-meta">
            <span>${esc(a.author || 'KVB Analyst')}</span>
            <span>${a.published ? timeAgo(a.published) : ''}</span>
          </div>
        </div>`;
      }).join('')}
    </div>
    <div class="source-note">Signal &amp; analisa harian · bukan rekomendasi trading</div>`;
  }

  /* ================= TECHNICAL RATING ================= */
  function paintRating(data) {
    const items = data.items || [];
    if (!items.length) { body.innerHTML = '<div class="empty">Rating belum tersedia</div>'; return; }
    body.innerHTML = GROUPS.map((g) => {
      const list = items.filter((i) => i.group === g.id);
      if (!list.length) return '';
      return `<section class="section">
        <div class="section-head"><h2>${g.label}</h2></div>
        <div class="tr-list">
          ${list.map((i) => `
            <div class="tr-row">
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
                ${(i.frames || []).map((f) => `<span class="tr-frame ${f.cls}">
                  <em>${FRAME_LABEL[f.id] || f.label}</em>
                  <b>${esc(f.label)}</b>
                </span>`).join('')}
              </div>
              <div class="tr-gauge"><span class="tr-gauge-fill" style="width:${Math.round(((Number(i.score) || 0) + 1) * 50)}%"></span><span class="tr-gauge-dot" style="left:${Math.round(((Number(i.score) || 0) + 1) * 50)}%"></span></div>
            </div>`).join('')}
        </div>
      </section>`;
    }).join('') + '<div class="source-note">Rating dihitung otomatis dari indikator teknikal · bukan rekomendasi trading</div>';
  }

  /* ================= SUPPORT & RESISTANCE ================= */
  function paintLevels(data) {
    const items = data.items || [];
    if (!items.length) { body.innerHTML = '<div class="empty">Level belum tersedia</div>'; return; }
    body.innerHTML = GROUPS.map((g) => {
      const list = items.filter((i) => i.group === g.id);
      if (!list.length) return '';
      return `<section class="section">
        <div class="section-head"><h2>${g.label}</h2></div>
        <div class="sr-list">
          ${list.map((i) => {
            const sup = i.nearest?.support?.value;
            const res = i.nearest?.resistance?.value;
            const pct = Number.isFinite(sup) && Number.isFinite(res) && res > sup
              ? Math.max(0, Math.min(100, ((i.price - sup) / (res - sup)) * 100))
              : 50;
            return `<div class="sr-row">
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
                  <span>Resistance</span>
                  <strong>${fmtPrice(res)}</strong>
                  <em>${esc(i.nearest?.resistance?.name || '—')}</em>
                </div>
                <div class="sr-lv sup">
                  <span>Support</span>
                  <strong>${fmtPrice(sup)}</strong>
                  <em>${esc(i.nearest?.support?.name || '—')}</em>
                </div>
              </div>
              <div class="sr-bar"><span class="sr-bar-fill" style="width:${pct}%"></span><span class="sr-bar-dot" style="left:${pct}%"></span></div>
            </div>`;
          }).join('')}
        </div>
      </section>`;
    }).join('') + '<div class="source-note">Level dihitung otomatis dari data pasar · bukan rekomendasi trading</div>';
  }

  root.querySelectorAll('[data-mtab]').forEach((b) => {
    b.addEventListener('click', () => {
      tab = b.dataset.mtab;
      root.querySelectorAll('[data-mtab]').forEach((x) => x.classList.toggle('active', x === b));
      paint();
    });
  });

  await paint();
}
