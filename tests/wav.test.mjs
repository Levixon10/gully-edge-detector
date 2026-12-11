import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeWav, decodeWav } from '../js/audio/wav.js';

test('wav round trip', () => {
  const x = Float32Array.from({ length: 1000 }, (_, i) => Math.sin(i / 10) * 0.8);
  const { samples, fs } = decodeWav(encodeWav(x, 44100));
  assert.equal(fs, 44100);
  assert.equal(samples.length, 1000);
  for (let i = 0; i < 1000; i++) assert.ok(Math.abs(samples[i] - x[i]) < 1e-4);
});
