import { getQuotes, getAnalysisList, getNews, getCalendar, SESSIONS, sessionState } from '../data.js';
import { icons } from '../icons.js';
import { esc, fmtPrice, timeAgo } from '../utils.js';
import { sparkline, skeleton, openSheet } from '../ui.js';
import { t, i18n } from '../i18n.js';
import { tradingTerminal, mountTradingTerminal } from '../terminal.js';
import { shortsSection, mountShorts } from '../shorts.js';

const SIGNAL = {
  buy: { label: 'Buy', cls: 'up' },
  sell: { label: 'Sell', cls: 'down' },
  neutral: { label: 'Netral', cls: 'flat' },
};

export const PROMO_URL = 'https://user-id.doofinancial.com/signup/N2278348-a06';
export const AI_APP_URL = '/ai';

const AI_FEATURES = [
  { icon: 'chart', title: 'Analisis Multi-Timeframe', desc: 'M15 dengan konfirmasi H1 & H4' },
  { icon: 'target', title: 'Signal Scoring', desc: '6 komponen berbobot, transparan' },
  { icon: 'shield', title: 'Risk Engine', desc: 'Lot otomatis & batas kerugian' },
  { icon: 'globe', title: 'Multi-Akun', desc: 'Kelola banyak akun dalam satu layar' },
];

function aiCoverSection() {
  return `<section class="section ai-cover-section">
    <a class="ai-cover" href="${AI_APP_URL}" aria-label="${t('Buka AI Trading System')}">
      <img class="ai-cover-img" src="/img/ai-trading-cover.jpg" alt="${t('AI Trading System Entry Market')}" loading="lazy" />
      <span class="ai-cover-shade"></span>
      <span class="ai-cover-top">
        <span class="ai-cover-badge">${icons.sparkle} ${t('AI Trading System')}</span>
      </span>
      <span class="ai-cover-body">
        <span class="ai-cover-title">${t('Trading dengan keputusan yang terukur, bukan tebakan.')}</span>
        <span class="ai-cover-sub">${t('Hybrid AI menganalisis tren, struktur pasar, momentum, dan volatilitas — lalu menyusun skor sinyal serta ukuran lot yang sesuai risiko Anda.')}</span>
        <span class="ai-cover-feats">
          ${AI_FEATURES.map((f) => `<span class="ai-feat">
            <span class="ai-feat-ico">${icons[f.icon]}</span>
            <span class="ai-feat-txt"><strong>${t(f.title)}</strong><em>${t(f.desc)}</em></span>
          </span>`).join('')}
        </span>
        <span class="ai-cover-cta">
          <span class="btn btn-primary btn-sm">${icons.sparkle} ${t('Buka AI Trading System')}</span>
        </span>
      </span>
    </a>
  </section>`;
}

export function openPromo() {
  openSheet({
    title: t('Iklan'),
    body: `<div class="promo-sheet">
      <img class="promo-sheet-img" src="/img/promo-manchester.jpg" alt="${t('Deposit, Trading & Terbang ke Old Trafford')}" />
      <h2 class="promo-sheet-title">${t('Deposit, Trading & Terbang ke Old Trafford')}</h2>
      <p>${t('Trading lebih besar, kumpulkan settled lot, dan raih kesempatan memenangkan perjalanan eksklusif ke Manchester untuk mengunjungi Old Trafford, markas kebanggaan Manchester United.')}</p>
      <p>${t('Program berlangsung 1 Desember 2026 - 28 Februari 2027 dan terbuka bagi nasabah yang memenuhi persyaratan campaign.')}</p>
      <p>${t('Program ini menggunakan sistem kompetisi berdasarkan total settled lot, bukan undian. Semakin tinggi settled lot yang Anda kumpulkan selama periode campaign, semakin besar peluang Anda menjadi pemenang.')}</p>
      <p>${t('Pemenang dengan performa trading terbaik akan mendapatkan perjalanan ke Manchester untuk 1 orang pemenang, termasuk kesempatan mengunjungi Old Trafford pada 2027.')}</p>
      <div class="promo-facts">
        <div><span>${t('Periode')}</span><strong>${t('1 Des 2026 – 28 Feb 2027')}</strong></div>
        <div><span>${t('Sistem')}</span><strong>${t('Kompetisi settled lot')}</strong></div>
        <div><span>${t('Hadiah')}</span><strong>${t('Trip Manchester untuk 1 pemenang')}</strong></div>
      </div>
      <a class="btn btn-primary btn-block" href="${PROMO_URL}" target="_blank" rel="noopener">${t('Ikut Trading Sekarang')}</a>
      <p class="promo-risk">${t('Trading derivatif mengandung risiko tinggi.')}</p>
    </div>`,
  });
}

