import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as snd from '../js/sim/sounds.js';
import { learnNoiseProfile, spectralGate } from '../js/dsp/spectralGate.js';
import { rms } from '../js/dsp/stats.js';

const fs = 48000;

test('gate removes steady noise but keeps a click', () => {
  const n = fs;
  const bed = snd.crowd(fs, n * 2, { seed: 9 });
  const profile = learnNoiseProfile(bed.subarray(0, n).map(v => v * 0.05));
  const click = snd.edgeClick(fs, { seed: 3 });
  const x = snd.mix(fs, n, [{ at: 0.5, sound: click, gain: 0.2 }], [{ sound: bed.subarray(n), gain: 0.05 }]);
  const y = spectralGate(x, profile);
  const s = Math.round(0.5 * fs);
  const noiseBefore = rms(x, 0, s - 2000), noiseAfter = rms(y, 0, s - 2000);
  const clickBefore = rms(x, s, s + 400), clickAfter = rms(y, s, s + 400);
  assert.ok(noiseAfter < noiseBefore * 0.4, `noise ${noiseBefore} -> ${noiseAfter}`);
  assert.ok(clickAfter > clickBefore * 0.6, `click ${clickBefore} -> ${clickAfter}`);
});
