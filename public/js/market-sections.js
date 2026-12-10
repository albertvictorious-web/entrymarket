import { api } from './api.js';
import { icons } from './icons.js';
import { startLive, stopLive, subscribe, fmtLive } from './live.js';
import { esc, timeAgo } from './utils.js';

/* Menu kategori — sama dengan situs publik, tanpa Copy Trade. */
export const CATEGORIES = [
  { label: 'Signal', icon: 'sparkle', href: '#/market?tab=analisa' },
  { label: 'Technical Rating', icon: 'chart', href: '#/market?tab=rating' },
  { label: 'Ebook', icon: 'news', href: '#/ebook' },
  { label: 'Support & Resistance', icon: 'target', href: '#/market?tab=levels' },
];

const SIGNAL = {
  buy: { label: 'Buy', cls: 'up' },
  sell: { label: 'Sell', cls: 'down' },
  neutral: { label: 'Netral', cls: 'flat' },
};

const IMPACT_RANK = { high: 3, medium: 2, low: 1 };

/** Markup bagian pasar — identik dengan situs publik. */
export function marketSectionsHTML() {
  return `<div class="em-market" id="dash-market">
    <section class="section">
      <div class="section-head"><h2>Kategori</h2></div>
      <div class="cat-row">
        ${CATEGORIES.map((c) => `
          <a class="cat-tile" href="${c.href}">
            <span class="cat-ico">${icons[c.icon] || icons.chart}</span>
            <span class="cat-label">${esc(c.label)}</span>
          </a>`).join('')}
      </div>
    </section>

    <section class="section">
      <div class="section-head">
        <h2>Harga Pasar</h2>
        <a class="link-more" href="#/market?tab=harga">Semua ${icons.chevronRight}</a>
      </div>
      <div class="ticker-strip" id="dash-ticker"><div class="skeleton" style="height:64px;border-radius:14px"></div></div>
    </section>

    <section class="section">
      <div class="section-head">
        <h2>Analisis Hari Ini</h2>
        <a class="link-more" href="#/market?tab=analisa">Analisis ${icons.chevronRight}</a>
      </div>
      <div class="analysis-scroll" id="dash-analysis-list"><div class="skeleton" style="height:110px;border-radius:14px"></div></div>
    </section>

    <section class="section">
      <div class="section-head">
        <h2>Agenda Ekonomi</h2>
        <a class="link-more" href="#/tools?tab=kalender">Kalender ${icons.chevronRight}</a>
      </div>
      <div class="card" id="dash-calendar"><div class="skeleton" style="height:110px;border-radius:10px"></div></div>
    </section>

    <section class="section" style="margin-bottom:4px">
      <div class="section-head">
        <h2>Berita Terbaru</h2>
        <a class="link-more" href="#/tools?tab=berita">Semua ${icons.chevronRight}</a>
      </div>
      <div id="dash-news"><div class="skeleton" style="height:140px;border-radius:14px"></div></div>
    </section>
  </div>`;
}

