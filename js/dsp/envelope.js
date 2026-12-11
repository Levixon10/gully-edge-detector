// Short-time energy envelope: RMS in small overlapping frames.

/**
 * @param {Float32Array} x signal
 * @param {number} fs sample rate
 * @param {number} hopMs frame hop
 * @param {number} winMs frame length
 * @returns {{env: Float32Array, hop: number, win: number}} env[i] = RMS of x[i*hop .. i*hop+win)
 */
export function rmsEnvelope(x, fs, hopMs = 0.5, winMs = 1) {
  const hop = Math.max(1, Math.round(fs * hopMs / 1000));
  const win = Math.max(hop, Math.round(fs * winMs / 1000));
  const n = Math.max(0, Math.floor((x.length - win) / hop) + 1);
  const env = new Float32Array(n);
  // running sum of squares
  let s = 0;
  for (let i = 0; i < win && i < x.length; i++) s += x[i] * x[i];
  for (let f = 0; f < n; f++) {
    env[f] = Math.sqrt(Math.max(0, s) / win);
    const a = f * hop, b = a + win;
    for (let i = 0; i < hop; i++) {
      const out = x[a + i] || 0, inn = x[b + i] || 0;
      s += inn * inn - out * out;
    }
  }
  return { env, hop, win };
}

/** Index range of samples covered by envelope frame f. */
export const frameCentre = (f, hop, win) => f * hop + (win >> 1);
