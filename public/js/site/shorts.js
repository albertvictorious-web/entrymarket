import { icons } from './icons.js';
import { t } from './i18n.js';
import { openSheet } from './ui.js';
import { esc } from './utils.js';

/**
 * Akun TikTok sumber konten. Daftar video, judul, dan cover diambil dari
 * /api/public/market/shorts (halaman embed resmi TikTok).
 */
export const SHORT_ACCOUNTS = [
  { handle: 'idxchannel', tag: 'Pasar Saham' },
  { handle: 'cnnindonesia', tag: 'Berita Ekonomi' },
  { handle: 'bitorexpost', tag: 'Crypto & Market' },
  { handle: 'zabdielsoriton', tag: 'Edukasi Trading' },
];

let SHORTS = [];

const tiktokUrl = (s) => s.url || `https://www.tiktok.com/@${s.handle}/video/${s.id}`;

function shortCard(s) {
  return `<button class="short-card" type="button" data-short="${s.id}">
    <span class="short-thumb">
      <img src="${s.cover}" alt="" loading="lazy" referrerpolicy="no-referrer" />
      <span class="short-play">${icons.play}</span>
      <span class="short-tag">${t(s.tag)}</span>
    </span>
    <span class="short-title">${esc(s.desc || '')}</span>
    <span class="short-meta">@${s.handle}</span>
  </button>`;
}

export function shortsSection() {
  return `<section class="section shorts-section">
    <div class="section-head">
      <h2>${t('Video Pendek')}</h2>
      <a class="link-more" href="https://www.tiktok.com/@${SHORT_ACCOUNTS[0].handle}" target="_blank" rel="noopener">${t('Semua')} ${icons.chevronRight}</a>
    </div>
    <div class="shorts-rail" id="shorts-rail">
      ${Array.from({ length: 4 }).map(() => `<div class="short-card short-skel"><span class="short-thumb"></span><span class="short-title"></span></div>`).join('')}
    </div>
  </section>`;
}

export function openShort(id) {
  const short = SHORTS.find((s) => s.id === id);
  if (!short) return;
  const url = tiktokUrl(short);
  openSheet({
    title: t('Video Pendek'),
    body: `<div class="short-player">
      <div class="short-frame" data-frame>
        <video class="short-video" src="/api/public/market/shorts/${short.id}/video" poster="${short.cover}" controls playsinline preload="metadata"></video>
      </div>
      <h3 class="short-player-title">${esc(short.desc || '')}</h3>
      <p class="short-player-meta">@${short.handle} · ${t(short.tag)}</p>
      <div class="short-actions">
        <a class="btn btn-primary btn-sm" href="${url}" target="_blank" rel="noopener">${icons.heart} ${t('Suka & Komentar di TikTok')}</a>
        <a class="btn btn-glass btn-sm" href="${url}" target="_blank" rel="noopener">${t('Buka di TikTok')}</a>
      </div>
      <p class="short-note">${t('Putar langsung di sini. Untuk suka, komentar, atau simpan, buka video aslinya di TikTok.')}</p>
    </div>`,
    onMount: (sheet) => {
      const video = sheet.querySelector('.short-video');
      if (video) {
        const p = video.play();
        if (p && p.catch) p.catch(() => {});
      }
    },
  });
}

export function mountShorts(view) {
  const rail = view.querySelector('#shorts-rail');
  if (!rail) return;

  const paint = () => {
    rail.innerHTML = SHORTS.map(shortCard).join('');
    rail.querySelectorAll('[data-short]').forEach((btn) => {
      btn.addEventListener('click', () => openShort(btn.dataset.short));
    });
  };

  fetch('/api/public/market/shorts')
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (!data || !Array.isArray(data.items) || !data.items.length) {
        rail.innerHTML = `<div class="empty-sm">${t('Video belum tersedia')}</div>`;
        return;
      }
      SHORTS = data.items;
      paint();
    })
    .catch(() => {
      rail.innerHTML = `<div class="empty-sm">${t('Video belum tersedia')}</div>`;
    });
}
