const TOKEN_KEY = 'em_trader_token';
const USER_KEY = 'em_trader_user';
const LEGACY_TOKEN_KEY = 'em_ai_token';
const LEGACY_USER_KEY = 'em_ai_user';

/* Satu sesi trader dipakai bersama situs dan aplikasi /ai. */
function readShared(key, legacy) {
  let v = localStorage.getItem(key);
  if (v == null) {
    const old = localStorage.getItem(legacy);
    if (old != null) { localStorage.setItem(key, old); v = old; }
  }
  return v;
}

export const store = {
  get token() { return readShared(TOKEN_KEY, LEGACY_TOKEN_KEY); },
  set token(v) { v ? localStorage.setItem(TOKEN_KEY, v) : localStorage.removeItem(TOKEN_KEY); },
  get user() {
    try { return JSON.parse(readShared(USER_KEY, LEGACY_USER_KEY) || 'null'); } catch { return null; }
  },
  set user(v) { v ? localStorage.setItem(USER_KEY, JSON.stringify(v)) : localStorage.removeItem(USER_KEY); },
  clear() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(LEGACY_TOKEN_KEY);
    localStorage.removeItem(LEGACY_USER_KEY);
  },
};

async function request(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (store.token) headers.Authorization = `Bearer ${store.token}`;
  const res = await fetch(`/api${path}`, { ...options, headers });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { error: text }; }
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/traders/login') && !path.startsWith('/traders/register')) {
      store.clear();
      window.dispatchEvent(new CustomEvent('ai:logout'));
    }
    throw new Error(data?.error || `Request gagal (${res.status})`);
  }
  return data;
}

export const api = {
  get: (p) => request(p),
  post: (p, body) => request(p, { method: 'POST', body: JSON.stringify(body) }),
  patch: (p, body) => request(p, { method: 'PATCH', body: JSON.stringify(body) }),
  del: (p) => request(p, { method: 'DELETE' }),
};
