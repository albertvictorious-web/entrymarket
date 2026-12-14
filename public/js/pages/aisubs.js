import { api } from '../api.js';
import { icons } from '../icons.js';
import { toast, confirmDialog } from '../ui.js';
import { esc, fmtDate } from '../utils.js';

const STATUS = {
  pending: { label: 'Menunggu persetujuan', cls: 'amber' },
  active: { label: 'Aktif', cls: 'green' },
  expired: { label: 'Kedaluwarsa', cls: 'red' },
  rejected: { label: 'Ditolak', cls: 'red' },
  none: { label: 'Belum langganan', cls: 'gray' },
};

export async function renderAiSubs(root, ctx) {
  root.innerHTML = `<div class="page">
    <div class="card" style="margin-bottom:18px">
      <div class="card-head">
        <div>
          <h3>Langganan Entry AI</h3>
          <div class="hint">Setujui trader sebelum mereka bisa mengakses Entry AI Trader</div>
        </div>
        <span class="chip" style="font-size:11px">${icons.sparkle} Admin only</span>
      </div>
      <div class="seg" id="aisub-tabs">
        <button class="active" data-status="pending">Menunggu</button>
        <button data-status="active">Aktif</button>
        <button data-status="expired">Kedaluwarsa</button>
        <button data-status="all">Semua</button>
      </div>
    </div>
    <div id="aisub-body"><div class="skeleton" style="height:220px;border-radius:16px"></div></div>
  </div>`;

  const page = root.querySelector('.page');
  const body = page.querySelector('#aisub-body');
  let status = 'pending';

  page.querySelectorAll('#aisub-tabs button').forEach((b) => {
    b.addEventListener('click', () => {
      status = b.dataset.status;
      page.querySelectorAll('#aisub-tabs button').forEach((x) => x.classList.toggle('active', x === b));
      load();
    });
  });

  async function load() {
    body.innerHTML = '<div class="skeleton" style="height:220px;border-radius:16px"></div>';
    try {
      const data = await api.get(`/ai-subs?status=${status}`);
      paint(data);
    } catch (e) {
      body.innerHTML = `<div class="card"><div class="empty">${esc(e.message)}</div></div>`;
    }
  }

  function paint(data) {
    const counts = data.counts || {};
    body.innerHTML = `<div class="card">
      <div class="card-head">
        <div><h3>Trader</h3><div class="hint">${data.traders.length} akun · ${counts.pending || 0} menunggu</div></div>
      </div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Trader</th><th>Status</th><th>Diajukan</th><th>Berakhir</th><th></th></tr></thead>
          <tbody>
            ${data.traders.map((t) => {
              const st = STATUS[t.status] || { label: t.status, cls: 'gray' };
              return `<tr>
                <td><strong>${esc(t.name)}</strong><span style="display:block;font-size:11px;color:var(--text-3)">${esc(t.email)}${t.country ? ' · ' + esc(t.country) : ''}</span></td>
                <td><span class="badge ${st.cls}">${st.label}</span>${t.note ? `<span style="display:block;font-size:10.5px;color:var(--text-3);margin-top:3px">${esc(t.note)}</span>` : ''}</td>
                <td style="font-size:12px;color:var(--text-3)">${t.requestedAt ? fmtDate(t.requestedAt) : '—'}</td>
                <td style="font-size:12px;color:var(--text-3)">${t.expiresAt ? fmtDate(t.expiresAt) : '—'}</td>
                <td class="num" style="white-space:nowrap">
                  ${t.status !== 'active' ? `<button class="btn btn-sm btn-primary" data-approve="${t.id}">Aktifkan 30 hari</button>` : `<button class="btn btn-sm btn-ghost" data-extend="${t.id}">+30 hari</button>`}
                  ${t.status === 'pending' || t.status === 'none' ? `<button class="btn btn-sm btn-ghost" data-reject="${t.id}">Tolak</button>` : ''}
                </td>
              </tr>`;
            }).join('') || '<tr><td colspan="5"><div class="empty">Tidak ada trader pada filter ini</div></td></tr>'}
          </tbody>
        </table>
      </div>
    </div>`;

    body.querySelectorAll('[data-approve]').forEach((b) => {
      b.addEventListener('click', () => confirmDialog('Aktifkan langganan Entry AI selama 30 hari?', async () => {
        try {
          await api.post(`/ai-subs/${b.dataset.approve}/approve`, { days: 30 });
          toast('Langganan diaktifkan', 'success');
          load();
        } catch (e) { toast(e.message, 'error'); }
      }, { danger: false, confirmText: 'Aktifkan' }));
    });
    body.querySelectorAll('[data-extend]').forEach((b) => {
      b.addEventListener('click', () => confirmDialog('Tambah 30 hari lagi?', async () => {
        try {
          await api.post(`/ai-subs/${b.dataset.extend}/extend`, { days: 30 });
          toast('Langganan diperpanjang', 'success');
          load();
        } catch (e) { toast(e.message, 'error'); }
      }, { danger: false, confirmText: '+30 hari' }));
    });
    body.querySelectorAll('[data-reject]').forEach((b) => {
      b.addEventListener('click', () => {
        const reason = window.prompt('Alasan penolakan:') || '';
        if (!reason) return;
        api.post(`/ai-subs/${b.dataset.reject}/reject`, { reason })
          .then(() => { toast('Langganan ditolak', 'success'); load(); })
          .catch((e) => toast(e.message, 'error'));
      });
    });
  }

  await load();
}