const CATEGORIES = [
  { id: 'copy-trade', label: 'Copy Trade', desc: 'Ikuti strategi trader profesional', icon: 'user', href: '#/tools' },
  { id: 'signal', label: 'Signal', desc: 'Sinyal harian multi-timeframe', icon: 'sparkle', href: '#/market' },
  { id: 'technical-rating', label: 'Technical Rating', desc: 'Ringkasan bias teknikal', icon: 'chart', href: '#/market' },
  { id: 'ebook', label: 'Ebook', desc: 'Panduan trading gratis', icon: 'news', href: '#/news' },
  { id: 'support-resistance', label: 'Support & Resistance', desc: 'Level kunci per simbol', icon: 'target', href: '#/market' },
];

function categorySection() {
  return `<section class="section cat-section">
    <div class="section-head">
      <h2>${t('Kategori')}</h2>
    </div>
    <div class="cat-grid">
      ${CATEGORIES.map((c) => `
        <a class="cat-tile" href="${c.href}" aria-label="${t(c.label)}">
          <span class="cat-ico">${icons[c.icon] || icons.chart}</span>
          <span class="cat-label">${t(c.label)}</span>
          <span class="cat-desc">${t(c.desc)}</span>
        </a>`).join('')}
    </div>
  </section>`;
}

const COVER_VIDEOS = [
  { src: '/video/ai-cover-1.mp4', poster: '/video/ai-cover-1.jpg' },
  { src: '/video/ai-cover-2.mp4', poster: '/video/ai-cover-2.jpg' },
  { src: '/video/ai-cover-3.mp4', poster: '/video/ai-cover-3.jpg' },
];

function coverSlider() {
  return `<section class="section cover-slider-section">
    <div class="cover-slider" id="home-cover">
      ${COVER_VIDEOS.map((v, i) => `
        <div class="cs-slide${i === 0 ? ' is-active' : ''}">
          <video class="cs-video" src="${v.src}" poster="${v.poster}" muted loop playsinline preload="${i === 0 ? 'auto' : 'none'}" aria-hidden="true"></video>
        </div>`).join('')}
      <div class="cs-dots" role="tablist">
        ${COVER_VIDEOS.map((v, i) => `<button class="cs-dot${i === 0 ? ' is-active' : ''}" type="button" data-slide="${i}" aria-label="${t('Slide')} ${i + 1}"></button>`).join('')}
      </div>
    </div>
  </section>`;
}

