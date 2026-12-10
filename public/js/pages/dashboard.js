import { api } from '../api.js';
import { icons } from '../icons.js';
import { areaChart } from '../ui.js';
import {
  fmtUSD, fmtCompact, fmtNum, timeAgo, initials, esc, LEAD_STATUS,
} from '../utils.js';

const RANGES = [
  { id: 'today', label: 'Hari ini' },
  { id: '7d', label: '7 hari' },
  { id: '30d', label: '30 hari' },
  { id: '90d', label: '90 hari' },
];

/* Menu kategori — disamakan dengan situs publik, tanpa Copy Trade. */
const CATEGORIES = [
  { label: 'Signal', desc: 'Sinyal harian multi-timeframe', icon: 'sparkle', href: '#/market?tab=analisa' },
  { label: 'Technical Rating', desc: 'Ringkasan bias teknikal', icon: 'chart', href: '#/market?tab=rating' },
  { label: 'Ebook', desc: 'Panduan trading gratis', icon: 'news', href: '#/ebook' },
  { label: 'Support & Resistance', desc: 'Level kunci per simbol', icon: 'target', href: '#/market?tab=levels' },
];

const IMPACT_CLS = { High: 'red', Medium: 'amber', Low: 'gray', Holiday: 'blue' };
const SIGNAL_META = {
  buy: { label: 'Buy', cls: 'green' },
  sell: { label: 'Sell', cls: 'red' },
  neutral: { label: 'Netral', cls: 'gray' },
};

