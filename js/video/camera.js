// Camera capture that stamps each frame on the AudioContext clock.
import { FrameRing, makeGrabber } from './frames.js';

export class CameraRecorder {
  constructor({ seconds = 6, width = 320 } = {}) {
    this.ring = new FrameRing({ seconds, width });
    this.grab = makeGrabber(width);
    this.video = null;
    this.toAudioTime = null; // performance.now() ms -> AudioContext seconds
    this.stopped = true;
  }

  /**
   * @param {HTMLVideoElement} video
   * @param {(perfMs:number) => number} toAudioTime maps the page clock to the audio clock
   */
  async start(video, toAudioTime, stream = null) {
    this.video = video;
    this.toAudioTime = toAudioTime;
    if (!stream) {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, frameRate: { ideal: 60 }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
    }
    this.stream = stream;
    video.srcObject = stream;
    video.muted = true;
    video.playsInline = true;
    await video.play();
    this.stopped = false;
    this.loop();
    return this;
  }

  loop() {
    const v = this.video;
    const gen = this.gen = (this.gen || 0) + 1; // a restart retires the old loop
    const onFrame = (now, meta) => {
      if (this.stopped || gen !== this.gen) return;
      // capture time if the browser knows it (page clock), else when it is shown
      const shown = meta?.captureTime ?? meta?.expectedDisplayTime ?? now;
      const t = this.toAudioTime(shown);
      const g = this.grab(v);
      this.ring.push({ t, ...g });
      if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(onFrame);
      else requestAnimationFrame(n => onFrame(n));
    };
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(onFrame);
    else requestAnimationFrame(n => onFrame(n));
  }

  stop() {
    this.stopped = true;
    for (const t of this.stream?.getVideoTracks() ?? []) t.stop();
  }
}
