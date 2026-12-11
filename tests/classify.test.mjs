import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as snd from '../js/sim/sounds.js';
import { highpass } from '../js/dsp/biquad.js';
import { detectTransients } from '../js/dsp/onsets.js';
import { transientFeatures } from '../js/dsp/features.js';
import { classifyRules, topClass } from '../js/classify/rules.js';

const fs = 48000, n = fs;
function classes(sound, gain = 0.3, ball = 'tennis') {
  const x = snd.mix(fs, n, [{ at: 0.4, sound, gain }], [{ sound: snd.crowd(fs, n), gain: 0.01 }, { sound: snd.hiss(n), gain: 0.001 }]);
  const hp = highpass(x, fs, 1500);
  return detectTransients(hp, fs, { thresholdDb: 10 }).map(e => topClass(classifyRules(transientFeatures(x, hp, fs, e), ball)));
}

test('edges are classified as edges', () => {
  for (const ball of ['tennis', 'leather', 'rubber']) {
    for (const seed of [1, 2, 3]) {
      const c = classes(snd.edgeClick(fs, { ball, seed }), 0.3, ball);
      assert.deepEqual(c, ['edge'], `${ball} ${seed}: ${c}`);
    }
  }
});

test('voices are never edges', () => {
  for (const f0 of [120, 190, 300]) {
    const c = classes(snd.voice(fs, { f0 }), 0.6);
    assert.ok(!c.includes('edge'), `${f0}: ${c}`);
  }
});

test('bat on the ground is a thud, not an edge', () => {
  const c = classes(snd.batGround(fs), 0.4);
  assert.ok(c.length && !c.includes('edge'), `${c}`);
});
