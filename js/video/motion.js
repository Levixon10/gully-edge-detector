// Motion inside the bat zone: the frame where the most pixels change is when
// the ball (and bat) pass through it. Pure functions on greyscale frames.

/** Mean absolute difference of two greyscale frames inside a box. */
export function boxDiff(a, b, w, box) {
  const x0 = Math.max(0, Math.floor(box.x)), y0 = Math.max(0, Math.floor(box.y));
  const x1 = Math.floor(box.x + box.w), y1 = Math.floor(box.y + box.h);
  let s = 0, n = 0;
  for (let y = y0; y < y1; y++) {
    const row = y * w;
    for (let x = x0; x < x1; x++) { s += Math.abs(a[row + x] - b[row + x]); n++; }
  }
  return n ? s / n : 0;
}

/**
 * Motion energy per frame in the box. frames: [{t, grey}] (same size).
 * @returns {Array<{t:number, m:number}>} m between frame i-1 and i, at the midpoint time
 */
export function motionSeries(frames, w, box) {
  const out = [];
  for (let i = 1; i < frames.length; i++) {
    out.push({ t: (frames[i - 1].t + frames[i].t) / 2, m: boxDiff(frames[i - 1].grey, frames[i].grey, w, box) });
  }
  return out;
}

/**
 * Time the ball most likely passed the bat: the strongest motion peak above
 * the background level, refined with a parabola through its neighbours.
 * Returns null if nothing stands out.
 */
export function motionPeak(series, { minRatio = 3 } = {}) {
  if (series.length < 3) return null;
  const ms = series.map(s => s.m).sort((a, b) => a - b);
  const base = ms[Math.floor(ms.length / 2)] + 0.05; // tiny floor: a far ball is only a few pixels
  let k = 0;
  for (let i = 1; i < series.length; i++) if (series[i].m > series[k].m) k = i;
  if (series[k].m < minRatio * base) return null;
  let t = series[k].t;
  if (k > 0 && k < series.length - 1) {
    const a = series[k - 1].m, b = series[k].m, c = series[k + 1].m;
    const d = a - 2 * b + c;
    if (d < 0) {
      const off = 0.5 * (a - c) / d;
      const dt = (series[k + 1].t - series[k - 1].t) / 2;
      t += Math.max(-0.5, Math.min(0.5, off)) * dt;
    }
  }
  return { t, strength: series[k].m / base, frameInterval: series.length > 1 ? (series[series.length - 1].t - series[0].t) / (series.length - 1) : 0 };
}
