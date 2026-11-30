import { Router } from 'express';
import { getDb } from '../db.js';
import { SYMBOLS, fetchSeries, round } from './market.js';

/* ============================================================
   AI TRADING SYSTEM — analisis multi-timeframe + signal scoring
   + risk engine + simulasi eksekusi (DEMO ONLY).
   Tidak ada koneksi MT5 / order nyata di modul ini.
   ============================================================ */

const r = Router();
/* Router terpisah untuk bridge MT5: diautentikasi dengan x-bridge-token,
   bukan sesi trader, sehingga tidak boleh ikut middleware traderRequired. */
const bridge = Router();

export const DEMO_ONLY = true;

/* Aplikasi AI Trading berdiri sendiri: setiap data dimiliki oleh akun
   trader (koleksi `traders`), bukan oleh tenant dashboard internal. */
function ownerOf(req) {
  return req.trader?._id || null;
}

export const INSTRUMENTS = [
  { short: 'XAUUSD', symbol: 'XAU/USD', label: 'Gold', group: 'commodity', pip: 0.1, contract: 100, quote: 'USD' },
  { short: 'EURUSD', symbol: 'EUR/USD', label: 'Euro', group: 'forex', pip: 0.0001, contract: 100000, quote: 'USD' },
  { short: 'GBPUSD', symbol: 'GBP/USD', label: 'Pound Sterling', group: 'forex', pip: 0.0001, contract: 100000, quote: 'USD' },
  { short: 'USDJPY', symbol: 'USD/JPY', label: 'US Dollar / Yen', group: 'forex', pip: 0.01, contract: 100000, quote: 'JPY' },
  { short: 'AUDUSD', symbol: 'AUD/USD', label: 'Aussie Dollar', group: 'forex', pip: 0.0001, contract: 100000, quote: 'USD' },
  { short: 'USDCAD', symbol: 'USD/CAD', label: 'Canadian Dollar', group: 'forex', pip: 0.0001, contract: 100000, quote: 'CAD' },
];

export const DEFAULT_SETTINGS = {
  riskPerTrade: 1,
  riskReward: 3,
  maxDailyLoss: 3,
  maxOpenPositions: 3,
  maxSpread: 3.5,
  minScore: 80,
  waitScore: 65,
  cooldownAfterLoss: 2,
  newsFilter: true,
  autoTrading: true,
  emergencyStop: false,
  weights: { trend: 20, structure: 20, priceAction: 20, momentum: 15, ml: 20, volatility: 5 },
};

const CACHE_TTL = 300000;
const cache = new Map();

function cached(key, fn, ttl = CACHE_TTL) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttl) return Promise.resolve(hit.value);
  return fn().then((value) => {
    cache.set(key, { at: Date.now(), value });
    return value;
  });
}

/* ---------- Indikator ---------- */

function ema(values, period) {
  if (values.length < period) return null;
  const k = 2 / (period + 1);
  let e = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = period; i < values.length; i += 1) e = values[i] * k + e * (1 - k);
  return e;
}

function emaSeries(values, period) {
  if (values.length < period) return [];
  const k = 2 / (period + 1);
  let e = values.slice(0, period).reduce((a, b) => a + b, 0) / period;
  const out = [e];
  for (let i = period; i < values.length; i += 1) {
    e = values[i] * k + e * (1 - k);
    out.push(e);
  }
  return out;
}

function macd(values) {
  const fast = emaSeries(values, 12);
  const slow = emaSeries(values, 26);
  if (!fast.length || !slow.length) return null;
  const offset = fast.length - slow.length;
  const line = slow.map((v, i) => fast[i + offset] - v);
  const signal = emaSeries(line, 9);
  if (!signal.length) return null;
  const last = line[line.length - 1];
  const sig = signal[signal.length - 1];
  return { line: last, signal: sig, hist: last - sig };
}

function atr(rows, period = 14) {
  if (rows.length < period + 1) return null;
  const trs = [];
  for (let i = 1; i < rows.length; i += 1) {
    const h = Number(rows[i].high);
    const l = Number(rows[i].low);
    const pc = Number(rows[i - 1].close);
    trs.push(Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc)));
  }
  const slice = trs.slice(-period);
  return slice.reduce((a, b) => a + b, 0) / period;
}

