// Setup: bat zone, clap sync, background noise, teach my bat, mic check.
import { $, $$, registerScreen, toast } from './dom.js';
import { startDevices, grabRecent } from '../devices.js';
import { LiveTrace } from './snicko.js';
import { motionSeries } from '../video/motion.js';
import { clapOffset } from '../sync/clap.js';
import { learnNoiseProfile } from '../dsp/spectralGate.js';
import { highpass } from '../dsp/biquad.js';
import { detectTransients } from '../dsp/onsets.js';
import { transientFeatures } from '../dsp/features.js';
import { classifyRules } from '../classify/rules.js';
import { saveBatZone, saveNoiseProfile, clearNoiseProfile, saveTaught, clearTaught } from '../store/setup.js';
import { saveSettings } from '../store/settings.js';
import { state, refreshStored } from '../state.js';

let tab = 'zone';
let zone = null;        // normalised box being edited
let drag = null;
let unsubTrace = null;
const wait = ms => new Promise(r => setTimeout(r, ms));

/** Where the video picture sits inside the overlay (object-fit: contain). */
function videoRect() {
  const c = $('#setup-overlay'), v = $('#setup-video');
  const r = c.getBoundingClientRect();
  const vw0 = v.videoWidth || 16, vh0 = v.videoHeight || 9;
  const s = Math.min(r.width / vw0, r.height / vh0);
  const w = vw0 * s, h = vh0 * s;
  return { x: (r.width - w) / 2, y: (r.height - h) / 2, w, h, r };
}

function drawOverlay() {
  const c = $('#setup-overlay');
  const { x, y, w, h, r } = videoRect();
  c.width = r.width; c.height = r.height;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);
  const z = zone;
  if (!z) return;
  ctx.fillStyle = 'rgba(251,191,36,.15)';
  ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2;
  ctx.fillRect(x + z.x * w, y + z.y * h, z.w * w, z.h * h);
  ctx.strokeRect(x + z.x * w, y + z.y * h, z.w * w, z.h * h);
}

function toVideo(e) {
  const { x, y, w, h, r } = videoRect();
  return [Math.min(1, Math.max(0, (e.clientX - r.left - x) / w)), Math.min(1, Math.max(0, (e.clientY - r.top - y) / h))];
}

function showTab(name) {
  tab = name;
  $$('.tab').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
  $$('.tabpane').forEach(p => p.classList.toggle('hidden', p.id !== `tab-${name}`));
  if (name === 'mic') micCheck();
}

async function recordFor(ms, label) {
  const out = $(`#${label}-out`);
  for (let left = Math.ceil(ms / 1000); left > 0; left--) { if (out) out.textContent = `Recording… ${left}`; await wait(1000); }
  await wait(150);
  return grabRecent(ms / 1000);
}

async function runSync() {
  if (!state.camera) { toast('Clap sync needs the camera: turn on video in Settings.'); return; }
  const rec = await recordFor(6000, 'sync');
  const f = rec.frames;
  if (f.length < 20) { $('#sync-out').textContent = 'Not enough video frames — try again.'; return; }
  const z = state.batZone ?? { x: 0.2, y: 0.2, w: 0.6, h: 0.6 };
  const box = { x: z.x * f[0].w, y: z.y * f[0].h, w: z.w * f[0].w, h: z.h * f[0].h };
  const r = clapOffset(rec.audio.samples, rec.audio.fs, rec.audio.t0, motionSeries(f, f[0].w, box));
  if (!r) { $('#sync-out').textContent = 'Could not match claps to movement. Clap louder, in the bat zone, ~1 s apart.'; return; }
  const s = { ...state.settings, syncOffsetMs: Math.round(r.offsetMs) };
  saveSettings(s); refreshStored();
  $('#sync-out').textContent = `Video lags sound by ${Math.round(r.offsetMs)} ms (±${Math.round(r.spreadMs)} ms over ${r.pairs} claps). Saved.`;
}

async function runNoise() {
  const rec = await recordFor(5000, 'noise');
  const p = learnNoiseProfile(rec.audio.samples);
  saveNoiseProfile(p); refreshStored();
  let lvl = 0;
  for (const v of rec.audio.samples) lvl += v * v;
  const db = 10 * Math.log10(lvl / rec.audio.samples.length + 1e-12);
  $('#noise-out').textContent = `Saved background (${db.toFixed(0)} dBFS).`;
}

