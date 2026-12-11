// How periodic (voice-like) a stretch of sound is: the peak of the
// normalised autocorrelation over pitch lags of a human voice (80-400 Hz).
// Voices score ~0.6-0.95; clicks, thuds and noise score low.

export function harmonicity(x, fs, from, lenMs = 40, { minHz = 80, maxHz = 400 } = {}) {
  const n = Math.round(fs * lenMs / 1000);
  const a = Math.max(0, from), b = Math.min(x.length, a + n);
  if (b - a < n / 2) return { score: 0, f0: 0 };
  const seg = x.subarray(a, b);
  let mean = 0;
  for (const v of seg) mean += v;
  mean /= seg.length;
  const s = Float32Array.from(seg, v => v - mean);
  const lagMin = Math.floor(fs / maxHz), lagMax = Math.min(Math.floor(fs / minHz), s.length - 8);
  let best = 0, bestLag = 0;
  for (let lag = lagMin; lag <= lagMax; lag++) {
    let xy = 0, xx = 0, yy = 0;
    for (let i = 0; i + lag < s.length; i++) {
      xy += s[i] * s[i + lag]; xx += s[i] * s[i]; yy += s[i + lag] * s[i + lag];
    }
    const r = xy / Math.sqrt(xx * yy || 1);
    if (r > best) { best = r; bestLag = lag; }
  }
  return { score: Math.max(0, best), f0: bestLag ? fs / bestLag : 0 };
}
