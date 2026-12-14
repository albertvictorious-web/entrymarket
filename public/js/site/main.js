import { api, store } from './api.js';
import { icons } from './icons.js';
import { toast } from './ui.js';
import { initials, esc } from './utils.js';
import { renderHome } from './pages/home.js';
import { renderMarket } from './pages/market.js';
import { renderNews } from './pages/news.js';
import { renderCalendar } from './pages/calendar.js';
import { renderTools } from './pages/tools.js';
import { renderAi } from './pages/ai.js';
import { renderRating } from './pages/rating.js';
import { renderEbook } from './pages/ebook.js';
import { renderLevels } from './pages/levels.js';
import { renderCopyTrade } from './pages/copytrade.js';
import { renderChart } from './pages/chart.js';
import { t, applyDocument } from './i18n.js';
import { langButton, openLangSheet } from './lang.js';
import { alertsButton, initAlerts } from './alerts.js';
import { openSheet } from './ui.js';
import { openRegisterForMaster } from './pages/copytrade.js';

function openDaftar() {
  openSheet({
    title: 'Daftar',
    body: `<div class="reg-options">
      <a class="reg-option" href="/ai">
        <span class="ro-ico">${icons.sparkle}</span>
        <span class="ro-txt"><strong>Join Entry AI</strong><em>Daftar akun trader & akses AI Trading System</em></span>
        ${icons.chevronRight}
      </a>
      <button class="reg-option" id="reg-master">
        <span class="ro-ico">${icons.user}</span>
        <span class="ro-txt"><strong>Daftar Master Copy Trade</strong><em>Publikasikan akun real & tentukan biaya</em></span>
        ${icons.chevronRight}
      </button>
    </div>`,
    onMount: (sheet, close) => {
      sheet.querySelector('#reg-master').addEventListener('click', () => {
        close();
        openRegisterForMaster();
      });
    },
  });
}

const ROUTES = {
  home: { title: 'Beranda', render: renderHome, nav: 'home', icon: 'home' },
  market: { title: 'Pasar', render: renderMarket, nav: 'market', icon: 'chart' },
  news: { title: 'Berita', render: renderNews, nav: 'news', icon: 'news' },
  tools: { title: 'Tools', render: renderTools, nav: 'tools', icon: 'target' },
  ai: { title: 'Entry AI', render: renderAi, nav: 'ai', icon: 'sparkle' },
  calendar: { title: 'Kalender', render: renderCalendar, nav: 'market', icon: 'calendar' },
  rating: { title: 'Technical Rating', render: renderRating, nav: 'market', icon: 'chart' },
  ebook: { title: 'Ebook', render: renderEbook, nav: 'news', icon: 'news' },
  levels: { title: 'Support & Resistance', render: renderLevels, nav: 'market', icon: 'target' },
  copy: { title: 'Copy Trade', render: renderCopyTrade, nav: 'copy', icon: 'user' },
  chart: { title: 'Chart', render: renderChart, nav: 'market', icon: 'chart' },
};

const NAV = [
  { id: 'home', label: 'Beranda', icon: 'home' },
  { id: 'market', label: 'Pasar', icon: 'chart' },
  { id: 'news', label: 'Berita', icon: 'news' },
  { id: 'tools', label: 'Tools', icon: 'target' },
  { id: 'ai', label: 'AI', icon: 'sparkle' },
];

const root = document.getElementById('site');
let current = 'home';
let cleanup = null;

function routeFromHash() {
  const h = location.hash.replace('#/', '').split('?')[0];
  const key = h.split('/')[0];
  return ROUTES[key] ? h : 'home';
}

function shell() {
  const user = store.user;
  return `
    <div class="app">
      <header class="topbar">
        <a class="brand" href="#/home" aria-label="Entry Market">
          <img src="/img/logo-lockup-tight.png" alt="Entry Market" class="brand-lockup" />
        </a>
        <div class="topbar-actions">
          ${langButton()}
          ${alertsButton()}
          <a class="icon-btn" href="#/calendar" aria-label="${t('Kalender ekonomi')}">${icons.calendar}</a>
          ${user ? '' : `<button class="btn btn-primary btn-sm topbar-daftar" id="open-daftar">${t('Daftar')}</button>`}
          <a class="icon-btn" href="/ai" aria-label="${t('Akun')}">
            ${user ? `<span class="avatar-xs">${initials(user.name)}</span>` : icons.user}
          </a>
        </div>
      </header>

      <main id="view" class="view"></main>

      <nav class="tabbar">
        ${NAV.map((n) => `
          <a class="tab" data-nav="${n.id}" href="#/${n.id}">
            <span class="tab-ico">${icons[n.icon]}</span>
            <span class="tab-label">${t(n.label)}</span>
          </a>`).join('')}
      </nav>
    </div>`;
}

function paintNav(route) {
  const nav = ROUTES[route]?.nav;
  document.querySelectorAll('.tab').forEach((el) => {
    el.classList.toggle('active', el.dataset.nav === nav);
  });
}

async function navigate(route) {
  const key = String(route).split('/')[0];
  const def = ROUTES[key] || ROUTES.home;
  current = route;
  document.body.classList.toggle('route-chart', key === 'chart');
  if (location.hash !== `#/${route}`) history.replaceState(null, '', `#/${route}`);
  if (typeof cleanup === 'function') { cleanup(); cleanup = null; }
  paintNav(key);
  const view = document.getElementById('view');
  view.innerHTML = '';
  view.scrollTop = 0;
  window.scrollTo({ top: 0 });
  try {
    const result = await def.render(view, {
      navigate,
      user: store.user,
      setCleanup: (fn) => { cleanup = fn; },
    });
    if (typeof result === 'function') cleanup = result;
  } catch (error) {
    view.innerHTML = `<div class="page"><div class="empty">${esc(error.message)}</div></div>`;
  }
}

function boot() {
  applyDocument();
  root.innerHTML = shell();
  bindTopbar();
  initAlerts();
  navigate(routeFromHash());
  hideSplash();
}

function bindTopbar() {
  document.getElementById('open-daftar')?.addEventListener('click', openDaftar);
  const btn = document.getElementById('lang-btn');
  if (btn) btn.addEventListener('click', () => openLangSheet(() => boot()));
}

function hideSplash() {
  const splash = document.getElementById('splash');
  if (!splash) return;
  const minDelay = 900;
  const started = Number(splash.dataset.started || 0);
  const wait = Math.max(0, minDelay - (Date.now() - started));
  setTimeout(() => {
    splash.classList.add('is-done');
    setTimeout(() => splash.remove(), 700);
  }, wait);
}

window.addEventListener('hashchange', () => navigate(routeFromHash()));
window.addEventListener('site:logout', () => {
  store.clear();
  toast('Anda telah keluar', 'success');
  navigate('home');
});

const splashEl = document.getElementById('splash');
if (splashEl) splashEl.dataset.started = String(Date.now());
setTimeout(hideSplash, 4000);

boot();
