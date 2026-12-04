import { api } from './api.js';

const cache = new Map();

export async function getQuotes(force = false) {
  const hit = cache.get('quotes');
  if (!force && hit && Date.now() - hit.at < 60000) return hit.value;
  const data = await api.get('/public/market/quotes');
  cache.set('quotes', { at: Date.now(), value: data.quotes || [] });
  return data.quotes || [];
}

export async function getAnalysisList(force = false) {
  const hit = cache.get('analysis');
  if (!force && hit && Date.now() - hit.at < 300000) return hit.value;

  /* Endpoint mengisi cache satu simbol per request agar kuota Twelve Data
     tidak habis. Panggil beberapa kali untuk melengkapi daftar. */
  const merged = new Map();
  let total = 0;
  /* Satu request saja: server mengisi cache bertahap, jadi jangan menahan
     halaman dengan retry berulang. */
  try {
    const data = await api.get('/public/market/analysis/list');
    total = data.total || 0;
    (data.items || []).forEach((item) => merged.set(item.short, item));
  } catch {
    /* biarkan kosong; halaman tetap tampil */
  }

  const value = [...merged.values()];
  if (value.length) cache.set('analysis', { at: Date.now(), value });
  return value;
}

export async function getAnalysis(symbol) {
  return api.get(`/public/market/analysis?symbol=${encodeURIComponent(symbol)}`);
}

export async function getCalendar(params = {}) {
  const qs = new URLSearchParams(params).toString();
  return api.get(`/public/market/calendar${qs ? `?${qs}` : ''}`);
}

export async function getNews(params = {}) {
  const qs = new URLSearchParams(params).toString();
  return api.get(`/public/market/news${qs ? `?${qs}` : ''}`);
}

/* Signal & analisis harian (sumber data: portal.kvb.co.id/insights/analyst). */
export async function getSignals(force = false) {
  const hit = cache.get('signals');
  if (!force && hit && Date.now() - hit.at < 180000) return hit.value;
  const data = await api.get('/public/market/signals');
  const value = { items: data.items || [], history: data.history || [], updatedAt: data.updatedAt || null };
  if (value.items.length) cache.set('signals', { at: Date.now(), value });
  return value;
}

/* Technical rating multi-timeframe (oscillator + moving average). */
export async function getRatings(force = false) {
  const hit = cache.get('ratings');
  if (!force && hit && Date.now() - hit.at < 120000) return hit.value;
  const data = await api.get('/public/market/ratings');
  const value = { items: data.items || [], updatedAt: data.updatedAt || null };
  if (value.items.length) cache.set('ratings', { at: Date.now(), value });
  return value;
}

/* Level support & resistance per simbol. */
export async function getLevels(force = false) {
  const hit = cache.get('levels');
  if (!force && hit && Date.now() - hit.at < 120000) return hit.value;
  const data = await api.get('/public/market/levels');
  const value = { items: data.items || [], updatedAt: data.updatedAt || null };
  if (value.items.length) cache.set('levels', { at: Date.now(), value });
  return value;
}

export async function getSignalDetail(id) {
  return api.get(`/public/market/signals/${encodeURIComponent(id)}`);
}

/* Sesi pasar dalam UTC. DST London/NY ditangani otomatis lewat jam lokal kota. */
export const SESSIONS = [
  { id: 'sydney', name: 'Sydney', flag: '🇦🇺', open: 21, close: 6, tz: 'Australia/Sydney', city: 'Sydney', lat: -33.87, lng: 151.21 },
  { id: 'tokyo', name: 'Tokyo', flag: '🇯🇵', open: 0, close: 9, tz: 'Asia/Tokyo', city: 'Tokyo', lat: 35.68, lng: 139.69 },
  { id: 'london', name: 'London', flag: '🇬🇧', open: 7, close: 16, tz: 'Europe/London', city: 'London', lat: 51.51, lng: -0.13 },
  { id: 'newyork', name: 'New York', flag: '🇺🇸', open: 12, close: 21, tz: 'America/New_York', city: 'New York', lat: 40.71, lng: -74.01 },
];

export function sessionState(session, now = new Date()) {
  const utcH = now.getUTCHours() + now.getUTCMinutes() / 60 + now.getUTCSeconds() / 3600;
  const isOpen = session.open < session.close
    ? utcH >= session.open && utcH < session.close
    : utcH >= session.open || utcH < session.close;
  return { isOpen, utcH };
}

export const PRODUCTS = [
  { id: 'XAUUSD', label: 'XAU/USD — Gold', contract: 100, quote: 'USD', digits: 2 },
  { id: 'XAGUSD', label: 'XAG/USD — Silver', contract: 5000, quote: 'USD', digits: 3 },
  { id: 'EURUSD', label: 'EUR/USD', contract: 100000, quote: 'USD', digits: 5 },
  { id: 'GBPUSD', label: 'GBP/USD', contract: 100000, quote: 'USD', digits: 5 },
  { id: 'AUDUSD', label: 'AUD/USD', contract: 100000, quote: 'USD', digits: 5 },
  { id: 'NZDUSD', label: 'NZD/USD', contract: 100000, quote: 'USD', digits: 5 },
  { id: 'USDJPY', label: 'USD/JPY', contract: 100000, quote: 'JPY', digits: 3 },
  { id: 'USDCHF', label: 'USD/CHF', contract: 100000, quote: 'CHF', digits: 5 },
  { id: 'USDCAD', label: 'USD/CAD', contract: 100000, quote: 'CAD', digits: 5 },
  { id: 'USOIL', label: 'USOIL — Crude Oil', contract: 1000, quote: 'USD', digits: 2 },
  { id: 'BTCUSD', label: 'BTC/USD — Bitcoin', contract: 1, quote: 'USD', digits: 2 },
];

export const CURRENCIES = [
  { id: 'USD', label: 'USD — US Dollar', symbol: '$' },
  { id: 'IDR', label: 'IDR — Rupiah', symbol: 'Rp' },
  { id: 'EUR', label: 'EUR — Euro', symbol: '€' },
  { id: 'GBP', label: 'GBP — Pound', symbol: '£' },
  { id: 'JPY', label: 'JPY — Yen', symbol: '¥' },
  { id: 'SGD', label: 'SGD — Singapore Dollar', symbol: 'S$' },
  { id: 'MYR', label: 'MYR — Ringgit', symbol: 'RM' },
];

export const RATES = { USD: 1, IDR: 16000, EUR: 0.92, GBP: 0.79, JPY: 156, SGD: 1.34, MYR: 4.45 };
