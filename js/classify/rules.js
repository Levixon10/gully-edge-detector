// Rule-based sound classifier: physically motivated scores turned into
// probabilities with a softmax. Each score is a sum of "evidence" terms.
import { BALL_PROFILES } from '../config.js';

const softplus = x => Math.log1p(Math.exp(x));
const over = (v, t, s) => (v - t) / s;           // positive when v > t

/**
 * @param {object} f features from transientFeatures
 * @param {string} ball tennis | leather | rubber
 * @returns {{edge:number, thud:number, pad:number, voice:number, noise:number}} probabilities
 */
export function classifyRules(f, ball = 'tennis') {
  const prof = BALL_PROFILES[ball] ?? BALL_PROFILES.tennis;
  const sharp = -softplus(over(f.attackMs, prof.maxAttackMs, 0.8)) - softplus(over(f.durMs, prof.maxDurMs, 6));
  // capped: past a point, "brighter" is no more evidence (and a residue of
  // background subtraction can look very bright)
  const bright = 3 * Math.tanh((over(f.centroidHz, prof.minCentroid, 900) + 4 * (f.highRatio - 0.45)) / 3);
  const tonal = 8 * (f.harmonicity - 0.6);
  const lingering = 6 * (f.sustain - 0.15);
  const body = f.bodyLowRatio ?? f.lowRatio;

  const scores = {
    // short, bright, noisy (not tonal), over quickly
    edge: 1.5 * sharp + 1.2 * bright + 3 * (f.flatness - 0.15) - 2.5 * Math.max(0, tonal) - Math.max(0, lingering)
      - 6 * Math.max(0, body - 0.35) - 4 * Math.max(0, f.lowRatio - 0.3),
    // short but with a heavy low body: bat/boot on the ground, stumps knocked
    thud: 1.2 * sharp - 0.6 * bright + 3 * (f.lowRatio - 0.4) + 6 * (body - 0.35),
    // slower and dull: ball on pad or body
    pad: 1.5 * over(f.attackMs, 1.5, 1) + over(f.decayMs, 6, 4) + 3 * (f.lowRatio - 0.4) - 0.5 * bright,
    // periodic and lasting: someone shouting
    voice: tonal + lingering + 2 * (0.1 - f.flatness),
    // barely above the floor
    noise: 2 - 0.25 * f.snrDb,
  };
  const max = Math.max(...Object.values(scores));
  const exp = Object.fromEntries(Object.entries(scores).map(([k, v]) => [k, Math.exp(v - max)]));
  const sum = Object.values(exp).reduce((a, b) => a + b, 0);
  return Object.fromEntries(Object.entries(exp).map(([k, v]) => [k, v / sum]));
}

export function topClass(p) {
  return Object.entries(p).sort((a, b) => b[1] - a[1])[0][0];
}
