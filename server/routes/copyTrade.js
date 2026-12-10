import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { getDb } from '../db.js';
import { authRequired } from '../auth.js';
import { traderRequired } from './traders.js';

const r = Router();
const oid = (v) => new ObjectId(String(v));

/* Fase 1: pembayaran manual, eksekusi otomatis menyusul. */
export const PLATFORM = {
  commissionPct: 20,
  feeBounds: {
    monthly: 2000000,
    profitSharePct: 40,
    perLot: 100000,
    minCapital: 1000,
    maxFollowers: 1000,
  },
  bank: {
    name: 'PT Sosial Grow Media Connection',
    bank: 'BCA',
    account: '000-000-0000',
    note: 'Konfirmasi transfer akan diverifikasi admin maksimal 1x24 jam.',
  },
};

const FEE_MODELS = ['monthly', 'profit_share', 'per_lot', 'hybrid'];

function slugify(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50);
}

async function uniqueSlug(db, base) {
  let slug = base || 'master';
  let i = 1;
  while (await db.collection('copy_masters').findOne({ slug }, { projection: { _id: 1 } })) {
    i += 1;
    slug = `${base}-${i}`;
  }
  return slug;
}

function cleanFee(input = {}) {
  const model = FEE_MODELS.includes(input.model) ? input.model : 'monthly';
  const monthly = Math.max(0, Math.min(PLATFORM.feeBounds.monthly, Number(input.monthly) || 0));
  const profitSharePct = Math.max(0, Math.min(PLATFORM.feeBounds.profitSharePct, Number(input.profitSharePct) || 0));
  const perLot = Math.max(0, Math.min(PLATFORM.feeBounds.perLot, Number(input.perLot) || 0));
  const minCapital = Math.max(0, Number(input.minCapital) || 0);
  const maxFollowers = Math.max(1, Math.min(PLATFORM.feeBounds.maxFollowers, Number(input.maxFollowers) || 100));
  const trialDays = Math.max(0, Math.min(90, Number(input.trialDays) || 0));
  return { model, monthly, profitSharePct, perLot, minCapital, maxFollowers, trialDays };
}

function cleanRisk(input = {}) {
  return {
    maxDrawdownPct: Math.max(0, Math.min(100, Number(input.maxDrawdownPct) || 30)),
    stopOnDrawdown: input.stopOnDrawdown !== false,
    symbols: Array.isArray(input.symbols) ? input.symbols.map((s) => String(s).slice(0, 15)).slice(0, 30) : [],
    maxLotPerTrade: Math.max(0, Number(input.maxLotPerTrade) || 0),
  };
}

function publicMaster(m) {
  return {
    id: String(m._id),
    name: m.name,
    slug: m.slug,
    description: m.description || '',
    status: m.status,
    account: m.account ? {
      provider: m.account.provider || 'manual',
      broker: m.account.broker || '',
      server: m.account.server || '',
      currency: m.account.currency || 'USD',
      demo: Boolean(m.account.demo),
      balance: Number(m.account.balance) || 0,
      equity: Number(m.account.equity) || 0,
      verifiedAt: m.account.verifiedAt || null,
    } : null,
    fee: m.fee,
    risk: m.risk,
    stats: m.stats || { followers: 0, aum: 0, roi30d: 0, roi90d: 0, winRate: 0, maxDD: 0, trades: 0, updatedAt: null },
    createdAt: m.createdAt,
  };
}

async function masterStats(db, masterId) {
  const since = new Date(Date.now() - 30 * 86400000);
  const rows = await db.collection('copy_trades').find({ masterId, openedAt: { $gte: since } }).toArray();
  const closed = rows.filter((t) => t.status === 'closed');
  const wins = closed.filter((t) => Number(t.profit) > 0).length;
  const profit = closed.reduce((a, t) => a + (Number(t.profit) || 0), 0);
  const followers = await db.collection('copy_accounts').countDocuments({ masterId, status: 'active' });
  return {
    followers,
    aum: 0,
    roi30d: Math.round(profit * 100) / 100,
    roi90d: 0,
    winRate: closed.length ? Math.round((wins / closed.length) * 100) : 0,
    maxDD: 0,
    trades: closed.length,
    updatedAt: new Date(),
  };
}

/* ================= Publik ================= */

