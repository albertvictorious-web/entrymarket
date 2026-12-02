import { getCalendar } from '../data.js';
import { esc } from '../utils.js';
import { skeleton } from '../ui.js';
import { icons } from '../icons.js';
import { t, i18n } from '../i18n.js';
import { openAlertsSheet } from '../alerts.js';

const IMPACT_LABEL = { High: 'High', Medium: 'Medium', Low: 'Low', Holiday: 'Holiday' };

export async function renderCalendar(view) {
  view.innerHTML = `<div class="page">
    <div class="page-head">
      <h1>${t('Kalender Ekonomi')}</h1>
      <p>${t('Agenda ekonomi dunia dengan dampak terhadap pasar.')}</p>
      <button class="btn btn-glass btn-sm cal-alert-btn" type="button" data-cal-alerts>
        ${icons.bell} ${t('Atur notifikasi agenda')}
      </button>
    </div>

    <div class="seg-tabs" id="week-tabs">
      <button class="seg-tab active" data-week="thisweek">${t('Minggu ini')}</button>
      <button class="seg-tab" data-week="nextweek">${t('Minggu depan')}</button>
    </div>

    <div class="chip-scroll" id="impact-chips">
      <button class="chip active" data-impact="all">${t('Semua')}</button>
      <button class="chip" data-impact="high"><i class="impact-dot High"></i> ${t('High')}</button>
      <button class="chip" data-impact="medium"><i class="impact-dot Medium"></i> ${t('Medium')}</button>
      <button class="chip" data-impact="low"><i class="impact-dot Low"></i> ${t('Low')}</button>
    </div>

    <div class="day-scroll" id="cal-days"></div>
    <div id="cal-body">${skeleton(220)}</div>
  </div>`;

  view.querySelector('[data-cal-alerts]')?.addEventListener('click', openAlertsSheet);

  const body = view.querySelector('#cal-body');
  const daysBox = view.querySelector('#cal-days');
  let week = 'thisweek';
  let impact = 'all';
  let day = null;

  view.querySelectorAll('#week-tabs .seg-tab').forEach((b) => {
    b.addEventListener('click', () => {
      week = b.dataset.week;
      day = null;
      view.querySelectorAll('#week-tabs .seg-tab').forEach((x) => x.classList.toggle('active', x === b));
      load();
    });
  });

  view.querySelectorAll('#impact-chips .chip').forEach((b) => {
    b.addEventListener('click', () => {
      impact = b.dataset.impact;
      view.querySelectorAll('#impact-chips .chip').forEach((x) => x.classList.toggle('active', x === b));
      load();
    });
  });

  async function load() {
    body.innerHTML = skeleton(220);
    try {
      const params = { week, impact };
      if (day) params.day = day;
      const data = await getCalendar(params);
      day = data.day;

      daysBox.innerHTML = (data.days || []).map((d) => {
        const dt = new Date(`${d}T00:00:00`);
        const count = (data.all || []).filter((e) => e.date === d).length;
        return `<button class="day-pill${d === day ? ' active' : ''}" data-day="${d}">
          <span>${dt.toLocaleDateString(i18n.locale, { weekday: 'short' })}</span>
          <strong>${dt.getDate()}</strong>
          <i>${count}</i>
        </button>`;
      }).join('');

      daysBox.querySelectorAll('.day-pill').forEach((b) => {
        b.addEventListener('click', () => {
          day = b.dataset.day;
          daysBox.querySelectorAll('.day-pill').forEach((x) => x.classList.toggle('active', x === b));
          load();
        });
      });

      const events = data.events || [];
      body.innerHTML = events.length ? events.map((e) => `
        <div class="cal-card impact-${e.impact}">
          <div class="cc-head">
            <span class="cc-time">${e.time}</span>
            <span class="cc-cur">${esc(e.currency)}</span>
            <span class="cc-impact"><i class="impact-dot ${e.impact}"></i>${t(IMPACT_LABEL[e.impact] || e.impact)}</span>
          </div>
          <h3>${esc(e.event)}</h3>
          <div class="cc-vals">
            <div><span>${t('Actual')}</span><strong>${esc(e.actual || '—')}</strong></div>
            <div><span>${t('Forecast')}</span><strong>${esc(e.forecast || '—')}</strong></div>
            <div><span>${t('Previous')}</span><strong>${esc(e.previous || '—')}</strong></div>
          </div>
        </div>`).join('') : `<div class="empty">${t('Tidak ada event pada filter ini')}</div>`;
    } catch (e) {
      body.innerHTML = `<div class="empty">${esc(e.message)}</div>`;
    }
  }

  load();
}
