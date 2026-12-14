import { getQuotes, getSignals, getNews, getCalendar, SESSIONS, sessionState } from '../data.js';
import { icons } from '../icons.js';
import { esc, fmtPrice, timeAgo } from '../utils.js';
import { skeleton, openSheet } from '../ui.js';
import { openSignal } from '../signal.js';
import { t, i18n } from '../i18n.js';
import { shortsSection, mountShorts } from '../shorts.js';
import { startLive, stopLive, subscribe, fmtLive } from '../live.js';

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

const COVER_SLIDES = [
  {
    id: 'app',
    href: '/site',
    image: '/img/slide-entrymarket.jpg',
    badge: 'Terminal Trader',
    icon: 'chart',
    kicker: 'Entry Market',
    title: 'Terminal trader untuk analisis pasar harian',
    sub: 'Harga realtime, berita global & lokal, kalender ekonomi, technical rating, dan Entry AI dalam satu tempat.',
    cta: 'Buka Terminal',
    ctaIcon: 'chevronRight',
    alt: 'Entry Market Terminal Trader',
  },
  {
    id: 'ai',
    href: AI_APP_URL,
    image: '/img/slide-ai-trading.jpg',
    badge: 'AI Trading System',
    icon: 'sparkle',
    kicker: 'Entry AI',
    title: 'Keputusan trading terukur, bukan tebakan',
    sub: 'Analisis multi-timeframe, skor sinyal, dan ukuran lot sesuai risiko Anda.',
    cta: 'Coba AI Trading',
    ctaIcon: 'sparkle',
    alt: 'Entry AI Trading System',
  },
  {
    id: 'copy',
    href: '#/copy',
    image: '/img/slide-copy-trade.jpg',
    badge: 'Copy Trade',
    icon: 'user',
    kicker: 'Ikuti Trader',
    title: 'Ikuti strategi trader profesional',
    sub: 'Pilih master, atur risiko, dan mulai copy trade dengan biaya transparan.',
    cta: 'Lihat Master',
    ctaIcon: 'chevronRight',
    alt: 'Copy Trade Entry Market',
  },
];

function coverSection() {
  return `<section class="section cover-section">
    <div class="cover-slider" id="cover-slider">
      <div class="cover-track" id="cover-track">
        ${COVER_SLIDES.map((s) => `
          <a class="cover-slide" href="${s.href}" aria-label="${t(s.title)}">
            <img class="cs-img" src="${s.image}" alt="${t(s.alt)}" loading="lazy" />
            <span class="cs-shade"></span>
            <span class="cs-top"><span class="cs-badge">${icons[s.icon]} ${t(s.badge)}</span></span>
            <span class="cs-body">
              <span class="cs-kicker">${t(s.kicker)}</span>
              <span class="cs-title">${t(s.title)}</span>
              <span class="cs-sub">${t(s.sub)}</span>
              <span class="cs-cta">${t(s.cta)} ${icons[s.ctaIcon]}</span>
            </span>
          </a>`).join('')}
      </div>
      <button class="cover-arrow prev" type="button" data-prev aria-label="${t('Sebelumnya')}">${icons.chevronLeft}</button>
      <button class="cover-arrow next" type="button" data-next aria-label="${t('Berikutnya')}">${icons.chevronRight}</button>
      <div class="cover-dots" id="cover-dots"></div>
    </div>
  </section>`;
}

function mountCoverSlider(view) {
  const slider = view.querySelector('#cover-slider');
  const track = view.querySelector('#cover-track');
  if (!slider || !track) return () => {};
  const slides = [...track.querySelectorAll('.cover-slide')];
  const dotsBox = view.querySelector('#cover-dots');
  dotsBox.innerHTML = slides.map((_, i) => `<button type="button" data-dot="${i}" aria-label="Slide ${i + 1}"></button>`).join('');
  const dots = [...dotsBox.querySelectorAll('[data-dot]')];
  let index = 0;
  let timer = null;

  const paint = () => dots.forEach((d, i) => d.classList.toggle('active', i === index));
  const go = (i) => {
    index = (i + slides.length) % slides.length;
    track.scrollTo({ left: index * track.clientWidth, behavior: 'smooth' });
    paint();
  };
  const stop = () => { if (timer) clearInterval(timer); timer = null; };
  const start = () => { stop(); timer = setInterval(() => go(index + 1), 6500); };

  dots.forEach((d) => d.addEventListener('click', () => { go(Number(d.dataset.dot)); start(); }));
  slider.querySelector('[data-prev]')?.addEventListener('click', () => { go(index - 1); start(); });
  slider.querySelector('[data-next]')?.addEventListener('click', () => { go(index + 1); start(); });
  track.addEventListener('scroll', () => {
    const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
    if (i !== index) { index = i; paint(); }
  }, { passive: true });
  slider.addEventListener('pointerenter', stop);
  slider.addEventListener('pointerleave', start);
  slider.addEventListener('touchstart', stop, { passive: true });
  slider.addEventListener('touchend', start, { passive: true });
  slider.addEventListener('focusin', stop);
  slider.addEventListener('focusout', start);

  paint();
  start();
  return stop;
}

const SOCIALS = [
  { id: 'tiktok', label: 'TikTok', href: 'https://www.tiktok.com/@entrymarket.id', icon: 'tiktok' },
  { id: 'instagram', label: 'Instagram', href: 'https://www.instagram.com/entrymarket.id?dmpr=eG10bXNieWc1ejlr&utm_source=qr', icon: 'instagram' },
  { id: 'facebook', label: 'Facebook', href: 'https://www.facebook.com/share/1A4spKTcde/?mibextid=wwXIfr', icon: 'facebook' },
  { id: 'youtube', label: 'YouTube', href: 'https://youtube.com/@entrymarket-id?si=o7p7TEPBbfsKxBjV', icon: 'youtube' },
];

