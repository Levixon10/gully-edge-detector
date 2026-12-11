// Run a check on recorded audio/video and show the result.
import { go } from './dom.js';
import { checkEdge } from '../pipeline/check.js';
import { addToHistory, thumbEnvelope } from '../store/history.js';
import { state } from '../state.js';

const nextFrame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));

export function analyse(rec, manualTime = null) {
  return checkEdge({
    audio: rec.audio, frames: rec.frames, batZone: rec.batZone ?? state.batZone, settings: rec.settings ?? state.settings,
    noiseProfile: rec.demo ? null : state.noiseProfile, templates: rec.demo ? null : state.templates, manualTime,
  });
}

/** rec: { audio:{samples,fs,t0}, frames, demo?, scene?, batZone?, settings? } */
export async function runCheck(rec) {
  await go('processing');
  await nextFrame();
  await showCheck(rec, analyse(rec), true);
}

/** Store a finished check in history and open the result screen. */
export async function showCheck(rec, result, fresh) {
  state.check = { ...rec, result };
  const hpAround = result.centre !== null
    ? result.hp.subarray(Math.max(0, Math.round((result.centre - 0.25) * result.fs)), Math.round((result.centre + 0.25) * result.fs))
    : result.hp.subarray(Math.max(0, result.hp.length - result.fs));
  addToHistory({
    at: Date.now(), verdict: result.verdict, confidence: +result.confidence.toFixed(3), timing: result.timing,
    demo: rec.demo ? rec.scene?.name ?? true : false, env: thumbEnvelope(hpAround),
  });
  await go('result', { fresh });
}
