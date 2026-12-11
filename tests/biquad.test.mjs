import { test } from 'node:test';
import assert from 'node:assert/strict';
import { highpass, lowpass } from '../js/dsp/biquad.js';
import { rms } from '../js/dsp/stats.js';

const fs = 48000;
const tone = (f, n = fs / 2) => Float32Array.from({ length: n }, (_, i) => Math.sin(2 * Math.PI * f * i / fs));
const gain = (y, x) => rms(y, 2000) / rms(x, 2000);

test('high-pass kills a voice fundamental and keeps a 5 kHz tone', () => {
  assert.ok(gain(highpass(tone(150), fs, 1500), tone(150)) < 0.01);
  assert.ok(gain(highpass(tone(5000), fs, 1500), tone(5000)) > 0.95);
});

test('cutoff is -3 dB', () => {
  const g = gain(highpass(tone(1500), fs, 1500), tone(1500));
  assert.ok(Math.abs(g - Math.SQRT1_2) < 0.03, `${g}`);
});

test('low-pass passes low and stops high', () => {
  assert.ok(gain(lowpass(tone(200), fs, 2000), tone(200)) > 0.98);
  assert.ok(gain(lowpass(tone(12000), fs, 2000), tone(12000)) < 0.01);
});
