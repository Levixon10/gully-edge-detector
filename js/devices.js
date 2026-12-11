// Start/stop the mic (always) and camera (if video is on) with one
// permission prompt, and keep the audio/page clock mapping running.
import { MicRecorder, RAW_AUDIO } from './audio/mic.js';
import { CameraRecorder } from './video/camera.js';
import { ClockMap } from './sync/clock.js';
import { state } from './state.js';

let stopClock = null;

export async function startDevices(video) {
  const wantVideo = state.settings.useVideo && !!video;
  if (state.mic?.running && (!wantVideo || state.camera)) {
    if (wantVideo && state.camera.video !== video) await attachVideo(video);
    return;
  }
  await stopDevices();
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser cannot use the microphone here. Open the app over https.');
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: RAW_AUDIO,
    video: wantVideo ? { facingMode: { ideal: 'environment' }, frameRate: { ideal: 60 }, width: { ideal: 1280 }, height: { ideal: 720 } } : false,
  });
  const secs = state.settings.bufferSeconds;
  state.mic = await new MicRecorder({ seconds: secs }).start(new MediaStream(stream.getAudioTracks()));
  state.clock = new ClockMap(state.mic.ctx);
  stopClock = state.clock.run();
  if (wantVideo) {
    state.camera = new CameraRecorder({ seconds: secs });
    state.videoStream = new MediaStream(stream.getVideoTracks());
    await state.camera.start(video, ms => state.clock.toAudio(ms), state.videoStream);
  }
}

async function attachVideo(video) {
  const cam = state.camera;
  cam.stopped = true;
  await cam.start(video, ms => state.clock.toAudio(ms), state.videoStream);
}

export async function stopDevices() {
  stopClock?.(); stopClock = null;
  state.camera?.stop(); state.camera = null;
  await state.mic?.stop(); state.mic = null;
}

/** Audio snapshot + frames for the same span, both on the audio clock. */
export function grabRecent(seconds = 4) {
  const audio = state.mic.snapshot(seconds);
  const t1 = audio.t0 + audio.samples.length / audio.fs;
  const frames = state.camera ? state.camera.ring.between(audio.t0, t1) : [];
  return { audio, frames };
}
