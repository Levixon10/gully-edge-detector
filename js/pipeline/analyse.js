// Audio in, EDGE / NO EDGE out.
import { highpass } from '../dsp/biquad.js';
import { rmsEnvelope } from '../dsp/envelope.js';
import { percentile, median, db } from '../dsp/stats.js';
import { detectTransients, thresholdFromSensitivity } from '../dsp/onsets.js';
import { transientFeatures } from '../dsp/features.js';
import { spectralGate } from '../dsp/spectralGate.js';
import { classifyRules, topClass } from '../classify/rules.js';
import { templateEdgeProb } from '../classify/templates.js';

/**
 * @param {object} o
 * @param {Float32Array} o.audio  mono samples (the last few seconds)
 * @param {number} o.fs
 * @param {object} o.settings
 * @param {{mags:number[]}} [o.noiseProfile]
 * @param {object} [o.templates]  taught edge/pad/thud models
 * @param {number|null} [o.centre] time (s, in audio time) the ball passed the bat, if known
 */
export function analyseAudio({ audio, fs, settings, noiseProfile = null, templates = null, centre = null }) {
  const clean = noiseProfile && settings.noiseGate ? spectralGate(audio, noiseProfile) : audio;
  const hp = highpass(clean, fs, settings.highpassHz);
  const thresholdDb = thresholdFromSensitivity(settings.sensitivity);
  // Detect in two bands: the main high-pass, and a "nick band" above 4 kHz
  // where voices, crowd and wind have almost nothing — faint edges (even
  // under a shout) stand out. False onsets are rare there, so its threshold
  // is 3 dB lower; the classifier still vets every candidate.
  const nick = highpass(clean, fs, Math.max(4000, settings.highpassHz));
  const raw = mergeEvents(
    detectTransients(hp, fs, { thresholdDb }).map(e => ({ ...e, band: 'main' })),
    detectTransients(nick, fs, { thresholdDb: thresholdDb - 3 }).map(e => ({ ...e, band: 'nick' })),
    fs,
  );
  // Spectra are measured above 250 Hz: wind on the mic lives below that and
  // would otherwise swamp a faint nick (thud/pad bodies are still visible).
  const spec = highpass(clean, fs, 250);

  const half = (settings.windowMs ?? 120) / 1000;
  const sigma = half / 1.5;
  const events = raw.map(ev => {
    const f = transientFeatures(spec, ev.band === 'nick' ? nick : hp, fs, ev);
    const probs = classifyRules(f, settings.ball);
    const pt = templateEdgeProb(templates, f);
    const pEdge = pt === null ? probs.edge : 0.5 * probs.edge + 0.5 * pt;
    const dt = centre === null ? 0 : ev.time - centre;
    const weight = centre === null ? 1 : Math.exp(-0.5 * (dt / sigma) ** 2);
    return { ...f, probs, pTemplate: pt, pEdge, cls: pEdge > 0.5 ? 'edge' : topClass({ ...probs, edge: pEdge }), dt, weight, inWindow: Math.abs(dt) <= half };
  });

  // Without a known ball time only the latest couple of seconds count.
  const tEnd = audio.length / fs;
  const candidates = events.filter(e => (centre === null ? e.time > tEnd - 2.5 : e.inWindow));
  let best = null;
  for (const e of candidates) if (!best || e.pEdge * e.weight > best.pEdge * best.weight) best = e;
  const score = best ? best.pEdge * best.weight : 0;

  // Loud non-edge sounds right at the ball time could hide a faint nick.
  let masking = 0;
  for (const e of candidates) {
    if (e === best && score >= 0.5) continue;
    // A voice is mostly below the nick band and can't hide a nick well;
    // a thud or pad hit at the same instant can.
    const hides = e.probs.thud + e.probs.pad + 0.3 * e.probs.voice;
    masking = Math.max(masking, hides * Math.min(1, e.snrDb / 30) * e.weight);
  }
  // Loud nick band during the window (a shout, a rattle) could bury a faint
  // nick: compare its level there with the quiet level of the clip.
  if (centre !== null) {
    const { env, hop } = rmsEnvelope(nick, fs, 1, 2);
    const a = Math.max(0, Math.floor((centre - half) * fs / hop)), b = Math.min(env.length, Math.ceil((centre + half) * fs / hop));
    if (b > a) {
      const busyDb = db(median(env.subarray(a, b)) / Math.max(1e-6, percentile(env, 10)));
      masking = Math.max(masking, Math.min(1, Math.max(0, (busyDb - 6) / 20)));
    }
  }
  const timingKnown = centre !== null;
  let verdict, confidence;
  if (score >= 0.5) {
    verdict = 'EDGE';
    confidence = score * (timingKnown ? 1 : 0.85);
  } else {
    verdict = 'NO EDGE';
    confidence = (1 - score) * (1 - 0.5 * masking) * (timingKnown ? 1 : 0.8);
  }
  // one phone mic never deserves certainty
  confidence = Math.min(0.98, confidence);
  return { verdict, confidence, best, events, candidates, hp, clean, centre, masking, timingKnown };
}

/** Union of two event lists; events within 3 ms are the same sound (keep the stronger). */
export function mergeEvents(a, b, fs) {
  const all = [...a, ...b].sort((x, y) => x.sample - y.sample);
  const out = [];
  for (const e of all) {
    const last = out[out.length - 1];
    if (last && e.sample - last.sample < 0.003 * fs) {
      if (e.snrDb > last.snrDb) out[out.length - 1] = e;
    } else out.push(e);
  }
  return out;
}
