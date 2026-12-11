// Accuracy benchmark over synthetic scenes and noise seeds.
//   node tools/benchmark.mjs [seeds] [firstSeed] [jitterMs]
// jitterMs: error in the "ball passed the bat" time (video sync), default 15 ms.
import { analyseAudio } from '../js/pipeline/analyse.js';
import { SCENES, renderScene } from '../js/sim/scenes.js';
import { DEFAULT_SETTINGS } from '../js/config.js';

const seeds = +(process.argv[2] || 6), first = +(process.argv[3] || 1), jitter = +(process.argv[4] ?? 15) / 1000;
const fs = 48000;
let right = 0, total = 0;
const t0 = Date.now();
for (const scene of SCENES) {
  const row = [];
  for (let seed = first; seed < first + seeds; seed++) {
    const j = jitter * (((seed * 7919) % 200) / 100 - 1);
    const { audio, ballAt } = renderScene(scene, fs, { seed: seed * 31, timingJitter: j });
    const r = analyseAudio({ audio, fs, settings: { ...DEFAULT_SETTINGS, ball: scene.ball || 'tennis' }, centre: ballAt });
    const ok = (r.verdict === 'EDGE') === scene.edge;
    right += ok; total++;
    row.push(`${ok ? '✓' : '✗'}${Math.round(r.confidence * 100)}`);
  }
  console.log(`${scene.name.padEnd(32)} ${scene.edge ? 'EDGE   ' : 'NO EDGE'} ${row.join(' ')}`);
}
console.log(`\nCorrect ${right}/${total} (${Math.round(100 * right / total)}%) · ${((Date.now() - t0) / total).toFixed(0)} ms per 3 s clip`);
