import { getNews } from '../data.js';
import { icons } from '../icons.js';
import { esc, timeAgo } from '../utils.js';
import { skeleton } from '../ui.js';
import { t } from '../i18n.js';

export async function renderNews(view) {
  view.innerHTML = `<div class="page">
    <div class="page-head">
      <h1>${t('Berita Pasar')}</h1>
      <p>${t('Agregasi berita global dan lokal dari sumber terpercaya.')}</p>
    </div>

    <div class="seg-tabs" id="scope-tabs">
      <button class="seg-tab active" data-scope="all">${t('Semua')}</button>
      <button class="seg-tab" data-scope="global">${t('Global')}</button>
      <button class="seg-tab" data-scope="local">${t('Lokal')}</button>
    </div>

    <div class="chip-scroll" id="news-cats"></div>
    <div id="news-body">${skeleton(200)}</div>
  </div>`;

  const body = view.querySelector('#news-body');
  const catsBox = view.querySelector('#news-cats');
  let scope = 'all';
  let category = 'all';

  view.querySelectorAll('#scope-tabs .seg-tab').forEach((b) => {
    b.addEventListener('click', () => {
      scope = b.dataset.scope;
      view.querySelectorAll('#scope-tabs .seg-tab').forEach((x) => x.classList.toggle('active', x === b));
      load();
    });
  });

  async function load() {
    body.innerHTML = skeleton(200);
    try {
      const data = await getNews({ scope, category });
      if (data.categories) {
        catsBox.innerHTML = data.categories.map((c) => `
          <button class="chip${c.id === category ? ' active' : ''}" data-cat="${c.id}">${t(c.label)}</button>`).join('');
        catsBox.querySelectorAll('.chip').forEach((b) => {
          b.addEventListener('click', () => {
            category = b.dataset.cat;
            load();
          });
        });
      }
      const items = data.items || [];
      body.innerHTML = items.length ? items.map((n) => `
        <a class="news-card has-thumb" href="${esc(n.link)}" target="_blank" rel="noopener">
          <div class="nc-thumb">
            ${n.image
              ? `<img src="${esc(n.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentElement.classList.add('no-img');this.remove()" />`
              : ''}
            <span class="nc-thumb-fallback">${icons.news}</span>
          </div>
          <div class="nc-content">
            <div class="nc-top">
              <span class="nc-src">${esc(n.source)}</span>
              <span class="nc-scope ${n.scope}">${n.scope === 'local' ? t('Lokal') : t('Global')}</span>
            </div>
            <h3>${esc(n.title)}</h3>
            ${n.summary ? `<p>${esc(n.summary)}</p>` : ''}
            <div class="nc-foot">
              <span class="nc-time">${timeAgo(n.published)}</span>
              <span class="nc-tags">${(n.tags || []).slice(0, 2).map((tag) => `<i>${esc(t(tag))}</i>`).join('')}</span>
            </div>
          </div>
        </a>`).join('') : `<div class="empty">${t('Belum ada berita untuk filter ini')}</div>`;
    } catch (e) {
      body.innerHTML = `<div class="empty">${esc(e.message)}</div>`;
    }
  }

  load();
}
