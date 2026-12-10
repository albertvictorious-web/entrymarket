import { api } from '../api.js';
import { icons } from '../icons.js';
import { toast, confirmDialog } from '../ui.js';
import { esc, fmtDate } from '../utils.js';

const fmtIDR = (n) => `Rp ${Number(n || 0).toLocaleString('id-ID')}`;

const MASTER_STATUS = {
  draft: { label: 'Draft', cls: 'gray' },
  pending: { label: 'Menunggu verifikasi', cls: 'amber' },
  active: { label: 'Aktif', cls: 'green' },
  paused: { label: 'Dijeda', cls: 'gray' },
  rejected: { label: 'Ditolak', cls: 'red' },
};

const INVOICE_STATUS = {
  pending: { label: 'Belum dibayar', cls: 'gray' },
  waiting_confirmation: { label: 'Menunggu konfirmasi', cls: 'amber' },
  paid: { label: 'Lunas', cls: 'green' },
  rejected: { label: 'Ditolak', cls: 'red' },
  expired: { label: 'Kedaluwarsa', cls: 'gray' },
};

export async function renderCopyAdmin(root, ctx) {
  root.innerHTML = `<div class="page">
    <div class="seg" id="ct-tabs" style="margin-bottom:16px">
      <button class="active" data-tab="masters">Master</button>
      <button data-tab="invoices">Invoice</button>
    </div>
    <div id="ct-admin-body"></div>
  </div>`;

  const page = root.querySelector('.page');
  const body = page.querySelector('#ct-admin-body');
  let tab = 'masters';

  page.querySelectorAll('#ct-tabs button').forEach((b) => {
    b.addEventListener('click', () => {
      tab = b.dataset.tab;
      page.querySelectorAll('#ct-tabs button').forEach((x) => x.classList.toggle('active', x === b));
      load();
    });
  });

  async function load() {
    body.innerHTML = '<div class="skeleton" style="height:220px;border-radius:16px"></div>';
    try {
      if (tab === 'masters') await paintMasters();
      else await paintInvoices();
    } catch (e) {
      body.innerHTML = `<div class="card"><div class="empty">${esc(e.message)}</div></div>`;
    }
  }

  async function paintMasters() {
    const rows = await api.get('/copy-trade/admin/masters');
    body.innerHTML = `<div class="card">
      <div class="card-head">
        <div><h3>Master Copy Trade</h3><div class="hint">${rows.length} strategi terdaftar</div></div>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Strategi</th><th>Trader</th><th>Akun</th><th>Fee</th><th>Status</th><th></th></tr></thead>
          <tbody>
            ${rows.map((m) => {
              const st = MASTER_STATUS[m.status] || { label: m.status, cls: 'gray' };
              return `<tr>
                <td><strong>${esc(m.name)}</strong><span style="display:block;font-size:11px;color:var(--text-3)">/copy/${esc(m.slug)}</span></td>
                <td>${esc(m.trader?.name || '-')}<span style="display:block;font-size:11px;color:var(--text-3)">${esc(m.trader?.email || '')}</span></td>
                <td>${m.accountLogin ? esc(m.accountLogin) : '—'}<span style="display:block;font-size:11px;color:var(--text-3)">${esc(m.account?.broker || '')} ${esc(m.account?.server || '')}</span></td>
                <td>${m.fee?.model === 'monthly' ? fmtIDR(m.fee.monthly) : m.fee?.model === 'profit_share' ? `${m.fee.profitSharePct}%` : m.fee?.model === 'per_lot' ? `${fmtIDR(m.fee.perLot)}/lot` : '—'}</td>
                <td><span class="badge ${st.cls}">${st.label}</span>${m.status === 'rejected' && m.rejectionReason ? `<span style="display:block;font-size:10.5px;color:var(--text-3);margin-top:3px">${esc(m.rejectionReason)}</span>` : ''}</td>
                <td class="num">
                  ${m.status === 'pending' ? `
                    <button class="btn btn-sm btn-primary" data-approve="${m.id}">Approve</button>
                    <button class="btn btn-sm btn-ghost" data-reject="${m.id}">Tolak</button>` : ''}
                </td>
              </tr>`;
            }).join('') || '<tr><td colspan="6"><div class="empty">Belum ada master</div></td></tr>'}
          </tbody>
        </table>
      </div>
    </div>`;

    body.querySelectorAll('[data-approve]').forEach((b) => {
      b.addEventListener('click', () => confirmDialog('Setujui master ini? Strategi akan tampil di situs.', async () => {
        await api.post(`/copy-trade/admin/masters/${b.dataset.approve}/approve`, {});
        toast('Master disetujui', 'success');
        load();
      }, { danger: false, confirmText: 'Setujui' }));
    });
    body.querySelectorAll('[data-reject]').forEach((b) => {
      b.addEventListener('click', () => {
        const reason = window.prompt('Alasan penolakan:') || '';
        if (!reason) return;
        api.post(`/copy-trade/admin/masters/${b.dataset.reject}/reject`, { reason })
          .then(() => { toast('Master ditolak', 'success'); load(); })
          .catch((e) => toast(e.message, 'error'));
      });
    });
  }

  async function paintInvoices() {
    const rows = await api.get('/copy-trade/admin/invoices');
    body.innerHTML = `<div class="card">
      <div class="card-head">
        <div><h3>Invoice Copy Trade</h3><div class="hint">Komisi platform 20% · pembayaran manual</div></div>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Invoice</th><th>Master</th><th>Follower</th><th class="num">Jumlah</th><th class="num">Komisi</th><th>Status</th><th>Tanggal</th><th></th></tr></thead>
          <tbody>
            ${rows.map((i) => {
              const st = INVOICE_STATUS[i.status] || { label: i.status, cls: 'gray' };
              return `<tr>
                <td><strong>${esc(i.number)}</strong><span style="display:block;font-size:11px;color:var(--text-3)">${esc(i.period)}</span></td>
                <td>${esc(i.master)}</td>
                <td>${esc(i.follower)}<span style="display:block;font-size:11px;color:var(--text-3)">${esc(i.followerEmail)}</span></td>
                <td class="num" style="font-weight:700">${fmtIDR(i.amount)}</td>
                <td class="num">${fmtIDR(i.platformFee)}<span style="display:block;font-size:10.5px;color:var(--text-3)">master ${fmtIDR(i.masterShare)}</span></td>
                <td><span class="badge ${st.cls}">${st.label}</span>${i.reference ? `<span style="display:block;font-size:10.5px;color:var(--text-3);margin-top:3px">${esc(i.reference)}</span>` : ''}</td>
                <td style="font-size:12px;color:var(--text-3)">${fmtDate(i.createdAt)}</td>
                <td class="num">
                  ${i.status === 'waiting_confirmation' ? `
                    <button class="btn btn-sm btn-primary" data-confirm="${i.id}">Konfirmasi</button>
                    <button class="btn btn-sm btn-ghost" data-reject="${i.id}">Tolak</button>` : ''}
                </td>
              </tr>`;
            }).join('') || '<tr><td colspan="8"><div class="empty">Belum ada invoice</div></td></tr>'}
          </tbody>
        </table>
      </div>
    </div>`;

    body.querySelectorAll('[data-confirm]').forEach((b) => {
      b.addEventListener('click', () => confirmDialog('Konfirmasi pembayaran ini? Langganan follower akan aktif.', async () => {
        await api.post(`/copy-trade/admin/invoices/${b.dataset.confirm}/confirm`, {});
        toast('Pembayaran dikonfirmasi', 'success');
        load();
      }, { danger: false, confirmText: 'Konfirmasi' }));
    });
    body.querySelectorAll('[data-reject]').forEach((b) => {
      b.addEventListener('click', () => confirmDialog('Tolak pembayaran ini?', async () => {
        await api.post(`/copy-trade/admin/invoices/${b.dataset.reject}/reject`, {});
        toast('Invoice ditolak', 'success');
        load();
      }));
    });
  }

  await load();
}
