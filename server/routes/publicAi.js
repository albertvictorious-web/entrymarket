import { Router } from 'express';
import { SYMBOLS } from './market.js';

const r = Router();
const KEY = process.env.TWELVE_DATA_KEY || '9e4cd33d14b24055ab8dea3a8a94060c';
const BASE = 'https://api.twelvedata.com';

const SYSTEM_PROMPT = `Anda adalah "Entry AI", asisten trading di situs publik Entry Market untuk trader forex, emas, dan kripto.
Tugas Anda: membantu trader memahami kondisi pasar, membaca berita ekonomi, menafsirkan kalender ekonomi,
menjelaskan analisis teknikal (SMA, RSI, support/resistance), serta mengedukasi soal manajemen risiko dan kalkulasi profit.
Aturan:
- Jawab dalam Bahasa Indonesia yang ringkas dan praktis, maksimal 180 kata.
- Gunakan data konteks yang diberikan bila relevan; sebutkan angkanya.
- Jangan pernah menjanjikan keuntungan atau memberi sinyal pasti. Selalu ingatkan risiko.
- Jika ditanya hal di luar trading/pasar/ekonomi, arahkan kembali dengan sopan.
- Bila data konteks kosong, katakan data sedang tidak tersedia dan sarankan cek menu terkait.`;

const cache = new Map();
const TTL = 120000;

async function cached(key, fn, ttl = TTL) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttl) return hit.value;
  const value = await fn();
  cache.set(key, { at: Date.now(), value });
  return value;
}

async function quoteSnapshot() {
  return cached('ai:quotes', async () => {
    const targets = SYMBOLS.slice(0, 5);
    const out = [];
    for (const s of targets) {
      try {
        const resp = await fetch(`${BASE}/quote?symbol=${encodeURIComponent(s.symbol)}&apikey=${KEY}`, {
          signal: AbortSignal.timeout(8000),
        });
        const q = await resp.json();
        if (q.code) continue;
        out.push({
          simbol: s.symbol,
          harga: Number(q.close ?? 0),
          perubahan_persen: Number(q.percent_change ?? 0),
          high: Number(q.high ?? 0),
          low: Number(q.low ?? 0),
        });
      } catch {
        /* lewati simbol yang gagal */
      }
    }
    return out;
  }, 180000);
}

async function calendarSnapshot() {
  return cached('ai:calendar', async () => {
    const resp = await fetch('https://nfs.faireconomy.media/ff_calendar_thisweek.json', {
      headers: { 'User-Agent': 'Mozilla/5.0 EntryMarket' },
      signal: AbortSignal.timeout(8000),
    });
    if (!resp.ok) return [];
    const raw = await resp.json();
    return raw
      .filter((e) => e.impact === 'High')
      .slice(0, 8)
      .map((e) => ({
        waktu: e.date,
        mata_uang: e.country,
        event: e.title,
        forecast: e.forecast || '-',
        previous: e.previous || '-',
      }));
  }, 600000);
}

async function buildContext() {
  const [quotes, calendar] = await Promise.allSettled([quoteSnapshot(), calendarSnapshot()]);
  return {
    tanggal: new Date().toISOString().slice(0, 10),
    harga_pasar: quotes.status === 'fulfilled' ? quotes.value : [],
    agenda_ekonomi_high_impact: calendar.status === 'fulfilled' ? calendar.value : [],
  };
}

/* Pembatas sederhana per IP agar kuota AI tidak habis oleh satu pengunjung. */
const HITS = new Map();
function allow(ip) {
  const now = Date.now();
  const list = (HITS.get(ip) || []).filter((t) => now - t < 60000);
  if (list.length >= 12) return false;
  list.push(now);
  HITS.set(ip, list);
  if (HITS.size > 500) HITS.clear();
  return true;
}

function localAnswer(question, ctx) {
  const q = question.toLowerCase();
  const gold = ctx.harga_pasar.find((x) => x.simbol === 'XAU/USD');
  if (/gold|emas|xau/.test(q) && gold) {
    return `Harga XAU/USD saat ini sekitar ${gold.harga.toLocaleString('en-US')} (${gold.perubahan_persen >= 0 ? '+' : ''}${gold.perubahan_persen}% hari ini), dengan rentang ${gold.low.toLocaleString('en-US')}–${gold.high.toLocaleString('en-US')}. Untuk analisis lengkap, buka menu Analisis. Ingat, ini bukan rekomendasi trading.`;
  }
  if (/kalender|agenda|berita|news/.test(q)) {
    const next = ctx.agenda_ekonomi_high_impact[0];
    return next
      ? `Agenda high impact terdekat: ${next.event} (${next.mata_uang}) pada ${next.waktu}. Buka menu Kalender untuk daftar lengkap beserta forecast dan previous.`
      : 'Belum ada agenda high impact yang tercatat minggu ini. Buka menu Kalender untuk pembaruan.';
  }
  if (/risiko|risk|money management|lot/.test(q)) {
    return 'Prinsip umum manajemen risiko: batasi risiko per posisi sekitar 1–2% dari ekuitas, tentukan stop loss sebelum entry, dan sesuaikan lot dengan jarak stop loss. Gunakan Kalkulator Profit untuk menghitung nilai per pip.';
  }
  return 'Saya bisa membantu soal harga pasar, kalender ekonomi, berita, analisis teknikal, dan manajemen risiko. Coba tanyakan misalnya: "Bagaimana kondisi gold hari ini?" atau "Agenda ekonomi penting minggu ini apa?"';
}

r.post('/chat', async (req, res) => {
  const message = String(req.body?.message || '').slice(0, 1200).trim();
  if (!message) return res.status(400).json({ error: 'Pesan kosong' });
  const ip = req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.ip || 'unknown';
  if (!allow(ip)) return res.status(429).json({ error: 'Terlalu banyak permintaan. Coba lagi sebentar.' });

  const ctx = await buildContext();
  const history = Array.isArray(req.body?.history) ? req.body.history.slice(-4) : [];
  const contents = [
    ...history
      .filter((m) => m && m.content)
      .map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(m.content).slice(0, 800) }] })),
    { role: 'user', parts: [{ text: message }] },
  ];

  let answer = '';
  let provider = 'local';
  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey) {
    const models = (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite,gemini-flash-lite-latest').split(',');
    const deadline = Date.now() + 22000;
    for (const model of models) {
      if (Date.now() > deadline) break;
      try {
        const resp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model.trim()}:generateContent?key=${geminiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemInstruction: {
                parts: [{ text: `${SYSTEM_PROMPT}\n\nKonteks pasar (JSON):\n${JSON.stringify(ctx)}` }],
              },
              contents,
              generationConfig: { temperature: 0.5, maxOutputTokens: 600 },
            }),
            signal: AbortSignal.timeout(11000),
          },
        );
        const json = await resp.json();
        const text = json?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim();
        if (text) {
          answer = text;
          provider = model.trim();
          break;
        }
      } catch {
        /* coba model berikutnya */
      }
    }
  }

  if (!answer) answer = localAnswer(message, ctx);
  res.json({ answer, provider });
});

export default r;
