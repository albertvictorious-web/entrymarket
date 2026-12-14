import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { getDb } from '../db.js';
import { hashPassword, verifyPassword, publicUser } from '../auth.js';

const r = Router();
const SECRET = process.env.JWT_SECRET || 'dev-secret';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function signTrader(user) {
  return jwt.sign({ id: String(user._id), scope: 'trader' }, SECRET, { expiresIn: '30d' });
}

function subStatus(u) {
  const s = u?.subscription;
  if (!s) return 'none';
  if (s.status === 'active' && s.expiresAt && new Date(s.expiresAt) <= new Date()) return 'expired';
  return s.status || 'none';
}

function traderUser(u) {
  if (!u) return null;
  const s = u.subscription || {};
  return {
    id: String(u._id),
    name: u.name,
    email: u.email,
    role: 'trader',
    country: u.country || '',
    experience: u.experience || '',
    joinedAt: u.joinedAt,
    subscription: {
      status: subStatus(u),
      plan: s.plan || null,
      startedAt: s.startedAt || null,
      expiresAt: s.expiresAt || null,
      requestedAt: s.requestedAt || null,
    },
  };
}

/* Akses Entry AI hanya untuk langganan aktif yang disetujui admin. */
export function aiSubscriberRequired(req, res, next) {
  const status = subStatus(req.trader);
  if (status !== 'active') {
    return res.status(403).json({
      error: status === 'pending'
        ? 'Langganan Entry AI menunggu persetujuan admin'
        : 'Langganan Entry AI belum aktif',
      subscription: traderUser(req.trader)?.subscription || { status },
    });
  }
  next();
}

function readToken(req) {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
}

export async function traderOptional(req, res, next) {
  const token = readToken(req);
  if (!token) return next();
  try {
    const payload = jwt.verify(token, SECRET);
    if (payload.scope !== 'trader') return next();
    const { ObjectId } = await import('mongodb');
    const user = await getDb().collection('traders').findOne({ _id: new ObjectId(payload.id) });
    if (user && user.active !== false) req.trader = user;
  } catch {
    /* token tidak valid: lanjut sebagai tamu */
  }
  next();
}

export async function traderRequired(req, res, next) {
  const token = readToken(req);
  if (!token) return res.status(401).json({ error: 'Silakan masuk terlebih dahulu' });
  try {
    const payload = jwt.verify(token, SECRET);
    if (payload.scope !== 'trader') return res.status(401).json({ error: 'Sesi tidak valid' });
    const { ObjectId } = await import('mongodb');
    const user = await getDb().collection('traders').findOne({ _id: new ObjectId(payload.id) });
    if (!user) return res.status(401).json({ error: 'Akun tidak ditemukan' });
    if (user.active === false) return res.status(403).json({ error: 'Akun dinonaktifkan' });
    req.trader = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Sesi berakhir, silakan masuk kembali' });
  }
}

r.post('/register', async (req, res) => {
  const db = getDb();
  const name = String(req.body?.name || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const country = String(req.body?.country || '').trim().slice(0, 60);
  const experience = String(req.body?.experience || '').trim().slice(0, 40);

  if (!name || !email || !password) return res.status(400).json({ error: 'Nama, email, dan password wajib diisi' });
  if (name.length < 2) return res.status(400).json({ error: 'Nama minimal 2 karakter' });
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: 'Format email tidak valid' });
  if (password.length < 8) return res.status(400).json({ error: 'Password minimal 8 karakter' });

  const [existingTrader, existingStaff] = await Promise.all([
    db.collection('traders').findOne({ email }, { projection: { _id: 1 } }),
    db.collection('users').findOne({ email }, { projection: { _id: 1 } }),
  ]);
  if (existingTrader || existingStaff) return res.status(409).json({ error: 'Email sudah terdaftar' });

  const source = req.body?.source === 'copytrade' ? 'copytrade' : 'ai';
  const now = new Date();
  const doc = {
    name: name.slice(0, 80),
    email,
    password: await hashPassword(password),
    country,
    experience,
    role: 'trader',
    active: true,
    source,
    subscription: source === 'ai'
      ? { status: 'pending', plan: 'monthly', requestedAt: now, startedAt: null, expiresAt: null }
      : { status: 'none', plan: null, requestedAt: null, startedAt: null, expiresAt: null },
    joinedAt: now,
  };
  try {
    const { insertedId } = await db.collection('traders').insertOne(doc);
    const user = { ...doc, _id: insertedId };
    res.status(201).json({ token: signTrader(user), user: traderUser(user) });
  } catch (error) {
    if (error?.code === 11000) return res.status(409).json({ error: 'Email sudah terdaftar' });
    throw error;
  }
});

r.post('/login', async (req, res) => {
  const db = getDb();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  if (!email || !password) return res.status(400).json({ error: 'Email dan password wajib diisi' });

  const user = await db.collection('traders').findOne({ email });
  if (!user || !(await verifyPassword(password, user.password))) {
    return res.status(401).json({ error: 'Email atau password salah' });
  }
  if (user.active === false) return res.status(403).json({ error: 'Akun dinonaktifkan' });
  res.json({ token: signTrader(user), user: traderUser(user) });
});

r.get('/me', traderRequired, (req, res) => res.json(traderUser(req.trader)));

r.patch('/me', traderRequired, async (req, res) => {
  const db = getDb();
  const set = {};
  if (req.body?.name !== undefined) {
    const name = String(req.body.name).trim();
    if (name.length < 2) return res.status(400).json({ error: 'Nama minimal 2 karakter' });
    set.name = name.slice(0, 80);
  }
  if (req.body?.country !== undefined) set.country = String(req.body.country).trim().slice(0, 60);
  if (req.body?.experience !== undefined) set.experience = String(req.body.experience).trim().slice(0, 40);
  if (req.body?.password) {
    if (String(req.body.password).length < 8) return res.status(400).json({ error: 'Password minimal 8 karakter' });
    set.password = await hashPassword(String(req.body.password));
  }
  if (!Object.keys(set).length) return res.status(400).json({ error: 'Tidak ada perubahan' });
  await db.collection('traders').updateOne({ _id: req.trader._id }, { $set: set });
  const updated = await db.collection('traders').findOne({ _id: req.trader._id });
  res.json(traderUser(updated));
});

export default r;
