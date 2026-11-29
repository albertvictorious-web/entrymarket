import { api, store } from '../api.js';
import { icons } from '../icons.js';
import { toast, openSheet, confirmSheet } from '../ui.js';
import { esc, initials, fmtDate } from '../utils.js';
import { t } from '../i18n.js';

export async function renderAccount(view, ctx) {
  if (!store.user) {
    renderAuth(view, ctx);
    return;
  }
  renderProfile(view, ctx);
}

function renderAuth(view, ctx) {
  view.innerHTML = `<div class="page auth-page">
    <div class="auth-hero">
      <img src="/img/logo-lockup-white.png" alt="Entry Market" class="auth-logo" />
      <h1>${t('Masuk ke Entry Market')}</h1>
      <p>${t('Simpan preferensi, riwayat AI, dan akses cepat ke tools trader.')}</p>
    </div>

    <div class="seg-tabs" id="auth-tabs">
      <button class="seg-tab active" data-mode="login">${t('Masuk')}</button>
      <button class="seg-tab" data-mode="register">${t('Daftar')}</button>
    </div>

    <form class="card auth-form" id="auth-form">
      <div class="field" data-register>
        <label>${t('Nama lengkap')}</label>
        <input name="name" autocomplete="name" placeholder="${t('Nama Anda')}" />
      </div>
      <div class="field">
        <label>${t('Email')}</label>
        <input name="email" type="email" required autocomplete="email" placeholder="nama@email.com" />
      </div>
      <div class="field">
        <label>${t('Password')}</label>
        <input name="password" type="password" required autocomplete="current-password" placeholder="${t('Minimal 8 karakter')}" />
      </div>
      <div class="field-row" data-register>
        <div class="field">
          <label>${t('Negara')}</label>
          <input name="country" placeholder="${t('Indonesia')}" />
        </div>
        <div class="field">
          <label>${t('Pengalaman')}</label>
          <select name="experience">
            <option value="">${t('Pilih')}</option>
            <option value="Pemula">${t('Pemula')}</option>
            <option value="1–3 tahun">${t('1–3 tahun')}</option>
            <option value="3–5 tahun">${t('3–5 tahun')}</option>
            <option value="Profesional">${t('Profesional')}</option>
          </select>
        </div>
      </div>
      <button class="btn btn-primary btn-block" type="submit" id="auth-submit">${t('Masuk')}</button>
      <p class="auth-note">${t('Dengan melanjutkan, Anda menyetujui penggunaan data untuk keperluan akun. Analisis di situs ini bersifat edukasi, bukan rekomendasi trading.')}</p>
    </form>

    <div class="site-foot">Entry Market | PT. Sosial Grow Media Connection</div>
  </div>`;

  let mode = 'login';
  const form = view.querySelector('#auth-form');
  const submit = view.querySelector('#auth-submit');

  const syncMode = () => {
    view.querySelectorAll('[data-register]').forEach((el) => { el.style.display = mode === 'register' ? '' : 'none'; });
    form.querySelector('[name="name"]').required = mode === 'register';
    form.querySelector('[name="password"]').autocomplete = mode === 'register' ? 'new-password' : 'current-password';
    submit.textContent = mode === 'register' ? t('Buat Akun') : t('Masuk');
  };
  syncMode();

  view.querySelectorAll('#auth-tabs .seg-tab').forEach((b) => {
    b.addEventListener('click', () => {
      mode = b.dataset.mode;
      view.querySelectorAll('#auth-tabs .seg-tab').forEach((x) => x.classList.toggle('active', x === b));
      syncMode();
    });
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    submit.disabled = true;
    const label = submit.textContent;
    submit.textContent = t('Memproses…');
    try {
      const body = Object.fromEntries(new FormData(form).entries());
      const path = mode === 'register' ? '/traders/register' : '/traders/login';
      const { token, user } = await api.post(path, body);
      store.token = token;
      store.user = user;
      toast(t('Selamat datang, {name}!', { name: user.name.split(' ')[0] }), 'success');
      ctx.navigate('account');
    } catch (error) {
      toast(error.message, 'error');
      submit.disabled = false;
      submit.textContent = label;
    }
  });
}

