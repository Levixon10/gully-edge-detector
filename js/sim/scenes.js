// Ready-made audio scenes (a few seconds around a delivery) for tests, the
// benchmark and the demo. Times in seconds; the ball passes the bat at `ballAt`.
import * as snd from './sounds.js';

export const SCENES = [
  { name: 'Clear edge, quiet ground', edge: true, build: (fs, r) => ({ events: [{ at: r.ballAt, sound: snd.edgeClick(fs, { seed: r.seed }), gain: 0.25 }] }) },
  { name: 'Faint edge + crowd + wind', edge: true, noisy: true, build: (fs, r) => ({ events: [{ at: r.ballAt, sound: snd.edgeClick(fs, { seed: r.seed, thickness: 0 }), gain: 0.04 }] }) },
  { name: 'Edge then pad', edge: true, build: (fs, r) => ({ events: [
    { at: r.ballAt, sound: snd.edgeClick(fs, { seed: r.seed }), gain: 0.15 },
    { at: r.ballAt + 0.012, sound: snd.padThud(fs, { seed: r.seed }), gain: 0.5 }] }) },
  { name: 'Pad only, then loud appeal', edge: false, build: (fs, r) => ({ events: [
    { at: r.ballAt + 0.01, sound: snd.padThud(fs, { seed: r.seed }), gain: 0.6 },
    { at: r.ballAt + 0.35, sound: snd.voice(fs, { seed: r.seed, f0: 150 + 40 * (r.seed % 4) }), gain: 0.8 }] }) },
  { name: 'Bat hits ground near the ball', edge: false, build: (fs, r) => ({ events: [
    { at: r.ballAt + 0.03, sound: snd.batGround(fs, { seed: r.seed }), gain: 0.4 }] }) },
  { name: 'Clean miss, fielders chatting', edge: false, noisy: true, build: (fs, r) => ({ events: [
    { at: r.ballAt - 0.2, sound: snd.voice(fs, { seed: r.seed, f0: 210, durMs: 300 }), gain: 0.3 },
    { at: r.ballAt + 0.1, sound: snd.voice(fs, { seed: r.seed + 1, f0: 130, durMs: 500 }), gain: 0.3 }] }) },
  { name: 'Nick under a simultaneous appeal', edge: true, build: (fs, r) => ({ events: [
    { at: r.ballAt - 0.05, sound: snd.voice(fs, { seed: r.seed, f0: 170 + 30 * (r.seed % 3), durMs: 600 }), gain: 0.8 },
    { at: r.ballAt, sound: snd.edgeClick(fs, { seed: r.seed }), gain: 0.12 }] }) },
  { name: 'Bird chirps as the ball passes', edge: false, build: (fs, r) => ({ events: [
    { at: r.ballAt - 0.03, sound: snd.birdChirp(fs, { seed: r.seed }), gain: 0.2 },
    { at: r.ballAt + 0.15, sound: snd.birdChirp(fs, { seed: r.seed + 1 }), gain: 0.15 }] }) },
  { name: 'Leather ball, thin nick', edge: true, ball: 'leather', build: (fs, r) => ({ events: [
    { at: r.ballAt, sound: snd.edgeClick(fs, { ball: 'leather', seed: r.seed, thickness: 0 }), gain: 0.06 }] }) },
];

/** Render a scene to samples. Returns { audio, ballAt, scene }. */
export function renderScene(scene, fs, { seed = 1, seconds = 3, ballAt = 2.0, timingJitter = 0 } = {}) {
  const n = Math.round(fs * seconds);
  const r = { seed, ballAt };
  const { events } = scene.build(fs, r);
  const beds = [{ sound: snd.hiss(n, { seed: seed + 100 }), gain: 0.0015 }];
  if (scene.noisy) {
    beds.push({ sound: snd.crowd(fs, n, { seed: seed + 200 }), gain: 0.06 });
    beds.push({ sound: snd.wind(fs, n, { seed: seed + 300 }), gain: 0.5 });
  } else {
    beds.push({ sound: snd.crowd(fs, n, { seed: seed + 200 }), gain: 0.01 });
  }
  return { audio: snd.mix(fs, n, events, beds), ballAt: ballAt + timingJitter, scene };
}
