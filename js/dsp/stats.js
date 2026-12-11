// Robust statistics on numeric arrays.

export function median(a) {
  if (!a.length) return 0;
  const s = Float64Array.from(a).sort();
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Median absolute deviation (scaled to match a Gaussian sigma). */
export function mad(a, med = median(a)) {
  return 1.4826 * median(Array.from(a, v => Math.abs(v - med)));
}

export function percentile(a, p) {
  if (!a.length) return 0;
  const s = Float64Array.from(a).sort();
  const i = Math.min(s.length - 1, Math.max(0, (p / 100) * (s.length - 1)));
  const lo = Math.floor(i), hi = Math.ceil(i);
  return s[lo] + (s[hi] - s[lo]) * (i - lo);
}

export const mean = a => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);

export function rms(a, from = 0, to = a.length) {
  let s = 0;
  for (let i = from; i < to; i++) s += a[i] * a[i];
  return Math.sqrt(s / Math.max(1, to - from));
}

export const db = x => 20 * Math.log10(Math.max(1e-12, x));
export const sigmoid = x => 1 / (1 + Math.exp(-x));
