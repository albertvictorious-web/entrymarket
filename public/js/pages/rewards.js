import { api } from '../api.js';
import { icons } from '../icons.js';
import { toast, confirmDialog } from '../ui.js';
import { fmtUSD, fmtIDR, fmtNum, fmtDate, esc } from '../utils.js';

const STATUS = {
  pending: { label: 'Menunggu verifikasi', cls: 'amber' },
  available: { label: 'Tersedia', cls: 'amber' },
  claimed: { label: 'Di-claim', cls: 'green' },
};

function prizeRow(label, value) {
  return `<div><span>${label}</span><b>${fmtIDR(value)}</b></div>`;
}

export async function renderRewards(root, ctx) {
  const isAdmin = ctx.user.role === 'admin' || ctx.user.role === 'master';

  root.innerHTML = `<div class="page">
    <div class="card dark rw-hero" id="rw-hero"></div>
    <div class="grid grid-2 rw-grid" id="rw-programs">
      <div class="skeleton" style="height:260px;border-radius:20px"></div>
      <div class="skeleton" style="height:260px;border-radius:20px"></div>
    </div>
    <div id="rw-info"></div>
    <div class="card" style="margin-bottom:18px" id="rw-md"></div>
    <div id="rw-quarter"></div>
    <div id="rw-gala"></div>
    <div id="rw-terms"></div>
    <div class="card">
      <div class="card-head">
        <div>
          <h3>Reward Saya</h3>
          <div class="hint">${isAdmin ? 'Semua pengajuan reward tim' : 'Pengajuan reward yang Anda kirim'}</div>
        </div>
      </div>
      <div id="my-rewards"></div>
    </div>
  </div>`;

  const page = root.querySelector('.page');

  function paintProgress(data) {
    const { program, level, scope, scopeLabel, period, stats, items, mdTiers, achievedTier, nextTier } = data;

    page.querySelector('#rw-hero').innerHTML = `
      <div class="card-head">
        <div>
          <div class="rw-kicker">${esc(program.name)}</div>
          <h3>${esc(program.tagline)}</h3>
          <div class="hint" style="color:rgba(255,255,255,.55)">${esc(program.period)} · tidak termasuk Stocks</div>
        </div>
        <span class="chip" style="font-size:11px">${icons.gift} Level ${esc(level)} · ${esc(scopeLabel)}</span>
      </div>
      <div class="rw-kpis">
        <div><span>NMI ${scope === 'team' ? 'Tim' : 'Anda'} · ${esc(period.label)}</span><b>${fmtUSD(stats.nmi)}</b></div>
        <div><span>Volume Trading</span><b>${fmtNum(stats.lots)} lot</b></div>
        <div><span>Margin In</span><b>${fmtUSD(stats.marginIn)}</b></div>
        <div><span>Margin Out</span><b>${fmtUSD(stats.marginOut)}</b></div>
      </div>`;

    page.querySelector('#rw-programs').innerHTML = items.map((p) => {
      const claim = p.claim;
      const badge = claim
        ? `<span class="badge ${STATUS[claim.status]?.cls || 'amber'}">${STATUS[claim.status]?.label || claim.status}</span>`
        : p.eligible
          ? '<span class="badge green">Memenuhi syarat</span>'
          : '<span class="badge gray">Belum memenuhi</span>';

      const needNmi = Math.max(0, p.minNmi - stats.nmi);
      const needLots = Math.max(0, p.minLots - stats.lots);
      const need = [
        needNmi > 0 ? `kurang ${fmtUSD(needNmi)} NMI` : null,
        needLots > 0 ? `kurang ${fmtNum(needLots)} lot` : null,
      ].filter(Boolean).join(' & ');

      return `<div class="card rw-card">
        <div class="rw-head">
          <div>
            <h3>${esc(p.title)}</h3>
            <p>${esc(p.desc)}</p>
          </div>
          ${badge}
        </div>

        <div class="rw-prizes">
          ${prizeRow(`${p.prizes.length > 1 ? '1st' : 'Reward'}`, p.prizes[0])}
          ${p.prizes[1] ? prizeRow('2nd', p.prizes[1]) : ''}
          ${p.prizes[2] ? prizeRow('3rd', p.prizes[2]) : ''}
        </div>

        <div class="rw-req">
          ${p.minNmi > 0 ? `
            <div class="prog-row"><span>NMI</span><b>${fmtUSD(stats.nmi)} / ${fmtUSD(p.minNmi)}</b></div>
            <div class="progress ${p.nmiProgress >= 100 ? 'green' : ''}"><i style="width:${p.nmiProgress}%"></i></div>` : ''}
          <div class="prog-row" style="margin-top:${p.minNmi > 0 ? '12px' : '0'}"><span>Volume Lot</span><b>${fmtNum(stats.lots)} / ${fmtNum(p.minLots, 0)}</b></div>
          <div class="progress ${p.lotsProgress >= 100 ? 'green' : ''}"><i style="width:${p.lotsProgress}%"></i></div>
        </div>

        <div class="rw-foot">
          <span class="rw-need">${claim ? 'Pengajuan sudah dikirim, menunggu validasi admin.' : (need ? need : 'Syarat minimum tercapai 🎉')}</span>
          ${!claim && p.eligible
            ? `<button class="btn btn-sm btn-primary" data-claim-program="${esc(p.id)}" data-title="${esc(p.title)}">${icons.gift} Claim</button>`
            : ''}
        </div>
      </div>`;
    }).join('');

    const mdStatus = (t) => {
      const ok = stats.nmi >= t.nmi && stats.lots >= t.lots;
      return ok ? '<span class="badge green">Tercapai</span>' : '<span class="badge gray">Belum</span>';
    };

    page.querySelector('#rw-md').innerHTML = `
      <div class="card-head">
        <div>
          <h3>Target Tingkat MD (Perusahaan)</h3>
          <div class="hint">Prize pool dihitung dari NMI perusahaan</div>
        </div>
        ${achievedTier ? `<span class="chip" style="font-size:11px">Tier ${achievedTier.tier} tercapai</span>` : ''}
      </div>
      ${nextTier ? `
        <div class="rw-md-next">
          <div class="prog-row"><span>Menuju Tier ${nextTier.tier} · NMI</span><b>${fmtUSD(stats.nmi)} / ${fmtUSD(nextTier.nmi)}</b></div>
          <div class="progress"><i style="width:${Math.min(100, Math.round((stats.nmi / nextTier.nmi) * 100))}%"></i></div>
          <div class="prog-row" style="margin-top:10px"><span>Menuju Tier ${nextTier.tier} · Volume</span><b>${fmtNum(stats.lots)} / ${fmtNum(nextTier.lots, 0)} lot</b></div>
          <div class="progress"><i style="width:${Math.min(100, Math.round((stats.lots / nextTier.lots) * 100))}%"></i></div>
        </div>` : '<div class="hint" style="margin-bottom:12px">Semua tier MD tercapai 🎉</div>'}
      <div class="table-wrap">
        <table>
          <thead><tr><th>Tier</th><th class="num">Target NMI</th><th class="num">Target Lot</th><th class="num">Prize Pool</th><th>Status</th></tr></thead>
          <tbody>
            ${mdTiers.map((t) => `
              <tr>
                <td><strong>Tier ${t.tier}</strong></td>
                <td class="num">${fmtUSD(t.nmi)}</td>
                <td class="num">${fmtNum(t.lots, 0)}</td>
                <td class="num" style="font-weight:800;color:var(--brand)">${t.share} · ${fmtUSD(t.pool)}</td>
                <td>${mdStatus(t)}</td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>`;

    page.querySelectorAll('[data-claim-program]').forEach((b) => {
      b.addEventListener('click', () => {
        confirmDialog(
          `Ajukan claim ${b.dataset.title}? Claim akan diverifikasi admin sesuai peringkat akhir bulan.`,
          async () => {
            try {
              await api.post('/rewards/claim', { programId: b.dataset.claimProgram });
              toast('Pengajuan claim terkirim ke admin', 'success');
              load();
            } catch (e) { toast(e.message, 'error'); }
          },
          { danger: false, confirmText: 'Ajukan Claim' },
        );
      });
    });
  }

  function paintRewards(rewards) {
    page.querySelector('#my-rewards').innerHTML = rewards.length ? `<div class="table-wrap">
      <table>
        <thead><tr><th>Reward</th>${isAdmin ? '<th>Pemohon</th>' : ''}<th class="num">Nilai</th><th>Status</th><th>Tanggal</th><th></th></tr></thead>
        <tbody>
          ${rewards.map((r) => {
            const st = STATUS[r.status] || { label: r.status, cls: 'gray' };
            return `<tr>
              <td><strong>${esc(r.title)}</strong></td>
              ${isAdmin ? `<td>${esc(r.marketingName)}</td>` : ''}
              <td class="num" style="font-weight:700">${r.cashValue ? fmtIDR(r.cashValue) : '—'}</td>
              <td><span class="badge ${st.cls}">${st.label}</span></td>
              <td style="color:var(--text-3);font-size:12.5px">${fmtDate(r.claimedAt || r.createdAt)}</td>
              <td class="num">
                ${r.status === 'available' && !isAdmin ? `<button class="btn btn-sm btn-primary" data-claim="${r.id}">Claim</button>` : ''}
                ${isAdmin ? `<button class="icon-btn" style="width:30px;height:30px" data-del="${r.id}">${icons.trash}</button>` : ''}
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>` : '<div class="empty">Belum ada pengajuan reward. Capai syarat program untuk mengajukan claim.</div>';

    page.querySelectorAll('[data-claim]').forEach((b) => {
      b.addEventListener('click', async () => {
        try {
          await api.post(`/rewards/${b.dataset.claim}/claim`, {});
          toast('Reward berhasil di-claim!', 'success');
          load();
        } catch (e) { toast(e.message, 'error'); }
      });
    });
    page.querySelectorAll('[data-del]').forEach((b) => {
      b.addEventListener('click', () => confirmDialog('Hapus reward ini?', async () => {
        await api.del(`/rewards/${b.dataset.del}`);
        toast('Reward dihapus', 'success');
        load();
      }));
    });
  }

  function prizeList(prizes) {
    const pos = ['1st', '2nd', '3rd'];
    return `<div class="rw-pos-list">${prizes.map((v, i) => `<div class="rw-pos"><span>${pos[i] || `#${i + 1}`}</span><b>${fmtIDR(v)}</b></div>`).join('')}</div>`;
  }

  function paintInfo(programs, myLevel) {
    page.querySelector('#rw-info').innerHTML = programs.bulanan.map((g) => `
      <div class="card rw-catalog">
        <div class="card-head" style="flex-wrap:wrap">
          <div>
            <h3>${esc(g.title)}</h3>
            <div class="hint" style="max-width:640px">${esc(g.desc)}</div>
          </div>
          <div style="display:flex;gap:6px;align-items:center">
            <span class="badge brand">Level ${esc(g.level)}</span>
            ${g.level === myLevel ? '<span class="badge green">Level Anda</span>' : ''}
          </div>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Tipe Reward</th><th>Kriteria</th><th>Hadiah</th><th>Keterangan</th></tr></thead>
            <tbody>
              ${g.items.map((it) => `
                <tr>
                  <td><strong>${esc(it.title)}</strong><span class="rw-sub">${esc(it.type)}</span></td>
                  <td class="rw-criteria">${esc(it.criteria)}</td>
                  <td>${prizeList(it.prizes)}</td>
                  <td class="rw-note">${esc(it.note)}</td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
        <div class="rw-budget">Total budget bulanan <b>${fmtIDR(g.budget)}</b></div>
      </div>`).join('');

    page.querySelector('#rw-quarter').innerHTML = `
      <div class="card rw-catalog">
        <div class="card-head" style="flex-wrap:wrap">
          <div>
            <h3>${esc(programs.quarterly.title)}</h3>
            <div class="hint" style="max-width:640px">${esc(programs.quarterly.desc)}</div>
          </div>
          <span class="badge amber">Total ${fmtIDR(programs.quarterly.total)}</span>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Posisi</th><th>Nama Reward</th><th>Kriteria</th><th class="num">Reward</th></tr></thead>
            <tbody>
              ${programs.quarterly.rows.map((row) => `
                <tr>
                  <td><span class="badge ${row.position === myLevel ? 'green' : 'gray'}">${esc(row.position)}</span></td>
                  <td><strong>${esc(row.name)}</strong></td>
                  <td class="rw-criteria">${esc(row.criteria)}</td>
                  <td class="num" style="font-weight:800;color:var(--brand)">${fmtIDR(row.reward)}</td>
                </tr>`).join('')}
            </tbody>
            <tfoot>
              <tr><td colspan="3"><strong>Total</strong></td><td class="num"><strong>${fmtIDR(programs.quarterly.total)}</strong></td></tr>
            </tfoot>
          </table>
        </div>
      </div>`;

    const gala = programs.gala;
    page.querySelector('#rw-gala').innerHTML = `
      <div class="card rw-gala">
        <div class="rw-gala-ico">${icons.plane}</div>
        <div style="min-width:0">
          <h3>${esc(gala.title)}</h3>
          <p class="rw-cat-desc">${esc(gala.desc)}</p>
          <div class="rw-gala-meta">
            <span><b>Waktu</b>${esc(gala.when)}</span>
            <span><b>Tempat</b>${esc(gala.place)}</span>
            <span><b>Kuota</b>${esc(gala.quota)}</span>
          </div>
        </div>
      </div>`;

    page.querySelector('#rw-terms').innerHTML = `
      <div class="card rw-terms">
        <div class="card-head"><div><h3>Syarat &amp; Ketentuan</h3><div class="hint">Berlaku untuk seluruh program Q4 2026</div></div></div>
        <h4>Reward Bulanan</h4>
        <ol>${programs.terms.bulanan.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>
        <h4>MVP of the Quarter &amp; Gala Dinner</h4>
        <ol>${programs.terms.quarterly.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>
      </div>`;
  }

  async function load() {
    const [progress, rewards, programs] = await Promise.all([
      api.get('/rewards/progress'),
      api.get('/rewards'),
      api.get('/rewards/programs'),
    ]);
    paintProgress(progress);
    paintInfo(programs, progress.level);
    paintRewards(rewards);
  }

  await load();
}
