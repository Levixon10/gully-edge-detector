// Result screen: verdict, snicko waveform, frame-synced video, sounds found,
// manual ball time, teaching and sharing.
import { $, registerScreen, go, toast } from './dom.js';
import { drawSnicko } from './snicko.js';
import { analyse } from './check.js';
import { announce } from './speak.js';
import { CLASSES } from '../config.js';
import { saveTaught } from '../store/setup.js';
import { encodeWav } from '../audio/wav.js';
import { state, refreshStored } from '../state.js';

let cursor = null;     // seconds into the signal
let manual = false;
let playing = null;

const R = () => state.check.result;
const lag = () => ((state.check.settings ?? state.settings).syncOffsetMs || 0) / 1000;

function view() {
  const r = R();
  const dur = r.hp.length / r.fs;
  const z = +$('#res-zoom').value;                  // 0 = wide, 1 = close
  const half = 1.2 * Math.pow(0.04 / 1.2, z);        // 1.2 s .. 40 ms each side
  const c = r.centre ?? r.best?.time ?? dur - 1;
  const t0 = Math.max(0, c - half), t1 = Math.min(dur, c + half);
  return { t0, t1 };
}

function drawWave() {
  const r = R();
  const cv = $('#res-snicko');
  const w = cv.clientWidth || 600;
  const dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.round(w * dpr); cv.height = Math.round(180 * dpr);
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawSnicko(ctx, w, 180, { signal: r.hp, fs: r.fs, ...view(), centre: r.centre, windowMs: r.windowMs,
    events: r.events, best: r.best, cursor });
}

function frameForSignalTime(s) {
  const frames = state.check.frames;
  if (!frames?.length) return -1;
  const t = state.check.audio.t0 + s + lag();
  let k = 0;
  for (let i = 1; i < frames.length; i++) if (Math.abs(frames[i].t - t) < Math.abs(frames[k].t - t)) k = i;
  return k;
}

function drawFrame(k) {
  const frames = state.check.frames;
  const f = frames?.[k];
  if (!f) return;
  const cv = $('#res-frame');
  if (cv.width !== f.w || cv.height !== f.h) { cv.width = f.w; cv.height = f.h; }
  const ctx = cv.getContext('2d');
  if (f.image) ctx.putImageData(f.image, 0, 0);
  else {
    const img = ctx.createImageData(f.w, f.h);
    for (let i = 0; i < f.grey.length; i++) { img.data[4 * i] = img.data[4 * i + 1] = img.data[4 * i + 2] = f.grey[i]; img.data[4 * i + 3] = 255; }
    ctx.putImageData(img, 0, 0);
  }
  const z = state.check.batZone ?? state.batZone;
  if (z) { ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 1; ctx.strokeRect(z.x * f.w, z.y * f.h, z.w * f.w, z.h * f.h); }
  const s = f.t - lag() - state.check.audio.t0;
  ctx.fillStyle = '#000a'; ctx.fillRect(0, f.h - 16, f.w, 16);
  ctx.fillStyle = '#fff'; ctx.font = '11px system-ui';
  const rel = R().centre !== null ? `${Math.round((s - R().centre) * 1000)} ms from ball at bat` : `${s.toFixed(2)} s`;
  ctx.fillText(rel, 4, f.h - 4);
}

function renderSummary() {
  const r = R();
  const v = $('#res-verdict');
  v.textContent = r.verdict;
  v.className = `verdict ${r.verdict === 'EDGE' ? 'edge' : 'noedge'}`;
  $('#res-conf').textContent = `${Math.round(r.confidence * 100)}%`;
  let reason;
  const b = r.best;
  if (r.verdict === 'EDGE') {
    reason = `Sharp, bright sound ${r.centre !== null ? `${Math.round(Math.abs(b.dt) * 1000)} ms ${b.dt < 0 ? 'before' : 'after'} the ball reached the bat` : 'in the last seconds'}.`;
  } else if (!r.candidates.length) {
    reason = r.centre !== null ? 'Nothing heard while the ball passed the bat.' : 'No sharp sound in the last seconds.';
  } else {
    const kinds = [...new Set(r.candidates.map(e => CLASSES[e.cls]?.label ?? e.cls))].join(', ');
    reason = `Sounds near the ball, but not like bat: ${kinds}.`;
  }
  if (r.masking > 0.3 && r.verdict === 'NO EDGE') reason += ' Other loud sound at that moment (pad, ground, shouting) could hide a faint nick — doubtful.';
  $('#res-reason').textContent = reason;

  const chips = $('#res-events');
  chips.textContent = '';
  for (const e of r.candidates) {
    const el = document.createElement('span');
    el.className = `chip${e === b ? ' best' : ''}`;
    const dot = document.createElement('i'); dot.style.background = CLASSES[e.cls]?.colour ?? '#fff';
    el.append(dot, `${CLASSES[e.cls]?.label ?? e.cls} · ${r.centre !== null ? `${e.dt >= 0 ? '+' : ''}${Math.round(e.dt * 1000)} ms · ` : ''}edge ${Math.round(e.pEdge * 100)}%`);
    chips.append(el);
  }
  const bits = [
    { video: 'Ball time from video', manual: 'Ball time set by hand', none: 'No ball timing (audio only)' }[r.timing],
    `window ±${Math.round(r.windowMs)} ms`,
  ];
  if (b) bits.push(`best: attack ${b.attackMs.toFixed(1)} ms, ${b.durMs.toFixed(1)} ms long, ${(b.centroidHz / 1000).toFixed(1)} kHz, ${b.snrDb.toFixed(0)} dB over noise, voice-likeness ${Math.round(b.harmonicity * 100)}%`);
  if (state.check.demo) bits.push(`DEMO: ${state.check.scene?.name}`);
  $('#res-detail').textContent = bits.join(' · ');

  const hasVideo = !!state.check.frames?.length;
  $('#res-video-wrap').classList.toggle('hidden', !hasVideo);
  if (hasVideo) {
    const k = frameForSignalTime(r.centre ?? r.best?.time ?? 0);
    $('#res-scrub').max = state.check.frames.length - 1;
    $('#res-scrub').value = k;
    drawFrame(k);
  }
  $('#res-teach-edge').disabled = $('#res-teach-pad').disabled = !b || !!state.check.demo;
}