/** Isi bagian pasar dengan data asli. Mengembalikan fungsi cleanup. */
export function mountMarketSections(root) {
  const box = root.querySelector('#dash-market');
  if (!box) return () => {};

  let off = null;
  let stopped = false;

  (async () => {
    /* --- Harga pasar (ticker live) --- */
    const ticker = box.querySelector('#dash-ticker');
    try {
      const data = await api.get('/market/quotes');
      if (stopped) return;
      const top = (data.quotes || []).slice(0, 6);
      ticker.innerHTML = top.map((q) => {
        const up = q.percent >= 0;
        return `<a class="ticker-card" href="#/market?tab=harga" data-tick="${esc(q.short)}">
          <span class="tc-sym">${esc(q.short)}</span>
          <span class="tc-price" data-price>${q.price ? fmtLive(q.price, q.digits) : '—'}</span>
          <span class="tc-chg ${up ? 'up' : 'down'}" data-chg>${up ? '+' : ''}${Number(q.percent || 0).toFixed(2)}%</span>
        </a>`;
      }).join('') || '<div class="empty-sm">Harga belum tersedia</div>';

      startLive();
      off = subscribe((live) => {
        ticker.querySelectorAll('[data-tick]').forEach((card) => {
          const q = live.get(card.dataset.tick);
          if (!q) return;
          const priceEl = card.querySelector('[data-price]');
          const chgEl = card.querySelector('[data-chg]');
          const prev = Number(priceEl.dataset.raw || 0);
          priceEl.textContent = fmtLive(q.price, q.digits);
          priceEl.dataset.raw = String(q.price);
          if (prev) {
            priceEl.classList.remove('tick-up', 'tick-down');
            if (q.price > prev) priceEl.classList.add('tick-up');
            else if (q.price < prev) priceEl.classList.add('tick-down');
          }
          const up = q.percent >= 0;
          chgEl.textContent = `${up ? '+' : ''}${q.percent.toFixed(2)}%`;
          chgEl.className = `tc-chg ${up ? 'up' : 'down'}`;
        });
      });
    } catch (e) {
      ticker.innerHTML = `<div class="empty-sm">${esc(e.message)}</div>`;
    }

    /* --- Agenda ekonomi --- */
    const calBox = box.querySelector('#dash-calendar');
    try {
      const data = await api.get('/market/calendar?week=thisweek');
      if (stopped) return;
      const today = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
      const all = data.all || data.events || [];
      const upcoming = all
        .filter((e) => e.date >= today)
        .sort((a, b) => (IMPACT_RANK[String(b.impact).toLowerCase()] || 0) - (IMPACT_RANK[String(a.impact).toLowerCase()] || 0) || a.timestamp - b.timestamp);
      const todayEvents = upcoming.filter((e) => e.date === today);
      let list = todayEvents;
      let note = '';
      if (!list.length && upcoming.length) {
        const nextDate = upcoming[0].date;
        list = upcoming.filter((e) => e.date === nextDate);
        note = `Agenda berikutnya: ${new Date(`${nextDate}T00:00:00`).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short' })}`;
      }
      calBox.innerHTML = list.length ? list.slice(0, 4).map((e) => `
        <div class="cal-mini">
          <span class="cm-time">${esc(e.time)}<em>WIB</em></span>
          <span class="cm-cur">${esc(e.currency)}</span>
          <span class="cm-event">${esc(e.event)}</span>
          <span class="impact-dot ${esc(String(e.impact).toLowerCase())}"></span>
        </div>`).join('') + (note ? `<div class="cal-note">${note}</div>` : '')
        : '<div class="empty-sm">Tidak ada agenda high impact</div>';
    } catch (e) {
      calBox.innerHTML = `<div class="empty-sm">${esc(e.message)}</div>`;
    }

    /* --- Analisa --- */
    const sigBox = box.querySelector('#dash-analysis-list');
    try {
      const data = await api.get('/market/signals');
      if (stopped) return;
      const items = (data.items || []).slice(0, 8);
      sigBox.innerHTML = items.length ? items.map((a) => {
        const s = SIGNAL[a.signal] || SIGNAL.neutral;
        return `<a class="analysis-card" href="#/market?tab=analisa">
          <div class="ac-head">
            <strong>${esc(a.symbol)}</strong>
            <span class="pill ${s.cls}">${s.label}</span>
          </div>
          <div class="ac-title">${esc(a.title)}</div>
          <div class="ac-meta">${esc(a.term || 'Intraday')} · ${a.published ? timeAgo(a.published) : ''}</div>
        </a>`;
      }).join('') : '<div class="empty-sm">Analisa belum tersedia</div>';
    } catch (e) {
      sigBox.innerHTML = `<div class="empty-sm">${esc(e.message)}</div>`;
    }

    /* --- Berita bergambar --- */
    const newsBox = box.querySelector('#dash-news');
    try {
      const data = await api.get('/market/news');
      if (stopped) return;
      const items = (data.items || []).slice(0, 4);
      newsBox.innerHTML = items.length ? items.map((n) => `
        <a class="news-card has-thumb" href="${esc(n.link)}" target="_blank" rel="noopener">
          <div class="nc-thumb">
            ${n.image ? `<img src="${esc(n.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentElement.classList.add('no-img');this.remove()" />` : ''}
            <span class="nc-thumb-fallback">${icons.news}</span>
          </div>
          <div class="nc-content">
            <div class="nc-top">
              <span class="nc-src">${esc(n.source)}</span>
              <span class="nc-scope ${n.scope || 'global'}">${n.scope === 'local' ? 'Lokal' : 'Global'}</span>
            </div>
            <h3>${esc(n.title)}</h3>
            <span class="nc-time">${n.published ? timeAgo(n.published) : ''}</span>
          </div>
        </a>`).join('') : '<div class="empty-sm">Belum ada berita</div>';
    } catch (e) {
      newsBox.innerHTML = `<div class="empty-sm">${esc(e.message)}</div>`;
    }
  })();

  return () => {
    stopped = true;
    if (off) { off(); off = null; }
    stopLive();
  };
}
