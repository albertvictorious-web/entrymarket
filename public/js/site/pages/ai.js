import { api } from '../api.js';
import { icons } from '../icons.js';
import { esc } from '../utils.js';
import { t } from '../i18n.js';

const SUGGESTIONS = [
  'Bagaimana kondisi gold hari ini?',
  'Agenda ekonomi penting minggu ini?',
  'Jelaskan arti RSI di analisis',
  'Bagaimana cara menghitung lot aman?',
];

export async function renderAi(view) {
  view.innerHTML = `<div class="page ai-page">
    <div class="ai-hero">
      <span class="ai-badge">${icons.sparkle} Entry AI</span>
      <h1>${t('Asisten trading Anda')}</h1>
      <p>${t('Tanya soal harga pasar, berita, kalender ekonomi, analisis teknikal, dan manajemen risiko.')}</p>
    </div>

    <div class="ai-chat" id="ai-chat"></div>

    <div class="ai-chips" id="ai-chips">
      ${SUGGESTIONS.map((s) => `<button class="chip">${esc(t(s))}</button>`).join('')}
    </div>

    <form class="ai-composer" id="ai-form">
      <textarea id="ai-input" rows="1" placeholder="${t('Tulis pertanyaan Anda…')}"></textarea>
      <button type="submit" class="ai-send" id="ai-send" aria-label="${t('Kirim')}">${icons.send}</button>
    </form>
  </div>`;

  const chat = view.querySelector('#ai-chat');
  const form = view.querySelector('#ai-form');
  const input = view.querySelector('#ai-input');
  const sendBtn = view.querySelector('#ai-send');
  const history = [];
  let busy = false;

  function bubble(role, text) {
    const el = document.createElement('div');
    el.className = `ai-msg ${role}`;
    el.innerHTML = `<div class="ai-bubble">${format(text)}</div>`;
    chat.appendChild(el);
    chat.scrollTop = chat.scrollHeight;
    return el;
  }

  function format(text) {
    return esc(text)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|\n)\s*[*-]\s+/g, '$1• ')
      .replace(/\n/g, '<br />');
  }

  function typing() {
    const el = document.createElement('div');
    el.className = 'ai-msg assistant';
    el.innerHTML = '<div class="ai-bubble typing"><i></i><i></i><i></i></div>';
    chat.appendChild(el);
    chat.scrollTop = chat.scrollHeight;
    return el;
  }

  bubble('assistant', t('Halo! Saya Entry AI. Tanyakan kondisi pasar, agenda ekonomi, atau minta penjelasan indikator. Saya tidak memberi sinyal pasti—selalu kelola risiko Anda.'));

  async function send(text) {
    const message = String(text || '').trim();
    if (!message || busy) return;
    busy = true;
    sendBtn.disabled = true;
    input.value = '';
    input.style.height = 'auto';
    bubble('user', message);
    const t = typing();
    try {
      const { answer } = await api.post('/public/ai/chat', { message, history: history.slice(-4) });
      t.remove();
      bubble('assistant', answer);
      history.push({ role: 'user', content: message }, { role: 'assistant', content: answer });
    } catch (e) {
      t.remove();
      bubble('assistant', t('Maaf, terjadi kendala: {error}', { error: e.message }));
    } finally {
      busy = false;
      sendBtn.disabled = false;
    }
  }

  view.querySelectorAll('#ai-chips .chip').forEach((b) => {
    b.addEventListener('click', () => send(b.textContent));
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    send(input.value);
  });

  input.addEventListener('input', () => {
    input.style.height = 'auto';
    input.style.height = `${Math.min(input.scrollHeight, 110)}px`;
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send(input.value);
    }
  });
}
