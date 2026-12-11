import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyseAudio } from '../js/pipeline/analyse.js';
import { SCENES, renderScene } from '../js/sim/scenes.js';
import { DEFAULT_SETTINGS } from '../js/config.js';

const fs = 48000;

for (const scene of SCENES) {
  test(`scene: ${scene.name}`, () => {
    for (const seed of [1, 2]) {
      const { audio, ballAt } = renderScene(scene, fs, { seed });
      const settings = { ...DEFAULT_SETTINGS, ball: scene.ball || 'tennis' };
      const r = analyseAudio({ audio, fs, settings, centre: ballAt });
      assert.equal(r.verdict, scene.edge ? 'EDGE' : 'NO EDGE', `seed ${seed}: ${JSON.stringify(r.candidates.map(e => [e.time.toFixed(3), e.cls, e.pEdge.toFixed(2)]))}`);
    }
  });
}

test('without ball timing it still finds an edge in the last seconds', () => {
  const { audio } = renderScene(SCENES[0], fs, { seed: 3, ballAt: 2.2 });
  const r = analyseAudio({ audio, fs, settings: DEFAULT_SETTINGS, centre: null });
  assert.equal(r.verdict, 'EDGE');
  assert.ok(r.confidence < 0.95);
});
