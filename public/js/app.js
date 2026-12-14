import { api, store } from './api.js';
import { icons } from './icons.js';
import { toast } from './ui.js';
import { initials, esc } from './utils.js';
import { renderDashboard } from './pages/dashboard.js';
import { renderNmi } from './pages/nmi.js';
import { renderLeads } from './pages/leads.js';
import { renderLeaderboard } from './pages/leaderboard.js';
import { renderAppointments } from './pages/appointments.js';
import { renderRewards } from './pages/rewards.js';
import { renderAnnouncements } from './pages/announcements.js';
import { renderTools } from './pages/tools.js';
import { renderMarket } from './pages/market.js';
import { renderEbook } from './pages/ebook.js';
import { renderAdmin } from './pages/admin.js';
import { renderProfile } from './pages/profile.js';
import { renderNotes } from './pages/notes.js';
import { renderMaster } from './pages/master.js';
import { renderCopyAdmin } from './pages/copytrade.js';
import { renderAiSubs } from './pages/aisubs.js';
import { mountAiAssistant } from './ai.js';

/** Pengaturan broker partner — diisi admin, dipakai di sidebar & profil. */
export const settings = {
  brokerName: 'Broker Partner',
  brokerLogo: '',
  async load() {
    try {
      const s = await api.get('/settings');
      this.brokerName = s.brokerName || this.brokerName;
      this.brokerLogo = s.brokerLogo || '';
    } catch (e) {
      toast(`Pengaturan partner tidak dapat dimuat: ${e.message}`, 'error');
    }
    return this;
  },
  /** Logo partner: pakai upload admin bila ada, jika tidak pakai aset bawaan. */
  logo(variant = 'color') {
    if (this.brokerLogo) return this.brokerLogo;
    return variant === 'white' ? '/img/logo-lockup-white.png' : '/img/logo-mark.png';
  },
};

const ROUTES = {
  dashboard: { title: 'Dashboard', sub: 'Ringkasan performa NMI', icon: 'dashboard', render: renderDashboard, group: 'Utama' },
  nmi: { title: 'NMI', sub: 'Net Margin In & riwayat transaksi', icon: 'nmi', render: renderNmi, group: 'Utama' },
  leads: { title: 'Leads', sub: 'Pipeline prospek nasabah', icon: 'leads', render: renderLeads, group: 'Utama' },
  leaderboard: { title: 'Leaderboard', sub: 'Peringkat NMI marketing', icon: 'trophy', render: renderLeaderboard, group: 'Utama' },
  appointments: { title: 'Appointment', sub: 'Jadwal pertemuan prospek', icon: 'calendar', render: renderAppointments, group: 'Aktivitas' },
  rewards: { title: 'Reward', sub: 'Program Q4 2026 · target NMI & lot', icon: 'gift', render: renderRewards, group: 'Aktivitas' },
  announcements: { title: 'Pengumuman', sub: 'Info & berita dari admin', icon: 'megaphone', render: renderAnnouncements, group: 'Aktivitas' },
  notes: { title: 'Catatan', sub: 'Catatan pribadi & pengingat', icon: 'edit', render: renderNotes, group: 'Aktivitas' },
  tools: { title: 'Tools Trading', sub: 'Harga, kalender, sesi & berita', icon: 'tools', render: renderTools, group: 'Trading' },
  market: { title: 'Pasar & Analisa', sub: 'Harga, analisa, rating & level kunci', icon: 'chart', render: renderMarket, group: 'Trading' },
  ebook: { title: 'Ebook', sub: 'Panduan trading gratis', icon: 'news', render: renderEbook, group: 'Trading' },
  admin: { title: 'Manajemen Marketing', sub: 'Kelola akun & akses', icon: 'users', render: renderAdmin, group: 'Admin', adminOnly: true },
  tenants: { title: 'Master Admin', sub: 'Broker, tenant & langganan', icon: 'building', render: renderMaster, group: 'Platform', masterOnly: true },
  copytrade: { title: 'Copy Trade', sub: 'Verifikasi master & invoice', icon: 'users', render: renderCopyAdmin, group: 'Platform', masterOnly: true },
  aisubs: { title: 'Entry AI', sub: 'Langganan & persetujuan trader', icon: 'sparkle', render: renderAiSubs, group: 'Platform', masterOnly: true },
  profile: { title: 'Profil', sub: 'Keanggotaan & akun', icon: 'shield', render: renderProfile, group: 'Akun' },
};

