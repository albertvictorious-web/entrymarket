import { Router } from 'express';
import { authRequired } from '../auth.js';
import { translateSignal } from '../lib/kvb-id.js';

const r = Router();
const KEY = process.env.TWELVE_DATA_KEY || '9e4cd33d14b24055ab8dea3a8a94060c';
const BASE = 'https://api.twelvedata.com';

export const SYMBOLS = [
  { symbol: 'XAU/USD', label: 'Gold', short: 'XAUUSD', group: 'commodity' },
  { symbol: 'EUR/USD', label: 'Euro', short: 'EURUSD', group: 'forex' },
  { symbol: 'GBP/USD', label: 'Pound Sterling', short: 'GBPUSD', group: 'forex' },
  { symbol: 'USD/JPY', label: 'US Dollar / Yen', short: 'USDJPY', group: 'forex' },
  { symbol: 'AUD/USD', label: 'Aussie Dollar', short: 'AUDUSD', group: 'forex' },
  { symbol: 'USD/CHF', label: 'Swiss Franc', short: 'USDCHF', group: 'forex' },
  { symbol: 'USD/CAD', label: 'Canadian Dollar', short: 'USDCAD', group: 'forex' },
  { symbol: 'NZD/USD', label: 'Kiwi Dollar', short: 'NZDUSD', group: 'forex' },
  { symbol: 'BTC/USD', label: 'Bitcoin', short: 'BTCUSD', group: 'crypto' },
];

const cache = new Map();
const TTL = 120000;
const NEWS_TTL = 300000;
const ANALYSIS_TTL = 600000;
const STALE_TTL = 3600000;

/* Twelve Data free tier: 8 kredit/menit. Kita jaga agar tidak pernah
   menembus batas dengan antrean berjeda + cache panjang. */
const RATE = { limit: 7, windowMs: 60000, used: [], queue: Promise.resolve() };

/* Tidak pernah menunggu lama: kalau kuota menit ini habis, langsung tolak
   agar request tidak menggantung (serverless punya batas waktu eksekusi). */
function rateGate() {
  const now = Date.now();
  RATE.used = RATE.used.filter((t) => now - t < RATE.windowMs);
  if (RATE.used.length >= RATE.limit) {
    const err = new Error('Kuota menit tercapai');
    err.rateLimited = true;
    throw err;
  }
  RATE.used.push(now);
}

async function cached(key, fn, ttl = TTL) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttl) return hit.value;
  try {
    const value = await fn();
    cache.set(key, { at: Date.now(), value });
    return value;
  } catch (e) {
    if (hit && Date.now() - hit.at < STALE_TTL) return hit.value;
    throw e;
  }
}

async function fetchQuote(symbol) {
  rateGate();
  const url = `${BASE}/quote?symbol=${encodeURIComponent(symbol)}&apikey=${KEY}`;
  const resp = await fetch(url, { signal: AbortSignal.timeout(10000) });
  const json = await resp.json();
  if (json.code) throw new Error(json.message || `Error ${json.code}`);
  return json;
}

function shape(s, q) {
  return {
    ...s,
    price: Number(q.close ?? q.price ?? 0),
    change: Number(q.change ?? 0),
    percent: Number(q.percent_change ?? 0),
    high: Number(q.high ?? 0),
    low: Number(q.low ?? 0),
    open: Number(q.open ?? 0),
    prevClose: Number(q.previous_close ?? 0),
    isOpen: q.is_market_open !== false,
    updatedAt: q.datetime || null,
  };
}

function empty(s) {
  return { ...s, price: 0, change: 0, percent: 0, high: 0, low: 0, open: 0, prevClose: 0, isOpen: false, updatedAt: null };
}

async function quotesHandler(req, res) {
  const only = String(req.query.symbols || '').split(',').map((x) => x.trim()).filter(Boolean);
  const targets = only.length ? SYMBOLS.filter((s) => only.includes(s.short)) : SYMBOLS;

  const list = [];
  for (const s of targets) {
    const hit = cache.get(`quote:${s.symbol}`);
    if (hit) {
      list.push(shape(s, hit.value));
      continue;
    }
    try {
      const q = await cached(`quote:${s.symbol}`, () => fetchQuote(s.symbol));
      list.push(shape(s, q));
    } catch {
      list.push(empty(s));
    }
  }

  res.json({ quotes: list, source: 'Twelve Data' });
}

