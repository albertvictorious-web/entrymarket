import { api, store } from '../api.js';
import { icons } from '../icons.js';
import { esc } from '../utils.js';
import { openSheet, toast, skeleton } from '../ui.js';

const FEE_LABEL = {
  monthly: 'Bulanan',
  profit_share: 'Profit share',
  per_lot: 'Per lot',
  hybrid: 'Bulanan + profit share',
};

const STATUS_LABEL = {
  pending_payment: 'Menunggu pembayaran',
  active: 'Aktif',
  paused: 'Dijeda',
  cancelled: 'Dibatalkan',
  expired: 'Kedaluwarsa',
};

const fmtIDR = (n) => `Rp ${Number(n || 0).toLocaleString('id-ID')}`;
const pct = (n) => `${Number(n || 0) >= 0 ? '+' : ''}${Number(n || 0).toFixed(2)}%`;

function feeText(fee) {
  if (!fee) return '—';
  if (fee.model === 'monthly') return `${fmtIDR(fee.monthly)} / bulan`;
  if (fee.model === 'profit_share') return `${fee.profitSharePct}% profit`;
  if (fee.model === 'per_lot') return `${fmtIDR(fee.perLot)} / lot`;
  return `${fmtIDR(fee.monthly)} + ${fee.profitSharePct}% profit`;
}

function requireLogin(ctx) {
  if (store.token) return true;
  openLogin();
  return false;
}

/* ================= Login / register trader ================= */

function openLogin() {
  openSheet({
    title: 'Masuk ke Entry Market',
    body: `<form id="ct-login">
      <div class="field"><label>Email</label><input name="email" type="email" required autocomplete="username" /></div>
      <div class="field"><label>Password</label><input name="password" type="password" required autocomplete="current-password" /></div>
      <p class="hint" style="margin-top:4px">Belum punya akun? <button type="button" class="link-more" data-register>Daftar gratis</button></p>
    </form>`,
    footer: `<button class="btn btn-ghost" data-close>Batal</button><button class="btn btn-primary" data-submit>Masuk</button>`,
    onMount: (sheet, close) => {
      sheet.querySelector('[data-register]').addEventListener('click', () => { close(); openRegister(); });
      sheet.querySelector('[data-submit]').addEventListener('click', async () => {
        const form = sheet.querySelector('#ct-login');
        if (!form.reportValidity()) return;
        const fd = new FormData(form);
        try {
          const { token, user } = await api.post('/traders/login', Object.fromEntries(fd.entries()));
          store.token = token;
          store.user = user;
          toast(`Selamat datang, ${user.name.split(' ')[0]}!`, 'success');
          close();
          location.reload();
        } catch (e) { toast(e.message, 'error'); }
      });
    },
  });
}

function openRegister(onDone) {
  openSheet({
    title: 'Daftar Akun Trader',
    body: `<form id="ct-register">
      <div class="field"><label>Nama</label><input name="name" required /></div>
      <div class="field"><label>Email</label><input name="email" type="email" required /></div>
      <div class="field"><label>Password</label><input name="password" type="password" required minlength="8" /></div>
      <div class="field"><label>Negara</label><input name="country" placeholder="Indonesia" /></div>
    </form>`,
    footer: `<button class="btn btn-ghost" data-close>Batal</button><button class="btn btn-primary" data-submit>Daftar</button>`,
    onMount: (sheet, close) => {
      sheet.querySelector('[data-submit]').addEventListener('click', async () => {
        const form = sheet.querySelector('#ct-register');
        if (!form.reportValidity()) return;
        const fd = new FormData(form);
        try {
          const body = Object.fromEntries(fd.entries());
          body.source = 'copytrade';
          const { token, user } = await api.post('/traders/register', body);
          store.token = token;
          store.user = user;
          toast('Akun berhasil dibuat', 'success');
          close();
          if (typeof onDone === 'function') onDone(user);
          else location.reload();
        } catch (e) { toast(e.message, 'error'); }
      });
    },
  });
}

