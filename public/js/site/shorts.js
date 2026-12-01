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
      <button class="link-more" type="button" data-shorts-all>${t('Semua')} ${icons.chevronRight}</button>
    </div>
    <div class="shorts-rail" id="shorts-rail">
      ${Array.from({ length: 4 }).map(() => `<div class="short-card short-skel"><span class="short-thumb"></span><span class="short-title"></span></div>`).join('')}
    </div>
  </section>`;
}

function shortSlide(s, i) {
  return `<article class="sf-slide" data-slide="${i}" data-id="${s.id}">
    <video class="sf-video" src="/api/public/market/shorts/${s.id}/video" poster="${s.cover}" playsinline loop preload="none"></video>
    <button class="sf-toggle" type="button" aria-label="${t('Putar video')}">${icons.play}</button>
    <div class="sf-info">
      <span class="sf-meta">@${s.handle} · ${t(s.tag)}</span>
      <p class="sf-desc" data-desc>${esc(s.desc || '')}</p>
      <button class="sf-more" type="button" data-more hidden>${t('Selanjutnya')}</button>
      <div class="sf-actions">
        <a class="sf-btn" href="${tiktokUrl(s)}" target="_blank" rel="noopener">${icons.heart} ${t('Suka')}</a>
        <a class="sf-btn" href="${tiktokUrl(s)}" target="_blank" rel="noopener">${icons.send} ${t('Komentar')}</a>
        <a class="sf-btn" href="${tiktokUrl(s)}" target="_blank" rel="noopener">${icons.globe} ${t('TikTok')}</a>
      </div>
    </div>
  </article>`;
}

export function openShort(id) {
  const startIndex = Math.max(0, SHORTS.findIndex((s) => s.id === id));
  const root = document.getElementById('modal-root');
  const backdrop = document.createElement('div');
  backdrop.className = 'sf-backdrop';
  backdrop.innerHTML = `
    <div class="sf" role="dialog" aria-modal="true">
      <button class="sf-back" type="button" data-close aria-label="${t('Kembali')}">${icons.chevronLeft || icons.chevronRight} ${t('Kembali')}</button>
      <button class="sf-close" type="button" data-close aria-label="${t('Tutup')}">${icons.close}</button>
      <div class="sf-track" data-track>
        ${SHORTS.map(shortSlide).join('')}
      </div>
      <div class="sf-hint">${t('Geser ke atas/bawah untuk video berikutnya')}</div>
    </div>`;
  root.appendChild(backdrop);
  requestAnimationFrame(() => backdrop.classList.add('in'));

  const track = backdrop.querySelector('[data-track]');
  const slides = [...track.querySelectorAll('.sf-slide')];
  let current = -1;

  const close = () => {
    backdrop.classList.remove('in');
    slides.forEach((sl) => sl.querySelector('video')?.pause());
    document.removeEventListener('keydown', onKey);
    setTimeout(() => backdrop.remove(), 220);
  };
  const onKey = (e) => {
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowDown') go(current + 1);
    if (e.key === 'ArrowUp') go(current - 1);
  };

  const go = (i) => {
    const next = Math.min(slides.length - 1, Math.max(0, i));
    track.scrollTo({ top: next * track.clientHeight, behavior: 'smooth' });
  };

  const activate = (i) => {
    if (i === current) return;
    current = i;
    slides.forEach((sl, idx) => {
      const v = sl.querySelector('video');
      if (!v) return;
      if (idx === i) {
        sl.classList.add('is-active');
        v.preload = 'auto';
        const p = v.play();
        if (p && p.catch) p.catch(() => {});
      } else {
        sl.classList.remove('is-active');
        v.pause();
      }
    });
  };

  slides.forEach((sl, i) => {
    const video = sl.querySelector('video');
    const toggle = sl.querySelector('.sf-toggle');
    const desc = sl.querySelector('[data-desc]');
    const more = sl.querySelector('[data-more]');

    toggle.addEventListener('click', () => {
      if (video.paused) {
        const p = video.play();
        if (p && p.catch) p.catch(() => {});
      } else video.pause();
    });
    video.addEventListener('play', () => sl.classList.add('is-playing'));
    video.addEventListener('pause', () => sl.classList.remove('is-playing'));

    /* Deskripsi panjang: tampilkan tombol "Selanjutnya" untuk baca penuh. */
    requestAnimationFrame(() => {
      if (desc.scrollHeight > desc.clientHeight + 4) more.hidden = false;
    });
    more.addEventListener('click', () => {
      const open = desc.classList.toggle('is-open');
      more.textContent = open ? t('Tutup') : t('Selanjutnya');
    });

    sl.addEventListener('click', (e) => {
      if (e.target.closest('a, button')) return;
      if (video.paused) {
        const p = video.play();
        if (p && p.catch) p.catch(() => {});
      } else video.pause();
    });
  });

  let raf = 0;
  track.addEventListener('scroll', () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const i = Math.round(track.scrollTop / track.clientHeight);
      activate(i);
    });
  }, { passive: true });

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop || e.target.closest('[data-close]')) close();
  });
  document.addEventListener('keydown', onKey);

  requestAnimationFrame(() => {
    track.scrollTop = startIndex * track.clientHeight;
    activate(startIndex);
  });
}

export function openAllShorts() {
  openSheet({
    title: t('Semua Video Pendek'),
    body: `<div class="shorts-grid">
      ${SHORTS.map((s) => `<button class="sg-card" type="button" data-short="${s.id}">
        <span class="sg-thumb">
          <img src="${s.cover}" alt="" loading="lazy" referrerpolicy="no-referrer" />
          <span class="sg-play">${icons.play}</span>
        </span>
        <span class="sg-title">${esc(s.desc || '')}</span>
        <span class="sg-meta">@${s.handle} · ${t(s.tag)}</span>
      </button>`).join('')}
    </div>`,
    onMount: (sheet, close) => {
      sheet.querySelectorAll('[data-short]').forEach((btn) => {
        btn.addEventListener('click', () => {
          close();
          setTimeout(() => openShort(btn.dataset.short), 220);
        });
      });
    },
  });
}

export function mountShorts(view) {
  const rail = view.querySelector('#shorts-rail');
  if (!rail) return;

  view.querySelector('[data-shorts-all]')?.addEventListener('click', () => {
    if (SHORTS.length) openAllShorts();
  });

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