const MOBILE_NAV = ['dashboard', 'nmi', 'leads', 'rewards', 'tools'];

const app = document.getElementById('app');
let cleanup = null;
let currentRoute = 'dashboard';

function routeFromHash() {
  const h = location.hash.replace('#/', '').split('?')[0];
  return ROUTES[h] ? h : 'dashboard';
}

function navGroups(user) {
  const groups = {};
  Object.entries(ROUTES).forEach(([key, r]) => {
    if (r.adminOnly && user.role !== 'admin') return;
    if (r.masterOnly && user.role !== 'master') return;
    if (user.role === 'master' && !r.masterOnly) return;
    (groups[r.group] ||= []).push([key, r]);
  });
  return groups;
}

function shell(user) {
  const isMaster = user.role === 'master';
  const groups = navGroups(user);
  const mobileNav = isMaster ? ['tenants', 'copytrade', 'aisubs'] : MOBILE_NAV;
  return `
    <div class="shell">
      <aside class="sidebar">
        <div class="sidebar-brand">
          <img src="/img/logo-lockup-tight-dark.png" alt="Entry Market" class="brand-lockup-img" />
        </div>
        <nav class="nav">
          ${Object.entries(groups).map(([g, items]) => `
            <div class="nav-label">${g}</div>
            ${items.map(([key, r]) => `
              <button class="nav-item" data-route="${key}">
                <span class="nav-ico">${icons[r.icon]}</span>
                <span>${r.title}</span>
              </button>`).join('')}
          `).join('')}
        </nav>
        ${user.role === 'marketing' ? `<div class="sidebar-partner">
          <img src="${settings.logo('color')}" alt="${esc(settings.brokerName)}" class="${settings.brokerLogo ? 'custom' : 'is-default'}" />
          <span class="sp-label">Official<br />Partner</span>
        </div>` : ''}
        <div class="sidebar-foot">
          <button class="user-chip" data-route="${isMaster ? 'tenants' : 'profile'}">
            <div class="avatar">${initials(user.name)}</div>
            <div class="meta"><strong>${esc(user.name)}</strong><span>${isMaster ? 'Master Admin' : user.role}</span></div>
            <span style="width:16px;height:16px;color:var(--text-3)">${icons.chevronRight}</span>
          </button>
        </div>
      </aside>

      <div class="main">
        <div class="mobile-topbar">
          <div class="mt-brand">
            <img src="/img/logo-lockup-tight.png" alt="Entry Market" class="mt-logo-lockup" />
          </div>
          <span class="mt-spacer"></span>
          ${isMaster ? '' : `<button class="icon-btn" data-route="announcements" title="Pengumuman">${icons.bell}<span class="dot"></span></button>
          <button class="icon-btn mt-profile" data-route="profile" title="Profil"><span class="mt-avatar">${initials(user.name)}</span></button>`}
        </div>

        <header class="topbar">
          <div>
            <h2 id="page-title">Dashboard</h2>
            <div class="sub" id="page-sub">Ringkasan performa NMI</div>
          </div>
          <div class="topbar-spacer"></div>
          ${isMaster ? '' : `<button class="icon-btn" data-route="announcements" title="Pengumuman">${icons.bell}<span class="dot"></span></button>
          <button class="icon-btn" data-route="profile" title="Profil">${icons.shield}</button>`}
        </header>

        <main class="content" id="content"></main>

        <nav class="bottom-nav">
          ${mobileNav.map((k) => `
            <button class="bn-item" data-route="${k}">
              <span class="bn-ico">${icons[ROUTES[k].icon]}</span>
              <span>${ROUTES[k].title.split(' ')[0]}</span>
            </button>`).join('')}
        </nav>

        <footer class="app-footer">Entry Market | PT. Sosial Grow Media Connection</footer>
      </div>
    </div>`;
}

