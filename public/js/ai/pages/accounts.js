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
          <thead><tr><th>Akun</th><th>Broker</th><th>Login</th><th>Balance</th><th>Status</th><th>Auto</th><th></th></tr></thead>
          <tbody>
            ${accounts.map((a) => `<tr>
              <td><strong>${esc(a.name || a.login)}</strong></td>
              <td>${esc(a.broker || '—')}<br><span class="hint">${esc(a.server || '')}</span></td>
              <td>${esc(a.login)}</td>
              <td>${money(a.balance, a.currency)}</td>
              <td><span class="pill ${a.status === 'connected' ? 'ok' : 'muted'}">${a.status}</span>
                <br><span class="hint">${a.bridge?.connected ? 'Bridge aktif' : 'Menunggu bridge'}</span></td>
              <td><button class="mini-toggle ${a.autoTrading ? 'on' : ''}" data-auto="${a._id}">${a.autoTrading ? 'ON' : 'OFF'}</button></td>
              <td><button class="icon-btn danger" data-del="${a._id}" title="Hapus">${icons.trash}</button></td>
            </tr>`).join('')}
          </tbody>
        </table></div>` : empty('Belum ada akun. Tambahkan akun demo di bawah.'))}

        ${card('Hubungkan Akun MT5', 'Login akun MetaTrader Anda', `<form id="acc-form" class="form-grid">
          <div class="field"><label>Login MT5</label><input name="login" placeholder="Nomor akun MT5" required autocomplete="off" /></div>
          <div class="field"><label>Password</label><input name="password" type="password" placeholder="Password akun MT5" autocomplete="off" /></div>
          <div class="field"><label>Server</label><input name="server" placeholder="Nama server broker" /></div>
          <div class="field field-action"><button class="btn btn-primary" type="submit">${icons.plus} Hubungkan</button></div>
        </form>
        <p class="hint" style="margin-top:12px">Nama akun, broker, saldo, mata uang, dan jenis akun (demo/real) terisi otomatis dari MetaTrader setelah bridge terhubung.</p>`)}`;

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
      root.querySelector('#acc-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await api.post('/ai-trading/accounts', Object.fromEntries(new FormData(e.currentTarget).entries()));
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
