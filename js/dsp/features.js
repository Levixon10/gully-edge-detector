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
  const { power, binHz } = powerSpectrum(raw, fs, Math.max(0, onset - ms(1)), ms(16));
  let tot = 0, cen = 0, hi = 0, lo = 0, logSum = 0, cnt = 0;
  for (let k = 1; k < power.length; k++) {
    const f = k * binHz, p = power[k];
    if (f < 100 || f > 16000) continue;
    tot += p; cen += f * p;
    if (f >= 2000) hi += p;
    if (f < 800) lo += p;
    if (f >= 500 && f <= 12000) { logSum += Math.log(p + 1e-20); cnt++; }
  }
  const band = [];
  for (let k = 1; k < power.length; k++) { const f = k * binHz; if (f >= 500 && f <= 12000) band.push(power[k]); }
  const arith = band.reduce((s, v) => s + v, 0) / Math.max(1, band.length);
  const flatness = cnt ? Math.exp(logSum / cnt) / (arith || 1) : 0;

  const harm = harmonicity(raw, fs, onset + ms(5), 40);
  // sustain: energy 8-60 ms after the onset relative to the peak. A nick is
  // over in a few ms; a voice or a rattle keeps going.
  let sus = 0, sn = 0;
  for (let i = onset + ms(8); i < Math.min(xhp.length, onset + ms(60)); i++) { sus += xhp[i] * xhp[i]; sn++; }
  const sustain = sn ? Math.sqrt(sus / sn) / (peak || 1) : 0;
  return {
    time: ev.time, sample: ev.sample, snrDb: ev.snrDb,
    attackMs, decayMs, durMs,
    centroidHz: tot ? cen / tot : 0,
    highRatio: tot ? hi / tot : 0,
    lowRatio: tot ? lo / tot : 0,
    flatness,
    harmonicity: harm.score,
    sustain,
    f0: harm.f0,
  };
}