export function openRegisterForMaster() {
  if (store.token) { openBecomeMaster(); return; }
  openRegister(() => openBecomeMaster());
}

/* ================= Halaman ================= */

export async function renderCopyTrade(view, ctx) {
  const raw = location.hash.replace('#/', '');
  const slug = raw.split('/')[1] || '';
  if (slug) return renderDetail(view, ctx, slug);

  view.innerHTML = `<div class="page">
    <div class="page-head">
      <h1>Copy Trade</h1>
      <p>Daftar master copy trade. Klik Follow Trade untuk mengikuti strategi.</p>
    </div>
    <div id="ct-body"><div class="skeleton" style="height:220px"></div></div>
  </div>`;

  const body = view.querySelector('#ct-body');
  try {
    await paintExplore(body, ctx);
  } catch (e) {
    body.innerHTML = `<div class="empty">${esc(e.message)}</div>`;
  }
  return () => {};
}

async function paintExplore(body, ctx) {
  const data = await api.get('/copy-trade/masters');
  const masters = data.masters || [];
  body.innerHTML = masters.length ? `<div class="ct-grid">
    ${masters.map((m) => `
      <div class="ct-card">
        <div class="ct-card-top">
          <div class="avatar">${esc((m.name || '?').slice(0, 1).toUpperCase())}</div>
          <div class="ct-name">
            <strong>${esc(m.name)}</strong>
            <span>${esc(m.account?.broker || 'Broker partner')}</span>
          </div>
        </div>
        <p class="ct-desc">${esc(m.description || 'Tanpa deskripsi')}</p>
        <div class="ct-foot"><span>Biaya</span><b>${feeText(m.fee)}</b></div>
        <div class="ct-foot"><span>Modal minimum</span><b>${fmtIDR(m.fee.minCapital)}</b></div>
        <button class="btn btn-primary btn-sm" data-follow="${esc(m.id)}" style="margin-top:4px">${icons.plus} Follow Trade</button>
      </div>`).join('')}
  </div>` : `<div class="empty">Belum ada master copy trade.</div>`;

  body.querySelectorAll('[data-follow]').forEach((b) => {
    b.addEventListener('click', () => {
      if (!requireLogin(ctx)) return;
      const m = masters.find((x) => x.id === b.dataset.follow);
      if (m) openFollow(m, ctx);
    });
  });
}

/* ================= Detail master ================= */

async function renderDetail(view, ctx, slug) {
  view.innerHTML = `<div class="page">${skeleton(260)}</div>`;
  const page = view.querySelector('.page');
  try {
    const data = await api.get(`/copy-trade/masters/${encodeURIComponent(slug)}`);
    const m = data.master;
    page.innerHTML = `
      <button class="link-more" id="ct-back" style="margin-bottom:12px">${icons.chevronLeft} Semua master</button>
      <div class="card ct-detail-hero">
        <div class="ct-card-top">
          <div class="avatar">${esc(m.name.slice(0, 1).toUpperCase())}</div>
          <div class="ct-name"><strong>${esc(m.name)}</strong><span>${esc(m.account?.broker || 'Broker')} · ${esc(m.account?.server || '—')}</span></div>
          <span class="pill ${m.stats.roi30d >= 0 ? 'up' : 'down'}">${pct(m.stats.roi30d)}</span>
        </div>
        <p class="hint" style="margin:10px 0 0">${esc(m.description || 'Tanpa deskripsi')}</p>
        <div class="ct-stats" style="margin-top:14px">
          <div><span>Win rate</span><b>${m.stats.winRate}%</b></div>
          <div><span>Followers</span><b>${m.stats.followers}</b></div>
          <div><span>Trade 30d</span><b>${m.stats.trades}</b></div>
        </div>
      </div>

      <div class="card" style="margin-top:14px">
        <h3 style="margin-bottom:8px">Biaya &amp; ketentuan</h3>
        <div class="ct-kv"><span>Model biaya</span><b>${feeText(m.fee)}</b></div>
        <div class="ct-kv"><span>Modal minimum</span><b>${fmtIDR(m.fee.minCapital)}</b></div>
        <div class="ct-kv"><span>Maks. follower</span><b>${m.fee.maxFollowers}</b></div>
        <div class="ct-kv"><span>Drawdown stop</span><b>${m.risk.maxDrawdownPct}%</b></div>
      </div>

      <button class="btn btn-primary btn-block" id="ct-follow" style="margin-top:14px">${icons.plus} Ikuti strategi ini</button>
      <p class="hint" style="text-align:center;margin-top:8px">Copy trade mengandung risiko. Kinerja masa lalu tidak menjamin hasil.</p>`;

    page.querySelector('#ct-back').addEventListener('click', () => ctx.navigate('copy'));
    page.querySelector('#ct-follow').addEventListener('click', () => {
      if (!requireLogin(ctx)) return;
      openFollow(m, ctx);
    });
  } catch (e) {
    page.innerHTML = `<div class="empty">${esc(e.message)}</div>`;
  }
}