function adx(rows, period = 14) {
  if (rows.length < period * 2) return null;
  const plus = [];
  const minus = [];
  const trs = [];
  for (let i = 1; i < rows.length; i += 1) {
    const h = Number(rows[i].high);
    const l = Number(rows[i].low);
    const ph = Number(rows[i - 1].high);
    const pl = Number(rows[i - 1].low);
    const pc = Number(rows[i - 1].close);
    const up = h - ph;
    const down = pl - l;
    plus.push(up > down && up > 0 ? up : 0);
    minus.push(down > up && down > 0 ? down : 0);
    trs.push(Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc)));
  }
  const smooth = (arr) => {
    let sum = arr.slice(0, period).reduce((a, b) => a + b, 0);
    const out = [sum];
    for (let i = period; i < arr.length; i += 1) {
      sum = sum - sum / period + arr[i];
      out.push(sum);
    }
    return out;
  };
  const trS = smooth(trs);
  const pS = smooth(plus);
  const mS = smooth(minus);
  const dx = [];
  for (let i = 0; i < trS.length; i += 1) {
    const pdi = trS[i] ? (pS[i] / trS[i]) * 100 : 0;
    const mdi = trS[i] ? (mS[i] / trS[i]) * 100 : 0;
    const sum = pdi + mdi;
    dx.push(sum ? (Math.abs(pdi - mdi) / sum) * 100 : 0);
  }
  const last = dx.slice(-period);
  return last.reduce((a, b) => a + b, 0) / period;
}

function rsi(values, period = 14) {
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
  return 100 - 100 / (1 + avgGain / avgLoss);
}

function swings(rows, lookback = 3) {
  const highs = [];
  const lows = [];
  for (let i = lookback; i < rows.length - lookback; i += 1) {
    const h = Number(rows[i].high);
    const l = Number(rows[i].low);
    let isHigh = true;
    let isLow = true;
    for (let j = i - lookback; j <= i + lookback; j += 1) {
      if (j === i) continue;
      if (Number(rows[j].high) >= h) isHigh = false;
      if (Number(rows[j].low) <= l) isLow = false;
    }
    if (isHigh) highs.push({ i, v: h });
    if (isLow) lows.push({ i, v: l });
  }
  return { highs, lows };
}

function marketStructure(rows) {
  const { highs, lows } = swings(rows);
  const lastHigh = highs[highs.length - 1];
  const prevHigh = highs[highs.length - 2];
  const lastLow = lows[lows.length - 1];
  const prevLow = lows[lows.length - 2];
  const close = Number(rows[rows.length - 1].close);

  let bos = 'none';
  let choch = 'none';
  if (lastHigh && prevHigh && close > lastHigh.v) bos = 'bullish';
  if (lastLow && prevLow && close < lastLow.v) bos = 'bearish';
  if (lastHigh && prevHigh && lastHigh.v > prevHigh.v && lastLow && prevLow && lastLow.v < prevLow.v) choch = 'expanding';
  if (lastHigh && prevHigh && lastHigh.v < prevHigh.v && lastLow && prevLow && lastLow.v > prevLow.v) choch = 'contracting';

  const trend = lastHigh && prevHigh && lastLow && prevLow
    ? (lastHigh.v > prevHigh.v && lastLow.v > prevLow.v ? 'bullish'
      : lastHigh.v < prevHigh.v && lastLow.v < prevLow.v ? 'bearish' : 'range')
    : 'range';

  return { bos, choch, trend, lastHigh: lastHigh?.v ?? null, lastLow: lastLow?.v ?? null };
}

function priceAction(rows) {
  const n = rows.length;
  if (n < 3) return { pattern: 'none', bias: 0 };
  const c1 = rows[n - 2];
  const c2 = rows[n - 1];
  const o1 = Number(c1.open);
  const cl1 = Number(c1.close);
  const o2 = Number(c2.open);
  const cl2 = Number(c2.close);
  const h2 = Number(c2.high);
  const l2 = Number(c2.low);
  const body = Math.abs(cl2 - o2);
  const range = h2 - l2 || 1;
  const upper = h2 - Math.max(o2, cl2);
  const lower = Math.min(o2, cl2) - l2;

  if (cl1 < o1 && cl2 > o2 && cl2 >= o1 && o2 <= cl1) return { pattern: 'bullish_engulfing', bias: 1 };
  if (cl1 > o1 && cl2 < o2 && cl2 <= o1 && o2 >= cl1) return { pattern: 'bearish_engulfing', bias: -1 };
  if (body / range < 0.3 && lower / range > 0.6) return { pattern: 'bullish_pin', bias: 1 };
  if (body / range < 0.3 && upper / range > 0.6) return { pattern: 'bearish_pin', bias: -1 };
  return { pattern: 'none', bias: 0 };
}

/* ---------- Analisis per timeframe ---------- */

function analyzeTimeframe(rows) {
  const closes = rows.map((x) => Number(x.close));
  const last = closes[closes.length - 1];
  const e20 = ema(closes, 20);
  const e50 = ema(closes, 50);
  const e200 = ema(closes, 200);
  const r14 = rsi(closes, 14);
  const m = macd(closes);
  const a14 = atr(rows, 14);
  const a14x = adx(rows, 14);
  const structure = marketStructure(rows);
  const pa = priceAction(rows);

  let trend = 'range';
  if (e20 && e50) trend = e20 > e50 ? 'bullish' : e20 < e50 ? 'bearish' : 'range';
  if (e200 && last) {
    if (trend === 'bullish' && last < e200) trend = 'range';
    if (trend === 'bearish' && last > e200) trend = 'range';
  }

  return {
    close: last,
    ema20: e20,
    ema50: e50,
    ema200: e200,
    rsi14: r14,
    macd: m,
    atr14: a14,
    adx14: a14x,
    trend,
    structure,
    priceAction: pa,
  };
}