function mountCoverSlider(view) {
  const root = view.querySelector('#home-cover');
  if (!root) return () => {};
  const slides = [...root.querySelectorAll('.cs-slide')];
  const videos = slides.map((s) => s.querySelector('video'));
  const dots = [...root.querySelectorAll('.cs-dot')];
  let index = 0;
  let timer = null;

  const play = (i) => {
    const v = videos[i];
    if (!v) return;
    if (v.preload === 'none') v.preload = 'auto';
    const p = v.play();
    if (p && p.catch) p.catch(() => {});
  };

  const go = (next) => {
    index = (next + slides.length) % slides.length;
    slides.forEach((s, i) => s.classList.toggle('is-active', i === index));
    dots.forEach((d, i) => d.classList.toggle('is-active', i === index));
    videos.forEach((v, i) => {
      if (!v) return;
      if (i === index) play(i);
      else v.pause();
    });
  };

  const stop = () => {
    if (timer) clearInterval(timer);
    timer = null;
  };
  const start = () => {
    stop();
    timer = setInterval(() => go(index + 1), 8000);
  };

  dots.forEach((d) => d.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    go(Number(d.dataset.slide));
    start();
  }));

  play(0);
  start();

  return () => {
    stop();
    videos.forEach((v) => v && v.pause());
  };
}

export async function renderHome(view, ctx) {
  const user = ctx.user;
  view.innerHTML = `<div class="page">
    <section class="hero-home">
      <div class="hero-greet">
        <span class="hero-eyebrow">${icons.globe} ${t('Terminal Trader')}</span>
        <h1>${user ? t('Halo, {name}', { name: esc(user.name.split(' ')[0]) }) : t('Selamat datang di Entry Market')}</h1>
        <p>${t('Berita global & lokal, analisis teknikal, kalender ekonomi, dan Entry AI dalam satu tempat.')}</p>
      </div>
      <div class="hero-cta">
        <a class="btn btn-primary btn-sm" href="#/ai">${icons.sparkle} ${t('Tanya Entry AI')}</a>
        <a class="btn btn-glass btn-sm" href="#/market">${icons.chart} ${t('Lihat Pasar')}</a>
      </div>
    </section>

    ${shortsSection()}

    ${coverSlider()}

    ${categorySection()}

    <a class="ad-strip" href="${PROMO_URL}" target="_blank" rel="noopener" aria-label="${t('Iklan')} — Doo Financial">
      <img src="/img/ad-doo-banner.jpg" alt="Doo Financial × Manchester United" loading="lazy" />
      <span class="ad-strip-tag">${t('Iklan')}</span>
    </a>

    ${tradingTerminal()}

    ${aiCoverSection()}

    <section class="section">
      <div class="section-head">
        <h2>${t('Harga Pasar')}</h2>
        <a class="link-more" href="#/market">${t('Semua')} ${icons.chevronRight}</a>
      </div>
      <div class="ticker-strip" id="home-ticker">${skeleton(64)}</div>
    </section>

    <section class="section">
      <div class="section-head">
        <h2>${t('Sesi Trading')}</h2>
        <a class="link-more" href="#/tools">${t('Detail')} ${icons.chevronRight}</a>
      </div>
      <div class="session-chips" id="home-sessions"></div>
    </section>

    <section class="section">
      <div class="section-head">
        <h2>${t('Analisis Hari Ini')}</h2>
        <a class="link-more" href="#/market">${t('Analisis')} ${icons.chevronRight}</a>
      </div>
      <div class="analysis-scroll" id="home-analysis">${skeleton(120)}</div>
    </section>

    <section class="section">
      <div class="section-head">
        <h2>${t('Agenda Ekonomi')}</h2>
        <a class="link-more" href="#/calendar">${t('Kalender')} ${icons.chevronRight}</a>
      </div>
      <div class="card" id="home-calendar">${skeleton(110)}</div>
    </section>

    <section class="section">
      <button class="promo-banner" id="home-promo" aria-label="${t('Lihat iklan')}" data-promo>
        <img src="/img/promo-manchester.jpg" alt="${t('Deposit, Trading & Terbang ke Old Trafford')}" loading="lazy" />
        <span class="promo-badge">${t('Iklan')}</span>
      </button>
    </section>

    <section class="section">
      <div class="section-head">
        <h2>${t('Berita Terbaru')}</h2>
        <a class="link-more" href="#/news">${t('Semua')} ${icons.chevronRight}</a>
      </div>
      <div id="home-news">${skeleton(140)}</div>
    </section>

    <section class="risk-note" id="risk-note">
      <div class="rn-head">
        <span class="rn-ico">${icons.shield}</span>
        <h3>${t('Peringatan Risiko')}</h3>
      </div>
      <p>${t('Semua konten di situs ini — berita, analisis teknikal, kalender ekonomi, harga pasar, dan jawaban Entry AI — bersifat informasi dan edukasi, bukan rekomendasi atau ajakan untuk membeli/menjual produk investasi apa pun.')}</p>
      <p>${t('Trading forex, emas, komoditas, dan instrumen derivatif mengandung risiko tinggi dan dapat mengakibatkan kerugian melebihi modal Anda. Kinerja masa lalu tidak menjamin hasil di masa depan.')}</p>
      <p>${t('Data harga dan berita berasal dari pihak ketiga (Twelve Data, MQL5, dan media terpercaya) dan dapat tertunda atau tidak akurat. Selalu lakukan riset mandiri dan konsultasikan dengan penasihat keuangan berlisensi sebelum mengambil keputusan.')}</p>
      <p class="rn-strong">${t('Entry Market tidak bertanggung jawab atas kerugian yang timbul dari penggunaan informasi di situs ini.')}</p>
    </section>

    <div class="site-foot">Entry Market | PT. Sosial Grow Media Connection</div>
  </div>`;

  view.querySelector('[data-promo]')?.addEventListener('click', openPromo);
  const stopTerminal = mountTradingTerminal(view);
  const stopSlider = mountCoverSlider(view);
  mountShorts(view);

  paintSessions(view);
  const timer = setInterval(() => paintSessions(view), 30000);

  loadTicker(view);
  loadAnalysis(view);
  loadCalendar(view);
  loadNews(view);

  return () => {
    clearInterval(timer);
    stopTerminal();
    stopSlider();
  };
}