r.get('/masters', async (req, res) => {
  const db = getDb();
  const sort = String(req.query.sort || 'roi');
  const sortBy = sort === 'followers' ? { 'stats.followers': -1 }
    : sort === 'fee' ? { 'fee.monthly': 1 }
      : { 'stats.roi30d': -1 };
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 24));
  const rows = await db.collection('copy_masters')
    .find({ status: 'active' })
    .sort(sortBy)
    .limit(limit)
    .toArray();
  res.json({ masters: rows.map(publicMaster), platform: PLATFORM, total: rows.length });
});

r.get('/masters/:slug', async (req, res) => {
  const db = getDb();
  const m = await db.collection('copy_masters').findOne({ slug: String(req.params.slug) });
  if (!m || m.status !== 'active') return res.status(404).json({ error: 'Master tidak ditemukan' });
  const equity = await db.collection('copy_equity').find({ masterId: m._id }).sort({ at: -1 }).limit(120).toArray();
  res.json({
    master: publicMaster(m),
    equity: equity.reverse().map((e) => ({ at: e.at, equity: e.equity })),
    platform: PLATFORM,
  });
});

/* ================= Trader (master) ================= */

r.post('/masters', traderRequired, async (req, res) => {
  const db = getDb();
  const name = String(req.body?.name || '').trim();
  const description = String(req.body?.description || '').trim().slice(0, 600);
  if (name.length < 3) return res.status(400).json({ error: 'Nama strategi minimal 3 karakter' });

  const existing = await db.collection('copy_masters').findOne({ traderId: req.trader._id, status: { $ne: 'rejected' } });
  if (existing) return res.status(409).json({ error: 'Anda sudah punya strategi terdaftar' });

  const slug = await uniqueSlug(db, slugify(name));
  const doc = {
    traderId: req.trader._id,
    name: name.slice(0, 80),
    slug,
    description,
    status: 'draft',
    visibility: 'public',
    account: null,
    bridge: null,
    fee: cleanFee(req.body?.fee),
    risk: cleanRisk(req.body?.risk),
    stats: { followers: 0, aum: 0, roi30d: 0, roi90d: 0, winRate: 0, maxDD: 0, trades: 0, updatedAt: null },
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  const { insertedId } = await db.collection('copy_masters').insertOne(doc);
  res.status(201).json({ id: String(insertedId), slug, master: publicMaster({ ...doc, _id: insertedId }) });
});

r.patch('/masters/:id', traderRequired, async (req, res) => {
  const db = getDb();
  const m = await db.collection('copy_masters').findOne({ _id: oid(req.params.id), traderId: req.trader._id });
  if (!m) return res.status(404).json({ error: 'Strategi tidak ditemukan' });
  if (m.status === 'active' || m.status === 'pending') {
    return res.status(400).json({ error: 'Strategi yang sudah diajukan tidak bisa diubah. Pause terlebih dahulu.' });
  }
  const patch = { updatedAt: new Date() };
  if (req.body?.name) patch.name = String(req.body.name).trim().slice(0, 80);
  if (req.body?.description !== undefined) patch.description = String(req.body.description).trim().slice(0, 600);
  if (req.body?.fee) patch.fee = cleanFee(req.body.fee);
  if (req.body?.risk) patch.risk = cleanRisk(req.body.risk);
  await db.collection('copy_masters').updateOne({ _id: m._id }, { $set: patch });
  res.json({ ok: true });
});

r.post('/masters/:id/account', traderRequired, async (req, res) => {
  const db = getDb();
  const m = await db.collection('copy_masters').findOne({ _id: oid(req.params.id), traderId: req.trader._id });
  if (!m) return res.status(404).json({ error: 'Strategi tidak ditemukan' });
  const login = String(req.body?.login || '').trim();
  const server = String(req.body?.server || '').trim();
  const broker = String(req.body?.broker || '').trim();
  if (!login || !server) return res.status(400).json({ error: 'Login dan server MT5 wajib diisi' });
  if (req.body?.demo === true) return res.status(400).json({ error: 'Hanya akun real yang dapat didaftarkan' });

  await db.collection('copy_masters').updateOne({ _id: m._id }, {
    $set: {
      account: {
        provider: 'manual',
        login: login.slice(0, 40),
        server: server.slice(0, 60),
        broker: broker.slice(0, 60),
        currency: String(req.body?.currency || 'USD').slice(0, 8),
        demo: false,
        balance: Number(req.body?.balance) || 0,
        equity: Number(req.body?.equity) || 0,
        verifiedAt: null,
      },
      status: 'draft',
      updatedAt: new Date(),
    },
  });
  res.json({ ok: true });
});

r.post('/masters/:id/publish', traderRequired, async (req, res) => {
  const db = getDb();
  const m = await db.collection('copy_masters').findOne({ _id: oid(req.params.id), traderId: req.trader._id });
  if (!m) return res.status(404).json({ error: 'Strategi tidak ditemukan' });
  if (!m.account) return res.status(400).json({ error: 'Hubungkan akun real terlebih dahulu' });
  await db.collection('copy_masters').updateOne({ _id: m._id }, { $set: { status: 'pending', updatedAt: new Date() } });
  res.json({ ok: true });
});

r.post('/masters/:id/pause', traderRequired, async (req, res) => {
  const db = getDb();
  const m = await db.collection('copy_masters').findOne({ _id: oid(req.params.id), traderId: req.trader._id });
  if (!m) return res.status(404).json({ error: 'Strategi tidak ditemukan' });
  await db.collection('copy_masters').updateOne({ _id: m._id }, { $set: { status: 'paused', updatedAt: new Date() } });
  res.json({ ok: true });
});

r.get('/mine/master', traderRequired, async (req, res) => {
  const db = getDb();
  const m = await db.collection('copy_masters').findOne({ traderId: req.trader._id, status: { $ne: 'rejected' } });
  if (!m) return res.json({ master: null, platform: PLATFORM });
  const followers = await db.collection('copy_accounts').find({ masterId: m._id }).sort({ createdAt: -1 }).limit(50).toArray();
  res.json({
    master: publicMaster(m),
    followers: followers.map((f) => ({
      id: String(f._id),
      mode: f.mode,
      status: f.status,
      createdAt: f.createdAt,
    })),
    platform: PLATFORM,
  });
});

/* ================= Trader (follower) ================= */

r.post('/masters/:id/follow', traderRequired, async (req, res) => {
  const db = getDb();
  const m = await db.collection('copy_masters').findOne({ _id: oid(req.params.id), status: 'active' });
  if (!m) return res.status(404).json({ error: 'Master tidak aktif' });
  if (String(m.traderId) === String(req.trader._id)) return res.status(400).json({ error: 'Tidak bisa mengikuti strategi sendiri' });

  const existing = await db.collection('copy_accounts').findOne({ masterId: m._id, followerTraderId: req.trader._id });
  if (existing) return res.status(409).json({ error: 'Anda sudah mengikuti master ini' });

  const mode = ['ratio', 'fixed_lot', 'equity_ratio'].includes(req.body?.mode) ? req.body.mode : 'ratio';
  const ratio = Math.max(0.01, Math.min(10, Number(req.body?.ratio) || 1));
  const fixedLot = Math.max(0, Math.min(100, Number(req.body?.fixedLot) || 0));
  const maxLot = Math.max(0, Math.min(100, Number(req.body?.maxLot) || 0));

  const amount = m.fee.model === 'per_lot' ? 0 : Number(m.fee.monthly) || 0;
  const now = new Date();
  const period = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const { insertedId: followId } = await db.collection('copy_accounts').insertOne({
    masterId: m._id,
    followerTraderId: req.trader._id,
    mode,
    ratio,
    fixedLot,
    maxLot,
    status: amount > 0 ? 'pending_payment' : 'active',
    billing: { model: m.fee.model, amount, nextChargeAt: null, lastPaidAt: null, invoiceId: null },
    risk: { maxDailyLoss: 0, maxLot, stopOutPct: 0 },
    provider: null,
    createdAt: now,
    activatedAt: amount > 0 ? null : now,
  });

  let invoice = null;
  if (amount > 0) {
    const inv = {
      masterId: m._id,
      followerTraderId: req.trader._id,
      copyAccountId: followId,
      number: `INV-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`,
      period,
      kind: 'subscription',
      amount,
      platformFee: Math.round(amount * PLATFORM.commissionPct / 100),
      masterShare: amount - Math.round(amount * PLATFORM.commissionPct / 100),
      status: 'pending',
      provider: 'manual',
      reference: null,
      paidAt: null,
      createdAt: now,
    };
    const out = await db.collection('copy_invoices').insertOne(inv);
    invoice = { id: String(out.insertedId), ...inv };
    await db.collection('copy_accounts').updateOne({ _id: followId }, { $set: { 'billing.invoiceId': String(out.insertedId) } });
  }

  res.status(201).json({
    followId: String(followId),
    status: amount > 0 ? 'pending_payment' : 'active',
    invoice,
    bank: PLATFORM.bank,
  });
});

r.get('/mine/follows', traderRequired, async (req, res) => {
  const db = getDb();
  const rows = await db.collection('copy_accounts').find({ followerTraderId: req.trader._id }).sort({ createdAt: -1 }).toArray();
  const masters = await db.collection('copy_masters').find({ _id: { $in: rows.map((x) => x.masterId) } }).toArray();
  const byId = new Map(masters.map((m) => [String(m._id), m]));
  const invoices = await db.collection('copy_invoices').find({ followerTraderId: req.trader._id, status: { $in: ['pending', 'waiting_confirmation'] } }).toArray();
  const invByAccount = new Map(invoices.map((i) => [String(i.copyAccountId), i]));
  res.json(rows.map((f) => {
    const m = byId.get(String(f.masterId));
    const inv = invByAccount.get(String(f._id));
    return {
      id: String(f._id),
      master: m ? { id: String(m._id), name: m.name, slug: m.slug, fee: m.fee, stats: m.stats } : null,
      mode: f.mode,
      ratio: f.ratio,
      fixedLot: f.fixedLot,
      maxLot: f.maxLot,
      status: f.status,
      createdAt: f.createdAt,
      invoice: inv ? { id: String(inv._id), number: inv.number, amount: inv.amount, status: inv.status } : null,
    };
  }));
});

r.patch('/follows/:id', traderRequired, async (req, res) => {
  const db = getDb();
  const f = await db.collection('copy_accounts').findOne({ _id: oid(req.params.id), followerTraderId: req.trader._id });
  if (!f) return res.status(404).json({ error: 'Langganan tidak ditemukan' });
  const patch = {};
  if (['ratio', 'fixed_lot', 'equity_ratio'].includes(req.body?.mode)) patch.mode = req.body.mode;
  if (req.body?.ratio !== undefined) patch.ratio = Math.max(0.01, Math.min(10, Number(req.body.ratio) || 1));
  if (req.body?.fixedLot !== undefined) patch.fixedLot = Math.max(0, Math.min(100, Number(req.body.fixedLot) || 0));
  if (req.body?.maxLot !== undefined) patch.maxLot = Math.max(0, Math.min(100, Number(req.body.maxLot) || 0));
  if (req.body?.status === 'paused' && f.status === 'active') patch.status = 'paused';
  if (req.body?.status === 'active' && f.status === 'paused') patch.status = 'active';
  await db.collection('copy_accounts').updateOne({ _id: f._id }, { $set: patch });
  res.json({ ok: true });
});

r.delete('/follows/:id', traderRequired, async (req, res) => {
  const db = getDb();
  await db.collection('copy_accounts').updateOne(
    { _id: oid(req.params.id), followerTraderId: req.trader._id },
    { $set: { status: 'cancelled', cancelledAt: new Date() } },
  );
  res.json({ ok: true });
});

r.post('/follows/:id/pay', traderRequired, async (req, res) => {
  const db = getDb();
  const f = await db.collection('copy_accounts').findOne({ _id: oid(req.params.id), followerTraderId: req.trader._id });
  if (!f) return res.status(404).json({ error: 'Langganan tidak ditemukan' });
  const invoice = await db.collection('copy_invoices').findOne({ copyAccountId: f._id, status: 'pending' });
  if (!invoice) return res.status(400).json({ error: 'Tidak ada invoice yang perlu dibayar' });
  await db.collection('copy_invoices').updateOne({ _id: invoice._id }, {
    $set: { status: 'waiting_confirmation', reference: String(req.body?.note || '').slice(0, 200), paidAt: new Date() },
  });
  res.json({ ok: true, message: 'Konfirmasi pembayaran dikirim. Menunggu verifikasi admin.' });
});

/* ================= Admin ================= */

function adminOnlyAny(req, res, next) {
  if (!['admin', 'master'].includes(req.user?.role)) return res.status(403).json({ error: 'Akses khusus admin' });
  next();
}

r.get('/admin/masters', authRequired, adminOnlyAny, async (req, res) => {
  const db = getDb();
  const status = String(req.query.status || '');
  const match = status ? { status } : {};
  const rows = await db.collection('copy_masters').find(match).sort({ createdAt: -1 }).limit(100).toArray();
  const traders = await db.collection('traders').find({ _id: { $in: rows.map((m) => m.traderId) } }).toArray();
  const byId = new Map(traders.map((t) => [String(t._id), t]));
  res.json(rows.map((m) => ({
    ...publicMaster(m),
    trader: byId.get(String(m.traderId)) ? {
      id: String(m.traderId),
      name: byId.get(String(m.traderId)).name,
      email: byId.get(String(m.traderId)).email,
    } : null,
    accountLogin: m.account?.login || null,
    rejectionReason: m.rejectionReason || null,
  })));
});

r.post('/admin/masters/:id/approve', authRequired, adminOnlyAny, async (req, res) => {
  const db = getDb();
  const m = await db.collection('copy_masters').findOne({ _id: oid(req.params.id) });
  if (!m) return res.status(404).json({ error: 'Master tidak ditemukan' });
  await db.collection('copy_masters').updateOne({ _id: m._id }, {
    $set: { status: 'active', 'account.verifiedAt': new Date(), updatedAt: new Date(), rejectionReason: null },
  });
  res.json({ ok: true });
});

r.post('/admin/masters/:id/reject', authRequired, adminOnlyAny, async (req, res) => {
  const db = getDb();
  const m = await db.collection('copy_masters').findOne({ _id: oid(req.params.id) });
  if (!m) return res.status(404).json({ error: 'Master tidak ditemukan' });
  await db.collection('copy_masters').updateOne({ _id: m._id }, {
    $set: { status: 'rejected', rejectionReason: String(req.body?.reason || '').slice(0, 300), updatedAt: new Date() },
  });
  res.json({ ok: true });
});

r.get('/admin/invoices', authRequired, adminOnlyAny, async (req, res) => {
  const db = getDb();
  const status = String(req.query.status || '');
  const match = status ? { status } : {};
  const rows = await db.collection('copy_invoices').find(match).sort({ createdAt: -1 }).limit(200).toArray();
  const masters = await db.collection('copy_masters').find({ _id: { $in: rows.map((i) => i.masterId) } }).toArray();
  const followers = await db.collection('traders').find({ _id: { $in: rows.map((i) => i.followerTraderId) } }).toArray();
  const mById = new Map(masters.map((m) => [String(m._id), m]));
  const fById = new Map(followers.map((t) => [String(t._id), t]));
  res.json(rows.map((i) => ({
    id: String(i._id),
    number: i.number,
    period: i.period,
    kind: i.kind,
    amount: i.amount,
    platformFee: i.platformFee,
    masterShare: i.masterShare,
    status: i.status,
    reference: i.reference || '',
    createdAt: i.createdAt,
    master: mById.get(String(i.masterId))?.name || '-',
    follower: fById.get(String(i.followerTraderId))?.name || '-',
    followerEmail: fById.get(String(i.followerTraderId))?.email || '-',
  })));
});

r.post('/admin/invoices/:id/confirm', authRequired, adminOnlyAny, async (req, res) => {
  const db = getDb();
  const inv = await db.collection('copy_invoices').findOne({ _id: oid(req.params.id) });
  if (!inv) return res.status(404).json({ error: 'Invoice tidak ditemukan' });
  await db.collection('copy_invoices').updateOne({ _id: inv._id }, { $set: { status: 'paid', confirmedAt: new Date() } });
  if (inv.copyAccountId) {
    await db.collection('copy_accounts').updateOne({ _id: inv.copyAccountId }, {
      $set: { status: 'active', activatedAt: new Date(), 'billing.lastPaidAt': new Date() },
    });
  }
  res.json({ ok: true });
});

r.post('/admin/invoices/:id/reject', authRequired, adminOnlyAny, async (req, res) => {
  const db = getDb();
  await db.collection('copy_invoices').updateOne({ _id: oid(req.params.id) }, {
    $set: { status: 'rejected', note: String(req.body?.reason || '').slice(0, 200) },
  });
  res.json({ ok: true });
});

export default r;