/* ---------- Signal scoring ---------- */

function scoreSignal({ h4, h1, m15, spread, settings }) {
  const w = settings.weights;
  const parts = {};

  /* Trend: H4 & H1 harus searah */
  let trendPts = 0;
  if (h4.trend === 'bullish' && h1.trend === 'bullish') trendPts = 1;
  else if (h4.trend === 'bearish' && h1.trend === 'bearish') trendPts = -1;
  else if (h4.trend === h1.trend && h4.trend !== 'range') trendPts = 0.5 * (h4.trend === 'bullish' ? 1 : -1);
  parts.trend = trendPts;

  /* Market structure M15 */
  let structPts = 0;
  if (m15.structure.bos === 'bullish' || m15.structure.trend === 'bullish') structPts += 0.6;
  if (m15.structure.bos === 'bearish' || m15.structure.trend === 'bearish') structPts -= 0.6;
  if (m15.structure.choch === 'expanding') structPts *= 1.1;
  parts.structure = Math.max(-1, Math.min(1, structPts));

  /* Price action M15 */
  parts.priceAction = m15.priceAction.bias;

  /* Momentum: RSI + MACD + ADX */
  let mom = 0;
  if (m15.rsi14 !== null) {
    if (m15.rsi14 > 55 && m15.rsi14 < 75) mom += 0.5;
    else if (m15.rsi14 < 45 && m15.rsi14 > 25) mom -= 0.5;
    else if (m15.rsi14 >= 75) mom -= 0.3;
    else if (m15.rsi14 <= 25) mom += 0.3;
  }
  if (m15.macd) mom += m15.macd.hist > 0 ? 0.3 : -0.3;
  if (m15.adx14 && m15.adx14 > 25) mom *= 1.2;
  parts.momentum = Math.max(-1, Math.min(1, mom));

  /* ML proxy: probabilitas terkalibrasi dari konsistensi multi-timeframe */
  const agree = [h4.trend, h1.trend, m15.trend].filter((t) => t === 'bullish').length
    - [h4.trend, h1.trend, m15.trend].filter((t) => t === 'bearish').length;
  const mlProb = 0.5 + Math.max(-0.35, Math.min(0.35, agree * 0.12));
  parts.ml = (mlProb - 0.5) * 2;

  /* Volatility & spread */
  const atrPct = m15.atr14 && m15.close ? (m15.atr14 / m15.close) * 100 : 0;
  let volPts = 0;
  if (atrPct > 0.05 && atrPct < 2.5) volPts += 0.5;
  if (spread <= settings.maxSpread) volPts += 0.5;
  else volPts -= 0.5;
  parts.volatility = Math.max(-1, Math.min(1, volPts));

  const weighted = Object.entries(parts).reduce((acc, [k, v]) => acc + v * (w[k] || 0), 0);
  /* Skor 0-100: 50 = netral, tiap faktor berbobot penuh menggeser 50 poin. */
  const score = Math.round(Math.max(0, Math.min(100, 50 + weighted)));
  /* Probabilitas terkalibrasi: skor dipetakan ke 0.30-0.95 (bukan jaminan profit). */
  const calibrated = Math.max(0.3, Math.min(0.95, 0.3 + (score / 100) * 0.65));

  const direction = weighted > 0 ? 'BUY' : weighted < 0 ? 'SELL' : 'NO_TRADE';
  const status = score >= settings.minScore ? 'ELIGIBLE'
    : score >= settings.waitScore ? 'WAIT'
      : 'NO_TRADE';

  return {
    score,
    status,
    direction: status === 'NO_TRADE' ? 'NO_TRADE' : direction,
    mlProbability: Number(calibrated.toFixed(3)),
    components: Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, Number(v.toFixed(2))])),
  };
}

