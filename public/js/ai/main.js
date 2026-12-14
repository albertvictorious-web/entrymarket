import { api, store } from './api.js';
import { icons } from './icons.js';
import { toast } from './ui.js';
import { esc, initials } from './utils.js';
import { renderOverview } from './pages/overview.js';
import { renderSignals } from './pages/signals.js';
import { renderAccounts } from './pages/accounts.js';
import { renderPositions } from './pages/positions.js';
import { renderPerformance } from './pages/performance.js';
import { renderProfile } from './pages/profile.js';

const ROUTES = {
  overview: { title: 'Overview', sub: 'Ringkasan akun & performa AI', icon: 'dashboard', render: renderOverview },
  signals: { title: 'AI Signals', sub: 'Analisis multi-timeframe & scoring', icon: 'sparkle', render: renderSignals },
  accounts: { title: 'Akun MT5', sub: 'Multi-akun demo terhubung', icon: 'building', render: renderAccounts },
  positions: { title: 'Posisi & Trade', sub: 'Posisi terbuka dan riwayat', icon: 'chart', render: renderPositions },
  performance: { title: 'Performance', sub: 'Statistik per simbol & sesi', icon: 'trophy', render: renderPerformance },
  profile: { title: 'Profil Akun', sub: 'Data diri, keamanan & sesi', icon: 'user', render: renderProfile },
};

const NAV = ['overview', 'signals', 'accounts', 'positions', 'performance'];

const root = document.getElementById('ai-app');
let cleanup = null;

function routeFromHash() {
  const h = location.hash.replace('#/', '').split('?')[0];
  return ROUTES[h] ? h : 'overview';
}

function shell(user) {
  return `
    <div class="app">
      <aside class="sidebar">
        <a class="brand" href="#/overview">
          <img src="/img/logo-lockup-tight.png" alt="Entry Market" class="brand-lockup" />
          <span class="brand-tag">AI TRADER</span>
        </a>
        <nav class="nav">
          ${NAV.map((k) => `
            <a class="nav-item" data-route="${k}" href="#/${k}">
              <span class="nav-ico">${icons[ROUTES[k].icon]}</span>
              <span>${ROUTES[k].title}</span>
            </a>`).join('')}
        </nav>
        <div class="sidebar-foot">
          <button class="user-chip" id="profile-btn">
            <span class="avatar">${initials(user.name)}</span>
            <span class="meta"><strong>${esc(user.name)}</strong><span>${esc(user.email)}</span></span>
            <span class="chip-ico">${icons.chevronRight}</span>
          </button>
        </div>
      </aside>

      <div class="main">
        <header class="topbar">
          <div class="tb-left">
            <img src="/img/logo-mark.png" alt="" class="tb-mark" />
            <div>
              <h1 id="page-title">Overview</h1>
              <p id="page-sub">Ringkasan akun & performa AI</p>
            </div>
          </div>
          <div class="tb-right">
            <span class="ai-status" id="ai-status">—</span>
            <a class="tb-profile" href="#/profile" data-route="profile" aria-label="Profil akun">
              <span class="avatar avatar-sm">${initials(user.name)}</span>
            </a>
          </div>
        </header>

        <main class="content" id="content"></main>

        <nav class="tabbar">
          ${NAV.map((k) => `
            <a class="tab" data-route="${k}" href="#/${k}">
              <span class="tab-ico">${icons[ROUTES[k].icon]}</span>
              <span class="tab-label">${ROUTES[k].title.split(' ')[0]}</span>
            </a>`).join('')}
        </nav>
      </div>
    </div>`;
}