/* Warm-up bertahap: isi cache satu simbol per request agar tidak kena limit. */
async function warmHandler(req, res) {
  const pending = SYMBOLS.filter((s) => !cache.has(`quote:${s.symbol}`));
  if (!pending.length) return res.json({ warmed: 0, remaining: 0 });
  const s = pending[0];
  try {
    const q = await cached(`quote:${s.symbol}`, () => fetchQuote(s.symbol));
    res.json({ warmed: 1, symbol: s.short, price: Number(q.close ?? 0), remaining: pending.length - 1 });
  } catch (e) {
    res.json({ warmed: 0, symbol: s.short, error: String(e.message).slice(0, 80), remaining: pending.length });
  }
}

const CALENDAR_FEEDS = {
  thisweek: 'https://nfs.faireconomy.media/ff_calendar_thisweek.json',
  nextweek: 'https://nfs.faireconomy.media/ff_calendar_nextweek.json',
};

const TV_CALENDAR = 'https://economic-calendar.tradingview.com/events';
const TV_COUNTRIES = 'US,EU,GB,JP,AU,CA,CH,CN,NZ,DE,FR,IT,ES';
const TV_IMPACT = { 1: 'High', 0: 'Medium', '-1': 'Low' };

function weekRange(week) {
  const now = new Date();
  const day = now.getUTCDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + mondayOffset));
  if (week === 'nextweek') monday.setUTCDate(monday.getUTCDate() + 7);
  const end = new Date(monday);
  end.setUTCDate(end.getUTCDate() + 7);
  return { from: monday.toISOString(), to: end.toISOString() };
}

async function fetchTvCalendar(week) {
  const { from, to } = weekRange(week);
  const url = `${TV_CALENDAR}?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&countries=${TV_COUNTRIES}`;
  const resp = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36',
      Origin: 'https://www.tradingview.com',
      Referer: 'https://www.tradingview.com/',
    },
    signal: AbortSignal.timeout(12000),
  });
  if (!resp.ok) throw new Error(`Feed error ${resp.status}`);
  const json = await resp.json();
  return (json.result || []).map((e) => {
    const d = new Date(e.date);
    const fmt = (v) => (v === null || v === undefined ? '' : String(v));
    return {
      date: d.toISOString().slice(0, 10),
      time: d.toISOString().slice(11, 16),
      timestamp: d.getTime(),
      country: e.country || '',
      currency: e.currency || e.country || '',
      event: e.title || '',
      impact: TV_IMPACT[String(e.importance)] || 'Low',
      actual: fmt(e.actual),
      forecast: fmt(e.forecast),
      previous: fmt(e.previous),
      unit: e.unit || '',
    };
  });
}

async function fetchFfCalendar(week) {
  const resp = await fetch(CALENDAR_FEEDS[week], {
    headers: { 'User-Agent': 'Mozilla/5.0 EntryMarketDashboard' },
    signal: AbortSignal.timeout(10000),
  });
  if (!resp.ok) throw new Error(`Feed error ${resp.status}`);
  const raw = await resp.json();
  return raw.map((e) => {
    const d = new Date(e.date);
    return {
      date: d.toISOString().slice(0, 10),
      time: d.toISOString().slice(11, 16),
      timestamp: d.getTime(),
      country: e.country || '',
      currency: e.country || '',
      event: e.title || '',
      impact: e.impact || 'Low',
      actual: e.actual ?? '',
      forecast: e.forecast ?? '',
      previous: e.previous ?? '',
    };
  });
}

