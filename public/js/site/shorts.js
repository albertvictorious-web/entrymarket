import { icons } from './icons.js';
import { t } from './i18n.js';
import { openSheet } from './ui.js';

/**
 * Akun TikTok sumber konten (trading, edukasi, berita ekonomi).
 * `video` = ID video yang ditampilkan; cover asli diambil dari API /api/public/market/shorts.
 */
export const SHORT_ACCOUNTS = [
  { handle: 'tiktok', tag: 'TikTok', video: '7106594312292453675', title: 'Cara baca sinyal Entry AI dalam 30 detik' },
  { handle: 'nasdaq', tag: 'Pasar Global', video: '7181866486375107845', title: '3 kesalahan lot size yang bikin akun cepat margin call' },
  { handle: 'forbes', tag: 'Bisnis', video: '7218837035790834949', title: 'Sesi London vs New York: kapan volatilitas terbaik?' },
  { handle: 'bloomberg', tag: 'Ekonomi', video: '7231548567890123456', title: 'Support & resistance sederhana untuk trader pemula' },
  { handle: 'investingcom', tag: 'Market', video: '7245678901234567890', title: 'Kalender ekonomi: berita mana yang wajib dihindari?' },
  { handle: 'forexfactory', tag: 'Forex', video: '7256789012345678901', title: 'Jurnal trading 5 menit setiap hari, hasilnya beda' },
];

export const SHORTS = SHORT_ACCOUNTS.map((a) => ({ ...a, id: a.video }));

const tiktokUrl = (short) => `https://www.tiktok.com/@${short.handle}/video/${short.id}`;

function shortCard(s) {
  return `<button class="short-card" type="button" data-short="${s.id}">
    <span class="short-thumb">
      <img src="${s.cover || `/img/shorts/${s.id}.jpg`}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='/img/shorts/${s.id}.jpg'" />
      <span class="short-play">${icons.play}</span>
      <span class="short-tag">${t(s.tag)}</span>
    </span>
    <span class="short-title">${t(s.title)}</span>
    <span class="short-meta">@${s.handle}</span>
  </button>`;
}

export function shortsSection() {
  return `<section class="section shorts-section">
    <div class="section-head">
      <h2>${t('Video Pendek')}</h2>
      <a class="link-more" href="https://www.tiktok.com/@${SHORT_ACCOUNTS[0].handle}" target="_blank" rel="noopener">${t('Semua')} ${icons.chevronRight}</a>
    </div>
    <div class="shorts-rail">
      ${SHORTS.map(shortCard).join('')}
    </div>
  </section>`;
}

export function openShort(id) {
  const short = SHORTS.find((s) => s.id === id) || SHORTS[0];
  const url = tiktokUrl(short);
  openSheet({
    title: t('Video Pendek'),
    body: `<div class="short-player">
      <div class="short-frame" data-frame>
        <img class="short-frame-poster" src="${short.cover || `/img/shorts/${short.id}.jpg`}" alt="" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='/img/shorts/${short.id}.jpg'" />
        <button class="short-frame-play" type="button" data-play aria-label="${t('Putar video')}">${icons.play}</button>
      </div>
      <h3 class="short-player-title">${t(short.title)}</h3>
      <p class="short-player-meta">@${short.handle} · ${t(short.tag)}</p>
      <div class="short-actions">
        <a class="btn btn-primary btn-sm" href="${url}" target="_blank" rel="noopener">${icons.heart} ${t('Suka & Komentar di TikTok')}</a>
        <a class="btn btn-glass btn-sm" href="${url}" target="_blank" rel="noopener">${t('Buka di TikTok')}</a>
      </div>
      <p class="short-note">${t('Putar langsung di sini. Untuk suka, komentar, atau simpan, buka video aslinya di TikTok.')}</p>
    </div>`,
    onMount: (sheet) => {
      const frame = sheet.querySelector('[data-frame]');
      const play = () => {
        if (frame.querySelector('iframe')) return;
        const iframe = document.createElement('iframe');
        iframe.src = `https://www.tiktok.com/player/v1/${short.id}?autoplay=1&loop=1&rel=0&music_info=1&description=1`;
        iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; fullscreen; gyroscope; picture-in-picture; web-share';
        iframe.allowFullscreen = true;
        iframe.setAttribute('frameborder', '0');
        iframe.className = 'short-iframe';
        frame.appendChild(iframe);
        frame.classList.add('is-playing');
      };
      sheet.querySelector('[data-play]')?.addEventListener('click', play);
    },
  });
}

export function mountShorts(view) {
  view.querySelectorAll('[data-short]').forEach((btn) => {
    btn.addEventListener('click', () => openShort(btn.dataset.short));
  });

  /* Cover asli TikTok dimuat dari API; bila gagal, thumbnail lokal tetap dipakai. */
  fetch('/api/public/market/shorts')
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (!data || !Array.isArray(data.items)) return;
      data.items.forEach((item) => {
        const short = SHORTS.find((s) => s.id === item.id);
        if (!short || !item.cover) return;
        short.cover = item.cover;
        if (item.title) short.title = item.title;
        const img = view.querySelector(`[data-short="${short.id}"] img`);
        if (img) img.src = item.cover;
      });
    })
    .catch(() => {});
}
