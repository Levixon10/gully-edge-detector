// Live screen: camera preview with the bat zone, a scrolling trace of the
// high-passed sound, and the CHECK EDGE button.
import { $, registerScreen, go, toast } from './dom.js';
import { startDevices, grabRecent } from '../devices.js';
import { LiveTrace } from './snicko.js';
import { biquadCoeffs } from '../dsp/biquad.js';
import { runCheck } from './check.js';
import { state } from '../state.js';
import { keepAwake, allowSleep } from '../wakeLock.js';

let unsub = null;
let raf = 0;

function drawZone() {
  const c = $('#live-overlay'), v = $('#live-video');
  const r = c.getBoundingClientRect();
  c.width = r.width; c.height = r.height;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);
  const z = state.batZone;
  if (!z || !v.videoWidth) return;
  // the video is letterboxed (object-fit: contain)
  const s = Math.min(c.width / v.videoWidth, c.height / v.videoHeight);
  const vw = v.videoWidth * s, vh = v.videoHeight * s, ox = (c.width - vw) / 2, oy = (c.height - vh) / 2;
  ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
  ctx.strokeRect(ox + z.x * vw, oy + z.y * vh, z.w * vw, z.h * vh);
  ctx.setLineDash([]);
}

/** Feed the live trace with a cheap one-section high-pass (display only). */
function startTrace() {
  const trace = new LiveTrace($('#live-trace'));
  const fs = state.mic.fs;
  const c = biquadCoeffs('highpass', fs, state.settings.highpassHz);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, lo = 0, hi = 0, n = 0;
  const per = Math.round(fs / 120);
  unsub = state.mic.onSamples(chunk => {
    for (let i = 0; i < chunk.length; i++) {
      const x = chunk[i];
      const y = c.b0 * x + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
      x2 = x1; x1 = x; y2 = y1; y1 = y;
      if (y < lo) lo = y; if (y > hi) hi = y;
      if (++n >= per) { trace.push(lo, hi); lo = hi = 0; n = 0; }
    }
  });
}

function updateStatus() {
  const rep = state.mic.processingReport();
  const mic = $('#live-mic');
  mic.textContent = rep.raw ? `🎙️ Raw mic · ${Math.round(rep.sampleRate / 1000)} kHz` : '🎙️ Mic may be filtered';
  mic.className = `pill ${rep.raw ? 'ok' : 'bad'}`;
  const tm = $('#live-timing');
  const video = state.settings.useVideo && state.camera;
  if (video && state.batZone) { tm.textContent = `🎥 Bat zone · ${Math.round(state.camera.ring.fps || 0)} fps`; tm.className = 'pill ok'; }
  else if (video) { tm.textContent = '🎥 No bat zone — set it in Setup'; tm.className = 'pill bad'; }
  else { tm.textContent = '⏱ Audio only (last 2.5 s)'; tm.className = 'pill bad'; }
}

async function check() {
  const btn = $('#live-check');
  btn.disabled = true;
  // let the last ~150 ms reach the buffer
  await new Promise(r => setTimeout(r, 150));
  try {
    const rec = grabRecent(Math.min(4, state.settings.bufferSeconds));
    await runCheck({ ...rec, live: true });
  } finally { btn.disabled = false; }
}

export function initLive() {
  $('#live-check').addEventListener('click', check);
  addEventListener('resize', drawZone);
  registerScreen('live', {
    async enter() {
      try {
        await startDevices($('#live-video'));
      } catch (e) {
        toast(e.name === 'NotAllowedError' ? 'Microphone permission is needed.' : (e.message || String(e)), 5000);
        go('home');
        return;
      }
      const v = $('#live-video');
      $('#live-video').classList.toggle('hidden', !state.camera);
      if (state.camera) v.onloadedmetadata = drawZone;
      drawZone();
      keepAwake();
      startTrace();
      updateStatus();
      const tick = () => { updateStatus(); raf = setTimeout(tick, 1000); };
      tick();
    },
    leave() { unsub?.(); unsub = null; clearTimeout(raf); allowSleep(); },
  });
}
