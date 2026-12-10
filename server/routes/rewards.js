import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { getDb } from '../db.js';
import { authRequired, adminOnly } from '../auth.js';

const r = Router();
const oid = (v) => new ObjectId(String(v));

/* ============================================================
   Q4 2026 — KVB Year End Apex Sovereign
   Sumber: dokumen Sales Rewards Q4 2026.
   ============================================================ */

export const PROGRAM = {
  name: 'KVB Year End Apex Sovereign',
  tagline: 'One Team. One Target. One Final Push of 2026.',
  period: 'Oktober – Desember 2026',
};

export const PROGRAMS = {
  marketing: {
    level: 'RM',
    scope: 'individual',
    scopeLabel: 'Reward Individu',
    items: [
      {
        id: 'ace-of-deposit',
        title: 'Ace of Deposit',
        desc: 'NMI tertinggi dalam bulan berjalan',
        minNmi: 20000,
        minLots: 100,
        prizes: [1500000, 1000000, 750000],
      },
      {
        id: 'trading-star',
        title: 'Trading Star',
        desc: 'Volume trading tertinggi dalam bulan berjalan',
        minNmi: 0,
        minLots: 200,
        prizes: [1000000, 750000, 500000],
      },
    ],
  },
  admin: {
    level: 'BM',
    scope: 'team',
    scopeLabel: 'Reward Performa Tim',
    items: [
      {
        id: 'mvl-bm',
        title: 'Most Valuable Leader',
        desc: 'NMI tim tertinggi bulan ini',
        minNmi: 75000,
        minLots: 200,
        prizes: [5000000, 4000000, 3000000],
      },
      {
        id: 'iw-bm',
        title: 'Investor Whisperer',
        desc: 'Volume trading tim tertinggi bulan ini',
        minNmi: 0,
        minLots: 500,
        prizes: [3000000, 2000000, 1000000],
      },
    ],
  },
  master: {
    level: 'SD',
    scope: 'team',
    scopeLabel: 'Reward Performa Tim',
    items: [
      {
        id: 'mvl-sd',
        title: 'Most Valuable Leader',
        desc: 'NMI tim tertinggi bulan ini',
        minNmi: 150000,
        minLots: 500,
        prizes: [10000000, 7000000, 5000000],
      },
      {
        id: 'iw-sd',
        title: 'Investor Whisperer',
        desc: 'Volume trading tim tertinggi bulan ini',
        minNmi: 0,
        minLots: 750,
        prizes: [5000000, 4000000, 3000000],
      },
    ],
  },
};

/* Target tingkat MD (perusahaan) — prize pool dari NMI. */
export const MD_TIERS = [
  { tier: 1, nmi: 1500000, lots: 10500, share: '5%', pool: 75000 },
  { tier: 2, nmi: 1000000, lots: 7000, share: '3%', pool: 30000 },
  { tier: 3, nmi: 750000, lots: 5250, share: '2%', pool: 15000 },
  { tier: 4, nmi: 500000, lots: 3500, share: '1.5%', pool: 7500 },
  { tier: 5, nmi: 300000, lots: 2100, share: '1%', pool: 3000 },
];

