import { api, store } from '../api.js';
import { icons } from '../icons.js';
import { toast } from '../ui.js';
import { esc, initials, fmtDate } from '../utils.js';
import { card, loading, errorCard } from '../components.js';

export async function renderProfile(root, ctx) {
  root.innerHTML = loading('Memuat profil…');
  try {
    const me = await api.get('/traders/me');
    store.user = me;
    const [overview, accounts] = await Promise.all([
      api.get('/ai-trading/overview').catch(() => null),
      api.get('/ai-trading/accounts').catch(() => ({ accounts: [] })),
    ]);
    const stats = overview?.stats || {};
    const realCount = (accounts.accounts || []).filter((a) => !a.demo).length;
    const demoCount = (accounts.accounts || []).filter((a) => a.demo).length;

    root.innerHTML = `
      <div class="profile-hero">
        <span class="avatar avatar-lg">${initials(me.name)}</span>
        <div class="profile-id">
          <h2>${esc(me.name)}</h2>
          <p>${esc(me.email)}</p>
          <div class="profile-tags">
            <span class="pill ok">Trader</span>
            ${me.country ? `<span class="pill muted">${esc(me.country)}</span>` : ''}
            ${me.experience ? `<span class="pill muted">${esc(me.experience)}</span>` : ''}
          </div>
        </div>
      </div>

      <div class="grid grid-3" style="margin-top:16px">
        <div class="stat"><div class="k">Bergabung</div><div class="v" style="font-size:15px">${fmtDate(me.joinedAt)}</div><div class="d">Sejak akun dibuat</div></div>
        <div class="stat"><div class="k">Akun Terhubung</div><div class="v">${stats.connected || 0}/${stats.totalAccounts || 0}</div><div class="d">${realCount} real · ${demoCount} demo</div></div>
        <div class="stat"><div class="k">Total Equity</div><div class="v">$${Number(stats.totalEquity || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div><div class="d">Semua akun</div></div>
      </div>

      ${card('Ubah Profil', '', `<form id="profile-form" class="form-grid">
        <div class="field"><label>Nama Lengkap</label><input name="name" value="${esc(me.name)}" required /></div>
        <div class="field"><label>Negara</label><input name="country" value="${esc(me.country || '')}" placeholder="Indonesia" /></div>
        <div class="field"><label>Pengalaman Trading</label>
          <select name="experience">
            ${['', 'Pemula', 'Menengah', 'Profesional'].map((x) => `<option value="${x}" ${me.experience === x ? 'selected' : ''}>${x || 'Pilih'}</option>`).join('')}
          </select>
        </div>
        <div class="field"><label>Password Baru (opsional)</label><input name="password" type="password" placeholder="Minimal 8 karakter" autocomplete="new-password" /></div>
        <div class="field field-action"><button class="btn btn-primary" type="submit">${icons.check} Simpan Perubahan</button></div>
      </form>`)}

      ${card('Keamanan & Sesi', '', `<div class="switch-list">
        <div class="switch-row"><span>Email</span><strong style="font-size:12px">${esc(me.email)}</strong></div>
        <div class="switch-row"><span>Status Akun</span><span class="pill ok">Aktif</span></div>
      </div>
      <button class="btn btn-danger btn-block" id="logout-btn" style="margin-top:14px">${icons.logout} Keluar dari Akun</button>`)}

      <p class="hint" style="margin-top:16px;text-align:center">Entry Market | PT. Sosial Grow Media Connection</p>`;

    root.querySelector('#profile-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(e.currentTarget).entries());
      if (!data.password) delete data.password;
      try {
        const updated = await api.patch('/traders/me', data);
        store.user = updated;
        toast('Profil diperbarui', 'success');
        renderProfile(root, ctx);
      } catch (err) {
        toast(err.message, 'error');
      }
    });

    root.querySelector('#logout-btn').addEventListener('click', () => ctx.logout());
  } catch (e) {
    root.innerHTML = errorCard(e.message);
  }
}