function paintSessions(view) {
  const box = view.querySelector('#home-sessions');
  if (!box) return;
  const now = new Date();
  box.innerHTML = SESSIONS.map((s) => {
    const { isOpen } = sessionState(s, now);
    const local = new Date(now.toLocaleString('en-US', { timeZone: s.tz }))
      .toLocaleTimeString(i18n.locale, { hour: '2-digit', minute: '2-digit' });
    return `<div class="session-chip ${isOpen ? 'open' : ''}">
      <span class="sc-flag">${s.flag}</span>
      <div class="sc-info">
        <strong>${s.name}</strong>
        <span>${local} ${t('lokal')}</span>
      </div>
      <span class="sc-state">${isOpen ? t('Open') : t('Closed')}</span>
    </div>`;
  }).join('');
}

async function loadTicker(view) {
  const box = view.querySelector('#home-ticker');
  try {
    const quotes = await getQuotes();
    const top = quotes.slice(0, 6);
    box.innerHTML = top.map((q) => {
      const up = q.percent >= 0;
      return `<a class="ticker-card" href="#/market">
        <span class="tc-sym">${esc(q.short)}</span>
        <span class="tc-price">${fmtPrice(q.price)}</span>
        <span class="tc-chg ${up ? 'up' : 'down'}">${up ? '+' : ''}${q.percent.toFixed(2)}%</span>
      </a>`;
    }).join('');
  } catch (e) {
    box.innerHTML = `<div class="empty-sm">${esc(e.message)}</div>`;
  }
}