/* Skema lengkap untuk ditampilkan di halaman Reward. */
export const BULANAN = [
  {
    id: 'rm',
    level: 'RM',
    title: 'Reward Bulanan',
    desc: 'Reward individu untuk level RM.',
    budget: 5500000,
    items: [
      {
        title: 'Ace of Deposit',
        type: 'NMI Teratas Bulanan',
        criteria: 'NMI tertinggi dalam bulan berjalan dengan kriteria min. $20.000 & 100 lot (tidak termasuk Stocks).',
        prizes: [1500000, 1000000, 750000],
        note: 'Pemenang reward akan mendapatkan sertifikat.',
      },
      {
        title: 'Trading Star',
        type: 'Volume Trading Teratas Bulanan',
        criteria: 'Trading volume dalam bulan berjalan dengan min. requirement 200 lot (tidak termasuk Stocks).',
        prizes: [1000000, 750000, 500000],
        note: 'Pemenang reward akan mendapatkan sertifikat.',
      },
    ],
  },
  {
    id: 'bm',
    level: 'BM',
    title: 'Reward Performa Bulanan Team',
    desc: 'Reward dibuat untuk membantu meningkatkan kinerja Online Sales. Berikut skema untuk BM.',
    budget: 18000000,
    items: [
      {
        title: 'Most Valuable Leader',
        type: 'NMI Teratas Bulanan',
        criteria: 'NMI tertinggi bulan ini dengan syarat minimal NMI $75.000 & volume trading tim 200 lot (tidak termasuk Stocks).',
        prizes: [5000000, 4000000, 3000000],
        note: 'Pemenang reward akan mendapatkan sertifikat.',
      },
      {
        title: 'Investor Whisperer',
        type: 'Volume Trading Teratas Bulanan',
        criteria: 'Volume trading tertinggi bulan ini dengan syarat minimal 500 lot (tidak termasuk Stocks).',
        prizes: [3000000, 2000000, 1000000],
        note: 'Pemenang reward akan mendapatkan sertifikat.',
      },
    ],
  },
  {
    id: 'sd',
    level: 'SD',
    title: 'Reward Performa Bulanan Team',
    desc: 'Reward untuk masing-masing Online Sales guna meningkatkan performa kerja. Berikut skema untuk SD.',
    budget: 34000000,
    items: [
      {
        title: 'Most Valuable Leader',
        type: 'NMI Team Teratas Bulanan',
        criteria: 'Tim dengan NMI bulanan tertinggi dengan syarat minimum NMI $150.000 & volume transaksi tim 500 lot (tidak termasuk Stocks).',
        prizes: [10000000, 7000000, 5000000],
        note: 'Pemenang reward akan mendapatkan sertifikat.',
      },
      {
        title: 'Investor Whisperer',
        type: 'Volume Trading Teratas Bulanan',
        criteria: 'Individu dengan volume transaksi bulanan tertinggi dengan syarat minimum 750 lot (tidak termasuk Stocks).',
        prizes: [5000000, 4000000, 3000000],
        note: 'Pemenang reward akan mendapatkan sertifikat.',
      },
    ],
  },
];

export const MD_DESC = 'Performa Team Bulanan Terbaik — program reward individu untuk mendorong peningkatan performa. Berikut skema reward untuk MD.';

export const QUARTERLY = {
  title: 'MVP of the Quarter',
  desc: 'Pada akhir kuartal, seluruh performa Sales akan dievaluasi, dan Sales dengan performa terbaik akan mendapatkan reward.',
  rows: [
    { position: 'RM', name: 'The Best NMI of the Quarter', criteria: 'Net Deposit tertinggi pada Q4, minimum $50.000 & volume 200 lot (tidak termasuk Stocks).', reward: 15000000 },
    { position: 'RM', name: 'The Best Trading Volume of the Quarter', criteria: 'Volume transaksi tertinggi pada Q4, minimum 400 lot (tidak termasuk Stocks).', reward: 10000000 },
    { position: 'BM', name: 'The Best NMI of the Quarter', criteria: 'Net Deposit tertinggi pada Q4, minimum $150.000 & volume 400 lot (tidak termasuk Stocks).', reward: 20000000 },
    { position: 'BM', name: 'The Best Trading Volume of the Quarter', criteria: 'Volume transaksi tertinggi pada Q4, minimum 400 lot (tidak termasuk Stocks).', reward: 15000000 },
    { position: 'SD', name: 'The Best NMI of the Quarter', criteria: 'Net Deposit tertinggi pada Q4, minimum $300.000 & volume 600 lot (tidak termasuk Stocks).', reward: 30000000 },
    { position: 'SD', name: 'The Best Trading Volume of the Quarter', criteria: 'Volume transaksi tertinggi pada Q4, minimum 1.000 lot (tidak termasuk Stocks).', reward: 20000000 },
    { position: 'MD', name: 'The Best NMI of the Quarter', criteria: 'Net Deposit tertinggi pada Q4, minimum $1.500.000 & volume 2.500 lot (tidak termasuk Stocks).', reward: 100000000 },
  ],
  total: 210000000,
};

export const GALA = {
  title: 'Quarterly Gala Dinner',
  desc: 'Sales dengan performa terbaik akan diundang untuk menghadiri jamuan makan malam eksklusif bersama tim manajemen.',
  when: 'Januari 2027',
  place: 'Masih dalam tahap peninjauan',
  quota: 'Maksimal 50 orang',
};

