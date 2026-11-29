import { icons } from './icons.js';
import { t } from './i18n.js';

export function toast(message, type = 'info') {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = `toast ${type === 'error' ? 'err' : type === 'success' ? 'ok' : ''}`;
  const ico = type === 'error' ? icons.close : type === 'success' ? icons.check : icons.bell;
  el.innerHTML = `<span class="toast-ico">${ico}</span><span>${message}</span>`;
  root.appendChild(el);
  setTimeout(() => {
    el.style.transition = 'opacity .2s, transform .2s';
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    setTimeout(() => el.remove(), 220);
  }, 3200);
}

export function openSheet({ title, body, footer, onMount }) {
  const root = document.getElementById('modal-root');
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';
  backdrop.innerHTML = `
    <div class="sheet" role="dialog" aria-modal="true">
      <div class="sheet-grab"></div>
      <div class="sheet-head">
        <h3>${title}</h3>
        <button class="icon-btn" data-close aria-label="${t('Tutup')}">${icons.close}</button>
      </div>
      <div class="sheet-body">${body}</div>
      ${footer ? `<div class="sheet-foot">${footer}</div>` : ''}
    </div>`;
  root.appendChild(backdrop);
  requestAnimationFrame(() => backdrop.classList.add('in'));

  const close = () => {
    backdrop.classList.remove('in');
    setTimeout(() => backdrop.remove(), 200);
  };
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop || e.target.closest('[data-close]')) close();
  });
  const onKey = (e) => {
    if (e.key === 'Escape') { close(); document.removeEventListener('keydown', onKey); }
  };
  document.addEventListener('keydown', onKey);
  if (onMount) onMount(backdrop.querySelector('.sheet'), close);
  return { close, el: backdrop.querySelector('.sheet') };
}

export function confirmSheet(message, onConfirm, { confirmText = t('Lanjutkan'), danger = false } = {}) {
  openSheet({
    title: t('Konfirmasi'),
    body: `<p class="sheet-text">${message}</p>`,
    footer: `<button class="btn btn-ghost" data-close>${t('Batal')}</button>
             <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-ok>${confirmText}</button>`,
    onMount: (sheet, close) => {
      sheet.querySelector('[data-ok]').addEventListener('click', async () => {
        close();
        await onConfirm();
      });
    },
  });
}

/** Grafik garis SVG sederhana untuk data deret harga. */
export function sparkline(values, { width = 320, height = 90, color = '#b93fa6', fill = true, id = 'sp' } = {}) {
  if (!values || values.length < 2) return `<div class="empty-sm">${t('Data grafik belum tersedia')}</div>`;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const stepX = width / (values.length - 1);
  const pts = values.map((v, i) => [i * stepX, height - ((v - min) / span) * (height - 8) - 4]);
  const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const area = `${line} L${width},${height} L0,${height} Z`;
  return `<svg viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" class="spark">
    <defs><linearGradient id="g-${id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${color}" stop-opacity="0.35"/>
      <stop offset="100%" stop-color="${color}" stop-opacity="0"/>
    </linearGradient></defs>
    ${fill ? `<path d="${area}" fill="url(#g-${id})"/>` : ''}
    <path d="${line}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>
  </svg>`;
}

export function skeleton(height = 120) {
  return `<div class="skeleton" style="height:${height}px"></div>`;
}