export async function renderDashboard(root, ctx) {
  const state = { range: '30d' };

  root.innerHTML = `<div class="page" id="dash-page">
    <div class="skeleton" style="height:280px;border-radius:26px;margin-bottom:18px"></div>
    <div class="grid grid-4" style="margin-bottom:18px">
      ${'<div class="skeleton" style="height:120px;border-radius:20px"></div>'.repeat(4)}
    </div>
  </div>`;

  const page = root.querySelector('#dash-page');

  async function load() {
    const [data, quotes, leads] = await Promise.all([
      api.get(`/dashboard/overview?range=${state.range}`),
      api.get('/market/quotes?symbols=XAUUSD,EURUSD,GBPUSD,USDJPY,AUDUSD,USDCHF,USDCAD,BTCUSD').catch(() => ({ quotes: [] })),
      api.get('/leads').catch(() => []),
    ]);
    paint(data, quotes.quotes || [], leads);
    hydrateInsights(page);
  }

  /* Kartu insight pasar dimuat menyusul agar dashboard utama tidak menunggu
     feed eksternal (kalender, berita, sinyal). */
  async function hydrateInsights(page) {
    const [cal, news, sig] = await Promise.allSettled([
      api.get('/market/calendar?week=thisweek'),
      api.get('/market/news'),
      api.get('/market/signals'),
    ]);

    const agenda = page.querySelector('#dash-agenda-body');
    if (agenda) {
      const events = cal.status === 'fulfilled' ? (cal.value.all || []) : [];
      const now = Date.now() - 5 * 60 * 1000;
      const upcoming = events
        .filter((e) => e.timestamp >= now)
        .sort((a, b) => a.timestamp - b.timestamp)
        .slice(0, 5);
      agenda.innerHTML = upcoming.length ? upcoming.map((e) => {
        const day = e.date ? new Date(`${e.date}T00:00:00`).toLocaleDateString('id-ID', { day: '2-digit', month: 'short' }) : '';
        return `<div class="dash-row">
          <div class="dr-main">
            <strong>${esc(e.event)}</strong>
            <span>${esc(e.currency)} · ${day} ${esc(e.time)} WIB</span>
          </div>
          <span class="badge ${IMPACT_CLS[e.impact] || 'gray'}">${esc(e.impact)}</span>
        </div>`;
      }).join('') : '<div class="empty" style="padding:12px 0">Tidak ada agenda mendatang</div>';
    }

    const newsBox = page.querySelector('#dash-news-body');
    if (newsBox) {
      const items = news.status === 'fulfilled' ? (news.value.items || []).slice(0, 5) : [];
      newsBox.innerHTML = items.length ? items.map((n) => `
        <a class="dash-news-item" href="${esc(n.link)}" target="_blank" rel="noopener">
          <strong>${esc(n.title)}</strong>
          <span>${esc(n.source)} · ${n.published ? timeAgo(n.published) : ''}</span>
        </a>`).join('') : '<div class="empty" style="padding:12px 0">Berita belum tersedia</div>';
    }

    const sigBox = page.querySelector('#dash-analysis-body');
    if (sigBox) {
      const items = sig.status === 'fulfilled' ? (sig.value.items || []).slice(0, 5) : [];
      sigBox.innerHTML = items.length ? items.map((a) => {
        const m = SIGNAL_META[a.signal] || SIGNAL_META.neutral;
        return `<a class="dash-row dash-link" href="#/market?tab=analisa">
          <div class="dr-main">
            <strong>${esc(a.symbol)} <span class="badge ${m.cls}" style="margin-left:4px">${m.label}</span></strong>
            <span>${esc(a.title)}</span>
          </div>
          <span class="dr-time">${a.published ? timeAgo(a.published) : ''}</span>
        </a>`;
      }).join('') : '<div class="empty" style="padding:12px 0">Analisa belum tersedia</div>';
    }
  }

  function paint(d, quotes, leads) {
    const isAdmin = d.me.role === 'admin';
    const trend = d.trend.map((t) => ({
      value: t.nmi,
      label: new Date(t.date).toLocaleDateString('id-ID', { day: '2-digit', month: 'short' }),
    }));
    const topLeads = leads.filter((l) => l.status !== 'lost').slice(0, 5);
    const maxNmi = Math.max(...d.leaderboard.map((l) => l.nmi), 1);
    const perf = d.performance || [];
    const rangeLabel = RANGES.find((r) => r.id === state.range).label;

    page.innerHTML = isAdmin
      ? adminView(d, perf, quotes, topLeads, rangeLabel)
      : marketingView(d, quotes, topLeads, maxNmi, rangeLabel);

    page.querySelectorAll('[data-range]').forEach((b) => {
      b.addEventListener('click', () => { state.range = b.dataset.range; load(); });
    });
    page.querySelectorAll('[data-go]').forEach((b) => {
      b.addEventListener('click', () => ctx.navigate(b.dataset.go));
    });
  }

  /* ================= ADMIN — performa seluruh sales ================= */
  function adminView(d, perf, quotes, topLeads, rangeLabel) {
    const active = perf.filter((p) => p.active).length;
    const totalLeads = perf.reduce((a, p) => a + p.leads, 0);
    const totalClosing = perf.reduce((a, p) => a + p.closing, 0);
    const totalAppt = perf.reduce((a, p) => a + p.appointments, 0);
    const totalNmi = perf.reduce((a, p) => a + p.nmi, 0);
    const totalLots = perf.reduce((a, p) => a + p.lots, 0);
    const totalClients = perf.reduce((a, p) => a + p.clients, 0);
    const best = perf[0];
    const maxNmi = Math.max(...perf.map((p) => p.nmi), 1);

    return `
      <section class="hero">
        <div class="hero-top">
          <div>
            <div class="hero-eyebrow"><span class="pulse"></span> Panel Admin · ${rangeLabel}</div>
            <h1>Halo, ${esc(d.me.name.split(' ')[0])} 👋</h1>
            <p class="hero-sub">Pantau performa ${perf.length} marketing Entry Market</p>
          </div>
          <div class="seg" style="background:rgba(255,255,255,.08)">
            ${RANGES.map((r) => `<button data-range="${r.id}" class="${state.range === r.id ? 'active' : ''}" style="${state.range === r.id ? '' : 'color:rgba(255,255,255,.6)'}">${r.label}</button>`).join('')}
          </div>
        </div>

        <div class="hero-nmi">
          <div>
            <div class="label">Total NMI Tim</div>
            <div class="value"><span class="cur">$</span>${Number(totalNmi).toLocaleString('en-US')}</div>
          </div>
          <span class="chip up">${icons.users} ${active} marketing aktif</span>
        </div>

        <div class="hero-grid">
          <div class="hero-cell"><div class="k">Total Leads</div><div class="v">${fmtNum(totalLeads)}<small>leads</small></div></div>
          <div class="hero-cell"><div class="k">Siap Closing</div><div class="v">${fmtNum(totalClosing)}<small>leads</small></div></div>
          <div class="hero-cell"><div class="k">Appointment</div><div class="v">${fmtNum(totalAppt)}<small>jadwal</small></div></div>
          <div class="hero-cell"><div class="k">Total Nasabah</div><div class="v">${fmtNum(totalClients)}<small>nasabah</small></div></div>
        </div>

        <div class="hero-actions">
          <button class="btn btn-primary" data-go="nmi">${icons.plus} Catat NMI</button>
          <button class="btn btn-glass" data-go="leads">${icons.plus} Tambah Leads</button>
          <button class="btn btn-glass" data-go="admin">${icons.users} Kelola Marketing</button>
        </div>
      </section>

      ${categoryMenu()}

      <div class="grid grid-4" style="margin-bottom:18px">
        ${statCard('Marketing Aktif', `${active}/${perf.length}`, 'akun terdaftar', 'users', 'var(--brand)', 'var(--brand-soft)')}
        ${statCard('Total Lot Tim', fmtNum(totalLots), 'akumulasi valid lot', 'target', 'var(--blue)', 'var(--blue-soft)')}
        ${statCard('Leads Siap Closing', String(totalClosing), `dari ${totalLeads} leads`, 'leads', 'var(--amber)', 'var(--amber-soft)')}
        ${statCard('Top Performer', best ? best.name.split(' ')[0] : '—', best ? fmtCompact(best.nmi) : 'belum ada data', 'trophy', 'var(--green)', 'var(--green-soft)')}
      </div>

      <div class="card" style="margin-bottom:18px">
        <div class="card-head">
          <div>
            <h3>Performa Marketing</h3>
            <div class="hint">Peringkat berdasarkan NMI · ${rangeLabel}</div>
          </div>
          <button class="btn btn-sm btn-ghost" data-go="admin">Kelola</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr>
              <th>#</th><th>Marketing</th><th class="num">NMI</th><th class="num">Lot</th>
              <th class="num">Nasabah</th><th class="num">Leads</th><th class="num">Closing</th><th class="num">Appt</th><th>Status</th>
            </tr></thead>
            <tbody>
              ${perf.map((p, i) => `
                <tr>
                  <td><span class="lb-rank ${i < 3 ? 'g' + (i + 1) : ''}" style="width:24px;height:24px;font-size:11px">${i + 1}</span></td>
                  <td><div class="cell-user"><div class="avatar sm">${initials(p.name)}</div>
                    <div><strong>${esc(p.name)}</strong><span>${esc(p.email)}</span></div></div></td>
                  <td class="num" style="font-weight:800;color:var(--brand-400)">${fmtUSD(p.nmi)}</td>
                  <td class="num">${fmtNum(p.lots)}</td>
                  <td class="num">${p.clients}</td>
                  <td class="num">${p.leads}</td>
                  <td class="num">${p.closing}</td>
                  <td class="num">${p.appointments}</td>
                  <td><span class="badge ${p.active ? 'green' : 'gray'}">${p.active ? 'Aktif' : 'Nonaktif'}</span></td>
                </tr>`).join('') || '<tr><td colspan="9"><div class="empty">Belum ada marketing</div></td></tr>'}
            </tbody>
          </table>
        </div>
      </div>

      <div class="grid grid-main" style="margin-bottom:18px">
        <div class="card dark">
          <div class="card-head">
            <div>
              <h3>Pergerakan NMI Tim</h3>
              <div class="hint">Net margin in harian · ${rangeLabel}</div>
            </div>
            <span class="chip up" style="font-size:11px">${icons.chart} ${fmtCompact(totalNmi)}</span>
          </div>
          ${areaChart(trendOf(d), { height: 168, color: '#c94fba', id: 'nmi-admin' })}
        </div>

        <div class="card">
          <div class="card-head">
            <h3>Kontribusi NMI</h3>
            <button class="btn btn-sm btn-ghost" data-go="leaderboard">Semua</button>
          </div>
          <div>
            ${perf.slice(0, 6).map((p, i) => `
              <div class="lb-row">
                <div class="lb-rank ${i < 3 ? 'g' + (i + 1) : ''}">${i + 1}</div>
                <div class="avatar sm">${initials(p.name)}</div>
                <div class="lb-main">
                  <div class="top">
                    <strong>${esc(p.name)}</strong>
                    <span class="amt">${fmtCompact(p.nmi)}</span>
                  </div>
                  <div class="lb-bar"><i style="width:${Math.max(3, (p.nmi / maxNmi) * 100)}%"></i></div>
                </div>
              </div>`).join('') || '<div class="empty">Belum ada data</div>'}
          </div>
        </div>
      </div>

      ${marketCard(quotes)}
      ${insightCards()}
      ${bottomCards(d, topLeads)}
    `;
  }

  /* ================= MARKETING ================= */
  function marketingView(d, quotes, topLeads, maxNmi, rangeLabel) {
    return `
      <section class="hero">
        <div class="hero-top">
          <div>
            <div class="hero-eyebrow"><span class="pulse"></span> Live Dashboard · ${rangeLabel}</div>
            <h1>Halo, ${esc(d.me.name.split(' ')[0])} 👋</h1>
            <p class="hero-sub" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <img src="${ctx.settings?.logo('white') || '/img/partner-doo-white.png'}" alt="${esc(ctx.settings?.brokerName || 'Broker partner')}" style="width:auto;height:20px;max-width:90px;object-fit:contain" />
              <span>${esc(ctx.settings?.brokerName || 'Doo Financial Futures')} · Peringkat #${d.myRank || '-'} dari ${d.totalMarketers} marketing</span>
            </p>
          </div>
          <div class="seg" style="background:rgba(255,255,255,.08)">
            ${RANGES.map((r) => `<button data-range="${r.id}" class="${state.range === r.id ? 'active' : ''}" style="${state.range === r.id ? '' : 'color:rgba(255,255,255,.6)'}">${r.label}</button>`).join('')}
          </div>
        </div>

        <div class="hero-nmi">
          <div>
            <div class="label">Net Margin In (NMI)</div>
            <div class="value"><span class="cur">$</span>${Number(d.myStats.nmi).toLocaleString('en-US')}</div>
          </div>
          <span class="chip ${d.myStats.nmi >= 0 ? 'up' : 'down'}">
            ${d.myStats.nmi >= 0 ? icons.arrowUp : icons.arrowDown}
            ${fmtCompact(d.myStats.marginIn)} in · ${fmtCompact(d.myStats.marginOut)} out
          </span>
        </div>

        <div class="hero-grid">
          <div class="hero-cell"><div class="k">Margin In</div><div class="v">${fmtUSD(d.myStats.marginIn)}</div></div>
          <div class="hero-cell"><div class="k">Margin Out</div><div class="v">${fmtUSD(d.myStats.marginOut)}</div></div>
          <div class="hero-cell"><div class="k">Total Lot</div><div class="v">${fmtNum(d.myStats.lots)}<small>lot</small></div></div>
          <div class="hero-cell"><div class="k">Total Nasabah</div><div class="v">${d.myStats.clients}<small>nasabah</small></div></div>
        </div>

        <div class="hero-actions">
          <button class="btn btn-primary" data-go="notes">${icons.edit} Buka Catatan</button>
          <button class="btn btn-glass" data-go="appointments">${icons.calendar} Buat Appointment</button>
          <button class="btn btn-glass" data-go="leads">${icons.leads} Lihat Leads</button>
        </div>
      </section>

      ${categoryMenu()}

      <div class="grid grid-4" style="margin-bottom:18px">
        ${statCard('Total NMI Tim', fmtUSD(d.totals.nmi), `${d.totalMarketers} marketing aktif`, 'chart', 'var(--brand)', 'var(--brand-soft)')}
        ${statCard('Total Lot Tim', fmtNum(d.totals.lots), 'akumulasi valid lot', 'target', 'var(--blue)', 'var(--blue-soft)')}
        ${statCard('Leads Aktif', String(d.leadsCount), `${topLeads.filter((l) => l.status === 'closing').length} siap closing`, 'leads', 'var(--amber)', 'var(--amber-soft)')}
        ${statCard('Appointment', String(d.apptCount), 'jadwal mendatang', 'calendar', 'var(--green)', 'var(--green-soft)')}
      </div>

      <div class="grid grid-main" style="margin-bottom:18px">
        <div class="card dark">
          <div class="card-head">
            <div>
              <h3>Pergerakan NMI</h3>
              <div class="hint">Net margin in harian · ${rangeLabel}</div>
            </div>
            <span class="chip up" style="font-size:11px">${icons.chart} ${fmtCompact(d.totals.nmi)}</span>
          </div>
          ${areaChart(trendOf(d), { height: 168, color: '#c94fba', id: 'nmi' })}
        </div>

        <div class="card">
          <div class="card-head">
            <h3>Leaderboard NMI</h3>
            <button class="btn btn-sm btn-ghost" data-go="leaderboard">Semua</button>
          </div>
          <div>
            ${d.leaderboard.slice(0, 6).map((l) => `
              <div class="lb-row ${l.marketingId === d.me.id ? 'me' : ''}">
                <div class="lb-rank ${l.rank <= 3 ? 'g' + l.rank : ''}">${l.rank}</div>
                <div class="avatar sm">${initials(l.name)}</div>
                <div class="lb-main">
                  <div class="top">
                    <strong>${esc(l.name)}</strong>
                    <span class="amt">${fmtCompact(l.nmi)}</span>
                  </div>
                  <div class="lb-bar"><i style="width:${Math.max(3, (l.nmi / maxNmi) * 100)}%"></i></div>
                </div>
              </div>`).join('') || '<div class="empty">Belum ada data</div>'}
          </div>
        </div>
      </div>

      ${marketCard(quotes)}
      ${insightCards()}
      ${bottomCards(d, topLeads)}
    `;
  }

  function trendOf(d) {
    return d.trend.map((t) => ({
      value: t.nmi,
      label: new Date(t.date).toLocaleDateString('id-ID', { day: '2-digit', month: 'short' }),
    }));
  }

  function categoryMenu() {
    return `<div class="card" style="margin-bottom:18px">
      <div class="card-head">
        <div>
          <h3>Kategori</h3>
          <div class="hint">Insight & tools trading untuk sales</div>
        </div>
        <a class="btn btn-sm btn-ghost" href="#/tools" >Buka Tools</a>
      </div>
      <div class="dash-cats">
        ${CATEGORIES.map((c) => `
          <a class="dash-cat" href="${c.href}">
            <span class="ico">${icons[c.icon] || icons.chart}</span>
            <span class="txt"><strong>${c.label}</strong><span>${c.desc}</span></span>
          </a>`).join('')}
      </div>
    </div>`;
  }

  function insightCards() {
    return `<div class="grid grid-3" style="margin-bottom:18px">
      <div class="card">
        <div class="card-head">
          <div><h3>Agenda Ekonomi</h3><div class="hint">High impact · WIB</div></div>
          <a class="btn btn-sm btn-ghost" href="#/tools?tab=kalender">Semua</a>
        </div>
        <div id="dash-agenda-body"><div class="skeleton" style="height:110px"></div></div>
      </div>
      <div class="card">
        <div class="card-head">
          <div><h3>Analisa</h3><div class="hint">Signal KVB Analyst</div></div>
          <a class="btn btn-sm btn-ghost" href="#/market?tab=analisa">Semua</a>
        </div>
        <div id="dash-analysis-body"><div class="skeleton" style="height:110px"></div></div>
      </div>
      <div class="card">
        <div class="card-head">
          <div><h3>Berita Pasar</h3><div class="hint">Sumber global & lokal</div></div>
          <a class="btn btn-sm btn-ghost" href="#/tools?tab=berita">Semua</a>
        </div>
        <div id="dash-news-body"><div class="skeleton" style="height:110px"></div></div>
      </div>
    </div>`;
  }

  function marketCard(quotes) {
    return `<div class="card dark" style="margin-bottom:18px">
      <div class="card-head">
        <div>
          <h3>Harga Pasar</h3>
          <div class="hint">Realtime via Twelve Data</div>
        </div>
        <div style="display:flex;align-items:center;gap:8px">
          <span class="chip" style="font-size:11px"><span class="live-dot"></span> Live</span>
          <a class="btn btn-sm btn-ghost" href="#/market?tab=harga">Semua</a>
        </div>
      </div>
      <div class="ticker">
        ${quotes.map((q) => `
          <div class="tick">
            <div class="sym">${esc(q.short)} <span class="live-dot" style="opacity:${q.isOpen ? 1 : 0.25}"></span></div>
            <div class="px">${q.price ? q.price.toLocaleString('en-US', { minimumFractionDigits: q.price < 10 ? 4 : 2, maximumFractionDigits: q.price < 10 ? 4 : 2 }) : '—'}</div>
            <div class="ch ${q.percent >= 0 ? 'up' : 'down'}">${q.percent >= 0 ? '+' : ''}${q.percent.toFixed(2)}%</div>
          </div>`).join('') || '<div class="empty" style="color:rgba(255,255,255,.4)">Memuat harga…</div>'}
      </div>
    </div>`;
  }

  function bottomCards(d, topLeads) {
    return `<div class="grid grid-main">
      <div class="card">
        <div class="card-head">
          <h3>Leads Terbaru</h3>
          <button class="btn btn-sm btn-ghost" data-go="leads">Kelola</button>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Nasabah</th><th>Sumber</th><th>Status</th><th class="num">Potensi</th></tr></thead>
            <tbody>
              ${topLeads.map((l) => `
                <tr>
                  <td><div class="cell-user"><div class="avatar sm">${initials(l.clientName)}</div>
                    <div><strong>${esc(l.clientName)}</strong><span>${esc(l.marketingName)}</span></div></div></td>
                  <td>${esc(l.source)}</td>
                  <td><span class="badge ${LEAD_STATUS[l.status].cls}">${LEAD_STATUS[l.status].label}</span></td>
                  <td class="num">${fmtUSD(l.potential)}</td>
                </tr>`).join('') || '<tr><td colspan="4"><div class="empty">Belum ada leads</div></td></tr>'}
            </tbody>
          </table>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <h3>Pengumuman</h3>
          <button class="btn btn-sm btn-ghost" data-go="announcements">Semua</button>
        </div>
        ${d.announcements.map((a) => `
          <div style="padding:12px 0;border-bottom:1px solid var(--line)">
            <div style="display:flex;gap:8px;align-items:center;margin-bottom:4px">
              <span class="badge ${a.category === 'reward' ? 'brand' : a.category === 'event' ? 'blue' : 'gray'}">${a.category}</span>
              <span style="font-size:11px;color:var(--text-3)">${timeAgo(a.createdAt)}</span>
            </div>
            <strong style="font-size:13px;display:block;margin-bottom:3px">${esc(a.title)}</strong>
            <p style="margin:0;font-size:12px;color:var(--text-2);line-height:1.55;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">${esc(a.body)}</p>
          </div>`).join('') || '<div class="empty">Belum ada pengumuman</div>'}
      </div>
    </div>`;
  }

  await load();
}

function statCard(k, v, d, ico, color, bg) {
  return `<div class="stat">
    <div class="ico" style="background:${bg};color:${color}">${icons[ico]}</div>
    <div class="k">${k}</div>
    <div class="v">${v}</div>
    <div class="d">${d}</div>
  </div>`;
}
