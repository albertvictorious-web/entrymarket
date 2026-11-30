import { icons } from './icons.js';
import { esc } from './utils.js';

export function statCard(k, v, d, icon) {
  return `<div class="stat">
    <div class="ico">${icons[icon]}</div>
    <div class="k">${k}</div>
    <div class="v">${v}</div>
    <div class="d">${d}</div>
  </div>`;
}

export function card(title, hint, body) {
  return `<div class="card">
    <div class="card-head"><h3>${title}</h3>${hint ? `<span class="hint">${hint}</span>` : ''}</div>
    ${body}
  </div>`;
}

export function empty(text) {
  return `<div class="empty">${esc(text)}</div>`;
}

export function loading(text) {
  return `<div class="card"><div class="empty">${esc(text)}</div></div>`;
}

export function errorCard(message) {
  return `<div class="card"><div class="empty">${esc(message)}</div></div>`;
}
