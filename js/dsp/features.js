// Acoustic features of one transient — what tells a nick from a pad hit,
// a voice or noise.
import { powerSpectrum } from './fft.js';
import { rmsEnvelope } from './envelope.js';
import { harmonicity } from './harmonicity.js';

/**
 * @param {Float32Array} raw  unfiltered signal
 * @param {Float32Array} xhp  high-passed signal
 * @param {number} fs
 * @param {{sample:number, floor:number, snrDb:number}} ev transient from detectTransients
 */
export function transientFeatures(raw, xhp, fs, ev) {
  const ms = v => Math.round(v * fs / 1000);
  // fine envelope of the high-passed signal around the event
  const from = Math.max(0, ev.sample - ms(6)), to = Math.min(xhp.length, ev.sample + ms(80));
  const { env, hop } = rmsEnvelope(xhp.subarray(from, to), fs, 0.125, 0.25);
  const centre = Math.round((ev.sample - from) / hop);
  let pk = Math.max(0, Math.min(env.length - 1, centre - 16));
  for (let i = pk; i < Math.min(env.length, centre + 16); i++) if (env[i] > env[pk]) pk = i;
  const peak = env[pk] || 1e-9;
  const floor = ev.floor || peak / 100;
  // attack: 10% -> 90% of the peak (walking backwards)
  let i90 = pk, i10 = pk;
  while (i90 > 0 && env[i90 - 1] >= 0.9 * peak) i90--;
  i10 = i90;
  while (i10 > 0 && env[i10 - 1] >= 0.1 * peak && env[i10 - 1] > floor) i10--;
  const attackMs = ((i90 - i10) * hop * 1000) / fs;
  // decay: peak -> 20%, duration: above max(30% peak, 3x floor)
  let id = pk;
  while (id < env.length - 1 && env[id] > 0.2 * peak) id++;
  const decayMs = ((id - pk) * hop * 1000) / fs;
  const level = Math.max(0.3 * peak, 3 * floor);
  let a = pk, b = pk;
  while (a > 0 && env[a - 1] > level) a--;
  while (b < env.length - 1 && env[b + 1] > level) b++;
  const durMs = ((b - a + 1) * hop * 1000) / fs;

  // spectrum of the raw sound just after the onset (~16 ms)
  const onset = from + i10 * hop;
  // A short window (matched to the sound, 4-16 ms) keeps a brief nick from
  // being drowned by the background in the rest of the window.
  const winMs = Math.min(16, Math.max(4, 2.5 * durMs));
  const ev16 = powerSpectrum(raw, fs, Math.max(0, onset - ms(0.5)), ms(winMs));
  // Local background: the same length just before the sound. Subtracting it
  // keeps wind and crowd (which dominate the raw spectrum) out of the features.
  // Several "before" windows, max per bin: a voice's level in a few-ms
  // window swings with where the glottal pulses fall; the max covers that.
  const preMax = new Float64Array(ev16.power.length);
  for (let j = 0; j < 4; j++) {
    const pre = powerSpectrum(raw, fs, Math.max(0, onset - ms(winMs + 3 + j * 0.75 * winMs)), ms(winMs));
    for (let k = 0; k < preMax.length; k++) preMax[k] = Math.max(preMax[k], pre.power[k]);
  }
  const binHz = ev16.binHz;
  const { centroidHz, highRatio, lowRatio, flatness } = excessSpectrum(ev16.power, preMax, binHz);
  // How much the 6 kHz+ band jumped vs. just before (dB): a nick is new
  // energy up there (voices are weak above 6 kHz, nicks peak there); a
  // voice wobbling or a crowd murmur is not.
  let hn = 0, hb = 0;
  for (let k = Math.ceil(6000 / binHz); k * binHz < 16000 && k < preMax.length; k++) { hn += ev16.power[k]; hb += preMax[k]; }
  const hfRiseDb = 10 * Math.log10((hn + 1e-14) / (hb + 1e-14));

  // Body of the sound over 16 ms (background-subtracted): thuds and pads
  // carry most of their energy below 800 Hz once the first crack is over.
  const long = powerSpectrum(raw, fs, Math.max(0, onset - ms(0.5)), ms(16));
  const longPre = powerSpectrum(raw, fs, Math.max(0, onset - ms(19)), ms(16));
  let lt = 0, ll = 0, lowNow = 0, lowBefore = 0;
  for (let k = 1; k < long.power.length; k++) {
    const f = k * long.binHz;
    if (f < 100 || f > 16000) continue;
    if (f >= 150 && f < 800) { lowNow += long.power[k]; lowBefore += longPre.power[k]; }
    // over-subtract (x3): a wind gust's leftovers must not look like a thud's body
    const p = Math.max(0, long.power[k] - 3 * longPre.power[k]);
    lt += p; if (f < 800) ll += p;
  }
  const bodyLowRatio = lt ? ll / lt : 0;
  // how much the low band jumped compared with just before (dB): a thud or
  // pad shakes the low end, a nick hardly touches it
  const lowRiseDb = 10 * Math.log10((lowNow + 1e-12) / (lowBefore + 1e-12));

  const harm = harmonicity(raw, fs, onset + ms(5), 40);
  // ...and just before it: if the sound was already periodic, the voice was
  // there before this onset (someone shouting through the nick), so the
  // periodicity is not evidence about the onset itself.
  const preHarm = harmonicity(raw, fs, onset - ms(45), 40);
  // sustain: energy 8-60 ms after the onset relative to the peak, minus what
  // was already there before. A nick is over in a few ms; a voice or a rattle
  // that starts here keeps going.
  let sus = 0, sn = 0, bef = 0, bn = 0;
  for (let i = onset + ms(8); i < Math.min(xhp.length, onset + ms(60)); i++) { sus += xhp[i] * xhp[i]; sn++; }
  for (let i = Math.max(0, onset - ms(56)); i < onset - ms(4); i++) { bef += xhp[i] * xhp[i]; bn++; }
  sus = Math.max(0, sus / Math.max(1, sn) - bef / Math.max(1, bn)) * sn;
  const sustain = sn ? Math.sqrt(sus / sn) / (peak || 1) : 0;
  return {
    time: ev.time, sample: ev.sample, snrDb: ev.snrDb,
    attackMs, decayMs, durMs,
    centroidHz, highRatio, lowRatio, hfRiseDb,
    bodyLowRatio,
    lowRiseDb,
    flatness,
    harmonicity: harm.score,
    preHarmonicity: preHarm.score,
    sustain,
    f0: harm.f0,
  };
}

