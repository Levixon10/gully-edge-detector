import { test } from 'node:test';
import assert from 'node:assert/strict';
import { excessSpectrum, transientFeatures } from '../js/dsp/features.js';
import { highpass } from '../js/dsp/biquad.js';
import { detectTransients } from '../js/dsp/onsets.js';
import * as snd from '../js/sim/sounds.js';

const fs = 48000;

test('excess spectrum ignores what was already there', () => {
  const binHz = 100, n = 160;
  const before = Array.from({ length: n }, (_, k) => (k * binHz < 1000 ? 10 : 0.01)); // loud low hum
  const now = before.map((p, k) => p + (k * binHz >= 4000 ? 1 : 0));                    // + bright burst
  const e = excessSpectrum(now, before, binHz);
  assert.ok(e.centroidHz > 5000, `${e.centroidHz}`);
  assert.ok(e.highRatio > 0.95);
  assert.ok(e.flatness > 0.8, `${e.flatness}`); // flat burst in the bands it dominates
});

test('a whistle is peaky, a nick is flat', () => {
  const binHz = 100, n = 160;
  const before = new Array(n).fill(1e-6);
  const whistle = before.map((p, k) => p + (k === 40 ? 1 : 0));
  assert.ok(excessSpectrum(whistle, before, binHz).flatness < 0.1);
});

function feat(sound, gain = 0.3, bed = null) {
  const n = fs / 2;
  const x = snd.mix(fs, n, [{ at: 0.25, sound, gain }], [{ sound: snd.hiss(n), gain: 0.001 }, ...(bed ? [bed(n)] : [])]);
  const spec = highpass(x, fs, 250), hp = highpass(x, fs, 1500);
  const ev = detectTransients(hp, fs, { thresholdDb: 10 }).filter(e => Math.abs(e.time - 0.25) < 0.01);
  return transientFeatures(spec, hp, fs, ev[0]);
}

test('nick: short, bright, fresh high-frequency energy, low band untouched', () => {
  const f = feat(snd.edgeClick(fs, { seed: 9 }));
  assert.ok(f.durMs < 8, `dur ${f.durMs}`);
  assert.ok(f.centroidHz > 3000, `cen ${f.centroidHz}`);
  assert.ok(f.hfRiseDb > 15, `hfr ${f.hfRiseDb}`);
});

test('bat on ground shakes the low band far more than a nick', () => {
  for (const seed of [1, 2, 3]) {
    const nick = feat(snd.edgeClick(fs, { seed })), ground = feat(snd.batGround(fs, { seed }), 0.4);
    assert.ok(ground.lowRiseDb > nick.lowRiseDb + 15, `${seed}: ${ground.lowRiseDb} vs ${nick.lowRiseDb}`);
  }
});
