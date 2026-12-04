import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { ObjectId } from 'mongodb';
import { getDb } from '../db.js';
import { authRequired } from '../auth.js';

const r = Router();
const oid = (v) => new ObjectId(String(v));

/* Foto dokumentasi pertemuan: disimpan sebagai data URL terkompresi.
   Batas 6 foto per appointment dan 1,5 MB per foto. */
const MAX_PHOTOS = 6;
const MAX_PHOTO_BYTES = 1.5 * 1024 * 1024;
const PHOTO_RE = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/;

function parsePhoto(file) {
  const m = PHOTO_RE.exec(String(file || ''));
  if (!m) return { error: 'Format foto harus PNG, JPG, atau WEBP' };
  const buf = Buffer.from(m[2], 'base64');
  const isPng = m[1] === 'png' && buf.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const isJpeg = m[1] === 'jpeg' && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isWebp = m[1] === 'webp' && buf.subarray(0, 4).toString() === 'RIFF' && buf.subarray(8, 12).toString() === 'WEBP';
  if (!isPng && !isJpeg && !isWebp) return { error: 'Isi file tidak sesuai format gambar' };
  if (buf.length > MAX_PHOTO_BYTES) return { error: 'Ukuran foto maksimal 1,5 MB' };
  return { data: String(file), size: buf.length };
}

async function findOwned(req, res) {
  const db = getDb();
  const appt = await db.collection('appointments').findOne({ _id: oid(req.params.id), tenantId: req.tenantId });
  if (!appt) { res.status(404).json({ error: 'Appointment tidak ditemukan' }); return null; }
  if (req.user.role !== 'admin' && String(appt.marketingId) !== String(req.user._id)) {
    res.status(403).json({ error: 'Bukan appointment Anda' });
    return null;
  }
  return appt;
}

r.get('/', authRequired, async (req, res) => {
  const db = getDb();
  const match = { tenantId: req.tenantId };
  if (req.user.role !== 'admin') match.marketingId = req.user._id;
  const rows = await db.collection('appointments').find(match).sort({ date: 1 }).toArray();
  const users = await db.collection('users').find({ tenantId: req.tenantId, role: 'marketing' }).toArray();
  const byId = new Map(users.map((u) => [String(u._id), u.name]));
  res.json(rows.map((x) => {
    const { photos, ...rest } = x;
    return {
      ...rest,
      id: String(x._id),
      marketingId: String(x.marketingId),
      marketingName: byId.get(String(x.marketingId)) || '-',
      photoCount: Array.isArray(photos) ? photos.length : 0,
    };
  }));
});

r.post('/', authRequired, async (req, res) => {
  const db = getDb();
  const { clientName, location, date, time, marketingId } = req.body || {};
  if (!clientName || !location || !date || !time) {
    return res.status(400).json({ error: 'Nama nasabah, lokasi, tanggal, jam wajib diisi' });
  }
  const target = req.user.role === 'admin' && marketingId ? oid(marketingId) : req.user._id;
  if (req.user.role === 'admin' && marketingId
    && !await db.collection('users').findOne({ _id: target, tenantId: req.tenantId, role: 'marketing' })) {
    return res.status(400).json({ error: 'Marketing tujuan tidak valid' });
  }
  const doc = {
    marketingId: target,
    tenantId: req.tenantId,
    clientName,
    location,
    date: new Date(date),
    time,
    status: 'scheduled',
    result: '',
    createdAt: new Date(),
  };
  const { insertedId } = await db.collection('appointments').insertOne(doc);
  res.status(201).json({ id: String(insertedId) });
});

r.patch('/:id', authRequired, async (req, res) => {
  const db = getDb();
  const appt = await db.collection('appointments').findOne({ _id: oid(req.params.id), tenantId: req.tenantId });
  if (!appt) return res.status(404).json({ error: 'Appointment tidak ditemukan' });
  if (req.user.role !== 'admin' && String(appt.marketingId) !== String(req.user._id)) {
    return res.status(403).json({ error: 'Bukan appointment Anda' });
  }
  const { status, result, clientName, location, date, time } = req.body || {};
  const set = {};
  if (status) set.status = status;
  if (result !== undefined) set.result = result;
  if (clientName) set.clientName = clientName;
  if (location) set.location = location;
  if (date) set.date = new Date(date);
  if (time) set.time = time;
  await db.collection('appointments').updateOne({ _id: oid(req.params.id), tenantId: req.tenantId }, { $set: set });
  res.json({ ok: true });
});

r.get('/:id/photos', authRequired, async (req, res) => {
  const appt = await findOwned(req, res);
  if (!appt) return;
  res.json({ items: (appt.photos || []).map((p) => ({ id: p.id, data: p.data, createdAt: p.createdAt })) });
});

r.post('/:id/photos', authRequired, async (req, res) => {
  const appt = await findOwned(req, res);
  if (!appt) return;
  const photos = Array.isArray(appt.photos) ? appt.photos : [];
  if (photos.length >= MAX_PHOTOS) {
    return res.status(400).json({ error: `Maksimal ${MAX_PHOTOS} foto per appointment` });
  }
  const parsed = parsePhoto(req.body?.file);
  if (parsed.error) return res.status(400).json({ error: parsed.error });

  const photo = { id: randomUUID(), data: parsed.data, size: parsed.size, createdAt: new Date() };
  await getDb().collection('appointments').updateOne(
    { _id: appt._id, tenantId: req.tenantId },
    { $push: { photos: photo } },
  );
  res.status(201).json({ id: photo.id, data: photo.data, createdAt: photo.createdAt });
});

r.delete('/:id/photos/:photoId', authRequired, async (req, res) => {
  const appt = await findOwned(req, res);
  if (!appt) return;
  await getDb().collection('appointments').updateOne(
    { _id: appt._id, tenantId: req.tenantId },
    { $pull: { photos: { id: String(req.params.photoId) } } },
  );
  res.json({ ok: true });
});

r.delete('/:id', authRequired, async (req, res) => {
  const db = getDb();
  const appt = await db.collection('appointments').findOne({ _id: oid(req.params.id), tenantId: req.tenantId });
  if (!appt) return res.status(404).json({ error: 'Tidak ditemukan' });
  if (req.user.role !== 'admin' && String(appt.marketingId) !== String(req.user._id)) {
    return res.status(403).json({ error: 'Bukan appointment Anda' });
  }
  await db.collection('appointments').deleteOne({ _id: oid(req.params.id), tenantId: req.tenantId });
  res.json({ ok: true });
});

export default r;
