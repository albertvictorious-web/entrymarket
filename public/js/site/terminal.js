import { t } from './i18n.js';

/* Ilustrasi terminal trading: harga bergerak, order BUY/SELL, lalu close profit. */

const SYMBOLS = [
  { id: 'XAUUSD', base: 3659.7, digits: 2, step: 0.9 },
  { id: 'EURUSD', base: 1.0931, digits: 4, step: 0.0004 },
  { id: 'BTCUSD', base: 96420, digits: 0, step: 26 },
];

const CANDLES = 26;
const TICK_MS = 620;

const fmt = (v, digits) =>
  v.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits });

export function tradingTerminal() {
  return `<section class="tt" id="tt" aria-hidden="true">
    <div class="tt-head">
      <span class="tt-live"><i></i>LIVE</span>
      <span class="tt-sym" id="tt-sym">XAUUSD</span>
      <span class="tt-price" id="tt-price">—</span>
      <span class="tt-chg" id="tt-chg">+0.00%</span>
      <span class="tt-spacer"></span>
      <span class="tt-tag">${t('Terminal Trader')}</span>
    </div>

    <div class="tt-chart">
      <svg class="tt-svg" id="tt-svg" viewBox="0 0 320 120" preserveAspectRatio="none"></svg>
      <div class="tt-grid"></div>
      <div class="tt-level" id="tt-level"><span></span></div>
      <div class="tt-marker" id="tt-marker"><i></i><b></b></div>
      <div class="tt-flash" id="tt-flash"></div>
    </div>

    <div class="tt-actions">
      <button class="tt-btn buy" id="tt-buy" tabindex="-1"><span>BUY</span><b id="tt-buy-px">—</b></button>
      <button class="tt-btn sell" id="tt-sell" tabindex="-1"><span>SELL</span><b id="tt-sell-px">—</b></button>
    </div>

    <div class="tt-ticket" id="tt-ticket">
      <span class="tt-ticket-side" id="tt-ticket-side">BUY</span>
      <span class="tt-ticket-lot">0.10 lot</span>
      <span class="tt-ticket-px" id="tt-ticket-px">—</span>
      <span class="tt-ticket-pnl" id="tt-ticket-pnl">+0.00</span>
    </div>

    <div class="tt-toast" id="tt-toast"><b id="tt-toast-title">CLOSE PROFIT</b><span id="tt-toast-val">+0.00</span></div>
  </section>`;
}

