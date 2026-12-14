import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { getDb } from '../db.js';
import { authRequired, masterOnly } from '../auth.js';

const r = Router();
const oid = (v) => new ObjectId(String(v));

function effectiveStatus(t) {
  const s = t.subscription || {};
  if (s.status === 'active' && s.expiresAt && new Date(s.expiresAt) <= new Date()) return 'expired';
  return s.status || 'none';
}

function row(t) {
  const s = t.subscription || {};
  return {
    id: String(t._id),
    name: t.name,
    email: t.email,
    country: t.country || '',
    joinedAt: t.joinedAt,
    source: t.source || '-',
    status: effectiveStatus(t),
    plan: s.plan || null,
    requestedAt: s.requestedAt || null,
    startedAt: s.startedAt || null,
    expiresAt: s.expiresAt || null,
    approvedAt: s.approvedAt || null,
    note: s.note || '',
  };
}

r.get('/', authRequired, masterOnly, async (req, res) => {
  const db = getDb();
  const status = String(req.query.status || 'all');
  const rows = (await db.collection('traders').find({}).sort({ 'subscription.requestedAt': -1, joinedAt: -1 }).limit(500).toArray()).map(row);
  const order = { pending: 0, expired: 1, active: 2, none: 3, rejected: 4 };
  rows.sort((a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9));
  const list = status === 'all' ? rows : rows.filter((x) => x.status === status);
  res.json({
    traders: list,
    counts: {
      all: rows.length,
      pending: rows.filter((x) => x.status === 'pending').length,
      active: rows.filter((x) => x.status === 'active').length,
      expired: rows.filter((x) => x.status === 'expired').length,
      none: rows.filter((x) => x.status === 'none').length,
      rejected: rows.filter((x) => x.status === 'rejected').length,
    },
  });
});

r.post('/:id/approve', authRequired, masterOnly, async (req, res) => {
  const db = getDb();
  const t = await db.collection('traders').findOne({ _id: oid(req.params.id) });
  if (!t) return res.status(404).json({ error: 'Trader tidak ditemukan' });
  const days = Math.max(1, Math.min(365, Number(req.body?.days) || 30));
  const now = new Date();
  const base = t.subscription?.expiresAt && new Date(t.subscription.expiresAt) > now
    ? new Date(t.subscription.expiresAt)
    : now;
  const expiresAt = new Date(base.getTime() + days * 86400000);
  await db.collection('traders').updateOne({ _id: t._id }, {
    $set: {
      'subscription.status': 'active',
      'subscription.plan': 'monthly',
      'subscription.startedAt': t.subscription?.startedAt || now,
      'subscription.expiresAt': expiresAt,
      'subscription.approvedAt': now,
      'subscription.approvedBy': req.user.email,
      'subscription.note': '',
      updatedAt: now,
    },
  });
  res.json({ ok: true, status: 'active', expiresAt });
});

r.post('/:id/reject', authRequired, masterOnly, async (req, res) => {
  const db = getDb();
  await db.collection('traders').updateOne({ _id: oid(req.params.id) }, {
    $set: {
      'subscription.status': 'rejected',
      'subscription.note': String(req.body?.reason || '').slice(0, 300),
      updatedAt: new Date(),
    },
  });
  res.json({ ok: true, status: 'rejected' });
});

r.post('/:id/extend', authRequired, masterOnly, async (req, res) => {
  const db = getDb();
  const t = await db.collection('traders').findOne({ _id: oid(req.params.id) });
  if (!t) return res.status(404).json({ error: 'Trader tidak ditemukan' });
  const days = Math.max(1, Math.min(365, Number(req.body?.days) || 30));
  const now = new Date();
  const base = t.subscription?.expiresAt && new Date(t.subscription.expiresAt) > now
    ? new Date(t.subscription.expiresAt)
    : now;
  const expiresAt = new Date(base.getTime() + days * 86400000);
  await db.collection('traders').updateOne({ _id: t._id }, {
    $set: {
      'subscription.status': 'active',
      'subscription.plan': 'monthly',
      'subscription.startedAt': t.subscription?.startedAt || now,
      'subscription.expiresAt': expiresAt,
      'subscription.approvedAt': now,
      'subscription.approvedBy': req.user.email,
      updatedAt: now,
    },
  });
  res.json({ ok: true, status: 'active', expiresAt });
});

export default r;
