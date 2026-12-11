// One "CHECK EDGE" request: take the last seconds of audio (and video if
// any), find when the ball passed the bat, and judge the sound there.
import { analyseAudio } from './analyse.js';
import { motionSeries, motionPeak } from '../video/motion.js';

/**
 * @param {object} o
 * @param {{samples:Float32Array, fs:number, t0:number}} o.audio  snapshot on the audio clock
 * @param {Array<{t:number, grey:Uint8Array, w:number, h:number}>} [o.frames] video frames on the audio clock
 * @param {{x,y,w,h}} [o.batZone] normalised 0..1 box around the bat/crease
 * @param {object} o.settings
 */
export function checkEdge({ audio, frames = [], batZone = null, settings, noiseProfile = null, templates = null, manualTime = null }) {
  const { samples, fs, t0 } = audio;
  let motion = [], peak = null, timing = 'none';
  if (manualTime !== null) {
    timing = 'manual';
  } else if (settings.useVideo && frames.length > 5 && batZone) {
    const w = frames[0].w, h = frames[0].h;
    const box = { x: batZone.x * w, y: batZone.y * h, w: batZone.w * w, h: batZone.h * h };
    motion = motionSeries(frames, w, box);
    peak = motionPeak(motion);
    if (peak) timing = 'video';
  }
  // video time -> audio time: subtract the measured video lag
  const lag = (settings.syncOffsetMs || 0) / 1000;
  const ballAudioTime = manualTime ?? (peak ? peak.t - lag : null);
  const centre = ballAudioTime === null ? null : ballAudioTime - t0;
  // The window must cover a frame interval plus sync uncertainty.
  const frameMs = peak?.frameInterval ? peak.frameInterval * 1000 : 0;
  const windowMs = Math.max(settings.windowMs, 1.5 * frameMs + 30);
  const result = analyseAudio({ audio: samples, fs, settings: { ...settings, windowMs }, noiseProfile, templates, centre });
  return { ...result, timing, motion, peak, t0, fs, ballAudioTime, windowMs };
}