async function calendarHandler(req, res) {
  const week = req.query.week === 'nextweek' ? 'nextweek' : 'thisweek';
  try {
    /* Cache pendek: nilai Actual baru muncul setelah rilis, jadi feed perlu
       sering disegarkan agar hasil rilis cepat terlihat. */
    const events = await cached(`calendar:${week}`, async () => {
      let list;
      try {
        list = await fetchTvCalendar(week);
      } catch {
        list = await fetchFfCalendar(week);
      }
      return list.sort((a, b) => a.timestamp - b.timestamp);
    }, 60000);

    const days = [...new Set(events.map((e) => e.date))].sort();
    const today = new Date().toISOString().slice(0, 10);
    const defaultDay = days.includes(today) ? today : days.find((d) => d >= today) || days[days.length - 1] || null;
    const day = req.query.day && days.includes(req.query.day) ? req.query.day : defaultDay;
    const impact = String(req.query.impact || '').toLowerCase();
    const filtered = events.filter((e) => {
      if (day && e.date !== day) return false;
      if (impact && impact !== 'all' && e.impact.toLowerCase() !== impact) return false;
      return true;
    });

    res.json({
      events: filtered,
      all: events,
      days,
      day,
      week,
      counts: {
        high: events.filter((e) => e.impact === 'High').length,
        medium: events.filter((e) => e.impact === 'Medium').length,
        low: events.filter((e) => e.impact === 'Low').length,
      },
      source: 'TradingView Economic Calendar',
    });
  } catch (e) {
    res.status(502).json({ error: 'Gagal mengambil kalender ekonomi', detail: String(e.message) });
  }
}

const NEWS_FEEDS = [
  { name: 'CNBC', url: 'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=100003114', scope: 'global' },
  { name: 'CNBC Commodities', url: 'https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664', scope: 'global' },
  { name: 'Investing', url: 'https://www.investing.com/rss/news_14.rss', scope: 'global' },
  { name: 'Investing Commodities', url: 'https://www.investing.com/rss/news_11.rss', scope: 'global' },
  { name: 'FXStreet', url: 'https://www.fxstreet.com/rss/news', scope: 'global' },
  { name: 'Yahoo Finance', url: 'https://finance.yahoo.com/news/rssindex', scope: 'global' },
  { name: 'CNBC Indonesia', url: 'https://www.cnbcindonesia.com/market/rss', scope: 'local' },
  { name: 'Detik Finance', url: 'https://finance.detik.com/rss', scope: 'local' },
  { name: 'Antara Ekonomi', url: 'https://www.antaranews.com/rss/ekonomi.xml', scope: 'local' },
  { name: 'Tempo Bisnis', url: 'https://rss.tempo.co/bisnis', scope: 'local' },
];

