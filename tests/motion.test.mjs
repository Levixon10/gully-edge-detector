import { test } from 'node:test';
import assert from 'node:assert/strict';
import { motionSeries, motionPeak } from '../js/video/motion.js';

const w = 64, h = 48;
function frame(t, ballX) {
  const g = new Uint8Array(w * h).fill(80);
  if (ballX !== null) for (let y = 20; y < 26; y++) for (let x = ballX; x < ballX + 6; x++) if (x >= 0 && x < w) g[y * w + x] = 230;
  return { t, grey: g };
}

test('peak is when the ball crosses the box', () => {
  const fps = 60;
  // ball moves 8 px per frame across; box at x 28..40
  const frames = Array.from({ length: 20 }, (_, i) => frame(i / fps, -20 + 8 * i));
  const s = motionSeries(frames, w, { x: 28, y: 16, w: 12, h: 14 });
  const p = motionPeak(s);
  assert.ok(p);
  // ball centre at box centre (x=34) when -20+8i+3 = 34 -> i = 6.375
  assert.ok(Math.abs(p.t - 6.375 / fps) < 1.5 / fps, `${p.t * fps}`);
});

test('no motion -> null', () => {
  const frames = Array.from({ length: 10 }, (_, i) => frame(i / 30, null));
  assert.equal(motionPeak(motionSeries(frames, w, { x: 0, y: 0, w: 10, h: 10 })), null);
});
