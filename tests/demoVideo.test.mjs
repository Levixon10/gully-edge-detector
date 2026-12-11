import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderDemoFrames, DEMO_ZONE } from '../js/sim/video.js';
import { motionSeries, motionPeak } from '../js/video/motion.js';

test('bat-zone motion peaks near the ball time in the demo video', () => {
  const ballAt = 2.0;
  const f = renderDemoFrames({ t0: 0, seconds: 3, ballAt });
  const box = { x: DEMO_ZONE.x * f[0].w, y: DEMO_ZONE.y * f[0].h, w: DEMO_ZONE.w * f[0].w, h: DEMO_ZONE.h * f[0].h };
  const p = motionPeak(motionSeries(f, f[0].w, box), { minRatio: 2 });
  assert.ok(p, 'peak');
  assert.ok(Math.abs(p.t - ballAt) < 0.06, `${p.t}`);
});
