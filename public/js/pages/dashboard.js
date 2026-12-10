import { api } from '../api.js';
import { icons } from '../icons.js';
import { areaChart } from '../ui.js';
import { startLive, stopLive, subscribe, fmtLive } from '../live.js';
import {
  fmtUSD, fmtCompact, fmtNum, timeAgo, initials, esc, LEAD_STATUS,
} from '../utils.js';

const RANGES = [
  { id: 'today', label: 'Hari ini' },
  { id: '7d', label: '7 hari' },
  { id: '30d', label: '30 hari' },
  { id: '90d', label: '90 hari' },
];

/* Menu kategori — disamakan dengan kategori situs publik, tanpa Copy Trade. */
const CATEGORIES = [
  { label: 'Signal', icon: 'sparkle', href: '#/market?tab=analisa' },
  { label: 'Technical Rating', icon: 'chart', href: '#/market?tab=rating' },
  { label: 'Ebook', icon: 'news', href: '#/ebook' },
  { label: 'Support & Resistance', icon: 'target', href: '#/market?tab=levels' },
];

const SIGNAL = {
  buy: { label: 'Buy', cls: 'up' },
  sell: { label: 'Sell', cls: 'down' },
  neutral: { label: 'Netral', cls: 'flat' },
};
const IMPACT_RANK = { high: 3, medium: 2, low: 1 };

