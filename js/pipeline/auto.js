// Auto mode: decide when a ball has just passed the bat zone so the check
// can run by itself (the umpire only looks at the badge if there's an appeal).
import { motionSeries, motionPeak } from '../video/motion.js';

/**
 * @param {Array} frames recent frames on the audio clock
 * @param {{x,y,w,h}} zone normalised bat zone
 * @param {number} now   audio-clock time
 * @param {number} lastT time of the last auto-checked peak
 * @returns {{t:number, strength:number}|null} a peak to check now, or null
 */
export function autoTrigger(frames, zone, now, lastT, { minAge = 0.4, gap = 1.5, minStrength = 4 } = {}) {
  if (!zone || frames.length < 10) return null;
  const w = frames[0].w, h = frames[0].h;
  const box = { x: zone.x * w, y: zone.y * h, w: zone.w * w, h: zone.h * h };
  const peak = motionPeak(motionSeries(frames, w, box), { minRatio: minStrength });
  if (!peak) return null;
  if (now - peak.t < minAge) return null;          // wait for the sound after it
  if (peak.t - lastT < gap) return null;           // already checked this ball
  return peak;
}
