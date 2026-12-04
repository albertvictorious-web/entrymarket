import { EBOOK_CATEGORIES, getEbooks, getEbook } from '../ebooks.js';
import { icons } from '../icons.js';
import { esc } from '../utils.js';
import { openSheet } from '../ui.js';
import { t } from '../i18n.js';

function openEbook(id) {
  const b = getEbook(id);
  if (!b) return;
  const cat = EBOOK_CATEGORIES.find((c) => c.id === b.category)?.label || 'Ebook';

  openSheet({
    title: b.title,
    body: `<div class="ebook-sheet">
      <img class="ebook-sheet-cover" src="${esc(b.cover)}" alt="${esc(b.title)}" loading="lazy" />
      <span class="ebook-sheet-cat">${t(cat)} · ${esc(b.level)}</span>
      <h2 class="ebook-sheet-title">${esc(b.title)}</h2>
      <p class="ebook-sheet-sub">${esc(b.subtitle)}</p>
      <p class="ebook-sheet-meta">${b.pages} ${t('halaman')} · ${b.chapters.length} ${t('bab')} · ${t('Diperbarui')} ${esc(b.updated)}</p>
      <p class="ebook-sheet-summary">${esc(b.summary)}</p>
      <div class="ebook-toc">
        ${b.chapters.map((c, i) => `<a class="ebook-toc-item" href="#ebook-ch-${i}" data-ch="${i}">
          <span>${i + 1}</span>
          <strong>${esc(c.title)}</strong>
        </a>`).join('')}
      </div>
      ${b.chapters.map((c, i) => `<section class="ebook-chapter" id="ebook-ch-${i}">
        <h3>${esc(c.title)}</h3>
        ${c.body.map((p) => `<p>${esc(p)}</p>`).join('')}
      </section>`).join('')}
      <p class="ebook-risk">${t('Materi edukasi, bukan rekomendasi trading.')}</p>
    </div>`,
    onMount: (sheet) => {
      sheet.querySelectorAll('[data-ch]').forEach((a) => {
        a.addEventListener('click', (ev) => {
          ev.preventDefault();
          const target = sheet.querySelector(`#ebook-ch-${a.dataset.ch}`);
          target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      });
    },
  });
}

export async function renderEbook(view) {
  view.innerHTML = `<div class="page">
    <div class="page-head">
      <h1>${t('Ebook')}</h1>
      <p>${t('Perpustakaan panduan trading yang bisa dibaca langsung di aplikasi.')}</p>
    </div>
    <div class="chip-scroll" id="ebook-chips">
      ${EBOOK_CATEGORIES.map((c, i) => `<button class="chip${i === 0 ? ' active' : ''}" data-cat="${c.id}">${t(c.label)}</button>`).join('')}
    </div>
    <div id="ebook-body"></div>
  </div>`;

  const body = view.querySelector('#ebook-body');
  let cat = 'all';

  function paint() {
    const list = getEbooks(cat);
    body.innerHTML = list.length ? `<div class="ebook-grid">
      ${list.map((b) => `<button class="ebook-card" data-ebook="${b.id}">
        <div class="ebook-cover">
          <img src="${esc(b.cover)}" alt="${esc(b.title)}" loading="lazy" />
          <span class="ebook-badge">${b.pages} ${t('hal')}</span>
        </div>
        <div class="ebook-info">
          <span class="ebook-cat">${t(EBOOK_CATEGORIES.find((c) => c.id === b.category)?.label || '')}</span>
          <strong>${esc(b.title)}</strong>
          <em>${esc(b.subtitle)}</em>
          <span class="ebook-meta">${b.chapters.length} ${t('bab')} · ${esc(b.level)}</span>
        </div>
      </button>`).join('')}
    </div>` : `<div class="empty">${t('Belum ada ebook pada kategori ini')}</div>`;

    body.querySelectorAll('[data-ebook]').forEach((b) => {
      b.addEventListener('click', () => openEbook(b.dataset.ebook));
    });
  }

  view.querySelectorAll('#ebook-chips .chip').forEach((b) => {
    b.addEventListener('click', () => {
      cat = b.dataset.cat;
      view.querySelectorAll('#ebook-chips .chip').forEach((x) => x.classList.toggle('active', x === b));
      paint();
    });
  });

  paint();
}