export async function renderDashboard(root, ctx) {
  const state = { range: '30d' };

  root.innerHTML = `<div class="page" id="dash-page">
    <div class="skeleton" style="height:280px;border-radius:26px;margin-bottom:18px"></div>
    <div class="grid grid-4" style="margin-bottom:18px">
      ${'<div class="skeleton" style="height:120px;border-radius:20px"></div>'.repeat(4)}
    </div>
  </div>`;

  const page = root.querySelector('#dash-page');
  let liveOff = null;

  async function load() {
    if (liveOff) { liveOff(); liveOff = null; }
    stopLive();
    const [data, leads] = await Promise.all([
      api.get(`/dashboard/overview?range=${state.range}`),
      api.get('/leads').catch(() => []),
    ]);
    paint(data, leads);
    hydrateMarket(page);
  }

  /* Bagian pasar disamakan persis dengan situs publik: harga bergerak,
     agenda ekonomi, analisa, dan berita bergambar. Dimuat progresif agar
     dashboard utama tidak menunggu feed eksternal. */
  async function hydrateMarket(page) {
    const box = page.querySelector('#dash-market');
    if (!box) return;

    /* --- Harga pasar (ticker live) --- */
    const ticker = box.querySelector('#dash-ticker');
    try {
      const data = await api.get('/market/quotes');
      const top = (data.quotes || []).slice(0, 6);
      ticker.innerHTML = top.map((q) => {
        const up = q.percent >= 0;
        return `<a class="ticker-card" href="#/market?tab=harga" data-tick="${esc(q.short)}">
          <span class="tc-sym">${esc(q.short)}</span>
          <span class="tc-price" data-price>${q.price ? fmtLive(q.price, q.digits) : '—'}</span>
          <span class="tc-chg ${up ? 'up' : 'down'}" data-chg>${up ? '+' : ''}${Number(q.percent || 0).toFixed(2)}%</span>
        </a>`;
      }).join('') || '<div class="empty-sm">Harga belum tersedia</div>';

      startLive();
      const off = subscribe((live) => {
        ticker.querySelectorAll('[data-tick]').forEach((card) => {
          const q = live.get(card.dataset.tick);
          if (!q) return;
          const priceEl = card.querySelector('[data-price]');
          const chgEl = card.querySelector('[data-chg]');
          const prev = Number(priceEl.dataset.raw || 0);
          priceEl.textContent = fmtLive(q.price, q.digits);
          priceEl.dataset.raw = String(q.price);
          if (prev) {
            priceEl.classList.remove('tick-up', 'tick-down');
            if (q.price > prev) priceEl.classList.add('tick-up');
            else if (q.price < prev) priceEl.classList.add('tick-down');
          }
          const up = q.percent >= 0;
          chgEl.textContent = `${up ? '+' : ''}${q.percent.toFixed(2)}%`;
          chgEl.className = `tc-chg ${up ? 'up' : 'down'}`;
        });
      });
      ctx.onCleanup?.(() => { off(); if (liveOff === off) liveOff = null; stopLive(); });
      liveOff = off;
    } catch (e) {
      ticker.innerHTML = `<div class="empty-sm">${esc(e.message)}</div>`;
    }

    /* --- Agenda ekonomi --- */
    const calBox = box.querySelector('#dash-calendar');
    try {
      const data = await api.get('/market/calendar?week=thisweek');
      const today = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
      const all = data.all || data.events || [];
      const upcoming = all
        .filter((e) => e.date >= today)
        .sort((a, b) => (IMPACT_RANK[String(b.impact).toLowerCase()] || 0) - (IMPACT_RANK[String(a.impact).toLowerCase()] || 0) || a.timestamp - b.timestamp);
      const todayEvents = upcoming.filter((e) => e.date === today);
      let list = todayEvents;
      let note = '';
      if (!list.length && upcoming.length) {
        const nextDate = upcoming[0].date;
        list = upcoming.filter((e) => e.date === nextDate);
        note = `Agenda berikutnya: ${new Date(`${nextDate}T00:00:00`).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'short' })}`;
      }
      calBox.innerHTML = list.length ? list.slice(0, 4).map((e) => `
        <div class="cal-mini">
          <span class="cm-time">${esc(e.time)}<em>WIB</em></span>
          <span class="cm-cur">${esc(e.currency)}</span>
          <span class="cm-event">${esc(e.event)}</span>
          <span class="impact-dot ${esc(String(e.impact).toLowerCase())}"></span>
        </div>`).join('') + (note ? `<div class="cal-note">${note}</div>` : '')
        : '<div class="empty-sm">Tidak ada agenda high impact</div>';
    } catch (e) {
      calBox.innerHTML = `<div class="empty-sm">${esc(e.message)}</div>`;
    }

    /* --- Analisa --- */
    const sigBox = box.querySelector('#dash-analysis-list');
    try {
      const data = await api.get('/market/signals');
      const items = (data.items || []).slice(0, 8);
      sigBox.innerHTML = items.length ? items.map((a) => {
        const s = SIGNAL[a.signal] || SIGNAL.neutral;
        return `<a class="analysis-card" href="#/market?tab=analisa">
          <div class="ac-head">
            <strong>${esc(a.symbol)}</strong>
            <span class="pill ${s.cls}">${s.label}</span>
          </div>
          <div class="ac-title">${esc(a.title)}</div>
          <div class="ac-meta">${esc(a.term || 'Intraday')} · ${a.published ? timeAgo(a.published) : ''}</div>
        </a>`;
      }).join('') : '<div class="empty-sm">Analisa belum tersedia</div>';
    } catch (e) {
      sigBox.innerHTML = `<div class="empty-sm">${esc(e.message)}</div>`;
    }

    /* --- Berita bergambar --- */
    const newsBox = box.querySelector('#dash-news');
    try {
      const data = await api.get('/market/news');
      const items = (data.items || []).slice(0, 4);
      newsBox.innerHTML = items.length ? items.map((n) => `
        <a class="news-card has-thumb" href="${esc(n.link)}" target="_blank" rel="noopener">
          <div class="nc-thumb">
            ${n.image ? `<img src="${esc(n.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentElement.classList.add('no-img');this.remove()" />` : ''}
            <span class="nc-thumb-fallback">${icons.news}</span>
          </div>
          <div class="nc-content">
            <div class="nc-top">
              <span class="nc-src">${esc(n.source)}</span>
              <span class="nc-scope ${n.scope || 'global'}">${n.scope === 'local' ? 'Lokal' : 'Global'}</span>
            </div>
            <h3>${esc(n.title)}</h3>
            <span class="nc-time">${n.published ? timeAgo(n.published) : ''}</span>
          </div>
        </a>`).join('') : '<div class="empty-sm">Belum ada berita</div>';
    } catch (e) {
      newsBox.innerHTML = `<div class="empty-sm">${esc(e.message)}</div>`;
    }
  }

  function paint(d, leads) {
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
      ? adminView(d, perf, topLeads, rangeLabel)
      : marketingView(d, topLeads, maxNmi, rangeLabel);

    page.querySelectorAll('[data-range]').forEach((b) => {
      b.addEventListener('click', () => { state.range = b.dataset.range; load(); });
    });
    page.querySelectorAll('[data-go]').forEach((b) => {
      b.addEventListener('click', () => ctx.navigate(b.dataset.go));
    });
  }

  /* ================= ADMIN — performa seluruh sales ================= */
  function adminView(d, perf, topLeads, rangeLabel) {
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

      ${marketSections()}
      ${bottomCards(d, topLeads)}
    `;
  }

  /* ================= MARKETING ================= */
  function marketingView(d, topLeads, maxNmi, rangeLabel) {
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

      ${marketSections()}
      ${bottomCards(d, topLeads)}
    `;
  }

  function trendOf(d) {
    return d.trend.map((t) => ({
      value: t.nmi,
      label: new Date(t.date).toLocaleDateString('id-ID', { day: '2-digit', month: 'short' }),
    }));
  }

  /* Bagian pasar di dashboard — markup & kelas sama persis dengan situs. */
  function marketSections() {
    return `<div class="em-market" id="dash-market" style="margin-bottom:18px">
      <section class="section">
        <div class="section-head"><h2>Kategori</h2></div>
        <div class="cat-row">
          ${CATEGORIES.map((c) => `
            <a class="cat-tile" href="${c.href}">
              <span class="cat-ico">${icons[c.icon] || icons.chart}</span>
              <span class="cat-label">${esc(c.label)}</span>
            </a>`).join('')}
        </div>
      </section>

      <section class="section">
        <div class="section-head">
          <h2>Harga Pasar</h2>
          <a class="link-more" href="#/market?tab=harga">Semua ${icons.chevronRight}</a>
        </div>
        <div class="ticker-strip" id="dash-ticker"><div class="skeleton" style="height:64px;border-radius:14px"></div></div>
      </section>

      <section class="section">
        <div class="section-head">
          <h2>Analisis Hari Ini</h2>
          <a class="link-more" href="#/market?tab=analisa">Analisis ${icons.chevronRight}</a>
        </div>
        <div class="analysis-scroll" id="dash-analysis-list"><div class="skeleton" style="height:110px;border-radius:14px"></div></div>
      </section>

      <section class="section">
        <div class="section-head">
          <h2>Agenda Ekonomi</h2>
          <a class="link-more" href="#/tools?tab=kalender">Kalender ${icons.chevronRight}</a>
        </div>
        <div class="card" id="dash-calendar"><div class="skeleton" style="height:110px;border-radius:10px"></div></div>
      </section>

      <section class="section" style="margin-bottom:4px">
        <div class="section-head">
          <h2>Berita Terbaru</h2>
          <a class="link-more" href="#/tools?tab=berita">Semua ${icons.chevronRight}</a>
        </div>
        <div id="dash-news"><div class="skeleton" style="height:140px;border-radius:14px"></div></div>
      </section>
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
