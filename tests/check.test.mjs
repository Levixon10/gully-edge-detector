import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkEdge } from '../js/pipeline/check.js';
import { SCENES, renderScene } from '../js/sim/scenes.js';
import { DEFAULT_SETTINGS } from '../js/config.js';

const fs = 48000, w = 48, h = 36;
function framesWithBallAt(tBall, t0, seconds, fps = 60) {
  const out = [];
  for (let i = 0; i < seconds * fps; i++) {
    const t = t0 + i / fps;
    const g = new Uint8Array(w * h).fill(90);
    const x = Math.round(24 + (t - tBall) * 400); // 400 px/s through the centre
    for (let y = 15; y < 20; y++) for (let xx = x; xx < x + 4; xx++) if (xx >= 0 && xx < w) g[y * w + xx] = 220;
    out.push({ t, grey: g, w, h });
  }
  return out;
}

test('edge is found using video timing with a sync lag', () => {
  const t0 = 100, lagMs = 80;
  const { audio, ballAt } = renderScene(SCENES[0], fs, { seed: 5 });
  const frames = framesWithBallAt(t0 + ballAt + lagMs / 1000, t0, 3);
  const r = checkEdge({ audio: { samples: audio, fs, t0 }, frames, batZone: { x: 0.35, y: 0.3, w: 0.3, h: 0.4 },
    settings: { ...DEFAULT_SETTINGS, syncOffsetMs: lagMs } });
  assert.equal(r.timing, 'video');
  assert.ok(Math.abs(r.ballAudioTime - (t0 + ballAt)) < 0.03, `${r.ballAudioTime - t0}`);
  assert.equal(r.verdict, 'EDGE');
});

test('no edge when the only click is far from the ball time', () => {
  const t0 = 0;
  const { audio, ballAt } = renderScene(SCENES[0], fs, { seed: 6 });
  const frames = framesWithBallAt(ballAt - 0.8, t0, 3);
  const r = checkEdge({ audio: { samples: audio, fs, t0 }, frames, batZone: { x: 0.35, y: 0.3, w: 0.3, h: 0.4 }, settings: DEFAULT_SETTINGS });
  assert.equal(r.verdict, 'NO EDGE');
});
