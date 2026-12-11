// "Teach my bat": the user records a few real nicks (and pad hits) with their
// own ball and bat. We keep per-class feature statistics and score new sounds
// with a small Gaussian naive-Bayes model in log-feature space.

export const FEATURE_KEYS = ['attackMs', 'decayMs', 'durMs', 'centroidHz', 'highRatio', 'lowRatio', 'flatness', 'harmonicity', 'sustain'];

const tf = (k, v) => (['attackMs', 'decayMs', 'durMs', 'centroidHz'].includes(k) ? Math.log(Math.max(1e-3, v)) : v);

/** @param {Array<object>} samples feature objects of one class */
export function learnClass(samples) {
  const stats = {};
  for (const k of FEATURE_KEYS) {
    const xs = samples.map(s => tf(k, s[k]));
    const m = xs.reduce((a, b) => a + b, 0) / xs.length;
    const v = xs.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, xs.length - 1);
    // floor on the spread so a handful of samples doesn't make it brittle
    const floor = { attackMs: 0.3, decayMs: 0.3, durMs: 0.3, centroidHz: 0.25, highRatio: 0.08, lowRatio: 0.08, flatness: 0.06, harmonicity: 0.08, sustain: 0.06 }[k];
    stats[k] = { mean: m, sd: Math.max(Math.sqrt(v), floor) };
  }
  return { n: samples.length, stats };
}

export function logLikelihood(model, f) {
  let ll = 0;
  for (const k of FEATURE_KEYS) {
    const { mean, sd } = model.stats[k];
    const z = (tf(k, f[k]) - mean) / sd;
    ll += -0.5 * z * z - Math.log(sd);
  }
  return ll;
}

/**
 * Probability that a sound is an edge according to the taught templates,
 * or null if nothing has been taught. `other` = pad/thud templates if any.
 */
export function templateEdgeProb(templates, f) {
  if (!templates?.edge) return null;
  const le = logLikelihood(templates.edge, f);
  // Against "anything else": a broad background model unless pad was taught.
  const others = ['pad', 'thud'].filter(k => templates[k]).map(k => logLikelihood(templates[k], f));
  // distance-based fallback: an edge template that is very far away = not an edge
  const far = -0.5 * FEATURE_KEYS.length * 9; // ~3 sigma on every feature
  const lo = others.length ? Math.max(...others) : far + le * 0 + Object.values(templates.edge.stats).reduce((s, v) => s - Math.log(v.sd), 0);
  const d = Math.max(-30, Math.min(30, le - lo));
  return 1 / (1 + Math.exp(-d));
}