function socialSection() {
  return `<section class="section social-section">
    <div class="section-head">
      <h2>${t('Sosial Media')}</h2>
      <span class="hint">@entrymarket.id</span>
    </div>
    <div class="social-row">
      ${SOCIALS.map((s) => `
        <a class="social-btn ${s.id}" href="${s.href}" target="_blank" rel="noopener" aria-label="${s.label}">
          ${icons[s.icon]}
          <span>${s.label}</span>
        </a>`).join('')}
    </div>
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
  { id: 'copy-trade', label: 'Copy Trade', desc: 'Ikuti strategi trader profesional', icon: 'user', href: '#/copy' },
  { id: 'signal', label: 'Signal', desc: 'Sinyal harian multi-timeframe', icon: 'sparkle', href: '#/market' },
  { id: 'technical-rating', label: 'Technical Rating', desc: 'Ringkasan bias teknikal', icon: 'chart', href: '#/rating' },
  { id: 'ebook', label: 'Ebook', desc: 'Panduan trading gratis', icon: 'news', href: '#/ebook' },
  { id: 'support-resistance', label: 'Support & Resistance', desc: 'Level kunci per simbol', icon: 'target', href: '#/levels' },
];

function categorySection() {
  return `<section class="section cat-section">
    <div class="section-head">
      <h2>${t('Kategori')}</h2>
    </div>
    <div class="cat-row">
      ${CATEGORIES.map((c) => `
        <a class="cat-tile" href="${c.href}" aria-label="${t(c.label)}">
          <span class="cat-ico">${icons[c.icon] || icons.chart}</span>
          <span class="cat-label">${t(c.label)}</span>
        </a>`).join('')}
    </div>
  </section>`;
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

    ${categorySection()}

    ${shortsSection()}

    <a class="ad-strip" href="${PROMO_URL}" target="_blank" rel="noopener" aria-label="${t('Iklan')} — Doo Financial">
      <img src="/img/ad-doo-banner.jpg" alt="Doo Financial × Manchester United" loading="lazy" />
      <span class="ad-strip-tag">${t('Iklan')}</span>
    </a>

    ${coverSection()}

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

    ${socialSection()}

    <div class="site-foot">Entry Market | PT. Sosial Grow Media Connection</div>
  </div>`;

  view.querySelector('[data-promo]')?.addEventListener('click', openPromo);
  const stopCover = mountCoverSlider(view);
  mountShorts(view);

  paintSessions(view);
  const timer = setInterval(() => paintSessions(view), 30000);

  loadTicker(view);
  loadAnalysis(view);
  loadCalendar(view);
  loadNews(view);

  return () => {
    clearInterval(timer);
    stopCover();
    if (typeof view.__tickerOff === 'function') view.__tickerOff();
    stopLive();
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
      return `<a class="ticker-card" href="#/chart/${esc(q.short)}" data-tick="${esc(q.short)}">
        <span class="tc-sym">${esc(q.short)}</span>
        <span class="tc-price" data-price>${fmtPrice(q.price)}</span>
        <span class="tc-chg ${up ? 'up' : 'down'}" data-chg>${up ? '+' : ''}${q.percent.toFixed(2)}%</span>
      </a>`;
    }).join('');

    /* Harga bergerak: nilai asli jadi jangkar, angka diperbarui tiap 1,2 detik. */
    startLive();
    const off = subscribe((state) => {
      box.querySelectorAll('[data-tick]').forEach((card) => {
        const q = state.get(card.dataset.tick);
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
    view.__tickerOff = off;
  } catch (e) {
    box.innerHTML = `<div class="empty-sm">${esc(e.message)}</div>`;
  }
}

async function loadAnalysis(view) {
  const box = view.querySelector('#home-analysis');
  try {
    const data = await getSignals();
    const items = data.items.slice(0, 8);
    if (!items.length) { box.innerHTML = `<div class="empty-sm">${t('Analisis belum tersedia')}</div>`; return; }
    box.innerHTML = items.map((a) => {
      const sig = SIGNAL[a.signal] || SIGNAL.neutral;
      return `<button class="analysis-card" data-signal="${a.id}">
        <div class="ac-head">
          <strong>${esc(a.symbol)}</strong>
          <span class="pill ${sig.cls}">${t(sig.label)}</span>
        </div>
        <div class="ac-title">${esc(a.title)}</div>
        <div class="ac-meta">${esc(a.term || 'Intraday')} · ${timeAgo(a.published)}</div>
      </button>`;
    }).join('');
    box.querySelectorAll('[data-signal]').forEach((b) => {
      b.addEventListener('click', () => openSignal(b.dataset.signal));
    });
  } catch (e) {
    box.innerHTML = `<div class="empty-sm">${esc(e.message)}</div>`;
  }
}

async function loadCalendar(view) {
  const box = view.querySelector('#home-calendar');
  /* Tanggal acuan mengikuti WIB agar agenda hari ini tidak meleset. */
  const today = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
  const rank = { high: 3, medium: 2, low: 1 };
  const paint = (events, note) => {
    box.innerHTML = events.length ? events.map((e) => `
      <div class="cal-mini">
        <span class="cm-time">${e.time}<em>WIB</em></span>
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
