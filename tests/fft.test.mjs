import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fft, ifft, powerSpectrum } from '../js/dsp/fft.js';

test('FFT of a sine peaks at its bin', () => {
  const fs = 48000, f = 3000;
  const x = Float32Array.from({ length: 4096 }, (_, i) => Math.sin(2 * Math.PI * f * i / fs));
  const { power, binHz } = powerSpectrum(x, fs);
  let k = 0;
  power.forEach((p, i) => { if (p > power[k]) k = i; });
  assert.ok(Math.abs(k * binHz - f) <= binHz);
});

test('inverse FFT round trip', () => {
  const re = Float64Array.from({ length: 64 }, (_, i) => Math.sin(i) + i % 3);
  const orig = re.slice(), im = new Float64Array(64);
  fft(re, im); ifft(re, im);
  re.forEach((v, i) => assert.ok(Math.abs(v - orig[i]) < 1e-9));
});

test('rejects non power-of-two sizes', () => {
  assert.throws(() => fft(new Float64Array(6), new Float64Array(6)));
});
