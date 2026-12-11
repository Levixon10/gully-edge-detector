import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clapOffset } from '../js/sync/clap.js';
import { mix, hiss, edgeClick } from '../js/sim/sounds.js';

test('recovers a 90 ms video lag from four claps', () => {
  const fs = 48000, n = fs * 4, t0 = 10;
  const clapAt = [0.6, 1.4, 2.2, 3.0];
  const audio = mix(fs, n, clapAt.map((at, i) => ({ at, sound: edgeClick(fs, { seed: i + 1 }), gain: 0.6 })), [{ sound: hiss(n), gain: 0.002 }]);
  const lag = 0.09, fps = 30;
  const motion = [];
  for (let t = 0; t < 4; t += 1 / fps) {
    let m = 2 + Math.random();
    for (const c of clapAt) m += 40 * Math.exp(-(((t - c - lag) * fps) ** 2));
    motion.push({ t: t0 + t, m });
  }
  const r = clapOffset(audio, fs, t0, motion);
  assert.ok(r && r.pairs >= 3);
  assert.ok(Math.abs(r.offsetMs - 90) < 20, `${r.offsetMs}`);
});
