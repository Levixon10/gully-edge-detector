// In-place iterative radix-2 complex FFT and a magnitude-spectrum helper.

export function fft(re, im) {
  const n = re.length;
  if (n & (n - 1)) throw new Error('FFT size must be a power of two');
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len;
    const wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2;
        const tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti;
        re[a] += tr; im[a] += ti;
        const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
      }
    }
  }
}

/** Inverse FFT (in place). */
export function ifft(re, im) {
  for (let i = 0; i < im.length; i++) im[i] = -im[i];
  fft(re, im);
  const n = re.length;
  for (let i = 0; i < n; i++) { re[i] /= n; im[i] = -im[i] / n; }
}

export const nextPow2 = n => 2 ** Math.ceil(Math.log2(Math.max(2, n)));

export function hann(n) {
  return Float32Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (n - 1)));
}

/**
 * Power spectrum of x[from..from+n) with a Hann window (zero padded to a power of two).
 * @returns {{power: Float64Array, binHz: number}}
 */
export function powerSpectrum(x, fs, from = 0, n = x.length - from) {
  const N = nextPow2(n);
  const re = new Float64Array(N), im = new Float64Array(N);
  const w = hann(n);
  for (let i = 0; i < n; i++) re[i] = (x[from + i] || 0) * w[i];
  fft(re, im);
  const power = new Float64Array(N / 2);
  for (let k = 0; k < N / 2; k++) power[k] = re[k] * re[k] + im[k] * im[k];
  return { power, binHz: fs / N };
}