export const TERMS = {
  bulanan: [
    'Program ini berlaku untuk periode Oktober–Desember 2026. Perhitungan reward dilakukan pada awal setiap bulan, dan pembayaran akan diproses dalam waktu 10 hari kerja setelah validasi akhir selesai.',
    'Performa akan dihitung setiap bulan berdasarkan hasil aktual.',
    'Setiap Sales wajib memenuhi seluruh persyaratan kualifikasi untuk menerima reward khusus ini.',
    'Seluruh hasil akan melalui proses verifikasi internal. Aktivitas trading yang tidak wajar dapat dikecualikan dari perhitungan.',
    'Perusahaan memiliki wewenang penuh dan keputusan akhir dalam menentukan validitas performa serta kelayakan penerimaan reward.',
  ],
  quarterly: [
    'Program ini berlaku untuk periode Oktober–Desember 2026. Perhitungan reward dilakukan pada pertengahan Januari. Pemberian hadiah akan diproses dalam waktu gala dinner.',
    'Performa akan dihitung pada Q4 berdasarkan hasil aktual.',
    'Setiap Sales wajib memenuhi seluruh persyaratan kualifikasi untuk menerima reward khusus ini.',
    'Seluruh hasil akan melalui proses verifikasi internal. Aktivitas trading yang tidak wajar dapat dikecualikan dari perhitungan.',
    'Perusahaan memiliki wewenang penuh dan keputusan akhir dalam menentukan validitas performa serta kelayakan penerimaan reward.',
  ],
};

const defFor = (role) => PROGRAMS[role] || PROGRAMS.marketing;