async function navigate(key) {
  if (!ROUTES[key]) key = 'dashboard';
  const user = store.user;
  if (ROUTES[key].adminOnly && user.role !== 'admin') key = 'dashboard';
  if (user.role === 'master' && !ROUTES[key].masterOnly) key = 'tenants';
  if (ROUTES[key].masterOnly && user.role !== 'master') key = 'dashboard';
  currentRoute = key;
  const raw = location.hash.replace('#/', '');
  const [hashKey, hashQs] = raw.split('?');
  const qs = hashKey === key ? hashQs : null;
  const target = `#/${key}${qs ? `?${qs}` : ''}`;
  if (location.hash !== target) history.replaceState(null, '', target);

  document.querySelectorAll('[data-route]').forEach((el) => {
    el.classList.toggle('active', el.dataset.route === key);
  });
  const t = document.getElementById('page-title');
  const s = document.getElementById('page-sub');
  if (t) t.textContent = ROUTES[key].title;
  if (s) s.textContent = ROUTES[key].sub;

  if (cleanup) { try { cleanup(); } catch {} cleanup = null; }

  const content = document.getElementById('content');
  content.innerHTML = '';
  const ctx = {
    user: store.user,
    navigate,
    logout,
    settings,
    refreshPartner: () => {
      const img = document.querySelector('.sidebar-partner img');
      if (img) {
        img.src = settings.logo('color');
        img.alt = settings.brokerName;
        img.classList.toggle('custom', Boolean(settings.brokerLogo));
        img.classList.toggle('is-default', !settings.brokerLogo);
      }
    },
    onCleanup: (fn) => { cleanup = fn; },
  };
  try {
    await ROUTES[key].render(content, ctx);
  } catch (e) {
    content.innerHTML = `<div class="page"><div class="card"><div class="empty">${esc(e.message)}</div></div></div>`;
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function logout() {
  store.clear();
  location.hash = '';
  renderLogin();
}

function renderLogin() {
  app.innerHTML = `
    <div class="login-wrap">
      <div class="login-hero">
        <div class="brand-lockup">
          <img src="/img/logo-lockup-tight.png" alt="Entry Market" class="brand-lockup-img" />
        </div>
        <div>
          <h2 class="login-headline">Trade Beyond <em>Limits</em></h1>
          <p class="login-sub">Platform dashboard Entry Market — pantau NMI, kelola leads, jadwalkan appointment, dan raih reward traveling.</p>
        </div>
        <div class="login-stats">
          <div><strong>NMI</strong><span>Net Margin In</span></div>
          <div><strong>Leads</strong><span>Pipeline Prospek</span></div>
          <div><strong>Reward</strong><span>Cash & Traveling</span></div>
        </div>
      </div>
      <div class="login-panel">
        <div class="login-mobile-brand">
          <div class="lmb-logo">
            <img src="/img/logo-lockup-tight.png" alt="Entry Market" class="brand-lockup-img" />
          </div>
          <h2>Selamat datang di platform <em>dashboard kerja</em> anda</h2>
          <p>Kelola informasi, alur kerja, AI, semua ada di satu tempat.</p>
        </div>
        <div class="login-card">
          <h1>Masuk ke Dashboard</h1>
          <p>Gunakan akun sales, admin, atau Master Admin Anda.</p>
          <form id="login-form">
            <div class="field">
              <label>Email</label>
              <input name="email" type="email" placeholder="nama@entrymarket.id" required autocomplete="username" />
            </div>
            <div class="field">
              <label>Password</label>
              <input name="password" type="password" placeholder="••••••••" required autocomplete="current-password" />
            </div>
            <button class="btn btn-primary btn-block" type="submit" id="login-btn" style="margin-top:6px">Masuk</button>
          </form>
          <div class="login-copy">Entry Market | PT. Sosial Grow Media Connection</div>
        </div>
      </div>
    </div>`;

  const form = document.getElementById('login-form');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('login-btn');
    btn.disabled = true;
    btn.textContent = 'Memproses…';
    try {
      const fd = new FormData(form);
      const { token, user } = await api.post('/auth/login', Object.fromEntries(fd.entries()));
      store.token = token;
      store.user = user;
      await boot();
      toast(`Selamat datang, ${user.name.split(' ')[0]}!`, 'success');
    } catch (err) {
      toast(err.message, 'error');
      btn.disabled = false;
      btn.textContent = 'Masuk';
    }
  });
}

async function boot() {
  if (!store.token) { renderLogin(); return; }
  try {
    const me = await api.get('/auth/me');
    store.user = me;
  } catch {
    store.clear();
    renderLogin();
    return;
  }
  if (store.user.role !== 'master') await settings.load();
  app.innerHTML = shell(store.user);
  document.querySelectorAll('[data-route]').forEach((el) => {
    el.addEventListener('click', () => navigate(el.dataset.route));
  });
  if (store.user.role !== 'master') mountAiAssistant(store.user);
  await navigate(store.user.role === 'master' ? 'tenants' : routeFromHash());
}

window.addEventListener('hashchange', () => {
  if (store.token) navigate(routeFromHash());
});
window.addEventListener('em:logout', () => {
  store.clear();
  renderLogin();
});

boot();
