import { icons } from './icons.js';
import { LANGS, i18n, t } from './i18n.js';

export function langButton() {
  const meta = i18n.meta;
  return `<button class="icon-btn lang-btn" id="lang-btn" aria-label="${t('Pilih bahasa')}" title="${t('Bahasa')}">
    <span class="lang-flag">${meta.flag}</span>
    <span class="lang-code">${meta.short}</span>
  </button>`;
}

export function openLangSheet(onPick) {
  const root = document.getElementById('modal-root');
  const backdrop = document.createElement('div');
  backdrop.className = 'sheet-backdrop';
  backdrop.innerHTML = `
    <div class="sheet lang-sheet" role="dialog" aria-modal="true">
      <div class="sheet-grab"></div>
      <div class="sheet-head">
        <h3>${t('Pilih bahasa')}</h3>
        <button class="icon-btn" data-close aria-label="${t('Tutup')}">${icons.close}</button>
      </div>
      <div class="sheet-body">
        <div class="lang-list">
          ${LANGS.map((l) => `
            <button class="lang-item${l.id === i18n.lang ? ' active' : ''}" data-lang="${l.id}">
              <span class="li-flag">${l.flag}</span>
              <span class="li-label">${l.label}</span>
              <span class="li-check">${icons.check}</span>
            </button>`).join('')}
        </div>
      </div>
    </div>`;
  root.appendChild(backdrop);
  requestAnimationFrame(() => backdrop.classList.add('in'));

  const close = () => {
    backdrop.classList.remove('in');
    setTimeout(() => backdrop.remove(), 200);
  };
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop || e.target.closest('[data-close]')) close();
  });
  const pick = (lang) => {
    close();
    /* Selalu terapkan pilihan, termasuk kembali ke Bahasa Indonesia. */
    i18n.set(lang);
    if (onPick) onPick(lang);
  };

  backdrop.querySelectorAll('.lang-item').forEach((b) => {
    b.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      pick(b.dataset.lang);
    });
    b.addEventListener('pointerup', (e) => {
      e.preventDefault();
      e.stopPropagation();
      pick(b.dataset.lang);
    });
  });
}
