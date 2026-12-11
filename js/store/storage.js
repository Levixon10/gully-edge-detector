// Tiny localStorage wrapper with JSON and a namespace.
const NS = 'gully-edge:';

export function load(key, fallback = null) {
  try {
    const v = localStorage.getItem(NS + key);
    return v === null ? fallback : JSON.parse(v);
  } catch { return fallback; }
}

export function save(key, value) {
  try { localStorage.setItem(NS + key, JSON.stringify(value)); return true; } catch { return false; }
}

export function drop(key) {
  try { localStorage.removeItem(NS + key); } catch { /* ignore */ }
}
