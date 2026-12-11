// Transient (onset) detection on the high-passed signal.
//
// A ball-on-bat nick is a short burst far above the local noise floor. The
// floor is tracked with medians over ~quarter-second blocks, so steady noise
// (crowd, traffic, wind remnants) raises the bar instead of triggering events.
import { rmsEnvelope, frameCentre } from './envelope.js';
import { median, db } from './stats.js';

/**
 * @param {Float32Array} xhp high-passed signal
 * @param {number} fs
 * @param {object} o
 * @param {number} o.thresholdDb how far above the floor counts as a transient
 * @returns {Array<{sample:number, time:number, peak:number, floor:number, snrDb:number}>}
 */
export function detectTransients(xhp, fs, { thresholdDb = 12, hopMs = 0.5, winMs = 1, blockMs = 50, floorBlocks = 5, minGapMs = 25 } = {}) {
  const { env, hop, win } = rmsEnvelope(xhp, fs, hopMs, winMs);
  if (!env.length) return [];
  // block medians -> rolling median of blocks = local floor
  const bl = Math.max(1, Math.round(blockMs / hopMs));
  const blocks = [];
  for (let i = 0; i < env.length; i += bl) blocks.push(median(env.subarray(i, i + bl)));
  const floorOf = f => {
    const b = Math.floor(f / bl);
    const lo = Math.max(0, b - floorBlocks), hi = Math.min(blocks.length, b + floorBlocks + 1);
    // -100 dBFS floor: digital silence must not make every blip "120 dB over noise"
    return Math.max(1e-5, median(blocks.slice(lo, hi)));
  };
  const gap = Math.max(1, Math.round(minGapMs / hopMs));
  const events = [];
  for (let f = 1; f < env.length - 1; f++) {
    const v = env[f];
    if (v < env[f - 1] || v < env[f + 1]) continue;
    const floor = floorOf(f);
    const snrDb = db(v / floor);
    if (snrDb < thresholdDb) continue;
    const last = events[events.length - 1];
    if (last && f - last.frame < gap) {
      if (v > last.peak) Object.assign(last, { frame: f, peak: v, floor, snrDb });
      continue;
    }
    events.push({ frame: f, peak: v, floor, snrDb });
  }
  return events.map(e => {
    const sample = frameCentre(e.frame, hop, win);
    return { sample, time: sample / fs, peak: e.peak, floor: e.floor, snrDb: e.snrDb };
  });
}

/** Map the 0..1 sensitivity setting to a threshold in dB above the floor. */
export const thresholdFromSensitivity = s => 20 - 12 * Math.min(1, Math.max(0, s));
