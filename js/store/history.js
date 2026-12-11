// Last decisions, kept small (no audio): verdict, confidence, a downsampled
// envelope for the snicko thumbnail, and the time.
import { load, save } from './storage.js';

const MAX = 50;

export const loadHistory = () => load('history', []);

export function addToHistory(entry) {
  const h = [entry, ...loadHistory()].slice(0, MAX);
  save('history', h);
  return h;
}

export const clearHistory = () => save('history', []);

/** Peak-hold downsample of |x| to n points (for thumbnails). */
export function thumbEnvelope(x, n = 120) {
  const out = new Array(n).fill(0);
  const step = x.length / n;
  for (let i = 0; i < n; i++) {
    let m = 0;
    for (let j = Math.floor(i * step); j < Math.floor((i + 1) * step); j++) m = Math.max(m, Math.abs(x[j]));
    out[i] = +m.toFixed(4);
  }
  return out;
}
