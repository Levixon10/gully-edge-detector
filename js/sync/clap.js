// Clap sync: someone claps 3-5 times in view of the camera. Each clap is a
// sharp sound and a burst of motion; the median gap between the two is the
// audio-vs-video delay on this phone (camera pipelines often lag 50-150 ms).
import { highpass } from '../dsp/biquad.js';
import { detectTransients } from '../dsp/onsets.js';
import { median, mad } from '../dsp/stats.js';

/** Local maxima of a motion series that stand well above its median. */
export function motionBursts(series, { ratio = 3, minGapS = 0.25 } = {}) {
  if (series.length < 3) return [];
  const base = median(series.map(s => s.m)) + 0.5;
  const out = [];
  for (let i = 1; i < series.length - 1; i++) {
    const m = series[i].m;
    if (m < ratio * base || m < series[i - 1].m || m < series[i + 1].m) continue;
    const last = out[out.length - 1];
    if (last && series[i].t - last.t < minGapS) { if (m > last.m) Object.assign(last, series[i]); continue; }
    out.push({ ...series[i] });
  }
  return out;
}

/**
 * @param {Float32Array} audio  samples, first one at audio-clock time t0
 * @param {Array<{t,m}>} motion  motion series on the same clock
 * @returns {{offsetMs:number, spreadMs:number, pairs:number}|null}
 *   offsetMs = video time - audio time of the same event (add to audio times
 *   to land on the video timeline)
 */
export function clapOffset(audio, fs, t0, motion) {
  const claps = detectTransients(highpass(audio, fs, 1000), fs, { thresholdDb: 20, minGapMs: 250 })
    .map(e => t0 + e.time);
  const bursts = motionBursts(motion);
  const diffs = [];
  for (const ta of claps) {
    // nearest burst within +-400 ms
    let best = null;
    for (const b of bursts) if (Math.abs(b.t - ta) < 0.4 && (!best || Math.abs(b.t - ta) < Math.abs(best.t - ta))) best = b;
    if (best) diffs.push(best.t - ta);
  }
  if (diffs.length < 2) return null;
  const m = median(diffs);
  return { offsetMs: m * 1000, spreadMs: mad(diffs) * 1000 * 1.4826, pairs: diffs.length };
}
