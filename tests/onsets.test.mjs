import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectTransients } from '../js/dsp/onsets.js';
import { highpass } from '../js/dsp/biquad.js';
import { rmsEnvelope } from '../js/dsp/envelope.js';
import { edgeClick, voice, crowd, wind, hiss, mix } from '../js/sim/sounds.js';

const fs = 48000;

test('envelope of a constant signal is its RMS', () => {
  const { env } = rmsEnvelope(new Float32Array(4800).fill(0.5), fs);
  assert.ok(Math.abs(env[10] - 0.5) < 1e-6);
});

test('finds a faint edge in crowd and wind noise', () => {
  const n = fs * 2;
  const x = mix(fs, n, [{ at: 1.2, sound: edgeClick(fs), gain: 0.05 }],
    [{ sound: crowd(fs, n), gain: 0.05 }, { sound: wind(fs, n), gain: 0.4 }, { sound: hiss(n), gain: 0.002 }]);
  const ev = detectTransients(highpass(x, fs, 1500), fs);
  assert.ok(ev.some(e => Math.abs(e.time - 1.2) < 0.005), JSON.stringify(ev.map(e => e.time)));
  assert.ok(ev.length <= 2, `${ev.length} events`);
});

test('a loud appeal does not produce a sharp transient after high-pass', () => {
  const n = fs * 2;
  const x = mix(fs, n, [{ at: 0.6, sound: voice(fs), gain: 0.6 }], [{ sound: hiss(n), gain: 0.003 }]);
  const ev = detectTransients(highpass(x, fs, 1500), fs, { thresholdDb: 14 });
  // the voice onset/offset may register, but never as a burst of clicks;
  // telling it apart from a nick is the classifier's job
  assert.ok(ev.length <= 3, `${ev.length} events`);
});