function buildSignal(instrument, tf, settings) {
  const m15 = analyzeTimeframe(tf.m15);
  const h1 = analyzeTimeframe(tf.h1);
  const h4 = analyzeTimeframe(tf.h4);
  const spread = Number((instrument.pip * (1.2 + Math.random() * 1.6)).toFixed(instrument.pip < 0.01 ? 5 : 2));
  const scored = scoreSignal({ h4, h1, m15, spread, settings });

  const atr = m15.atr14 || m15.close * 0.004;
  const slDist = atr * 1.5;
  const tpDist = slDist * settings.riskReward;
  const entry = m15.close;
  const dir = scored.direction === 'SELL' ? -1 : 1;
  const stopLoss = scored.direction === 'NO_TRADE' ? null : round(entry - dir * slDist, instrument.pip < 0.01 ? 5 : 2);
  const takeProfit = scored.direction === 'NO_TRADE' ? null : round(entry + dir * tpDist, instrument.pip < 0.01 ? 5 : 2);

  const regime = h4.trend === 'bullish' ? 'TRENDING_BULLISH'
    : h4.trend === 'bearish' ? 'TRENDING_BEARISH'
      : (m15.adx14 && m15.adx14 < 20 ? 'RANGING' : 'TRANSITION');

  return {
    id: `PT-${Date.now().toString(36).toUpperCase()}-${instrument.short}`,
    symbol: instrument.short,
    label: instrument.label,
    timeframe: 'M15',
    confirmations: ['H1', 'H4'],
    direction: scored.direction,
    status: scored.status,
    score: scored.score,
    mlProbability: scored.mlProbability,
    marketRegime: regime,
    entry: round(entry, instrument.pip < 0.01 ? 5 : 2),
    stopLoss,
    takeProfit,
    riskReward: `1:${settings.riskReward}`,
    spread,
    atr: round(atr, instrument.pip < 0.01 ? 5 : 2),
    components: scored.components,
    analysis: {
      h4: { trend: h4.trend, structure: h4.structure.trend, bos: h4.structure.bos },
      h1: { trend: h1.trend, rsi: round(h1.rsi14, 1), macd: h1.macd ? round(h1.macd.hist, 4) : null },
      m15: {
        trend: m15.trend,
        rsi: round(m15.rsi14, 1),
        adx: round(m15.adx14, 1),
        pattern: m15.priceAction.pattern,
        bos: m15.structure.bos,
        choch: m15.structure.choch,
      },
    },
    explanation: buildExplanation(scored, m15, h4, h1),
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 15 * 60000).toISOString(),
    demoOnly: DEMO_ONLY,
  };
}

function buildExplanation(scored, m15, h4, h1) {
  const bits = [];
  bits.push(`Tren H4 ${h4.trend}, H1 ${h1.trend}, M15 ${m15.trend}.`);
  if (m15.structure.bos !== 'none') bits.push(`Break of structure ${m15.structure.bos} pada M15.`);
  if (m15.priceAction.pattern !== 'none') bits.push(`Pola price action: ${m15.priceAction.pattern.replace('_', ' ')}.`);
  if (m15.rsi14 !== null) bits.push(`RSI14 ${round(m15.rsi14, 1)}${m15.adx14 ? `, ADX ${round(m15.adx14, 1)}` : ''}.`);
  bits.push(`Skor ${scored.score}/100 → ${scored.status}.`);
  if (scored.status === 'NO_TRADE') bits.push('Tidak ada setup valid; sistem memilih NO_TRADE.');
  return bits.join(' ');
}

/* ---------- Risk engine ---------- */

export function calcLot({ balance, riskPercent, slDistance, instrument, accountCurrency = 'USD', rates = { USD: 1, IDR: 16000, EUR: 0.92, GBP: 0.79, JPY: 156 } }) {
  if (!balance || !slDistance) return 0;
  const riskAmount = (balance * riskPercent) / 100;
  const pipValuePerLot = instrument.contract * instrument.pip;
  const quoteRate = rates[instrument.quote] || 1;
  const accRate = rates[accountCurrency] || 1;
  const pipValueAcc = (pipValuePerLot / quoteRate) * accRate;
  const slPips = slDistance / instrument.pip;
  if (!slPips || !pipValueAcc) return 0;
  const lot = riskAmount / (slPips * pipValueAcc);
  return Math.max(0.01, Math.min(50, Number(lot.toFixed(2))));
}

function validateRisk({ account, signal, settings, openPositions, todayPnl }) {
  const reasons = [];
  if (settings.emergencyStop) reasons.push('Emergency stop aktif');
  if (!settings.autoTrading) reasons.push('Auto trading dimatikan');
  if (signal.status !== 'ELIGIBLE') reasons.push(`Skor sinyal ${signal.score} belum memenuhi ambang ${settings.minScore}`);
  if (signal.direction === 'NO_TRADE') reasons.push('Sinyal NO_TRADE');
  if (signal.spread > settings.maxSpread) reasons.push(`Spread ${signal.spread} melebihi batas ${settings.maxSpread}`);
  if (openPositions >= settings.maxOpenPositions) reasons.push(`Posisi terbuka ${openPositions} sudah mencapai batas ${settings.maxOpenPositions}`);
  const dailyLossLimit = -(account.balance * settings.maxDailyLoss) / 100;
  if (todayPnl <= dailyLossLimit) reasons.push('Batas kerugian harian tercapai');
  if (!signal.stopLoss || !signal.takeProfit) reasons.push('SL/TP tidak valid');

  const slDistance = signal.stopLoss ? Math.abs(signal.entry - signal.stopLoss) : 0;
  const lot = reasons.length ? 0 : calcLot({
    balance: account.balance,
    riskPercent: settings.riskPerTrade,
    slDistance,
    instrument: INSTRUMENTS.find((i) => i.short === signal.symbol),
    accountCurrency: account.currency || 'USD',
  });

  return { approved: reasons.length === 0, reasons, lot, riskAmount: (account.balance * settings.riskPerTrade) / 100 };
}

