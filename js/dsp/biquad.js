// RBJ "Audio EQ Cookbook" biquad filters, Direct Form I, Float32 in/out.

export function biquadCoeffs(type, fs, f0, Q = Math.SQRT1_2) {
  const w = 2 * Math.PI * f0 / fs;
  const cos = Math.cos(w), alpha = Math.sin(w) / (2 * Q);
  let b0, b1, b2;
  const a0 = 1 + alpha, a1 = -2 * cos, a2 = 1 - alpha;
  switch (type) {
    case 'highpass': b0 = (1 + cos) / 2; b1 = -(1 + cos); b2 = (1 + cos) / 2; break;
    case 'lowpass': b0 = (1 - cos) / 2; b1 = 1 - cos; b2 = (1 - cos) / 2; break;
    case 'bandpass': b0 = alpha; b1 = 0; b2 = -alpha; break;
    default: throw new Error(`unknown filter ${type}`);
  }
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 };
}

/** Run one biquad over a signal (returns a new array). */
export function biquad(x, c) {
  const y = new Float32Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = c.b0 * x[i] + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
  }
  return y;
}

/**
 * 4th-order Butterworth high-pass (two cascaded biquads with the Butterworth Qs).
 * Removes voices' fundamentals, crowd rumble, wind and footsteps.
 */
export function highpass(x, fs, fc) {
  return biquad(biquad(x, biquadCoeffs('highpass', fs, fc, 0.5412)), biquadCoeffs('highpass', fs, fc, 1.3066));
}

export function lowpass(x, fs, fc) {
  return biquad(biquad(x, biquadCoeffs('lowpass', fs, fc, 0.5412)), biquadCoeffs('lowpass', fs, fc, 1.3066));
}

export function bandpass(x, fs, lo, hi) {
  return lowpass(highpass(x, fs, lo), fs, hi);
}