export function mountTradingTerminal(root) {
  const el = root.querySelector('#tt');
  if (!el) return () => {};

  const $ = (id) => el.querySelector(`#${id}`);
  const svg = $('tt-svg');
  const priceEl = $('tt-price');
  const chgEl = $('tt-chg');
  const symEl = $('tt-sym');
  const levelEl = $('tt-level');
  const markerEl = $('tt-marker');
  const flashEl = $('tt-flash');
  const ticketEl = $('tt-ticket');
  const ticketSide = $('tt-ticket-side');
  const ticketPx = $('tt-ticket-px');
  const ticketPnl = $('tt-ticket-pnl');
  const toastEl = $('tt-toast');
  const toastTitle = $('tt-toast-title');
  const toastVal = $('tt-toast-val');
  const buyBtn = $('tt-buy');
  const sellBtn = $('tt-sell');

  let symIndex = 0;
  let sym = SYMBOLS[0];
  let price = sym.base;
  let open = sym.base;
  let candles = [];
  let side = null;
  let timer = null;
  let cycle = 0;
  let stopped = false;

  const W = 320;
  const H = 120;

  function seed() {
    candles = [];
    price = sym.base;
    for (let i = 0; i < CANDLES; i += 1) {
      const drift = (Math.random() - 0.45) * sym.step * 2.2;
      const o = price;
      const c = o + drift;
      const hi = Math.max(o, c) + Math.random() * sym.step;
      const lo = Math.min(o, c) - Math.random() * sym.step;
      candles.push({ o, c, hi, lo });
      price = c;
    }
  }

  function bounds() {
    const hi = Math.max(...candles.map((k) => k.hi));
    const lo = Math.min(...candles.map((k) => k.lo));
    const pad = (hi - lo) * 0.12 || sym.step;
    return { hi: hi + pad, lo: lo - pad };
  }

  function yOf(v, b) {
    return H - ((v - b.lo) / (b.hi - b.lo)) * H;
  }

  function draw() {
    const b = bounds();
    const slot = W / CANDLES;
    const bodyW = Math.max(2.4, slot * 0.52);
    let out = '';
    candles.forEach((k, i) => {
      const x = i * slot + slot / 2;
      const up = k.c >= k.o;
      const color = up ? '#22c55e' : '#f43f5e';
      const yHi = yOf(k.hi, b);
      const yLo = yOf(k.lo, b);
      const yO = yOf(k.o, b);
      const yC = yOf(k.c, b);
      const top = Math.min(yO, yC);
      const h = Math.max(1.4, Math.abs(yC - yO));
      out += `<line x1="${x.toFixed(1)}" y1="${yHi.toFixed(1)}" x2="${x.toFixed(1)}" y2="${yLo.toFixed(1)}" stroke="${color}" stroke-width="1" opacity="0.55"/>`;
      out += `<rect x="${(x - bodyW / 2).toFixed(1)}" y="${top.toFixed(1)}" width="${bodyW.toFixed(1)}" height="${h.toFixed(1)}" rx="0.8" fill="${color}" opacity="${up ? 0.95 : 0.9}"/>`;
    });

    const last = candles[candles.length - 1];
    const yLast = yOf(last.c, b);
    out += `<line x1="0" y1="${yLast.toFixed(1)}" x2="${W}" y2="${yLast.toFixed(1)}" stroke="${last.c >= last.o ? '#22c55e' : '#f43f5e'}" stroke-width="1" stroke-dasharray="4 4" opacity="0.5"/>`;
    out += `<circle cx="${W - 3}" cy="${yLast.toFixed(1)}" r="2.6" fill="${last.c >= last.o ? '#22c55e' : '#f43f5e'}"/>`;
    svg.innerHTML = out;

    const pct = ((last.c - candles[0].o) / candles[0].o) * 100;
    priceEl.textContent = fmt(last.c, sym.digits);
    chgEl.textContent = `${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%`;
    chgEl.className = `tt-chg ${pct >= 0 ? 'up' : 'down'}`;
    symEl.textContent = sym.id;

    const buyPx = last.c + sym.step * 0.2;
    const sellPx = last.c - sym.step * 0.2;
    $('tt-buy-px').textContent = fmt(buyPx, sym.digits);
    $('tt-sell-px').textContent = fmt(sellPx, sym.digits);

    if (side) {
      const pnl = (side === 'buy' ? last.c - open : open - last.c) / sym.step;
      ticketPnl.textContent = `${pnl >= 0 ? '+' : ''}${pnl.toFixed(2)}`;
      ticketPnl.className = `tt-ticket-pnl ${pnl >= 0 ? 'up' : 'down'}`;
      const yOpen = yOf(open, b);
      levelEl.style.top = `${(yOpen / H) * 100}%`;
      levelEl.className = `tt-level show ${side}`;
      markerEl.style.top = `${(yLast / H) * 100}%`;
      markerEl.className = `tt-marker show ${side}`;
      markerEl.querySelector('b').textContent = side === 'buy' ? 'BUY' : 'SELL';
    } else {
      levelEl.className = 'tt-level';
      markerEl.className = 'tt-marker';
    }
  }

  function tick() {
    const last = candles[candles.length - 1];
    const drift = (Math.random() - 0.48) * sym.step * 1.6;
    const o = last.c;
    const c = o + drift;
    const hi = Math.max(o, c) + Math.random() * sym.step * 0.6;
    const lo = Math.min(o, c) - Math.random() * sym.step * 0.6;
    candles.push({ o, c, hi, lo });
    if (candles.length > CANDLES) candles.shift();
    draw();
  }

  function flash(kind) {
    flashEl.className = `tt-flash ${kind}`;
    // restart animation
    void flashEl.offsetWidth;
    flashEl.classList.add('on');
    setTimeout(() => flashEl.classList.remove('on'), 520);
  }

  function openPosition(kind) {
    if (side) return;
    side = kind;
    open = candles[candles.length - 1].c;
    ticketSide.textContent = kind === 'buy' ? 'BUY' : 'SELL';
    ticketSide.className = `tt-ticket-side ${kind}`;
    ticketPx.textContent = fmt(open, sym.digits);
    ticketPnl.textContent = '+0.00';
    ticketEl.className = `tt-ticket show ${kind}`;
    (kind === 'buy' ? buyBtn : sellBtn).classList.add('pressed');
    flash(kind);
    draw();
  }

  function closePosition() {
    if (!side) return;
    const last = candles[candles.length - 1].c;
    const pnl = (side === 'buy' ? last - open : open - last) / sym.step;
    const win = pnl >= 0;
    toastTitle.textContent = win ? 'CLOSE PROFIT' : 'CLOSE LOSS';
    toastVal.textContent = `${win ? '+' : ''}${pnl.toFixed(2)}`;
    toastEl.className = `tt-toast show ${win ? 'win' : 'loss'}`;
    flash(win ? 'win' : 'loss');
    buyBtn.classList.remove('pressed');
    sellBtn.classList.remove('pressed');
    side = null;
    setTimeout(() => {
      ticketEl.className = 'tt-ticket';
      levelEl.className = 'tt-level';
      markerEl.className = 'tt-marker';
    }, 260);
    setTimeout(() => { toastEl.className = 'tt-toast'; }, 1500);
  }

  function nextSymbol() {
    symIndex = (symIndex + 1) % SYMBOLS.length;
    sym = SYMBOLS[symIndex];
    seed();
    draw();
  }

  function loop() {
    if (stopped) return;
    cycle += 1;
    tick();

    if (cycle % 14 === 0) {
      nextSymbol();
    } else if (cycle % 14 === 3) {
      openPosition(Math.random() > 0.45 ? 'buy' : 'sell');
    } else if (cycle % 14 === 10) {
      closePosition();
    }

    timer = setTimeout(loop, TICK_MS);
  }

  seed();
  draw();
  timer = setTimeout(loop, 700);

  const onVisibility = () => {
    if (document.hidden) {
      clearTimeout(timer);
    } else if (!stopped) {
      clearTimeout(timer);
      timer = setTimeout(loop, 400);
    }
  };
  document.addEventListener('visibilitychange', onVisibility);

  return () => {
    stopped = true;
    clearTimeout(timer);
    document.removeEventListener('visibilitychange', onVisibility);
  };
}
