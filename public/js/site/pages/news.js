import { getNews } from '../data.js';
import { EDU_CATEGORIES, getEduArticles, getEduArticle } from '../edu.js';
import { icons } from '../icons.js';
import { esc, timeAgo } from '../utils.js';
import { skeleton, openSheet } from '../ui.js';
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
      <button class="seg-tab" data-scope="edu">${t('Edukasi')}</button>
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

  function openArticle(id) {
    const a = getEduArticle(id);
    if (!a) return;
    openSheet({
      title: t('Edukasi Entry Market'),
      body: `<div class="edu-sheet">
        <img class="edu-sheet-img" src="${esc(a.image)}" alt="${esc(a.title)}" loading="lazy" />
        <span class="edu-sheet-cat">${t(EDU_CATEGORIES.find((c) => c.id === a.category)?.label || 'Edukasi')}</span>
        <h2 class="edu-sheet-title">${esc(a.title)}</h2>
        <p class="edu-sheet-meta">${t('Tim Entry Market')} · ${a.readMinutes} ${t('menit baca')}</p>
        ${a.body.map((sec) => `<h3>${esc(sec.h)}</h3><p>${esc(sec.p)}</p>`).join('')}
        <p class="edu-sheet-risk">${t('Materi edukasi, bukan rekomendasi trading.')}</p>
      </div>`,
    });
  }

  function renderEdu() {
    catsBox.innerHTML = EDU_CATEGORIES.map((c) => `
      <button class="chip${c.id === category ? ' active' : ''}" data-cat="${c.id}">${t(c.label)}</button>`).join('');
    catsBox.querySelectorAll('.chip').forEach((b) => {
      b.addEventListener('click', () => {
        category = b.dataset.cat;
        renderEdu();
      });
    });

    const items = getEduArticles(category);
    body.innerHTML = items.length ? items.map((a) => `
      <button class="news-card has-thumb edu-card" data-edu="${a.id}">
        <div class="nc-thumb edu-thumb">
          <img src="${esc(a.image)}" alt="" loading="lazy" />
        </div>
        <div class="nc-content">
          <div class="nc-top">
            <span class="nc-src">${t('Edukasi')}</span>
            <span class="nc-scope edu">${t(EDU_CATEGORIES.find((c) => c.id === a.category)?.label || '')}</span>
          </div>
          <h3>${esc(a.title)}</h3>
          <p>${esc(a.excerpt)}</p>
          <div class="nc-foot">
            <span class="nc-time">${a.readMinutes} ${t('menit baca')}</span>
            <span class="nc-tags"><i>${t('Tim Entry Market')}</i></span>
          </div>
        </div>
      </button>`).join('') : `<div class="empty">${t('Belum ada artikel untuk kategori ini')}</div>`;

    body.querySelectorAll('[data-edu]').forEach((b) => {
      b.addEventListener('click', () => openArticle(b.dataset.edu));
    });
  }

  async function load() {
    if (scope === 'edu') { renderEdu(); return; }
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