function renderAll() { renderSummary(); drawWave(); }

function reanalyse(manualTime) {
  state.check.result = analyse(state.check, manualTime);
  renderAll();
}

/** Play the clip around the ball at quarter speed; cursor and frames follow. */
async function slowMo() {
  if (playing) { playing.stop(); return; }
  const r = R();
  const ctx = new AudioContext();
  const { t0, t1 } = view();
  const from = Math.max(0, Math.min(t0, (r.centre ?? t0) - 0.3)), to = Math.min(r.hp.length / r.fs, Math.max(t1, (r.centre ?? t1) + 0.3));
  const raw = state.check.audio.samples.subarray(Math.round(from * r.fs), Math.round(to * r.fs));
  const buf = ctx.createBuffer(1, raw.length, r.fs);
  buf.copyToChannel(Float32Array.from(raw), 0);
  const src = ctx.createBufferSource();
  src.buffer = buf; src.playbackRate.value = 0.25;
  src.connect(ctx.destination);
  const start = ctx.currentTime + 0.05;
  src.start(start);
  let raf = 0;
  const step = () => {
    cursor = from + Math.max(0, ctx.currentTime - start) * 0.25;
    drawWave();
    const k = frameForSignalTime(cursor);
    if (k >= 0) { $('#res-scrub').value = k; drawFrame(k); }
    if (cursor < to) raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  playing = { stop: () => { try { src.stop(); } catch { /* already stopped */ } } };
  $('#res-play').textContent = '■ Stop';
  src.onended = () => { cancelAnimationFrame(raf); ctx.close(); playing = null; cursor = null; drawWave(); $('#res-play').textContent = '▶ Slow-mo'; };
}

function teach(kind) {
  const b = R().best;
  if (!b) return;
  const keep = ({ attackMs, decayMs, durMs, centroidHz, highRatio, lowRatio, bodyLowRatio, lowRiseDb, flatness, harmonicity, sustain }) =>
    ({ attackMs, decayMs, durMs, centroidHz, highRatio, lowRatio, bodyLowRatio, lowRiseDb, flatness, harmonicity, sustain });
  const t = state.taught;
  t[kind] = [...(t[kind] || []), keep(b)].slice(-40);
  saveTaught(t); refreshStored();
  toast(`Saved as ${kind === 'edge' ? 'a nick' : 'not a nick'} (${t[kind].length} examples).`);
}

function share() {
  const r = R();
  const c = r.centre ?? r.hp.length / r.fs - 1;
  const a = Math.max(0, Math.round((c - 1.5) * r.fs)), b = Math.round((c + 1.5) * r.fs);
  const wav = encodeWav(state.check.audio.samples.subarray(a, b), r.fs);
  const file = new File([wav], `edge-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.wav`, { type: 'audio/wav' });
  const text = `Gully Edge: ${r.verdict} (${Math.round(r.confidence * 100)}%)`;
  if (navigator.canShare?.({ files: [file] })) navigator.share({ files: [file], text }).catch(() => {});
  else {
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url; link.download = file.name; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
}

export function initResult() {
  $('#res-back').addEventListener('click', () => go(state.check?.demo ? 'demo' : 'live'));
  $('#res-zoom').addEventListener('input', drawWave);
  $('#res-play').addEventListener('click', slowMo);
  $('#res-scrub').addEventListener('input', e => {
    const k = +e.target.value;
    drawFrame(k);
    cursor = state.check.frames[k].t - lag() - state.check.audio.t0;
    drawWave();
  });
  $('#res-manual').addEventListener('click', () => {
    manual = !manual;
    $('#res-snicko').classList.toggle('manual', manual);
    toast(manual ? 'Tap the waveform where the ball reached the bat.' : 'Manual timing off.');
  });
  $('#res-snicko').addEventListener('pointerdown', e => {
    if (!manual) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const { t0, t1 } = view();
    const s = t0 + ((e.clientX - rect.left) / rect.width) * (t1 - t0);
    manual = false;
    $('#res-snicko').classList.toggle('manual', false);
    reanalyse(state.check.audio.t0 + s);
  });
  $('#res-teach-edge').addEventListener('click', () => teach('edge'));
  $('#res-teach-pad').addEventListener('click', () => teach('pad'));
  $('#res-share').addEventListener('click', share);
  addEventListener('resize', () => { if (state.check) drawWave(); });

  registerScreen('result', {
    enter(arg) {
      cursor = null; manual = false;
      $('#res-zoom').value = 0.55;
      renderAll();
      if (arg?.fresh) announce(R(), state.settings.announce);
    },
    leave() { playing?.stop(); },
  });
}