async function loadAnalysis(view) {
  const box = view.querySelector('#home-analysis');
  try {
    /* Jangan menahan render: kalau data belum siap, tampilkan pesan ringkas. */
    const items = await Promise.race([
      getAnalysisList(),
      new Promise((resolve) => setTimeout(() => resolve([]), 6000)),
    ]);
    if (!items.length) { box.innerHTML = `<div class="empty-sm">${t('Analisis belum tersedia')}</div>`; return; }
    box.innerHTML = items.map((a) => {
      const sig = SIGNAL[a.signal] || SIGNAL.neutral;
      return `<a class="analysis-card" href="#/market">
        <div class="ac-head">
          <strong>${esc(a.short)}</strong>
          <span class="pill ${sig.cls}">${t(sig.label)}</span>
        </div>
        <div class="ac-price">${fmtPrice(a.price)}</div>
        <div class="ac-chg ${a.percent >= 0 ? 'up' : 'down'}">${a.percent >= 0 ? '+' : ''}${a.percent}%</div>
        <div class="ac-spark">${sparkline(a.series, { width: 200, height: 54, id: `h-${a.short}`, color: a.percent >= 0 ? '#16a34a' : '#e11d48' })}</div>
        <div class="ac-meta">RSI ${a.rsi14 ?? '—'} · ${esc(t(a.trend))}</div>
      </a>`;
    }).join('');
  } catch (e) {
    box.innerHTML = `<div class="empty-sm">${esc(e.message)}</div>`;
  }
}

async function loadCalendar(view) {
  const box = view.querySelector('#home-calendar');
  const today = new Date().toISOString().slice(0, 10);
  const rank = { high: 3, medium: 2, low: 1 };
  const paint = (events, note) => {
    box.innerHTML = events.length ? events.map((e) => `
      <div class="cal-mini">
        <span class="cm-time">${e.time}</span>
        <span class="cm-cur">${esc(e.currency)}</span>
        <span class="cm-event">${esc(e.event)}</span>
        <span class="impact-dot ${e.impact}"></span>
      </div>`).join('') + (note ? `<div class="cal-note">${note}</div>` : '')
      : `<div class="empty-sm">${t('Tidak ada agenda high impact hari ini')}</div>`;
  };
  try {
    const data = await getCalendar({ impact: 'all' });
    const all = data.all || data.events || [];
    const upcoming = all
      .filter((e) => e.date >= today)
      .sort((a, b) => (rank[b.impact.toLowerCase()] || 0) - (rank[a.impact.toLowerCase()] || 0) || a.timestamp - b.timestamp);
    const todayEvents = upcoming.filter((e) => e.date === today);
    if (todayEvents.length) return paint(todayEvents.slice(0, 4));
    if (upcoming.length) {
      const nextDate = upcoming[0].date;
      const label = new Date(`${nextDate}T00:00:00`).toLocaleDateString(i18n.locale, { weekday: 'long', day: 'numeric', month: 'short' });
      return paint(upcoming.filter((e) => e.date === nextDate).slice(0, 4), `${t('Agenda berikutnya')}: ${label}`);
    }
    paint([]);
  } catch (e) {
    box.innerHTML = `<div class="empty-sm">${esc(e.message)}</div>`;
  }
}

async function loadNews(view) {
  const box = view.querySelector('#home-news');
  try {
    const data = await getNews({ scope: 'all' });
    const items = (data.items || []).slice(0, 4);
    box.innerHTML = items.map((n) => `
      <a class="news-card has-thumb" href="${esc(n.link)}" target="_blank" rel="noopener">
        <div class="nc-thumb">
          ${n.image
            ? `<img src="${esc(n.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentElement.classList.add('no-img');this.remove()" />`
            : ''}
          <span class="nc-thumb-fallback">${icons.news}</span>
        </div>
        <div class="nc-content">
          <div class="nc-top">
            <span class="nc-src">${esc(n.source)}</span>
            <span class="nc-scope ${n.scope}">${n.scope === 'local' ? t('Lokal') : t('Global')}</span>
          </div>
          <h3>${esc(n.title)}</h3>
          <span class="nc-time">${timeAgo(n.published)}</span>
        </div>
      </a>`).join('') || `<div class="empty-sm">${t('Belum ada berita')}</div>`;
  } catch (e) {
    box.innerHTML = `<div class="empty-sm">${esc(e.message)}</div>`;
  }
}