function decodeEntities(s = '') {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseRss(xml, source, scope) {
  const items = [];
  const blocks = xml.split(/<item[\s>]/).slice(1);
  for (const b of blocks.slice(0, 8)) {
    const pick = (tag) => {
      const m = b.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`, 'i'));
      return m ? decodeEntities(m[1]) : '';
    };
    const title = pick('title');
    if (!title) continue;
    items.push({
      source,
      scope,
      title,
      link: pick('link'),
      summary: pick('description').slice(0, 220),
      image: pickImage(b),
      published: pick('pubDate') ? new Date(pick('pubDate')).toISOString() : null,
    });
  }
  return items;
}

/* Ambil gambar dari enclosure, media:content/thumbnail, atau <img> di deskripsi. */
function pickImage(block) {
  const attr = (tag, name) => {
    const m = block.match(new RegExp(`<${tag}[^>]*\\s${name}=["']([^"']+)["']`, 'i'));
    return m ? m[1].replace(/&amp;/g, '&').trim() : '';
  };
  const candidates = [
    attr('enclosure', 'url'),
    attr('media:content', 'url'),
    attr('media:thumbnail', 'url'),
    attr('img', 'src'),
  ];
  const found = candidates.find((u) => /^https?:\/\//i.test(u) && /\.(jpe?g|png|webp|gif)(\?|$)/i.test(u));
  return found || '';
}

export const NEWS_CATEGORIES = [
  { id: 'all', label: 'Semua' },
  { id: 'forex', label: 'Mata Uang' },
  { id: 'commodity', label: 'Komoditas' },
  { id: 'gold', label: 'Gold' },
  { id: 'oil', label: 'Minyak' },
  { id: 'crypto', label: 'Kripto' },
  { id: 'index', label: 'Indeks & Saham' },
  { id: 'economy', label: 'Ekonomi Global' },
];

const CATEGORY_KEYWORDS = {
  gold: ['gold', 'xau', 'bullion', 'precious metal', 'emas'],
  oil: ['oil', 'crude', 'brent', 'wti', 'opec', 'petroleum'],
  forex: ['forex', 'currency', 'dollar', 'euro', 'yen', 'pound', 'sterling', 'franc', 'aussie', 'kiwi', 'loonie', 'usd', 'eur', 'jpy', 'gbp', 'exchange rate', 'central bank', 'fed', 'ecb', 'boj', 'rba', 'boe', 'rupiah', 'kurs'],
  crypto: ['bitcoin', 'crypto', 'ethereum', 'ether', 'blockchain', 'btc', 'eth', 'solana', 'token'],
  index: ['stock', 'equit', 's&p', 'nasdaq', 'dow', 'index', 'shares', 'earnings', 'wall street', 'ftse', 'nikkei', 'ihsg', 'saham'],
  economy: ['economy', 'economic', 'inflation', 'gdp', 'recession', 'trade', 'tariff', 'policy', 'jobs', 'payroll', 'cpi', 'rate hike', 'rate cut', 'inflasi', 'ekonomi', 'bi rate'],
};

function categorize(item) {
  const hay = `${item.title} ${item.summary}`.toLowerCase();
  const tags = [];
  for (const [cat, words] of Object.entries(CATEGORY_KEYWORDS)) {
    if (words.some((w) => hay.includes(w))) tags.push(cat);
  }
  if (tags.includes('gold') || tags.includes('oil')) tags.push('commodity');
  return tags.length ? [...new Set(tags)] : ['economy'];
}

async function newsHandler(req, res) {
  try {
    const items = await cached('news', async () => {
      const results = await Promise.allSettled(NEWS_FEEDS.map(async (f) => {
        const resp = await fetch(f.url, {
          headers: { 'User-Agent': 'Mozilla/5.0 EntryMarketDashboard' },
          signal: AbortSignal.timeout(8000),
        });
        if (!resp.ok) throw new Error(String(resp.status));
        return parseRss(await resp.text(), f.name, f.scope);
      }));
      return results
        .filter((x) => x.status === 'fulfilled')
        .flatMap((x) => x.value)
        .map((n) => ({ ...n, tags: categorize(n) }))
        .sort((a, b) => new Date(b.published || 0) - new Date(a.published || 0))
        .slice(0, 90);
    }, NEWS_TTL);

    const cat = String(req.query.category || 'all').toLowerCase();
    const scope = ['local', 'global'].includes(String(req.query.scope)) ? String(req.query.scope) : 'all';
    const filtered = items.filter((n) => {
      if (scope !== 'all' && n.scope !== scope) return false;
      if (cat !== 'all' && !n.tags.includes(cat)) return false;
      return true;
    });

    res.json({
      items: filtered.slice(0, 30),
      total: filtered.length,
      category: cat,
      scope,
      categories: NEWS_CATEGORIES,
      sources: NEWS_FEEDS.filter((f) => scope === 'all' || f.scope === scope).map((f) => f.name),
    });
  } catch (e) {
    res.status(502).json({ error: 'Gagal mengambil berita pasar', detail: String(e.message) });
  }
}

/* ================= ANALISIS TEKNIKAL ================= */

export function sma(values, period) {
  if (values.length < period) return null;
  const slice = values.slice(-period);
  return slice.reduce((a, b) => a + b, 0) / period;
}

export function rsi(values, period = 14) {
  if (values.length < period + 1) return null;
  let gain = 0;
  let loss = 0;
  for (let i = values.length - period; i < values.length; i += 1) {
    const diff = values[i] - values[i - 1];
    if (diff >= 0) gain += diff;
    else loss -= diff;
  }
  const avgGain = gain / period;
  const avgLoss = loss / period;
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

export function round(v, digits = 2) {
  if (v === null || v === undefined || Number.isNaN(v)) return null;
  return Number(v.toFixed(digits));
}

export async function fetchSeries(symbol, interval = '1day', outputsize = 120) {
  rateGate();
  const url = `${BASE}/time_series?symbol=${encodeURIComponent(symbol)}&interval=${interval}&outputsize=${outputsize}&apikey=${KEY}`;
  const resp = await fetch(url, { signal: AbortSignal.timeout(12000) });
  const json = await resp.json();
  if (json.status === 'error' || json.code) throw new Error(json.message || `Error ${json.code}`);
  return (json.values || []).slice().reverse();
}

export function buildAnalysis(s, rows) {
  const closes = rows.map((x) => Number(x.close)).filter((n) => Number.isFinite(n));
  const last = closes[closes.length - 1] || 0;
  const prev = closes[closes.length - 2] || last;
  const sma20 = sma(closes, 20);
  const sma50 = sma(closes, 50);
  const rsi14 = rsi(closes, 14);
  const window = rows.slice(-20);
  const resistance = Math.max(...window.map((x) => Number(x.high)));
  const support = Math.min(...window.map((x) => Number(x.low)));
  const digits = last < 10 ? 4 : 2;

  let score = 0;
  if (sma20) score += last > sma20 ? 1 : -1;
  if (sma50) score += last > sma50 ? 1 : -1;
  if (sma20 && sma50) score += sma20 > sma50 ? 1 : -1;
  if (rsi14 !== null) {
    if (rsi14 >= 70) score -= 1;
    else if (rsi14 <= 30) score += 1;
  }

  const signal = score >= 2 ? 'buy' : score <= -2 ? 'sell' : 'neutral';
  const trend = sma20 && sma50
    ? (sma20 > sma50 ? 'uptrend' : sma20 < sma50 ? 'downtrend' : 'sideways')
    : 'sideways';

  return {
    symbol: s.symbol,
    short: s.short,
    label: s.label,
    group: s.group,
    price: round(last, digits),
    change: round(last - prev, digits),
    percent: round(prev ? ((last - prev) / prev) * 100 : 0, 2),
    sma20: round(sma20, digits),
    sma50: round(sma50, digits),
    rsi14: round(rsi14, 1),
    support: round(support, digits),
    resistance: round(resistance, digits),
    trend,
    signal,
    score,
    series: closes.slice(-40).map((v) => round(v, digits)),
    updatedAt: rows[rows.length - 1]?.datetime || null,
    source: 'Twelve Data',
  };
}

async function analysisHandler(req, res) {
  const short = String(req.query.symbol || 'XAUUSD').toUpperCase();
  const s = SYMBOLS.find((x) => x.short === short) || SYMBOLS[0];
  try {
    const rows = await cached(`series:${s.symbol}`, () => fetchSeries(s.symbol), ANALYSIS_TTL);
    res.json(buildAnalysis(s, rows));
  } catch (e) {
    /* Bila kuota menit habis, pakai data lama yang masih tersimpan. */
    const stale = cache.get(`series:${s.symbol}`);
    if (stale && Date.now() - stale.at < STALE_TTL) {
      return res.json({ ...buildAnalysis(s, stale.value), stale: true });
    }
    res.status(502).json({ error: 'Gagal memuat analisis', detail: String(e.message).slice(0, 120) });
  }
}

async function analysisListHandler(req, res) {
  const targets = SYMBOLS.filter((s) => s.group !== 'crypto').slice(0, 4);
  const out = [];
  let fetched = 0;
  for (const s of targets) {
    const hit = cache.get(`series:${s.symbol}`);
    if (hit) {
      out.push(buildAnalysis(s, hit.value));
      continue;
    }
    /* Isi cache bertahap: maksimal satu simbol baru per request agar
       kuota Twelve Data tidak habis sekaligus. */
    if (fetched >= 1) continue;
    try {
      const rows = await cached(`series:${s.symbol}`, () => fetchSeries(s.symbol), ANALYSIS_TTL);
      out.push(buildAnalysis(s, rows));
      fetched += 1;
    } catch {
      /* lewati simbol yang gagal agar daftar tetap tampil */
    }
  }
  res.json({ items: out, total: targets.length, source: 'Twelve Data' });
}

r.get('/quotes', authRequired, quotesHandler);
r.get('/quotes/warm', authRequired, warmHandler);
r.get('/calendar', authRequired, calendarHandler);
r.get('/news', authRequired, newsHandler);
r.get('/analysis', authRequired, analysisHandler);
r.get('/analysis/list', authRequired, analysisListHandler);
r.get('/signals', authRequired, signalsHandler);
r.get('/signals/:id', authRequired, signalDetailHandler);

/* ================= SIGNAL & ANALISIS KVB ================= */
/* Sumber: portal.kvb.co.id/insights/analyst (API publik social/analyst). */

const KVB_BASE = 'https://portal.kvb.co.id/api/v1/pro/social/analyst';
const KVB_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36';
const KVB_TTL = 300000;

const KVB_TREND = { 1: 'buy', '-1': 'sell', 0: 'neutral' };

function kvbItem(raw) {
  const trend = Number(raw.trend);
  return {
    id: raw.id,
    symbol: raw.symbol || '',
    productType: raw.productType || '',
    term: raw.term || '',
    title: raw.title || '',
    summary: raw.summary || '',
    image: raw.imageUrl || raw.thumbnailUrls?.light || '',
    thumb: raw.thumbnailUrls?.light || raw.imageUrl || '',
    author: raw.author || 'KVB Analyst',
    trend,
    signal: KVB_TREND[String(trend)] || 'neutral',
    published: raw.publishTime ? new Date(raw.publishTime * 1000).toISOString() : null,
    timestamp: raw.publishTime ? raw.publishTime * 1000 : 0,
  };
}

async function fetchKvbList() {
  const resp = await fetch(`${KVB_BASE}/list?count=30&offset=0&symbol=`, {
    headers: { 'User-Agent': KVB_UA, Accept: 'application/json' },
    signal: AbortSignal.timeout(12000),
  });
  if (!resp.ok) throw new Error(`KVB error ${resp.status}`);
  const json = await resp.json();
  if (json.code !== 0) throw new Error(json.message || 'KVB menolak permintaan');
  return (json.data?.items || []).map((raw) => translateSignal(kvbItem(raw)));
}

async function signalsHandler(req, res) {
  try {
    const all = await cached('kvb-signals', fetchKvbList, KVB_TTL);
    /* Satu sinyal terbaru per simbol untuk kartu ringkas. */
    const latest = new Map();
    for (const item of all) {
      const prev = latest.get(item.symbol);
      if (!prev || item.timestamp > prev.timestamp) latest.set(item.symbol, item);
    }
    const items = [...latest.values()].sort((a, b) => b.timestamp - a.timestamp);
    res.json({
      items,
      history: all,
      total: items.length,
      source: 'KVB Analyst',
      updatedAt: items[0]?.published || null,
    });
  } catch (e) {
    res.status(502).json({ error: 'Gagal memuat signal KVB', detail: String(e.message).slice(0, 120) });
  }
}

async function signalDetailHandler(req, res) {
  const id = Number(req.params.id);
  if (!Number.isFinite(id) || id <= 0) return res.status(400).json({ error: 'ID tidak valid' });
  try {
    const data = await cached(`kvb-signal:${id}`, async () => {
      const resp = await fetch(`${KVB_BASE}/details/${id}`, {
        headers: { 'User-Agent': KVB_UA, Accept: 'application/json' },
        signal: AbortSignal.timeout(12000),
      });
      if (!resp.ok) throw new Error(`KVB error ${resp.status}`);
      const json = await resp.json();
      if (json.code !== 0) throw new Error(json.message || 'KVB menolak permintaan');
      return translateSignal({ ...kvbItem(json.data || {}), content: json.data?.content || '' });
    }, KVB_TTL);
    res.json(data);
  } catch (e) {
    res.status(502).json({ error: 'Gagal memuat detail signal', detail: String(e.message).slice(0, 120) });
  }
}

/* Video pendek TikTok: daftar video diambil dari halaman embed profil resmi. */
const SHORT_ACCOUNTS = [
  { handle: 'idxchannel', tag: 'Pasar Saham' },
  { handle: 'cnnindonesia', tag: 'Berita Ekonomi' },
  { handle: 'bitorexpost', tag: 'Crypto & Market' },
  { handle: 'zabdielsoriton', tag: 'Edukasi Trading' },
];

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36';

async function fetchAccountShorts(acc) {
  const resp = await fetch(`https://www.tiktok.com/embed/@${acc.handle}`, {
    headers: { 'User-Agent': UA },
    signal: AbortSignal.timeout(9000),
  });
  if (!resp.ok) throw new Error(String(resp.status));
  const page = await resp.text();
  const m = page.match(/<script id="__FRONTITY_CONNECT_STATE__" type="application\/json">([\s\S]*?)<\/script>/);
  if (!m) throw new Error('state not found');
  const state = JSON.parse(m[1]);
  const src = state?.source?.data || {};
  const key = Object.keys(src).find((k) => k.startsWith('/embed/'));
  const list = key ? src[key].videoList || [] : [];
  return list
    .filter((v) => v && v.id && v.privateItem !== 'True')
    .map((v) => ({
      id: v.id,
      handle: acc.handle,
      tag: acc.tag,
      desc: String(v.desc || '').trim(),
      cover: v.coverUrl || v.originCoverUrl || '',
      play: v.playAddr || '',
      url: `https://www.tiktok.com/@${acc.handle}/video/${v.id}`,
    }));
}

/* Proxy video TikTok agar bisa diputar langsung di situs (CDN menolak referer lain). */
async function shortVideoHandler(req, res) {
  const id = String(req.params.id || '');
  if (!/^\d{6,25}$/.test(id)) return res.status(400).json({ error: 'ID tidak valid' });
  try {
    const items = await cached('tiktok-shorts', async () => {
      const results = await Promise.allSettled(SHORT_ACCOUNTS.map(fetchAccountShorts));
      return results.filter((x) => x.status === 'fulfilled').flatMap((x) => x.value);
    }, 20 * 60 * 1000);
    const item = items.find((v) => v.id === id);
    if (!item || !item.play) return res.status(404).json({ error: 'Video tidak tersedia' });

    const upstream = await fetch(item.play, {
      headers: { 'User-Agent': UA, Referer: 'https://www.tiktok.com/' },
      signal: AbortSignal.timeout(20000),
    });
    if (!upstream.ok) return res.status(502).json({ error: 'Gagal mengambil video' });

    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    const len = upstream.headers.get('content-length');
    if (len) res.setHeader('Content-Length', len);
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.end(buf);
  } catch (e) {
    res.status(502).json({ error: 'Gagal memuat video', detail: String(e.message).slice(0, 120) });
  }
}

async function shortsHandler(req, res) {
  try {
    const items = await cached('tiktok-shorts', async () => {
      const results = await Promise.allSettled(SHORT_ACCOUNTS.map(fetchAccountShorts));
      return results.filter((x) => x.status === 'fulfilled').flatMap((x) => x.value);
    }, 20 * 60 * 1000);
    res.json({ items, total: items.length, source: 'TikTok' });
  } catch (e) {
    res.status(502).json({ error: 'Gagal memuat video TikTok', detail: String(e.message).slice(0, 120) });
  }
}

/* Router publik untuk situs trader (tanpa login dashboard). */
export const publicMarket = Router();
publicMarket.get('/quotes', quotesHandler);
publicMarket.get('/calendar', calendarHandler);
publicMarket.get('/news', newsHandler);
publicMarket.get('/analysis', analysisHandler);
publicMarket.get('/analysis/list', analysisListHandler);
publicMarket.get('/signals', signalsHandler);
publicMarket.get('/signals/:id', signalDetailHandler);
publicMarket.get('/shorts', shortsHandler);
publicMarket.get('/shorts/:id/video', shortVideoHandler);

export default r;
