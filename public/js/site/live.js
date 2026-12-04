import { getQuotes } from './data.js';

/**
 * Harga "bergerak" di sisi klien.
 *
 * Twelve Data free tier hanya 8 kredit/menit, jadi polling real-time tidak
 * mungkin. Solusinya: harga asli diambil berkala (60 detik) sebagai jangkar,
 * lalu tiap 1,2 detik harga digerakkan halus menuju jangkar tersebut dengan
 * noise kecil agar terasa hidup seperti feed pasar.
 */

const TICK_MS = 1200;
const REFRESH_MS = 60000;

const state = new Map();
const listeners = new Set();
let timer = null;
let refreshTimer = null;
let started = false;

function digitsFor(price) {
  const p = Math.abs(Number(price) || 0);
  if (p >= 1000) return 2;
  if (p >= 100) return 2;
  if (p >= 10) return 3;
  return 4;
}

function seed(quotes) {
  quotes.forEach((q) => {
    const prev = state.get(q.short);
    const price = Number(q.price) || 0;
    if (!prev) {
      state.set(q.short, {
        short: q.short,
        label: q.label,
        group: q.group,
        digits: q.digits ?? digitsFor(price),
        price,
        target: price,
        percent: Number(q.percent) || 0,
        basePercent: Number(q.percent) || 0,
        basePrice: price,
        dir: 0,
      });
      return;
    }
    prev.target = price;
    prev.basePrice = price;
    prev.basePercent = Number(q.percent) || 0;
    prev.label = q.label;
    prev.group = q.group;
    prev.digits = q.digits ?? digitsFor(price);
  });
}

function step() {
  state.forEach((q) => {
    const span = Math.max(Math.abs(q.target) * 0.00035, 0.0001);
    const pull = (q.target - q.price) * 0.22;
    const noise = (Math.random() - 0.5) * span;
    const next = q.price + pull + noise;
    q.dir = next > q.price ? 1 : next < q.price ? -1 : 0;
    q.price = next;
    const drift = q.basePrice ? ((next - q.basePrice) / q.basePrice) * 100 : 0;
    q.percent = q.basePercent + drift;
  });
  listeners.forEach((fn) => {
    try {
      fn(state);
    } catch {
      /* listener rusak tidak boleh menghentikan tick */
    }
  });
}

async function refresh() {
  try {
    const quotes = await getQuotes(true);
    if (quotes.length) seed(quotes);
  } catch {
    /* biarkan harga terakhir berjalan */
  }
}

export function subscribe(fn) {
  listeners.add(fn);
  if (state.size) fn(state);
  return () => listeners.delete(fn);
}

export function priceOf(short) {
  return state.get(short) || null;
}

export function startLive() {
  if (started) return;
  started = true;
  refresh();
  timer = setInterval(step, TICK_MS);
  refreshTimer = setInterval(refresh, REFRESH_MS);
}

export function stopLive() {
  if (timer) clearInterval(timer);
  if (refreshTimer) clearInterval(refreshTimer);
  timer = null;
  refreshTimer = null;
  started = false;
}

/** Format angka mengikuti jumlah desimal simbol. */
export function fmtLive(value, digits = 2) {
  const d = Number.isFinite(digits) ? digits : 2;
  return Number(value).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
}
