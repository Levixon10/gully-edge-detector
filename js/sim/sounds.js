// Synthetic cricket sounds for tests, the benchmark and the in-app demo.
// Not recordings — simple physical caricatures with the right timing and
// spectra: a nick is a sub-millisecond, bright click; a pad hit is a dull
// thud; a voice is harmonic and slow; crowd and wind are steady noise.
import { biquad, biquadCoeffs, lowpass, highpass } from '../dsp/biquad.js';

export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const noise = (n, rand) => Float32Array.from({ length: n }, () => rand() * 2 - 1);

function envelope(n, fs, attackMs, decayMs) {
  const a = Math.max(1, attackMs * fs / 1000), d = decayMs * fs / 1000;
  return Float32Array.from({ length: n }, (_, i) => (i < a ? i / a : Math.exp(-(i - a) / d)));
}

function normalise(x, peak = 1) {
  let m = 0;
  for (const v of x) m = Math.max(m, Math.abs(v));
  return m ? x.map(v => (v / m) * peak) : x;
}

function resonate(x, fs, freqs, q = 8) {
  const out = new Float32Array(x.length);
  for (const f of freqs) {
    const y = biquad(x, biquadCoeffs('bandpass', fs, f, q));
    for (let i = 0; i < x.length; i++) out[i] += y[i];
  }
  return out;
}

/** Ball nicking the bat: very fast attack, short bright decay. */
export function edgeClick(fs, { ball = 'tennis', seed = 1, thickness = 0.5 } = {}) {
  const rand = rng(seed);
  const n = Math.round(fs * 0.03);
  const decay = { leather: 1.2, tennis: 2.2, rubber: 1.6 }[ball] * (0.7 + thickness * 0.8);
  const res = { leather: [3200, 4700, 7100], tennis: [1900, 3100, 4600], rubber: [2500, 3900, 5600] }[ball];
  const x = noise(n, rand);
  const ring = resonate(x, fs, res.map(f => f * (0.92 + rand() * 0.16)), 6);
  const env = envelope(n, fs, 0.15, decay);
  const broadband = highpass(x, fs, 1200);
  return normalise(Float32Array.from({ length: n }, (_, i) => (0.6 * ring[i] + 0.4 * broadband[i]) * env[i]));
}

/** Ball on pad / thigh: slower, duller and longer. */
export function padThud(fs, { seed = 2 } = {}) {
  const rand = rng(seed);
  const n = Math.round(fs * 0.08);
  const x = lowpass(noise(n, rand), fs, 700);
  const env = envelope(n, fs, 2.5, 14);
  const body = Float32Array.from({ length: n }, (_, i) => Math.sin(2 * Math.PI * 160 * i / fs) * 0.6);
  return normalise(Float32Array.from({ length: n }, (_, i) => (x[i] + body[i]) * env[i]));
}

/** Bat tapping the ground / crease: low thud with a little crack. */
export function batGround(fs, { seed = 3 } = {}) {
  const rand = rng(seed);
  const n = Math.round(fs * 0.06);
  const x = noise(n, rand);
  const low = lowpass(x, fs, 900), crack = highpass(x, fs, 2500);
  const env = envelope(n, fs, 0.8, 9);
  const envC = envelope(n, fs, 0.3, 1.5);
  return normalise(Float32Array.from({ length: n }, (_, i) => low[i] * env[i] + 0.35 * crack[i] * envC[i]));
}

/** A shout like "howzat": harmonic, formants, vibrato, slow attack. */
export function voice(fs, { f0 = 190, durMs = 450, seed = 4 } = {}) {
  const rand = rng(seed);
  const n = Math.round(fs * durMs / 1000);
  const formants = [[800, 1], [1200, 0.7], [2600, 0.25]]; // "aa"
  const x = new Float32Array(n);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / fs;
    const f = f0 * (1 + 0.03 * Math.sin(2 * Math.PI * 5.5 * t) + 0.15 * t);
    phase += 2 * Math.PI * f / fs;
    let s = 0;
    for (let h = 1; h * f < 6000; h++) {
      const hf = h * f;
      const g = formants.reduce((a, [ff, w]) => a + w / (1 + ((hf - ff) / 150) ** 2), 0.02);
      s += g * Math.sin(h * phase) / h ** 0.3;
    }
    x[i] = s;
  }
  const env = Float32Array.from({ length: n }, (_, i) => Math.min(1, i / (0.04 * fs)) * Math.min(1, (n - i) / (0.06 * fs)));
  const breath = highpass(noise(n, rand), fs, 2000);
  return normalise(Float32Array.from({ length: n }, (_, i) => (x[i] + 0.03 * breath[i]) * env[i]));
}

/** Steady crowd/traffic murmur. */
/** A bird's chirp: a fast downward whistle, 2.5-5 kHz, ~60 ms. */
export function birdChirp(fs, { seed = 8, durMs = 60 } = {}) {
  const rand = rng(seed);
  const n = Math.round(fs * durMs / 1000);
  const f1 = 4200 + 800 * rand(), f2 = 2600 + 400 * rand();
  const x = new Float32Array(n);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const u = i / n;
    phase += 2 * Math.PI * (f1 + (f2 - f1) * u) / fs;
    // quick 4 ms attack, smooth fade
    x[i] = Math.sin(phase) * Math.min(1, i / (0.004 * fs)) * Math.sin(Math.PI * u) ** 0.5;
  }
  return normalise(x);
}

export function crowd(fs, n, { seed = 5 } = {}) {
  const rand = rng(seed);
  const x = lowpass(noise(n, rand), fs, 1800);
  // slow level wander
  return normalise(Float32Array.from({ length: n }, (_, i) => x[i] * (0.7 + 0.3 * Math.sin(2 * Math.PI * 0.7 * i / fs))));
}

/** Gusty wind on the mic: strong, very low frequency. */
export function wind(fs, n, { seed = 6 } = {}) {
  const rand = rng(seed);
  const x = lowpass(noise(n, rand), fs, 120);
  return normalise(Float32Array.from({ length: n }, (_, i) => x[i] * (0.5 + 0.5 * Math.sin(2 * Math.PI * 0.4 * i / fs) ** 2)));
}

/** Plain white noise (mic self-noise). */
export function hiss(n, { seed = 7 } = {}) { return noise(n, rng(seed)); }

/**
 * Mix sounds into one track.
 * @param {number} n length in samples
 * @param {Array<{at:number, sound:Float32Array, gain:number}>} events at = seconds
 * @param {Array<{sound:Float32Array, gain:number}>} beds continuous backgrounds
 */
export function mix(fs, n, events = [], beds = []) {
  const out = new Float32Array(n);
  for (const { sound, gain } of beds) for (let i = 0; i < n; i++) out[i] += sound[i % sound.length] * gain;
  for (const { at, sound, gain } of events) {
    const s = Math.round(at * fs);
    for (let i = 0; i < sound.length && s + i < n; i++) if (s + i >= 0) out[s + i] += sound[i] * gain;
  }
  return out;
}