/* ---------- Data akses ---------- */

async function getSettings(db, ownerId) {
  const doc = await db.collection('ai_settings').findOne({ ownerId });
  return { ...DEFAULT_SETTINGS, ...(doc?.settings || {}) };
}

async function getAccounts(db, ownerId) {
  return db.collection('ai_accounts').find({ ownerId }).sort({ createdAt: 1 }).toArray();
}

async function getSeries(instrument) {
  return cached(`ai:series:${instrument.short}`, async () => {
    const [m15, h1, h4] = await Promise.all([
      fetchSeries(instrument.symbol, '15min', 260),
      fetchSeries(instrument.symbol, '1h', 260),
      fetchSeries(instrument.symbol, '4h', 260),
    ]);
    return { m15, h1, h4 };
  });
}

/* ---------- Routes ---------- */

r.get('/overview', async (req, res) => {
  try {
    const db = getDb();
    const ownerId = ownerOf(req);
    if (!ownerId) return res.status(401).json({ error: 'Sesi trader tidak ditemukan' });
    const [accounts, settings, positions, trades] = await Promise.all([
      getAccounts(db, ownerId),
      getSettings(db, ownerId),
      db.collection('ai_positions').find({ ownerId, status: 'open' }).toArray(),
      db.collection('ai_trades').find({ ownerId }).sort({ closedAt: -1 }).limit(200).toArray(),
    ]);

    const totalBalance = accounts.reduce((a, x) => a + (x.balance || 0), 0);
    const floating = positions.reduce((a, x) => a + (x.pnl || 0), 0);
    const today = new Date().toISOString().slice(0, 10);
    const todayTrades = trades.filter((t) => (t.closedAt || '').slice(0, 10) === today);
    const todayPnl = todayTrades.reduce((a, x) => a + (x.pnl || 0), 0);
    const wins = trades.filter((t) => t.pnl > 0).length;
    const grossProfit = trades.filter((t) => t.pnl > 0).reduce((a, x) => a + x.pnl, 0);
    const grossLoss = Math.abs(trades.filter((t) => t.pnl < 0).reduce((a, x) => a + x.pnl, 0));

    let peak = 0;
    let maxDD = 0;
    let equity = 0;
    [...trades].reverse().forEach((t) => {
      equity += t.pnl || 0;
      peak = Math.max(peak, equity);
      maxDD = Math.max(maxDD, peak - equity);
    });

    res.json({
      demoOnly: DEMO_ONLY,
      settings,
      accounts: accounts.map((a) => ({
        id: String(a._id),
        name: a.name,
        broker: a.broker,
        server: a.server,
        login: a.login,
        currency: a.currency,
        balance: a.balance,
        equity: a.equity ?? a.balance + positions.filter((p) => String(p.accountId) === String(a._id)).reduce((s, p) => s + (p.pnl || 0), 0),
        status: a.status,
        autoTrading: a.autoTrading !== false,
        demo: a.demo !== false,
        bridgeConnected: Boolean(a.bridge?.connected),
      })),
      stats: {
        totalAccounts: accounts.length,
        connected: accounts.filter((a) => a.status === 'connected').length,
        totalBalance: round(totalBalance, 2),
        totalEquity: round(totalBalance + floating, 2),
        floatingPnl: round(floating, 2),
        todayPnl: round(todayPnl, 2),
        openPositions: positions.length,
        totalTrades: trades.length,
        winRate: trades.length ? round((wins / trades.length) * 100, 1) : 0,
        profitFactor: grossLoss ? round(grossProfit / grossLoss, 2) : grossProfit ? 99 : 0,
        maxDrawdown: round(maxDD, 2),
        aiStatus: settings.emergencyStop ? 'STOPPED' : settings.autoTrading ? 'RUNNING' : 'PAUSED',
      },
    });
  } catch (e) {
    res.status(500).json({ error: 'Gagal memuat overview', detail: String(e.message).slice(0, 140) });
  }
});

r.get('/settings', async (req, res) => {
  const db = getDb();
  res.json(await getSettings(db, ownerOf(req)));
});

r.patch('/settings', async (req, res) => {
  const db = getDb();
  const ownerId = ownerOf(req);
  const current = await getSettings(db, ownerId);
  const body = req.body || {};
  const next = { ...current };
  ['riskPerTrade', 'riskReward', 'maxDailyLoss', 'maxOpenPositions', 'maxSpread', 'minScore', 'waitScore', 'cooldownAfterLoss'].forEach((k) => {
    if (body[k] !== undefined && Number.isFinite(Number(body[k]))) next[k] = Number(body[k]);
  });
  ['newsFilter', 'autoTrading', 'emergencyStop'].forEach((k) => {
    if (body[k] !== undefined) next[k] = Boolean(body[k]);
  });
  if (body.weights) next.weights = { ...current.weights, ...body.weights };
  await db.collection('ai_settings').updateOne({ ownerId }, { $set: { settings: next, updatedAt: new Date() } }, { upsert: true });
  res.json(next);
});

