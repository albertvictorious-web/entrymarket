import { EBOOK_CATEGORIES, getEbooks, getEbook } from '../site/ebooks.js';
import { icons } from '../icons.js';
import { openModal } from '../ui.js';
import { esc } from '../utils.js';

function openEbook(id) {
  const b = getEbook(id);
  if (!b) return;
  const cat = EBOOK_CATEGORIES.find((c) => c.id === b.category)?.label || 'Ebook';

  openModal({
    title: b.title,
    size: '760px',
    body: `<div class="em-market" style="max-height:65vh;overflow:auto">
      <div class="ebook-sheet">
        <img class="ebook-sheet-cover" src="${esc(b.cover)}" alt="${esc(b.title)}" loading="lazy" />
        <span class="ebook-sheet-cat">${esc(cat)} · ${esc(b.level)}</span>
        <h2 class="ebook-sheet-title">${esc(b.title)}</h2>
        <p class="ebook-sheet-sub">${esc(b.subtitle)}</p>
        <p class="ebook-sheet-meta">${b.pages} halaman · ${b.chapters.length} bab · Diperbarui ${esc(b.updated)}</p>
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
        <p class="ebook-risk">Materi edukasi, bukan rekomendasi trading.</p>
      </div>
    </div>`,
    onMount: (modal) => {
      modal.querySelectorAll('[data-ch]').forEach((a) => {
        a.addEventListener('click', (ev) => {
          ev.preventDefault();
          modal.querySelector(`#ebook-ch-${a.dataset.ch}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      });
    },
  });
}

export async function renderEbook(root) {
  root.innerHTML = `<div class="page">
    <div class="em-market">
      <div class="page-head">
        <h1>Ebook</h1>
        <p>Perpustakaan panduan trading yang bisa dibaca langsung di dashboard.</p>
      </div>
      <div class="chip-scroll" id="eb-chips">
        ${EBOOK_CATEGORIES.map((c, i) => `<button class="chip${i === 0 ? ' active' : ''}" data-cat="${c.id}">${c.label}</button>`).join('')}
      </div>
      <div id="eb-body"></div>
    </div>
  </div>`;

  const body = root.querySelector('#eb-body');
  let cat = 'all';

  function paint() {
    const list = getEbooks(cat);
    body.innerHTML = list.length ? `<div class="ebook-grid">
      ${list.map((b) => `<button class="ebook-card" data-ebook="${b.id}">
        <div class="ebook-cover">
          <img src="${esc(b.cover)}" alt="${esc(b.title)}" loading="lazy" />
          <span class="ebook-badge">${b.pages} hal</span>
        </div>
        <div class="ebook-info">
          <span class="ebook-cat">${esc(EBOOK_CATEGORIES.find((c) => c.id === b.category)?.label || '')}</span>
          <strong>${esc(b.title)}</strong>
          <em>${esc(b.subtitle)}</em>
        </div>
      </button>`).join('')}
    </div>
    <div class="source-note">Materi edukasi Entry Market · bukan rekomendasi trading</div>`
      : '<div class="empty">Belum ada ebook untuk kategori ini</div>';

    body.querySelectorAll('[data-ebook]').forEach((b) => {
      b.addEventListener('click', () => openEbook(b.dataset.ebook));
    });
  }

  root.querySelectorAll('#eb-chips .chip').forEach((b) => {
    b.addEventListener('click', () => {
      cat = b.dataset.cat;
      root.querySelectorAll('#eb-chips .chip').forEach((x) => x.classList.toggle('active', x === b));
      paint();
    });
  });

  paint();
}
