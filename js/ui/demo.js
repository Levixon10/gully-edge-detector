// Demo: synthetic scenes (sound + matching video) through the real pipeline.
import { $, registerScreen } from './dom.js';
import { SCENES, renderScene } from '../sim/scenes.js';
import { renderDemoFrames, DEMO_ZONE } from '../sim/video.js';
import { runCheck } from './check.js';
import { state } from '../state.js';

const FS = 48000;
let seed = 1;

async function play(scene) {
  seed = (seed * 7 + 3) % 997;
  const { audio, ballAt } = renderScene(scene, FS, { seed });
  const t0 = 0;
  const raw = renderDemoFrames({ t0, seconds: audio.length / FS, ballAt: t0 + ballAt, seed });
  const frames = raw.map(f => ({ ...f, image: new ImageData(f.rgba, f.w, f.h) }));
  await runCheck({
    audio: { samples: audio, fs: FS, t0 }, frames, batZone: DEMO_ZONE, demo: true, scene,
    settings: { ...state.settings, ball: scene.ball || 'tennis', syncOffsetMs: 0, useVideo: true },
  });
}

export function initDemo() {
  const list = $('#demo-list');
  for (const sc of SCENES) {
    const b = document.createElement('button');
    b.className = 'big';
    b.textContent = sc.name;
    const sub = document.createElement('span');
    sub.className = 'sub';
    sub.textContent = sc.edge ? 'Truth: there is an edge' : 'Truth: no edge';
    b.append(sub);
    b.addEventListener('click', () => play(sc));
    list.append(b);
  }
  registerScreen('demo', {});
}