r.get('/accounts', async (req, res) => {
  const db = getDb();
  const accounts = await getAccounts(db, ownerOf(req));
  res.json({ accounts: accounts.map((a) => ({ ...a, _id: String(a._id), password: undefined })), demoOnly: DEMO_ONLY });
});

r.post('/accounts', async (req, res) => {
  const db = getDb();
  const { name, broker, server, login, password, balance, currency, accountType, leverage, confirmReal } = req.body || {};
  if (!name || !broker || !login) return res.status(400).json({ error: 'Nama, broker, dan login wajib diisi' });

  const isReal = accountType === 'real';
  if (isReal && confirmReal !== true) {
    return res.status(400).json({ error: 'Konfirmasi akun REAL wajib dicentang' });
  }

  const doc = {
    ownerId: ownerOf(req),
    name: String(name).slice(0, 60),
    broker: String(broker).slice(0, 60),
    server: String(server || '').slice(0, 60),
    login: String(login).slice(0, 40),
    passwordHash: password ? Buffer.from(String(password)).toString('base64') : null,
    balance: Number(balance) || (isReal ? 0 : 10000),
    currency: currency || 'USD',
    leverage: leverage ? String(leverage).slice(0, 12) : '',
    demo: !isReal,
    /* Akun real belum bisa dieksekusi sampai bridge MT5 terhubung. */
    status: isReal ? 'pending' : 'connected',
    bridge: isReal ? { connected: false, lastSeenAt: null, version: '' } : null,
    autoTrading: !isReal,
    createdAt: new Date(),
  };
  const out = await db.collection('ai_accounts').insertOne(doc);
  res.status(201).json({ id: String(out.insertedId), ...doc, passwordHash: undefined });
});

/* ---------- Bridge MT5 (koneksi akun real) ---------- */

const BRIDGE_TOKEN = process.env.MT5_BRIDGE_TOKEN || '';

function bridgeAuthorized(req) {
  if (!BRIDGE_TOKEN) return false;
  const header = req.headers['x-bridge-token'] || '';
  return header === BRIDGE_TOKEN;
}

/* Heartbeat dari bridge: menandai akun real terhubung + sinkron balance/equity. */
bridge.post('/heartbeat', async (req, res) => {
  if (!bridgeAuthorized(req)) return res.status(401).json({ error: 'Bridge token tidak valid' });
  const db = getDb();
  const { login, broker, balance, equity, currency, version } = req.body || {};
  if (!login) return res.status(400).json({ error: 'login wajib diisi' });
  const account = await db.collection('ai_accounts').findOne({ login: String(login), demo: false });
  if (!account) return res.status(404).json({ error: 'Akun real tidak terdaftar' });
  const patch = {
    status: 'connected',
    bridge: { connected: true, lastSeenAt: new Date(), version: String(version || '').slice(0, 40) },
  };
  if (Number.isFinite(Number(balance))) patch.balance = Number(balance);
  if (Number.isFinite(Number(equity))) patch.equity = Number(equity);
  if (currency) patch.currency = String(currency).slice(0, 8);
  if (broker) patch.broker = String(broker).slice(0, 60);
  await db.collection('ai_accounts').updateOne({ _id: account._id }, { $set: patch });
  res.json({ ok: true, accountId: String(account._id) });
});

/* Bridge mengambil order yang menunggu eksekusi nyata. */
bridge.get('/orders', async (req, res) => {
  if (!bridgeAuthorized(req)) return res.status(401).json({ error: 'Bridge token tidak valid' });
  const db = getDb();
  const rows = await db.collection('ai_bridge_orders').find({ status: 'queued' }).sort({ createdAt: 1 }).limit(20).toArray();
  res.json({ orders: rows.map((o) => ({ ...o, _id: String(o._id) })) });
});

/* Bridge melaporkan hasil eksekusi order nyata. */
bridge.post('/orders/:id/result', async (req, res) => {
  if (!bridgeAuthorized(req)) return res.status(401).json({ error: 'Bridge token tidak valid' });
  const db = getDb();
  const { ObjectId } = await import('mongodb');
  const { ok, ticket, price, error } = req.body || {};
  await db.collection('ai_bridge_orders').updateOne(
    { _id: new ObjectId(req.params.id) },
    { $set: { status: ok ? 'filled' : 'failed', ticket: ticket || null, price: Number(price) || null, error: error || null, completedAt: new Date() } },
  );
  res.json({ ok: true });
});

