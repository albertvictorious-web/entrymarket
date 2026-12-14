import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { getDb } from '../db.js';
import { authRequired, adminOnly } from '../auth.js';

const r = Router();
const oid = (v) => new ObjectId(String(v));

export const CASH_TIERS = [
  { closing: 10000, cash: 500000 },
  { closing: 20000, cash: 1000000 },
  { closing: 30000, cash: 1500000 },
  { closing: 40000, cash: 2000000 },
  { closing: 50000, cash: 2500000 },
  { closing: 60000, cash: 3000000 },
  { closing: 70000, cash: 3500000 },
  { closing: 80000, cash: 4000000 },
  { closing: 90000, cash: 4500000 },
  { closing: 100000, cash: 5000000 },
];

export const TRAVEL_PROGRAMS = [
  {
    id: 'bali',
    title: 'Reward Traveling Bali',
    destination: 'Bali, Indonesia',
    targetNmi: 25000,
    targetLots: 250,
    periodDays: 30,
    cover: 'bali',
    benefits: [
      'Tiket pesawat pulang-pergi',
      'Akomodasi hotel / vila selama perjalanan',
      'Uang saku Rp 1.000.000',
    ],
  },
  {
    id: 'three-countries',
    title: 'Reward Traveling 3 Negara',
    destination: 'Malaysia · Singapore · Thailand',
    targetNmi: 60000,
    targetLots: 600,
    periodDays: 30,
    cover: 'three',
    benefits: [
      'Tiket pesawat pulang-pergi',
      'Uang saku Rp 6.000.000',
    ],
  },
];

/* Konfigurasi program per tenant (bisa diubah admin). */
async function getPrograms(db, tenantId) {
  const doc = await db.collection('reward_programs').findOne({ tenantId });
  const cashTiers = doc ? (doc.cashTiers || []) : CASH_TIERS;
  const travel = doc ? (doc.travel || []) : TRAVEL_PROGRAMS;
  return {
    cashTiers: [...cashTiers].sort((a, b) => a.closing - b.closing),
    travel,
  };
}

async function savePrograms(db, tenantId, patch) {
  await db.collection('reward_programs').updateOne(
    { tenantId },
    { $set: { ...patch, updatedAt: new Date() } },
    { upsert: true },
  );
}

r.get('/programs', authRequired, async (req, res) => {
  const db = getDb();
  res.json(await getPrograms(db, req.tenantId));
});

r.get('/', authRequired, async (req, res) => {
  const db = getDb();
  const match = { tenantId: req.tenantId };
  if (req.user.role !== 'admin') match.marketingId = req.user._id;
  const rows = await db.collection('rewards').find(match).sort({ createdAt: -1 }).toArray();
  const users = await db.collection('users').find({ tenantId: req.tenantId, role: 'marketing' }).toArray();
  const byId = new Map(users.map((u) => [String(u._id), u.name]));
  res.json(rows.map((x) => ({
    ...x,
    id: String(x._id),
    marketingId: String(x.marketingId),
    marketingName: byId.get(String(x.marketingId)) || '-',
  })));
});

