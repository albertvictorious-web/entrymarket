import { i18n, t } from './i18n.js';

export const fmtUSD = (n, digits = 0) =>
  '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });

export const fmtNum = (n, d = 2) =>
  Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });

export const fmtPrice = (v) => {
  if (!v && v !== 0) return '—';
  const d = Math.abs(v) < 10 ? 4 : 2;
  return Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
};

export const fmtDate = (d, opts = {}) =>
  new Date(d).toLocaleDateString(i18n.locale, { day: '2-digit', month: 'short', year: 'numeric', ...opts });

export const fmtTime = (d) =>
  new Date(d).toLocaleTimeString(i18n.locale, { hour: '2-digit', minute: '2-digit' });

export const timeAgo = (d) => {
  if (!d) return '';
  const diff = Date.now() - new Date(d).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return t('baru saja');
  if (m < 60) return t('{n} menit lalu', { n: m });
  const h = Math.floor(m / 60);
  if (h < 24) return t('{n} jam lalu', { n: h });
  const days = Math.floor(h / 24);
  if (days < 30) return t('{n} hari lalu', { n: days });
  return fmtDate(d);
};

export const initials = (name = '') =>
  name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

export const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const debounce = (fn, ms = 300) => {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
};
