// Audio in, EDGE / NO EDGE out.
import { highpass } from '../dsp/biquad.js';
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
  const raw = detectTransients(hp, fs, { thresholdDb: thresholdFromSensitivity(settings.sensitivity) });

  const half = (settings.windowMs ?? 120) / 1000;
  const sigma = half / 1.5;
  const events = raw.map(ev => {
    const f = transientFeatures(clean, hp, fs, ev);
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
    const other = 1 - e.pEdge;
    masking = Math.max(masking, other * Math.min(1, e.snrDb / 30) * e.weight);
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
  return { verdict, confidence, best, events, candidates, hp, clean, centre, masking, timingKnown };
}
