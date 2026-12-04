import { getCalendar } from './data.js';
import { toast, openSheet } from './ui.js';
import { icons } from './icons.js';
import { t, i18n } from './i18n.js';
import { esc } from './utils.js';

const SEEN_KEY = 'em_alert_seen';
const LEAD_MS = 30 * 60 * 1000;
const POLL_MS = 5 * 60 * 1000;
const WATCHED = ['High', 'Medium'];

let events = [];
let timer = null;
let badgeEl = null;

const keyOf = (e) => `${e.date}-${e.time}-${e.event}`;

function seenSet() {
  try {
    return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || '[]'));
  } catch {
    return new Set();
  }
}

function markSeen(key) {
  const set = seenSet();
  set.add(key);
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...set].slice(-400)));
  } catch {
    /* storage penuh atau diblokir: abaikan */
  }
}

export function upcomingEvents(limit = 10) {
  const now = Date.now();
  return events
    .filter((e) => WATCHED.includes(e.impact))
    .filter((e) => e.timestamp >= now - 5 * 60 * 1000)
    .sort((a, b) => a.timestamp - b.timestamp)
    .slice(0, limit);
}

function countdown(ts) {
  const diff = ts - Date.now();
  if (diff <= 0) return t('Sedang berlangsung');
  const mins = Math.round(diff / 60000);
  if (mins < 60) return `${t('dalam')} ${mins} ${t('menit')}`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${t('dalam')} ${hours} ${t('jam')}`;
  return `${t('dalam')} ${Math.round(hours / 24)} ${t('hari')}`;
}

function notifyBrowser(e) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  try {
    const n = new Notification(`${e.impact} · ${e.currency}`, {
      body: `${e.time} WIB — ${e.event}`,
      icon: '/icon-192.png',
      tag: keyOf(e),
    });
    n.onclick = () => {
      window.focus();
      location.hash = '#/calendar';
      n.close();
    };
  } catch {
    /* sebagian browser memblokir constructor Notification */
  }
}

function fire(e, diff) {
  const when = diff > 0 ? countdown(e.timestamp) : t('Sedang berlangsung');
  toast(`${e.impact} · ${e.currency} ${e.time} WIB — ${e.event} (${when})`, e.impact === 'High' ? 'error' : 'info');
  notifyBrowser(e);
}

function paintBadge() {
  if (!badgeEl) return;
  const soon = upcomingEvents(20).filter((e) => e.timestamp - Date.now() <= LEAD_MS).length;
  badgeEl.textContent = soon ? String(soon) : '';
  badgeEl.classList.toggle('show', soon > 0);
}

function check() {
  const now = Date.now();
  const seen = seenSet();
  upcomingEvents(30).forEach((e) => {
    const diff = e.timestamp - now;
    if (diff > LEAD_MS || diff < -5 * 60 * 1000) return;
    const key = keyOf(e);
    if (seen.has(key)) return;
    markSeen(key);
    fire(e, diff);
  });
  paintBadge();
}

async function refresh() {
  try {
    const data = await getCalendar({ impact: 'all' });
    events = data.all || data.events || [];
    check();
  } catch {
    /* biarkan data lama; coba lagi pada polling berikutnya */
  }
}

export function alertsButton() {
  return `<button class="icon-btn alert-btn" type="button" data-alerts aria-label="${t('Notifikasi agenda')}">
    ${icons.bell}<span class="alert-badge" data-alert-badge></span>
  </button>`;
}

export function openAlertsSheet() {
  const list = upcomingEvents(12);
  const perm = typeof Notification === 'undefined' ? 'unsupported' : Notification.permission;
  const enableBtn = perm === 'default'
    ? `<button class="btn btn-primary btn-sm btn-block" data-enable>${icons.bell} ${t('Aktifkan notifikasi browser')}</button>`
    : perm === 'granted'
      ? `<p class="alert-note ok">${icons.check} ${t('Notifikasi browser aktif')}</p>`
      : perm === 'denied'
        ? `<p class="alert-note">${t('Notifikasi browser diblokir. Aktifkan lewat pengaturan situs di browser Anda.')}</p>`
        : `<p class="alert-note">${t('Browser ini belum mendukung notifikasi. Pengingat tetap muncul di dalam situs.')}</p>`;

  openSheet({
    title: t('Notifikasi Agenda'),
    body: `<div class="alert-sheet">
      <p class="alert-sub">${t('Pengingat otomatis 30 menit sebelum rilis data High & Medium impact.')}</p>
      ${enableBtn}
      <div class="alert-list">
        ${list.length ? list.map((e) => `
          <div class="alert-row">
            <span class="impact-dot ${e.impact}"></span>
            <div class="alert-main">
              <strong>${esc(e.event)}</strong>
              <span>${e.currency} · ${e.time} WIB · ${countdown(e.timestamp)}</span>
            </div>
            <span class="alert-tag ${e.impact}">${t(e.impact)}</span>
          </div>`).join('') : `<div class="empty-sm">${t('Belum ada agenda High atau Medium dalam waktu dekat')}</div>`}
      </div>
      <a class="btn btn-glass btn-sm btn-block" href="#/calendar" data-close>${icons.calendar} ${t('Buka kalender lengkap')}</a>
    </div>`,
    onMount: (sheet) => {
      sheet.querySelector('[data-enable]')?.addEventListener('click', async () => {
        try {
          const res = await Notification.requestPermission();
          if (res === 'granted') {
            toast(t('Notifikasi browser aktif'), 'success');
            check();
          } else {
            toast(t('Izin notifikasi tidak diberikan'), 'error');
          }
        } catch {
          toast(t('Gagal meminta izin notifikasi'), 'error');
        }
      });
    },
  });
}

export function initAlerts() {
  badgeEl = document.querySelector('[data-alert-badge]');
  document.querySelector('[data-alerts]')?.addEventListener('click', openAlertsSheet);
  refresh();
  if (timer) clearInterval(timer);
  timer = setInterval(refresh, POLL_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') refresh();
  });
}

export function stopAlerts() {
  if (timer) clearInterval(timer);
  timer = null;
}
