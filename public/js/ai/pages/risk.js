import { api } from '../api.js';
import { icons } from '../icons.js';
import { toast } from '../ui.js';
import { card, loading, errorCard } from '../components.js';

const FIELDS = [
  ['riskPerTrade', 'Risk per Trade (%)'],
  ['riskReward', 'Risk : Reward (1:x)'],
  ['maxDailyLoss', 'Max Daily Loss (%)'],
  ['maxOpenPositions', 'Max Open Positions'],
  ['maxSpread', 'Max Spread (pips)'],
  ['minScore', 'Min Score Entry'],
  ['waitScore', 'Min Score Wait'],
  ['cooldownAfterLoss', 'Cooldown setelah loss (trade)'],
];

export async function renderRisk(root, ctx) {
  root.innerHTML = loading('Memuat pengaturan…');
  try {
    const settings = await api.get('/ai-trading/settings');
    root.innerHTML = `
      ${card('Risk Management', 'Berlaku untuk semua akun', `<form id="risk-form" class="form-grid">
        ${FIELDS.map(([k, label]) => `<div class="field"><label>${label}</label><input name="${k}" type="number" step="0.1" value="${settings[k]}" /></div>`).join('')}
        <div class="field field-action"><button class="btn btn-primary" type="submit">${icons.check} Simpan</button></div>
      </form>`)}

      ${card('Bobot Signal Scoring', 'Total 100%', `<div class="grid grid-3">
        ${Object.entries(settings.weights).map(([k, v]) => `<div class="weight-row"><span>${k}</span><strong>${v}%</strong></div>`).join('')}
      </div>`)}

      ${card('Saklar Sistem', '', `<div class="switch-list">
        <label class="switch-row"><span>Auto Trading</span><input type="checkbox" id="sw-auto" ${settings.autoTrading ? 'checked' : ''} /></label>
        <label class="switch-row"><span>News Filter</span><input type="checkbox" id="sw-news" ${settings.newsFilter ? 'checked' : ''} /></label>
        <label class="switch-row"><span>Emergency Stop</span><input type="checkbox" id="sw-stop" ${settings.emergencyStop ? 'checked' : ''} /></label>
      </div>`)}`;

    root.querySelector('#risk-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        await api.patch('/ai-trading/settings', Object.fromEntries(new FormData(e.currentTarget).entries()));
        toast('Pengaturan risiko disimpan', 'success');
      } catch (err) {
        toast(err.message, 'error');
      }
    });

    const bind = (id, key) => {
      root.querySelector(id).addEventListener('change', async (e) => {
        try {
          await api.patch('/ai-trading/settings', { [key]: e.target.checked });
          toast('Pengaturan diperbarui', 'success');
        } catch (err) {
          toast(err.message, 'error');
        }
      });
    };
    bind('#sw-auto', 'autoTrading');
    bind('#sw-news', 'newsFilter');
    bind('#sw-stop', 'emergencyStop');
  } catch (e) {
    root.innerHTML = errorCard(e.message);
  }
}