async function runTeach(kind) {
  const rec = await recordFor(5000, 'teach');
  const { samples, fs } = rec.audio;
  const spec = highpass(samples, fs, 250), hp = highpass(samples, fs, state.settings.highpassHz);
  const evs = detectTransients(hp, fs, { thresholdDb: 15, minGapMs: 120 })
    .map(e => transientFeatures(spec, hp, fs, e))
    .filter(f => f.harmonicity < 0.6 && classifyRules(f, state.settings.ball).voice < 0.5);
  const t = state.taught;
  t[kind] = [...(t[kind] || []), ...evs.map(({ time, sample, f0, ...rest }) => rest)].slice(-40);
  saveTaught(t); refreshStored();
  $('#teach-out').textContent = evs.length
    ? `Kept ${evs.length} ${kind === 'edge' ? 'nick' : 'pad/ground'} sounds. Now: ${t.edge.length} nicks, ${t.pad.length} pad/ground. ${state.templates ? 'Your bat is being used.' : 'Need 3+ nicks to use them.'}`
    : 'Heard nothing sharp — tap closer to the phone or louder.';
}

function micCheck() {
  const rep = state.mic?.processingReport();
  if (!rep) return;
  const lines = [
    `Sample rate: ${rep.sampleRate} Hz ${rep.sampleRate >= 44100 ? '✓' : '(low — nicks above ' + Math.round(rep.sampleRate / 2000) + ' kHz are lost)'}`,
    `Echo cancellation: ${rep.echoCancellation} ${rep.echoCancellation === false ? '✓' : '✗'}`,
    `Noise suppression: ${rep.noiseSuppression} ${rep.noiseSuppression === false ? '✓' : '✗ (can delete clicks)'}`,
    `Auto gain: ${rep.autoGainControl} ${rep.autoGainControl === false ? '✓' : '✗'}`,
    rep.raw ? 'Raw sound: good.' : 'Some processing is still on. Try Chrome, or close other apps using the mic.',
  ];
  $('#mic-out').textContent = lines.join('\n');
  if (!unsubTrace) {
    const tr = new LiveTrace($('#mic-trace'));
    let lo = 0, hi = 0, n = 0;
    const per = Math.round(state.mic.fs / 120);
    unsubTrace = state.mic.onSamples(ch => { for (const v of ch) { if (v < lo) lo = v; if (v > hi) hi = v; if (++n >= per) { tr.push(lo, hi); lo = hi = 0; n = 0; } } });
  }
}

const busy = fn => async e => {
  const b = e.currentTarget;
  b.disabled = true;
  try { await fn(); } catch (err) { toast(err.message || String(err), 4000); } finally { b.disabled = false; }
};

export function initSetup() {
  $$('.tab').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));
  const ov = $('#setup-overlay');
  ov.addEventListener('pointerdown', e => {
    if (tab !== 'zone') return;
    drag = toVideo(e); ov.setPointerCapture(e.pointerId);
    zone = { x: drag[0], y: drag[1], w: 0, h: 0 }; drawOverlay();
  });
  ov.addEventListener('pointermove', e => {
    if (!drag) return;
    const [u, v] = toVideo(e);
    zone = { x: Math.min(u, drag[0]), y: Math.min(v, drag[1]), w: Math.abs(u - drag[0]), h: Math.abs(v - drag[1]) };
    drawOverlay();
  });
  ov.addEventListener('pointerup', () => { drag = null; });
  $('#zone-clear').addEventListener('click', () => { zone = null; drawOverlay(); });
  $('#zone-save').addEventListener('click', () => {
    if (!zone || zone.w < 0.03 || zone.h < 0.03) { toast('Drag a box around the bat area first.'); return; }
    saveBatZone(zone); refreshStored(); toast('Bat zone saved.');
  });
  $('#sync-run').addEventListener('click', busy(runSync));
  $('#noise-run').addEventListener('click', busy(runNoise));
  $('#noise-clear').addEventListener('click', () => { clearNoiseProfile(); refreshStored(); $('#noise-out').textContent = 'Forgotten.'; });
  $('#teach-edge').addEventListener('click', busy(() => runTeach('edge')));
  $('#teach-pad').addEventListener('click', busy(() => runTeach('pad')));
  $('#teach-clear').addEventListener('click', () => { clearTaught(); refreshStored(); $('#teach-out').textContent = 'Forgotten.'; });
  addEventListener('resize', drawOverlay);

  registerScreen('setup', {
    async enter() {
      zone = state.batZone;
      try { await startDevices($('#setup-video')); } catch (e) { toast(e.message || String(e), 5000); }
      $('#setup-video').onloadedmetadata = drawOverlay;
      drawOverlay();
      showTab(tab);
      $('#noise-out').textContent = state.noiseProfile ? 'A background profile is saved.' : '';
      $('#sync-out').textContent = `Current offset: ${state.settings.syncOffsetMs} ms`;
      $('#teach-out').textContent = `${state.taught.edge.length} nicks, ${state.taught.pad.length} pad/ground taught.`;
    },
    leave() { unsubTrace?.(); unsubTrace = null; },
  });
}