function renderProfile(view, ctx) {
  const user = store.user;
  view.innerHTML = `<div class="page">
    <div class="profile-hero">
      <div class="avatar-lg">${initials(user.name)}</div>
      <h1>${esc(user.name)}</h1>
      <p>${esc(user.email)}</p>
      <div class="profile-tags">
        ${user.experience ? `<span class="pill flat">${esc(user.experience)}</span>` : ''}
        ${user.country ? `<span class="pill flat">${esc(user.country)}</span>` : ''}
        <span class="pill flat">${t('Member sejak {date}', { date: user.joinedAt ? fmtDate(user.joinedAt) : '—' })}</span>
      </div>
    </div>

    <div class="menu-list">
      <button class="menu-item" id="edit-profile">
        <span class="mi-ico">${icons.user}</span>
        <span class="mi-label">${t('Ubah profil')}</span>
        <span class="mi-arrow">${icons.chevronRight}</span>
      </button>
      <button class="menu-item" id="change-password">
        <span class="mi-ico">${icons.lock}</span>
        <span class="mi-label">${t('Ubah password')}</span>
        <span class="mi-arrow">${icons.chevronRight}</span>
      </button>
      <a class="menu-item" href="#/ai">
        <span class="mi-ico">${icons.sparkle}</span>
        <span class="mi-label">${t('Buka Entry AI')}</span>
        <span class="mi-arrow">${icons.chevronRight}</span>
      </a>
      <a class="menu-item" href="/">
        <span class="mi-ico">${icons.shield}</span>
        <span class="mi-label">${t('Dashboard marketing')}</span>
        <span class="mi-arrow">${icons.chevronRight}</span>
      </a>
    </div>

    <button class="btn btn-danger btn-block" id="logout">${icons.logout} ${t('Keluar')}</button>
    <div class="site-foot">Entry Market | PT. Sosial Grow Media Connection</div>
  </div>`;

  view.querySelector('#logout').addEventListener('click', () => {
    confirmSheet(t('Keluar dari akun ini?'), () => {
      store.clear();
      toast(t('Anda telah keluar'), 'success');
      ctx.navigate('account');
    }, { confirmText: t('Keluar'), danger: true });
  });

  view.querySelector('#edit-profile').addEventListener('click', () => {
    openSheet({
      title: t('Ubah Profil'),
      body: `<form id="profile-form">
        <div class="field"><label>${t('Nama')}</label><input name="name" value="${esc(user.name)}" required /></div>
        <div class="field"><label>${t('Negara')}</label><input name="country" value="${esc(user.country || '')}" /></div>
        <div class="field"><label>${t('Pengalaman')}</label>
          <select name="experience">
            ${['', 'Pemula', '1–3 tahun', '3–5 tahun', 'Profesional'].map((o) => `<option value="${o}" ${user.experience === o ? 'selected' : ''}>${o ? t(o) : t('Pilih')}</option>`).join('')}
          </select>
        </div>
      </form>`,
      footer: `<button class="btn btn-ghost" data-close>${t('Batal')}</button><button class="btn btn-primary" id="save-profile">${t('Simpan')}</button>`,
      onMount: (sheet, close) => {
        sheet.querySelector('#save-profile').addEventListener('click', async () => {
          const form = sheet.querySelector('#profile-form');
          if (!form.reportValidity()) return;
          try {
            const updated = await api.patch('/traders/me', Object.fromEntries(new FormData(form).entries()));
            store.user = updated;
            toast(t('Profil diperbarui'), 'success');
            close();
            ctx.navigate('account');
          } catch (error) { toast(error.message, 'error'); }
        });
      },
    });
  });

  view.querySelector('#change-password').addEventListener('click', () => {
    openSheet({
      title: t('Ubah Password'),
      body: `<form id="pw-form">
        <div class="field"><label>${t('Password baru')}</label><input name="password" type="password" minlength="8" required autocomplete="new-password" /></div>
        <p class="hint">${t('Minimal 8 karakter. Anda tetap masuk di perangkat ini.')}</p>
      </form>`,
      footer: `<button class="btn btn-ghost" data-close>${t('Batal')}</button><button class="btn btn-primary" id="save-pw">${t('Simpan')}</button>`,
      onMount: (sheet, close) => {
        sheet.querySelector('#save-pw').addEventListener('click', async () => {
          const form = sheet.querySelector('#pw-form');
          if (!form.reportValidity()) return;
          try {
            await api.patch('/traders/me', Object.fromEntries(new FormData(form).entries()));
            toast(t('Password diperbarui'), 'success');
            close();
          } catch (error) { toast(error.message, 'error'); }
        });
      },
    });
  });
}
