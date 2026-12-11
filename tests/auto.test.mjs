import { test } from 'node:test';
import assert from 'node:assert/strict';
import { autoTrigger } from '../js/pipeline/auto.js';
import { renderDemoFrames, DEMO_ZONE } from '../js/sim/video.js';

const frames = renderDemoFrames({ t0: 0, seconds: 3, ballAt: 2.0 });

test('fires once the ball has passed and the sound has had time to arrive', () => {
  assert.equal(autoTrigger(frames.filter(f => f.t < 2.1), DEMO_ZONE, 2.1, -10, { minStrength: 2 }), null);
  const p = autoTrigger(frames, DEMO_ZONE, 2.6, -10, { minStrength: 2 });
  assert.ok(p && Math.abs(p.t - 2) < 0.06);
});

test('does not fire twice for the same ball', () => {
  assert.equal(autoTrigger(frames, DEMO_ZONE, 2.6, 2.0, { minStrength: 2 }), null);
});