/* Bulan berjalan menurut WIB. */
function currentPeriod() {
  const now = new Date();
  const wib = new Date(now.getTime() + 7 * 3600000);
  const y = wib.getUTCFullYear();
  const m = wib.getUTCMonth();
  const start = new Date(Date.UTC(y, m, 1) - 7 * 3600000);
  const end = new Date(Date.UTC(y, m + 1, 1) - 7 * 3600000);
  const key = `${y}-${String(m + 1).padStart(2, '0')}`;
  const label = start.toLocaleDateString('id-ID', { month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' });
  return { start, end, key, label };
}

/* NMI & lot untuk individu (RM) atau tim (BM/SD) pada bulan berjalan. */
async function periodStats(db, req, def) {
  const { start, end, key } = currentPeriod();
  const match = { date: { $gte: start, $lt: end } };
  if (def.scope === 'team') {
    if (req.tenantId) match.tenantId = req.tenantId;
  } else {
    match.tenantId = req.tenantId;
    match.marketingId = req.user._id;
  }
  const agg = await db.collection('nmi').aggregate([
    { $match: match },
    {
      $group: {
        _id: null,
        marginIn: { $sum: { $cond: [{ $eq: ['$type', 'in'] }, '$amount', 0] } },
        marginOut: { $sum: { $cond: [{ $eq: ['$type', 'out'] }, '$amount', 0] } },
        lots: { $sum: '$lots' },
      },
    },
  ]).toArray();
  const s = agg[0] || { marginIn: 0, marginOut: 0, lots: 0 };
  return {
    key,
    start,
    end,
    nmi: Math.round((s.marginIn - s.marginOut) * 100) / 100,
    marginIn: Math.round(s.marginIn * 100) / 100,
    marginOut: Math.round(s.marginOut * 100) / 100,
    lots: Math.round(s.lots * 10) / 10,
  };
}

const pct = (v, target) => (target > 0 ? Math.min(100, Math.max(0, Math.round((v / target) * 100))) : 100);

r.get('/programs', authRequired, (req, res) => {
  const def = defFor(req.user.role);
  res.json({
    program: PROGRAM,
    ...def,
    mdTiers: MD_TIERS,
    mdDesc: MD_DESC,
    bulanan: BULANAN,
    quarterly: QUARTERLY,
    gala: GALA,
    terms: TERMS,
  });
});

r.get('/progress', authRequired, async (req, res) => {
  const db = getDb();
  const def = defFor(req.user.role);
  const stats = await periodStats(db, req, def);

  const claims = await db.collection('rewards').find({
    tenantId: req.tenantId,
    marketingId: req.user._id,
    type: 'program',
    periodKey: stats.key,
  }).toArray();
  const claimedByProgram = new Map(claims.map((c) => [c.programId, c]));

  const items = def.items.map((p) => {
    const claim = claimedByProgram.get(p.id) || null;
    return {
      ...p,
      nmiProgress: pct(stats.nmi, p.minNmi),
      lotsProgress: pct(stats.lots, p.minLots),
      eligible: stats.nmi >= p.minNmi && stats.lots >= p.minLots,
      claim: claim ? { id: String(claim._id), status: claim.status } : null,
    };
  });

  const achievedTier = [...MD_TIERS].reverse().find((t) => stats.nmi >= t.nmi && stats.lots >= t.lots) || null;
  const nextTier = MD_TIERS.slice().reverse().find((t) => stats.nmi < t.nmi || stats.lots < t.lots) || null;

  res.json({
    program: PROGRAM,
    level: def.level,
    scope: def.scope,
    scopeLabel: def.scopeLabel,
    period: { key: stats.key, label: stats.start.toLocaleDateString('id-ID', { month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta' }) },
    stats: { nmi: stats.nmi, marginIn: stats.marginIn, marginOut: stats.marginOut, lots: stats.lots },
    items,
    mdTiers: MD_TIERS,
    achievedTier,
    nextTier,
  });
});

r.get('/', authRequired, async (req, res) => {
  const db = getDb();
  const match = {};
  if (req.tenantId) match.tenantId = req.tenantId;
  if (!['admin', 'master'].includes(req.user.role)) match.marketingId = req.user._id;
  const rows = await db.collection('rewards').find(match).sort({ createdAt: -1 }).toArray();
  const users = await db.collection('users').find(req.tenantId ? { tenantId: req.tenantId } : {}).toArray();
  const byId = new Map(users.map((u) => [String(u._id), u.name]));
  res.json(rows.map((x) => ({
    ...x,
    id: String(x._id),
    marketingId: String(x.marketingId),
    marketingName: byId.get(String(x.marketingId)) || x.claimantName || '-',
  })));
});

/* Ajukan claim program bulanan — syarat NMI & lot harus terpenuhi. */
r.post('/claim', authRequired, async (req, res) => {
  const db = getDb();
  const programId = String(req.body?.programId || '');
  const def = defFor(req.user.role);
  const item = def.items.find((p) => p.id === programId);
  if (!item) return res.status(400).json({ error: 'Program reward tidak valid' });

  const stats = await periodStats(db, req, def);
  if (stats.nmi < item.minNmi || stats.lots < item.minLots) {
    const need = [];
    if (stats.nmi < item.minNmi) need.push(`NMI ${item.minNmi.toLocaleString('en-US')}`);
    if (stats.lots < item.minLots) need.push(`${item.minLots} lot`);
    return res.status(400).json({ error: `Syarat belum terpenuhi: minimal ${need.join(' & ')}` });
  }

  const existing = await db.collection('rewards').findOne({
    tenantId: req.tenantId,
    marketingId: req.user._id,
    type: 'program',
    programId,
    periodKey: stats.key,
  });
  if (existing) return res.status(400).json({ error: 'Program ini sudah diajukan bulan ini' });

  const { insertedId } = await db.collection('rewards').insertOne({
    tenantId: req.tenantId,
    marketingId: req.user._id,
    claimantName: req.user.name,
    type: 'program',
    programId,
    periodKey: stats.key,
    title: `${item.title} · ${stats.key}`,
    cashValue: item.prizes[0],
    status: 'pending',
    requestedBy: req.user.role,
    createdAt: new Date(),
    claimedAt: null,
  });
  res.status(201).json({ id: String(insertedId) });
});

r.post('/:id/claim', authRequired, async (req, res) => {
  const db = getDb();
  const reward = await db.collection('rewards').findOne({ _id: oid(req.params.id), tenantId: req.tenantId });
  if (!reward) return res.status(404).json({ error: 'Reward tidak ditemukan' });
  if (!['admin', 'master'].includes(req.user.role) && String(reward.marketingId) !== String(req.user._id)) {
    return res.status(403).json({ error: 'Bukan reward Anda' });
  }
  if (reward.status === 'claimed') return res.status(400).json({ error: 'Reward sudah di-claim' });
  await db.collection('rewards').updateOne(
    { _id: oid(req.params.id), tenantId: req.tenantId },
    { $set: { status: 'claimed', claimedAt: new Date() } },
  );
  res.json({ ok: true });
});

r.delete('/:id', authRequired, adminOnly, async (req, res) => {
  const db = getDb();
  await db.collection('rewards').deleteOne({ _id: oid(req.params.id), tenantId: req.tenantId });
  res.json({ ok: true });
});

export default r;