function openFollow(m, ctx) {
  openSheet({
    title: `Ikuti ${m.name}`,
    body: `<form id="ct-follow-form">
      <div class="field"><label>Mode copy</label>
        <select name="mode">
          <option value="ratio">Proporsional (ratio)</option>
          <option value="fixed_lot">Fixed lot</option>
        </select></div>
      <div class="field"><label>Ratio</label><input name="ratio" type="number" min="0.01" step="0.01" value="1" /></div>
      <div class="field"><label>Fixed lot (jika mode fixed)</label><input name="fixedLot" type="number" min="0" step="0.01" value="0" /></div>
      <div class="field"><label>Maks. lot per trade</label><input name="maxLot" type="number" min="0" step="0.01" value="0" /></div>
      <p class="hint">Biaya: <strong>${feeText(m.fee)}</strong>. Pembayaran manual, diverifikasi admin maksimal 1x24 jam.</p>
    </form>`,
    footer: `<button class="btn btn-ghost" data-close>Batal</button><button class="btn btn-primary" data-submit>Ikuti</button>`,
    onMount: (sheet, close) => {
      sheet.querySelector('[data-submit]').addEventListener('click', async () => {
        const fd = new FormData(sheet.querySelector('#ct-follow-form'));
        try {
          const out = await api.post(`/copy-trade/masters/${m.id}/follow`, Object.fromEntries(fd.entries()));
          close();
          if (out.invoice) openInvoice(out);
          else toast('Berhasil mengikuti master', 'success');
          ctx.navigate('copy');
        } catch (e) { toast(e.message, 'error'); }
      });
    },
  });
}

function openInvoice(out) {
  const inv = out.invoice;
  openSheet({
    title: 'Instruksi Pembayaran',
    body: `<div class="ct-invoice-box">
      <div class="ct-kv"><span>No. invoice</span><b>${esc(inv.number)}</b></div>
      <div class="ct-kv"><span>Jumlah</span><b>${fmtIDR(inv.amount)}</b></div>
      <div class="ct-kv"><span>Bank</span><b>${esc(out.bank.bank)} · ${esc(out.bank.account)}</b></div>
      <div class="ct-kv"><span>Atas nama</span><b>${esc(out.bank.name)}</b></div>
    </div>
    <p class="hint" style="margin-top:10px">${esc(out.bank.note)}</p>`,
    footer: `<button class="btn btn-ghost" data-close>Nanti</button><button class="btn btn-primary" data-submit>Saya sudah transfer</button>`,
    onMount: (sheet, close) => {
      sheet.querySelector('[data-submit]').addEventListener('click', async () => {
        try {
          await api.post(`/copy-trade/follows/${out.followId}/pay`, {});
          toast('Konfirmasi terkirim, menunggu verifikasi admin', 'success');
          close();
        } catch (e) { toast(e.message, 'error'); }
      });
    },
  });
}

/* ================= Jadi master ================= */