r.patch('/accounts/:id', async (req, res) => {
  const db = getDb();
  const { ObjectId } = await import('mongodb');
  const patch = {};
  ['name', 'broker', 'server', 'login', 'currency', 'leverage'].forEach((k) => {
    if (req.body?.[k] !== undefined) patch[k] = String(req.body[k]).slice(0, 60);
  });
  if (req.body?.balance !== undefined) patch.balance = Number(req.body.balance) || 0;
  if (req.body?.autoTrading !== undefined) patch.autoTrading = Boolean(req.body.autoTrading);
  if (req.body?.status !== undefined) patch.status = req.body.status === 'connected' ? 'connected' : 'disconnected';
  await db.collection('ai_accounts').updateOne({ _id: new ObjectId(req.params.id), ownerId: ownerOf(req) }, { $set: patch });
  res.json({ ok: true });
});

r.delete('/accounts/:id', async (req, res) => {
  const db = getDb();
  const { ObjectId } = await import('mongodb');
  await db.collection('ai_accounts').deleteOne({ _id: new ObjectId(req.params.id), ownerId: ownerOf(req) });
  res.json({ ok: true });
});

r.get('/signals', async (req, res) => {
  try {
    const db = getDb();
    const ownerId = ownerOf(req);
    const settings = await getSettings(db, ownerId);
    const only = String(req.query.symbols || '').split(',').map((x) => x.trim().toUpperCase()).filter(Boolean);
    const targets = only.length ? INSTRUMENTS.filter((i) => only.includes(i.short)) : INSTRUMENTS.slice(0, 4);

    const signals = [];
    for (const instrument of targets) {
      try {
        const tf = await getSeries(instrument);
        if (!tf.m15.length || !tf.h1.length || !tf.h4.length) continue;
        signals.push(buildSignal(instrument, tf, settings));
      } catch {
        /* lewati instrumen yang datanya gagal */
      }
    }
    signals.sort((a, b) => b.score - a.score);
    res.json({ signals, settings, demoOnly: DEMO_ONLY, generatedAt: new Date().toISOString() });
  } catch (e) {
    res.status(502).json({ error: 'Gagal membuat sinyal', detail: String(e.message).slice(0, 140) });
  }
});

r.post('/signals/:id/execute', async (req, res) => {
  try {
    const db = getDb();
    const ownerId = ownerOf(req);
    const settings = await getSettings(db, ownerId);
    const signal = req.body?.signal;
    if (!signal) return res.status(400).json({ error: 'Data sinyal wajib dikirim' });

    const accounts = await getAccounts(db, ownerId);
    if (!accounts.length) return res.status(400).json({ error: 'Belum ada akun demo terdaftar' });

    const today = new Date().toISOString().slice(0, 10);
    const results = [];
    for (const account of accounts) {
      const openPositions = await db.collection('ai_positions').countDocuments({ ownerId, accountId: String(account._id), status: 'open' });
      const trades = await db.collection('ai_trades').find({ ownerId, accountId: String(account._id) }).toArray();
      const todayPnl = trades.filter((t) => (t.closedAt || '').slice(0, 10) === today).reduce((a, x) => a + (x.pnl || 0), 0);
      const check = validateRisk({ account, signal, settings, openPositions, todayPnl });

      /* Akun REAL: order tidak dieksekusi di sini, tetapi diantrikan untuk
         bridge MT5. Tanpa bridge terhubung, order ditolak. */
      if (!account.demo) {
        const bridgeUp = Boolean(account.bridge?.connected);
        if (!bridgeUp) {
          check.approved = false;
          check.lot = 0;
          check.reasons = [...check.reasons, 'Bridge MT5 belum terhubung untuk akun real ini'];
        } else if (check.approved) {
          await db.collection('ai_bridge_orders').insertOne({
            ownerId,
            accountId: String(account._id),
            login: account.login,
            broker: account.broker,
            symbol: signal.symbol,
            direction: signal.direction,
            lot: check.lot,
            entry: signal.entry,
            stopLoss: signal.stopLoss,
            takeProfit: signal.takeProfit,
            status: 'queued',
            createdAt: new Date(),
          });
        }
      }

      const execution = {
        ownerId,
        signalId: signal.id,
        accountId: String(account._id),
        accountName: account.name,
        symbol: signal.symbol,
        direction: signal.direction,
        approved: check.approved,
        reasons: check.reasons,
        lot: check.lot,
        riskAmount: round(check.riskAmount, 2),
        entry: signal.entry,
        stopLoss: signal.stopLoss,
        takeProfit: signal.takeProfit,
        createdAt: new Date(),
        demoOnly: Boolean(account.demo),
      };
      await db.collection('ai_executions').insertOne(execution);

      if (check.approved && account.demo) {
        await db.collection('ai_positions').insertOne({
          ownerId,
          accountId: String(account._id),
          signalId: signal.id,
          symbol: signal.symbol,
          direction: signal.direction,
          lot: check.lot,
          entry: signal.entry,
          stopLoss: signal.stopLoss,
          takeProfit: signal.takeProfit,
          pnl: 0,
          status: 'open',
          openedAt: new Date(),
          demoOnly: DEMO_ONLY,
        });
      }
      results.push({ account: account.name, ...check });
    }

    await db.collection('ai_signals').insertOne({ ownerId, ...signal, executedAt: new Date(), results });
    res.json({ signalId: signal.id, results, demoOnly: DEMO_ONLY });
  } catch (e) {
    res.status(500).json({ error: 'Gagal mengeksekusi sinyal', detail: String(e.message).slice(0, 140) });
  }
});

