import { api } from '../api.js';
import { icons } from '../icons.js';
import { toast } from '../ui.js';
import { esc, money } from '../utils.js';
import { card, empty, loading, errorCard } from '../components.js';

export async function renderAccounts(root, ctx) {
  root.innerHTML = loading('Memuat akun…');
  let accounts = [];

  async function paint() {
    try {
      const data = await api.get('/ai-trading/accounts');
      accounts = data.accounts || [];
      root.innerHTML = `
        ${card('Akun MT5 (Demo)', `${accounts.length} akun`, accounts.length ? `<div class="table-wrap"><table>
          <thead><tr><th>Nama</th><th>Tipe</th><th>Broker</th><th>Login</th><th>Balance</th><th>Status</th><th>Auto</th><th></th></tr></thead>
          <tbody>
            ${accounts.map((a) => `<tr>
              <td><strong>${esc(a.name)}</strong></td>
              <td><span class="pill ${a.demo ? 'muted' : 'danger'}">${a.demo ? 'DEMO' : 'REAL'}</span></td>
              <td>${esc(a.broker)}<br><span class="hint">${esc(a.server || '')}</span></td>
              <td>${esc(a.login)}</td>
              <td>${money(a.balance, a.currency)}</td>
              <td><span class="pill ${a.status === 'connected' ? 'ok' : 'muted'}">${a.status}</span>
                ${a.demo ? '' : `<br><span class="hint">${a.bridge?.connected ? 'Bridge aktif' : 'Bridge belum terhubung'}</span>`}</td>
              <td><button class="mini-toggle ${a.autoTrading ? 'on' : ''}" data-auto="${a._id}">${a.autoTrading ? 'ON' : 'OFF'}</button></td>
              <td><button class="icon-btn danger" data-del="${a._id}" title="Hapus">${icons.trash}</button></td>
            </tr>`).join('')}
          </tbody>
        </table></div>` : empty('Belum ada akun. Tambahkan akun demo di bawah.'))}

        ${card('Tambah Akun', '', `<form id="acc-form" class="form-grid">
          <div class="field"><label>Jenis Akun</label>
            <select name="accountType" id="acc-type">
              <option value="demo">Demo (simulasi penuh)</option>
              <option value="real">Real (butuh bridge MT5)</option>
            </select>
          </div>
          <div class="field"><label>Nama Akun</label><input name="name" placeholder="Akun Utama" required /></div>
          <div class="field"><label>Broker</label><input name="broker" placeholder="Doo Financial" required /></div>
          <div class="field"><label>Server</label><input name="server" placeholder="Doo-Live" /></div>
          <div class="field"><label>Login MT5</label><input name="login" placeholder="12345678" required /></div>
          <div class="field"><label>Password</label><input name="password" type="password" placeholder="••••••••" /></div>
          <div class="field"><label>Leverage</label><input name="leverage" placeholder="1:500" /></div>
          <div class="field"><label>Balance Awal</label><input name="balance" type="number" value="10000" min="0" /></div>
          <div class="field"><label>Mata Uang</label>
            <select name="currency"><option>USD</option><option>IDR</option><option>EUR</option></select>
          </div>
          <div class="field real-only" hidden>
            <label style="display:flex;gap:8px;align-items:flex-start;text-transform:none;letter-spacing:0;font-size:11.5px;color:#fbbf24">
              <input type="checkbox" name="confirmReal" value="true" style="width:auto;margin-top:2px" />
              <span>Saya paham akun REAL memakai dana nyata. Order hanya dikirim setelah bridge MT5 terhubung.</span>
            </label>
          </div>
          <div class="field field-action"><button class="btn btn-primary" type="submit">${icons.plus} Tambah Akun</button></div>
        </form>`)}`;

      root.querySelectorAll('[data-auto]').forEach((b) => {
        b.addEventListener('click', async () => {
          const acc = accounts.find((a) => a._id === b.dataset.auto);
          await api.patch(`/ai-trading/accounts/${b.dataset.auto}`, { autoTrading: !acc.autoTrading });
          paint();
        });
      });
      root.querySelectorAll('[data-del]').forEach((b) => {
        b.addEventListener('click', async () => {
          await api.del(`/ai-trading/accounts/${b.dataset.del}`);
          toast('Akun dihapus', 'success');
          paint();
        });
      });
      const typeSel = root.querySelector('#acc-type');
      const syncType = () => {
        const isReal = typeSel.value === 'real';
        root.querySelectorAll('.real-only').forEach((el) => { el.hidden = !isReal; });
      };
      typeSel.addEventListener('change', syncType);
      syncType();

      root.querySelector('#acc-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          const fd = new FormData(e.currentTarget);
          const payload = Object.fromEntries(fd.entries());
          payload.confirmReal = fd.get('confirmReal') === 'true';
          await api.post('/ai-trading/accounts', payload);
          toast('Akun demo ditambahkan', 'success');
          paint();
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    } catch (e) {
      root.innerHTML = errorCard(e.message);
    }
  }

  await paint();
}