export function openBecomeMaster() {
  openSheet({
    title: 'Jadi Master Copy Trade',
    body: `<form id="ct-master-form">
      <div class="field"><label>Nama strategi</label><input name="name" required minlength="3" placeholder="Contoh: Gold Scalping Pro" /></div>
      <div class="field"><label>Deskripsi</label><textarea name="description" rows="3" placeholder="Strategi, pair, timeframe, dan gaya trading"></textarea></div>
      <div class="field"><label>Model biaya</label>
        <select name="model">
          <option value="monthly">Bulanan</option>
          <option value="profit_share">Profit share</option>
          <option value="per_lot">Per lot</option>
          <option value="hybrid">Bulanan + profit share</option>
        </select></div>
      <div class="field"><label>Biaya bulanan (Rp)</label><input name="monthly" type="number" min="0" step="50000" value="0" /></div>
      <div class="field"><label>Profit share (%)</label><input name="profitSharePct" type="number" min="0" max="40" step="1" value="0" /></div>
      <div class="field"><label>Biaya per lot (Rp)</label><input name="perLot" type="number" min="0" step="1000" value="0" /></div>
      <div class="field"><label>Modal minimum follower (Rp)</label><input name="minCapital" type="number" min="0" step="100000" value="0" /></div>
      <div class="field"><label>Drawdown stop (%)</label><input name="maxDrawdownPct" type="number" min="0" max="100" value="30" /></div>
    </form>`,
    footer: `<button class="btn btn-ghost" data-close>Batal</button><button class="btn btn-primary" data-submit>Lanjut</button>`,
    onMount: (sheet, close) => {
      sheet.querySelector('[data-submit]').addEventListener('click', async () => {
        const form = sheet.querySelector('#ct-master-form');
        if (!form.reportValidity()) return;
        const fd = new FormData(form);
        const body = {
          name: fd.get('name'),
          description: fd.get('description'),
          fee: {
            model: fd.get('model'),
            monthly: Number(fd.get('monthly')),
            profitSharePct: Number(fd.get('profitSharePct')),
            perLot: Number(fd.get('perLot')),
            minCapital: Number(fd.get('minCapital')),
          },
          risk: { maxDrawdownPct: Number(fd.get('maxDrawdownPct')) },
        };
        try {
          const out = await api.post('/copy-trade/masters', body);
          close();
          openMasterAccount(out.id);
        } catch (e) { toast(e.message, 'error'); }
      });
    },
  });
}

function openMasterAccount(masterId) {
  openSheet({
    title: 'Hubungkan Akun Real MT5',
    body: `<form id="ct-account-form">
      <div class="field"><label>Login MT5</label><input name="login" required inputmode="numeric" /></div>
      <div class="field"><label>Server</label><input name="server" required placeholder="NamaServer-Live" /></div>
      <div class="field"><label>Broker</label><input name="broker" placeholder="Nama broker" /></div>
      <div class="field"><label>Balance (USD, opsional)</label><input name="balance" type="number" min="0" step="0.01" /></div>
      <p class="hint">Hanya akun <strong>real</strong> yang diterima. Admin akan memverifikasi sebelum strategi tampil.</p>
    </form>`,
    footer: `<button class="btn btn-ghost" data-close>Nanti</button><button class="btn btn-primary" data-submit>Hubungkan &amp; Ajukan</button>`,
    onMount: (sheet, close) => {
      sheet.querySelector('[data-submit]').addEventListener('click', async () => {
        const form = sheet.querySelector('#ct-account-form');
        if (!form.reportValidity()) return;
        const fd = new FormData(form);
        try {
          await api.post(`/copy-trade/masters/${masterId}/account`, Object.fromEntries(fd.entries()));
          await api.post(`/copy-trade/masters/${masterId}/publish`, {});
          toast('Strategi diajukan, menunggu verifikasi admin', 'success');
          close();
          location.reload();
        } catch (e) { toast(e.message, 'error'); }
      });
    },
  });
}