// ~1/3-octave-ish bands. Comparing whole bands (not single FFT bins) between
// "during" and "just before" survives a voice whose pitch glides: harmonic k
// moves k times as far as the fundamental, so bins don't line up, bands do.
const BANDS = [250, 400, 630, 1000, 1600, 2500, 4000, 6300, 10000, 16000];

/**
 * Shape of what the new sound added on top of what was already there.
 * Excess per band = now - 2 x before (over-subtracted: a wavering voice or
 * crowd must vanish). Flatness is measured on the raw bins of the bands the
 * new sound dominates (now > 3 x before), so a nick riding on a shout is
 * judged by its own noise-like spectrum, and a whistle by its peaky one.
 */
export function excessSpectrum(now, before, binHz) {
  const nb = BANDS.length - 1;
  const bn = new Float64Array(nb), bb = new Float64Array(nb);
  for (let k = 1; k < now.length; k++) {
    const f = k * binHz;
    if (f < BANDS[0] || f >= BANDS[nb]) continue;
    let j = 0;
    while (f >= BANDS[j + 1]) j++;
    bn[j] += now[k]; bb[j] += before[k];
  }
  let tot = 0, cen = 0, hi = 0, lo = 0;
  const dominant = [];
  for (let j = 0; j < nb; j++) {
    const ex = Math.max(0, bn[j] - 2 * bb[j]);
    const fc = Math.sqrt(BANDS[j] * BANDS[j + 1]);
    tot += ex; cen += fc * ex;
    if (BANDS[j] >= 2000 || fc >= 2000) hi += ex;
    if (BANDS[j + 1] <= 800 || fc < 800) lo += ex;
    if (bn[j] > 3 * bb[j] && BANDS[j] >= 400 && BANDS[j] < 12000) dominant.push(j);
  }
  // flatness of the raw bins in dominant bands (geometric / arithmetic mean)
  let logSum = 0, sum = 0, n = 0;
  for (const j of dominant) {
    for (let k = Math.ceil(BANDS[j] / binHz); k * binHz < BANDS[j + 1] && k < now.length; k++) {
      logSum += Math.log(now[k] + 1e-24); sum += now[k]; n++;
    }
  }
  const flatness = n >= 6 ? Math.exp(logSum / n) / (sum / n + 1e-24) : 0.2;
  return {
    centroidHz: tot ? cen / tot : 0,
    highRatio: tot ? hi / tot : 0,
    lowRatio: tot ? lo / tot : 0,
    flatness,
  };
}