r.get('/progress', authRequired, async (req, res) => {
  const db = getDb();
  const marketingId = req.user.role === 'admin' && req.query.marketingId
    ? oid(req.query.marketingId)
    : req.user._id;
  const since = new Date(Date.now() - 30 * 86400000);
  const agg = await db.collection('nmi').aggregate([
    { $match: { tenantId: req.tenantId, marketingId, date: { $gte: since } } },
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
  const nmi = s.marginIn - s.marginOut;
  const lots = Math.round(s.lots * 10) / 10;

  /* Closing = total margin in pada periode berjalan. */
  const { cashTiers: tiers, travel } = await getPrograms(db, req.tenantId);
  const closing = Math.round(s.marginIn);
  const maxTier = tiers.length ? tiers[tiers.length - 1].closing : 0;
  const nextTier = tiers.find((t) => closing < t.closing) || null;
  const cashTiers = tiers.map((t) => ({
    ...t,
    progress: t.closing > 0 ? Math.min(100, Math.round((closing / t.closing) * 100)) : 0,
    achieved: closing >= t.closing,
  }));

  res.json({
    nmi,
    lots,
    closing,
    closingProgress: maxTier ? Math.min(100, Math.round((closing / maxTier) * 100)) : 0,
    nextTier,
    cashTiers,
    travel: travel.map((p) => ({
      ...p,
      nmiProgress: p.targetNmi > 0 ? Math.min(100, Math.round((nmi / p.targetNmi) * 100)) : 0,
      lotsProgress: p.targetLots > 0 ? Math.min(100, Math.round((lots / p.targetLots) * 100)) : 0,
      achieved: nmi >= p.targetNmi && lots >= p.targetLots,
    })),
  });
});

r.post('/', authRequired, adminOnly, async (req, res) => {
  const db = getDb();
  const { marketingId, type, title, closingAmount, cashValue } = req.body || {};
  if (!marketingId || !title) return res.status(400).json({ error: 'Marketing dan judul wajib' });
  const ownerId = oid(marketingId);
  if (!await db.collection('users').findOne({ _id: ownerId, tenantId: req.tenantId, role: 'marketing' })) {
    return res.status(400).json({ error: 'Marketing tujuan tidak valid' });
  }
  const doc = {
    tenantId: req.tenantId,
    marketingId: ownerId,
    type: type || 'cash',
    title,
    closingAmount: Number(closingAmount) || 0,
    cashValue: Number(cashValue) || 0,
    status: 'available',
    createdAt: new Date(),
    claimedAt: null,
  };
  const { insertedId } = await db.collection('rewards').insertOne(doc);
  res.status(201).json({ id: String(insertedId) });
});

/* Marketing mengajukan claim tier yang sudah tercapai; admin memverifikasi. */
r.post('/request', authRequired, async (req, res) => {
  const db = getDb();
  const closing = Number(req.body?.closingAmount);
  const { cashTiers } = await getPrograms(db, req.tenantId);
  const tier = cashTiers.find((t) => t.closing === closing);
  if (!tier) return res.status(400).json({ error: 'Tier reward tidak valid' });

  const since = new Date(Date.now() - 30 * 86400000);
  const agg = await db.collection('nmi').aggregate([
    { $match: { tenantId: req.tenantId, marketingId: req.user._id, date: { $gte: since } } },
    { $group: { _id: null, marginIn: { $sum: { $cond: [{ $eq: ['$type', 'in'] }, '$amount', 0] } } } },
  ]).toArray();
  const closingNow = Math.round(agg[0]?.marginIn || 0);
  if (closingNow < tier.closing) {
    return res.status(400).json({ error: `Closing Anda ${closingNow.toLocaleString('en-US')} belum mencapai ${closing.toLocaleString('en-US')}` });
  }

  const existing = await db.collection('rewards').findOne({
    tenantId: req.tenantId, marketingId: req.user._id, type: 'cash', closingAmount: tier.closing,
  });
  if (existing) return res.status(400).json({ error: 'Reward tier ini sudah diajukan' });

  const { insertedId } = await db.collection('rewards').insertOne({
    tenantId: req.tenantId,
    marketingId: req.user._id,
    type: 'cash',
    title: `Reward Cash Closing $${tier.closing.toLocaleString('en-US')}`,
    closingAmount: tier.closing,
    cashValue: tier.cash,
    status: 'available',
    requestedBy: 'marketing',
    createdAt: new Date(),
    claimedAt: null,
  });
  res.status(201).json({ id: String(insertedId) });
});

/* ================= Admin: kelola program ================= */

r.post('/admin/tiers', authRequired, adminOnly, async (req, res) => {
  const db = getDb();
  const closing = Number(req.body?.closing);
  const cash = Number(req.body?.cash);
  if (!(closing > 0) || !(cash > 0)) return res.status(400).json({ error: 'Closing dan cash wajib lebih dari 0' });
  const { cashTiers, travel } = await getPrograms(db, req.tenantId);
  if (cashTiers.some((t) => t.closing === closing)) return res.status(409).json({ error: 'Tier closing ini sudah ada' });
  const next = [...cashTiers, { closing, cash }].sort((a, b) => a.closing - b.closing);
  await savePrograms(db, req.tenantId, { cashTiers: next, travel });
  res.status(201).json({ ok: true, cashTiers: next });
});

r.delete('/admin/tiers/:closing', authRequired, adminOnly, async (req, res) => {
  const db = getDb();
  const closing = Number(req.params.closing);
  const { cashTiers, travel } = await getPrograms(db, req.tenantId);
  const next = cashTiers.filter((t) => t.closing !== closing);
  await savePrograms(db, req.tenantId, { cashTiers: next, travel });
  res.json({ ok: true, cashTiers: next });
});

r.post('/admin/travel', authRequired, adminOnly, async (req, res) => {
  const db = getDb();
  const b = req.body || {};
  const title = String(b.title || '').trim();
  const destination = String(b.destination || '').trim();
  const targetNmi = Number(b.targetNmi);
  const targetLots = Number(b.targetLots);
  if (!title || !destination) return res.status(400).json({ error: 'Judul dan destinasi wajib' });
  if (!(targetNmi > 0) || !(targetLots > 0)) return res.status(400).json({ error: 'Target NMI dan lot wajib lebih dari 0' });
  const benefits = Array.isArray(b.benefits)
    ? b.benefits.map((x) => String(x).trim()).filter(Boolean).slice(0, 10)
    : String(b.benefits || '').split(',').map((x) => x.trim()).filter(Boolean).slice(0, 10);
  const { cashTiers, travel } = await getPrograms(db, req.tenantId);
  const doc = {
    id: `trip-${Date.now().toString(36)}`,
    title: title.slice(0, 120),
    destination: destination.slice(0, 120),
    targetNmi,
    targetLots,
    periodDays: Math.max(1, Math.min(365, Number(b.periodDays) || 30)),
    cover: b.cover === 'three' ? 'three' : 'bali',
    benefits,
  };
  const next = [...travel, doc];
  await savePrograms(db, req.tenantId, { cashTiers, travel: next });
  res.status(201).json({ ok: true, travel: next });
});

r.delete('/admin/travel/:id', authRequired, adminOnly, async (req, res) => {
  const db = getDb();
  const { cashTiers, travel } = await getPrograms(db, req.tenantId);
  const next = travel.filter((t) => t.id !== req.params.id);
  await savePrograms(db, req.tenantId, { cashTiers, travel: next });
  res.json({ ok: true, travel: next });
});

r.post('/:id/claim', authRequired, async (req, res) => {
  const db = getDb();
  const reward = await db.collection('rewards').findOne({ _id: oid(req.params.id), tenantId: req.tenantId });
  if (!reward) return res.status(404).json({ error: 'Reward tidak ditemukan' });
  if (req.user.role !== 'admin' && String(reward.marketingId) !== String(req.user._id)) {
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
