import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as snd from '../js/sim/sounds.js';
import { highpass } from '../js/dsp/biquad.js';
import { detectTransients } from '../js/dsp/onsets.js';
import { transientFeatures } from '../js/dsp/features.js';
import { learnClass, templateEdgeProb } from '../js/classify/templates.js';

const fs = 48000, n = fs / 2;
function feats(sound, gain = 0.3) {
  const x = snd.mix(fs, n, [{ at: 0.2, sound, gain }], [{ sound: snd.hiss(n), gain: 0.001 }]);
  const hp = highpass(x, fs, 1500);
  return detectTransients(hp, fs, { thresholdDb: 10 }).map(e => transientFeatures(x, hp, fs, e));
}

test('taught edge template recognises new nicks and rejects thuds', () => {
  const edges = [1, 2, 3, 4, 5].flatMap(seed => feats(snd.edgeClick(fs, { seed })));
  const thuds = [1, 2, 3].flatMap(seed => feats(snd.batGround(fs, { seed: seed + 10 })));
  const t = { edge: learnClass(edges), thud: learnClass(thuds) };
  const newEdge = feats(snd.edgeClick(fs, { seed: 42 }))[0];
  const newThud = feats(snd.batGround(fs, { seed: 77 }))[0];
  assert.ok(templateEdgeProb(t, newEdge) > 0.9);
  assert.ok(templateEdgeProb(t, newThud) < 0.1);
});

test('no templates -> null', () => {
  assert.equal(templateEdgeProb(null, {}), null);
});