r.get('/positions', async (req, res) => {
  const db = getDb();
  const positions = await db.collection('ai_positions').find({ ownerId: ownerOf(req), status: 'open' }).sort({ openedAt: -1 }).toArray();
  res.json({ positions: positions.map((p) => ({ ...p, _id: String(p._id) })) });
});

r.post('/positions/:id/close', async (req, res) => {
  const db = getDb();
  const { ObjectId } = await import('mongodb');
  const ownerId = ownerOf(req);
  const pos = await db.collection('ai_positions').findOne({ _id: new ObjectId(req.params.id), ownerId });
  if (!pos) return res.status(404).json({ error: 'Posisi tidak ditemukan' });

  const instrument = INSTRUMENTS.find((i) => i.short === pos.symbol);
  const exit = Number(req.body?.price) || pos.entry;
  const dir = pos.direction === 'SELL' ? -1 : 1;
  const pnl = round((exit - pos.entry) * dir * (instrument?.contract || 100) * pos.lot, 2);

  await db.collection('ai_positions').updateOne({ _id: pos._id }, { $set: { status: 'closed', closedAt: new Date(), exit, pnl } });
  await db.collection('ai_trades').insertOne({
    ownerId,
    accountId: pos.accountId,
    signalId: pos.signalId,
    symbol: pos.symbol,
    direction: pos.direction,
    lot: pos.lot,
    entry: pos.entry,
    exit,
    pnl,
    openedAt: pos.openedAt,
    closedAt: new Date(),
    demoOnly: DEMO_ONLY,
  });
  res.json({ ok: true, pnl });
});

r.get('/trades', async (req, res) => {
  const db = getDb();
  const trades = await db.collection('ai_trades').find({ ownerId: ownerOf(req) }).sort({ closedAt: -1 }).limit(100).toArray();
  res.json({ trades: trades.map((t) => ({ ...t, _id: String(t._id) })) });
});

r.get('/executions', async (req, res) => {
  const db = getDb();
  const rows = await db.collection('ai_executions').find({ ownerId: ownerOf(req) }).sort({ createdAt: -1 }).limit(60).toArray();
  res.json({ executions: rows.map((x) => ({ ...x, _id: String(x._id) })) });
});

r.get('/performance', async (req, res) => {
  const db = getDb();
  const ownerId = ownerOf(req);
  const trades = await db.collection('ai_trades').find({ ownerId }).toArray();
  const bySymbol = {};
  const bySession = { Sydney: 0, Tokyo: 0, London: 0, 'New York': 0 };
  trades.forEach((t) => {
    bySymbol[t.symbol] = bySymbol[t.symbol] || { trades: 0, pnl: 0, wins: 0 };
    bySymbol[t.symbol].trades += 1;
    bySymbol[t.symbol].pnl = round(bySymbol[t.symbol].pnl + (t.pnl || 0), 2);
    if (t.pnl > 0) bySymbol[t.symbol].wins += 1;
    const h = new Date(t.closedAt).getUTCHours();
    const session = h >= 21 || h < 6 ? 'Sydney' : h < 9 ? 'Tokyo' : h < 16 ? 'London' : 'New York';
    bySession[session] = round(bySession[session] + (t.pnl || 0), 2);
  });
  const wins = trades.filter((t) => t.pnl > 0);
  const losses = trades.filter((t) => t.pnl < 0);
  const grossProfit = wins.reduce((a, x) => a + x.pnl, 0);
  const grossLoss = Math.abs(losses.reduce((a, x) => a + x.pnl, 0));
  res.json({
    totalTrades: trades.length,
    wins: wins.length,
    losses: losses.length,
    winRate: trades.length ? round((wins.length / trades.length) * 100, 1) : 0,
    grossProfit: round(grossProfit, 2),
    grossLoss: round(grossLoss, 2),
    netProfit: round(grossProfit - grossLoss, 2),
    profitFactor: grossLoss ? round(grossProfit / grossLoss, 2) : grossProfit ? 99 : 0,
    expectancy: trades.length ? round((grossProfit - grossLoss) / trades.length, 2) : 0,
    bySymbol,
    bySession,
  });
});

export { bridge };
export default r;