async function navigate(key) {
  if (!ROUTES[key]) key = 'overview';
  if (location.hash !== `#/${key}`) history.replaceState(null, '', `#/${key}`);
  document.querySelectorAll('[data-route]').forEach((el) => {
    el.classList.toggle('active', el.dataset.route === key);
  });
  const t = document.getElementById('page-title');
  const s = document.getElementById('page-sub');
  if (t) t.textContent = ROUTES[key].title;
  if (s) s.textContent = ROUTES[key].sub;

  if (typeof cleanup === 'function') { try { cleanup(); } catch {} cleanup = null; }
  const content = document.getElementById('content');
  content.innerHTML = '';
  try {
    const result = await ROUTES[key].render(content, {
      user: store.user,
      navigate,
      logout,
      setCleanup: (fn) => { cleanup = fn; },
      setStatus: (status) => {
        const el = document.getElementById('ai-status');
        if (!el) return;
        el.textContent = status;
        el.className = `ai-status ${status === 'RUNNING' ? 'run' : status === 'PAUSED' ? 'pause' : 'stop'}`;
      },
    });
    if (typeof result === 'function') cleanup = result;
  } catch (e) {
    content.innerHTML = `<div class="card"><div class="empty">${esc(e.message)}</div></div>`;
  }
  window.scrollTo({ top: 0 });
}

function logout() {
  store.clear();
  location.hash = '';
  renderAuth();
}

function renderAuth(mode = 'login') {
  const isLogin = mode === 'login';
  root.innerHTML = `
    <div class="auth">
      <div class="auth-hero">
        <div class="auth-brand">
          <img src="/img/logo-lockup-tight.png" alt="Entry Market" class="brand-lockup" />
          <span class="brand-tag">AI TRADER</span>
        </div>
        <h2>Hybrid AI untuk keputusan trading yang <em>terukur</em></h2>
        <p>Analisis multi-timeframe M15 + konfirmasi H1/H4, signal scoring berbobot, dan eksekusi otomatis ke akun MetaTrader Anda.</p>
        <ul class="auth-points">
          <li>${icons.sparkle}<span>Signal scoring 6 komponen dengan bobot transparan</span></li>
          <li>${icons.shield}<span>Risk engine: lot otomatis, batas harian, emergency stop</span></li>
          <li>${icons.building}<span>Multi-akun MT5 dalam satu dashboard</span></li>
        </ul>
        <div class="auth-demo">${icons.info}<span>Hubungkan akun MetaTrader 5 Anda untuk mulai menerima sinyal dan eksekusi otomatis.</span></div>
      </div>

      <div class="auth-panel">
        <div class="auth-card">
          <div class="auth-tabs">
            <button class="auth-tab${isLogin ? ' active' : ''}" data-mode="login">Masuk</button>
            <button class="auth-tab${isLogin ? '' : ' active'}" data-mode="register">Daftar</button>
          </div>
          <h1>${isLogin ? 'Masuk ke Entry AI Trader' : 'Buat akun Entry AI Trader'}</h1>
          <p class="auth-sub">${isLogin ? 'Gunakan akun trader Anda untuk mengakses AI Trading System.' : 'Pendaftaran Entry AI memerlukan langganan. Akun aktif setelah disetujui admin.'}</p>
          <form id="auth-form">
            ${isLogin ? '' : `
            <div class="field"><label>Nama Lengkap</label><input name="name" placeholder="Nama Anda" required autocomplete="name" /></div>
            <div class="field"><label>Negara</label><input name="country" placeholder="Indonesia" autocomplete="country-name" /></div>
            <div class="field"><label>Pengalaman Trading</label>
              <select name="experience">
                <option value="">Pilih</option>
                <option>Pemula</option>
                <option>Menengah</option>
                <option>Profesional</option>
              </select>
            </div>`}
            <div class="field"><label>Email</label><input name="email" type="email" placeholder="nama@email.com" required autocomplete="username" /></div>
            <div class="field"><label>Password</label><input name="password" type="password" placeholder="Minimal 8 karakter" required autocomplete="${isLogin ? 'current-password' : 'new-password'}" /></div>
            <button class="btn btn-primary btn-block" type="submit" id="auth-submit">${isLogin ? 'Masuk' : 'Daftar & Masuk'}</button>
          </form>
          <div class="auth-foot">Entry Market | PT. Sosial Grow Media Connection</div>
        </div>
      </div>
    </div>`;

  root.querySelectorAll('.auth-tab').forEach((b) => {
    b.addEventListener('click', () => renderAuth(b.dataset.mode));
  });

  root.querySelector('#auth-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = root.querySelector('#auth-submit');
    btn.disabled = true;
    btn.textContent = 'Memproses…';
    try {
      const data = Object.fromEntries(new FormData(e.currentTarget).entries());
      if (!isLogin) data.source = 'ai';
      const res = await api.post(isLogin ? '/traders/login' : '/traders/register', data);
      store.token = res.token;
      store.user = res.user;
      await boot();
      toast(`Selamat datang, ${res.user.name.split(' ')[0]}!`, 'success');
    } catch (err) {
      toast(err.message, 'error');
      btn.disabled = false;
      btn.textContent = isLogin ? 'Masuk' : 'Daftar & Masuk';
    }
  });
}


