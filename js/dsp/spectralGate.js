// Spectral noise gate: learn the background's spectrum (traffic, generator,
// crowd murmur, wind) from a few quiet seconds, then subtract it frame by
// frame. Short frames (≈5 ms at 48 kHz) keep a nick's sharp attack intact.
import { fft, ifft, hann } from './fft.js';

const N = 256, HOP = 64;

/** Average magnitude spectrum of a noise-only recording. */
export function learnNoiseProfile(x) {
  const w = hann(N);
  const prof = new Float64Array(N / 2 + 1);
  let frames = 0;
  const re = new Float64Array(N), im = new Float64Array(N);
  for (let s = 0; s + N <= x.length; s += HOP) {
    for (let i = 0; i < N; i++) { re[i] = x[s + i] * w[i]; im[i] = 0; }
    fft(re, im);
    for (let k = 0; k <= N / 2; k++) prof[k] += Math.hypot(re[k], im[k]);
    frames++;
  }
  for (let k = 0; k <= N / 2; k++) prof[k] /= Math.max(1, frames);
  return { n: N, mags: Array.from(prof) };
}

/**
 * @param {Float32Array} x signal
 * @param {{mags:number[]}} profile from learnNoiseProfile
 * @param {object} o  over = over-subtraction factor, floor = minimum gain
 */
export function spectralGate(x, profile, { over = 2.0, floor = 0.05 } = {}) {
  const w = hann(N);
  const out = new Float64Array(x.length + N);
  const norm = new Float64Array(x.length + N);
  const re = new Float64Array(N), im = new Float64Array(N);
  const prof = profile.mags;
  for (let s = 0; s + N <= x.length; s += HOP) {
    for (let i = 0; i < N; i++) { re[i] = x[s + i] * w[i]; im[i] = 0; }
    fft(re, im);
    for (let k = 0; k <= N / 2; k++) {
      const mag = Math.hypot(re[k], im[k]) || 1e-12;
      const g = Math.max(floor, 1 - over * prof[k] / mag);
      re[k] *= g; im[k] *= g;
      if (k > 0 && k < N / 2) { re[N - k] *= g; im[N - k] *= g; }
    }
    ifft(re, im);
    for (let i = 0; i < N; i++) { out[s + i] += re[i] * w[i]; norm[s + i] += w[i] * w[i]; }
  }
  return Float32Array.from({ length: x.length }, (_, i) => (norm[i] > 1e-6 ? out[i] / norm[i] : 0));
}
