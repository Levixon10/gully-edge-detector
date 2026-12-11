import { test } from 'node:test';
import assert from 'node:assert/strict';
import { harmonicity } from '../js/dsp/harmonicity.js';
import { voice, edgeClick, hiss } from '../js/sim/sounds.js';

const fs = 48000;

test('voices are periodic, with the right pitch', () => {
  for (const f0 of [120, 200, 320]) {
    const h = harmonicity(voice(fs, { f0 }), fs, 2000, 40);
    assert.ok(h.score > 0.85, `${f0}: ${h.score}`);
    assert.ok(Math.abs(h.f0 - f0) / f0 < 0.12, `${f0}: ${h.f0}`);
  }
});

test('clicks and hiss are not periodic', () => {
  const pad = new Float32Array(4000); pad.set(edgeClick(fs), 100);
  assert.ok(harmonicity(pad, fs, 0, 40).score < 0.5);
  assert.ok(harmonicity(hiss(4000), fs, 0, 40).score < 0.3);
});

test('too little signal -> zero', () => {
  assert.equal(harmonicity(new Float32Array(100), fs, 0, 40).score, 0);
});