function renderBlocked(sub) {
  const status = sub?.status || 'none';
  const info = {
    pending: {
      title: 'Menunggu persetujuan admin',
      text: 'Pendaftaran langganan Entry AI Anda sudah diterima. Akses aktif setelah admin menyetujui.',
    },
    expired: {
      title: 'Langganan berakhir',
      text: 'Masa langganan Entry AI Anda sudah berakhir. Hubungi admin untuk perpanjangan.',
    },
    rejected: {
      title: 'Pengajuan langganan ditolak',
      text: 'Pengajuan langganan tidak disetujui. Hubungi admin Entry Market untuk informasi lanjutan.',
    },
    none: {
      title: 'Langganan diperlukan',
      text: 'Akun ini belum memiliki langganan Entry AI. Hubungi admin untuk aktivasi.',
    },
  }[status] || {
    title: 'Langganan belum aktif',
    text: 'Hubungi admin Entry Market untuk mengaktifkan langganan Entry AI.',
  };

  root.innerHTML = `
    <div class="auth">
      <div class="auth-panel" style="grid-column:1 / -1; max-width:520px; margin:0 auto; width:100%">
        <div class="auth-card">
          <div class="auth-tabs"><span class="auth-tab active">Status Langganan</span></div>
          <h1>${info.title}</h1>
          <p class="auth-sub">${info.text}</p>
          <p class="auth-sub">Status: <strong>${esc(status)}</strong>${sub?.expiresAt ? ` · berakhir ${new Date(sub.expiresAt).toLocaleDateString('id-ID')}` : ''}</p>
          <button class="btn btn-primary btn-block" type="button" id="gate-check" style="margin-top:14px">Cek Status</button>
          <button class="btn btn-ghost btn-block" type="button" id="gate-logout" style="margin-top:8px">Keluar</button>
          <div class="auth-foot">Entry Market | PT. Sosial Grow Media Connection</div>
        </div>
      </div>
    </div>`;

  root.querySelector('#gate-check').addEventListener('click', () => boot());
  root.querySelector('#gate-logout').addEventListener('click', () => logout());
}

async function boot() {
  if (!store.token) { renderAuth(); return; }
  try {
    store.user = await api.get('/traders/me');
  } catch {
    store.clear();
    renderAuth();
    return;
  }
  if (store.user?.subscription?.status !== 'active') {
    renderBlocked(store.user?.subscription);
    return;
  }
  root.innerHTML = shell(store.user);
  root.querySelectorAll('[data-route]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      navigate(el.dataset.route);
    });
  });
  root.querySelector('#profile-btn').addEventListener('click', () => navigate('profile'));
  await navigate(routeFromHash());
}

window.addEventListener('hashchange', () => {
  if (store.token) navigate(routeFromHash());
});
window.addEventListener('ai:logout', () => {
  store.clear();
  renderAuth();
});

function hideSplash() {
  const splash = document.getElementById('splash');
  if (!splash) return;
  const started = Number(splash.dataset.started || 0);
  const wait = Math.max(0, 900 - (Date.now() - started));
  setTimeout(() => {
    splash.classList.add('is-done');
    setTimeout(() => splash.remove(), 700);
  }, wait);
}

const splashEl = document.getElementById('splash');
if (splashEl) splashEl.dataset.started = String(Date.now());
setTimeout(hideSplash, 4000);

boot().finally(hideSplash);
