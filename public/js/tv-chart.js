/* Widget chart TradingView (tampilan sama seperti chart KVB).
   Hanya untuk analisa — tidak ada panel buy/sell. */
export function mountTradingViewChart(el, symbol, { interval = '60', height = '100%' } = {}) {
  if (!el) return;
  el.innerHTML = `<div class="tradingview-widget-container" style="height:${height};width:100%">
    <div class="tradingview-widget-container__widget" style="height:100%;width:100%"></div>
  </div>`;
  const script = document.createElement('script');
  script.src = 'https://s3.tradingview.com/external-embedding/embed-widget-advanced-chart.js';
  script.async = true;
  script.innerHTML = JSON.stringify({
    autosize: true,
    symbol,
    interval,
    timezone: 'Asia/Jakarta',
    theme: 'dark',
    style: '1',
    locale: 'id',
    allow_symbol_change: false,
    withdateranges: true,
    details: false,
    hotlist: false,
    calendar: false,
    hide_side_toolbar: false,
    support_host: 'https://www.tradingview.com',
  });
  el.querySelector('.tradingview-widget-container').appendChild(script);
}
