// Microphone capture with every "voice call" feature switched off.
//
// Phones normally run echo cancellation, noise suppression and automatic
// gain on the mic. Those are made for speech: they squash short clicks (an
// edge!) as "noise" and pump the level up and down. We want the raw sound and
// do our own filtering, so all three are disabled.
import { SampleRing } from './ring.js';

export const RAW_AUDIO = {
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: false,
  channelCount: 1,
  // ask for 48 kHz: ball-on-bat energy goes well above 10 kHz
  sampleRate: { ideal: 48000 },
  latency: { ideal: 0 },
};

export class MicRecorder {
  constructor({ seconds = 6 } = {}) {
    this.seconds = seconds;
    this.ctx = null;
    this.ring = null;
    this.firstFrame = 0;     // AudioContext frame of ring sample 0
    this.listeners = new Set();
  }

  get fs() { return this.ctx?.sampleRate ?? 48000; }
  get running() { return this.ctx?.state === 'running'; }

  /** Starts the mic. `stream` may be shared with the camera. */
  async start(stream = null) {
    if (!stream) stream = await navigator.mediaDevices.getUserMedia({ audio: RAW_AUDIO, video: false });
    this.stream = stream;
    const track = stream.getAudioTracks()[0];
    this.trackSettings = track?.getSettings?.() ?? {};
    this.ctx = new AudioContext({ latencyHint: 'interactive', sampleRate: this.trackSettings.sampleRate || undefined });
    await this.ctx.audioWorklet.addModule(new URL('./recorder.worklet.js', import.meta.url));
    const src = this.ctx.createMediaStreamSource(stream);
    this.node = new AudioWorkletNode(this.ctx, 'edge-recorder', { numberOfInputs: 1, numberOfOutputs: 0 });
    this.ring = new SampleRing(Math.round(this.fs * this.seconds));
    let first = true;
    this.node.port.onmessage = ({ data }) => {
      if (first) { this.firstFrame = data.frame; first = false; }
      this.ring.push(data.samples);
      for (const fn of this.listeners) fn(data.samples);
    };
    src.connect(this.node);
    if (this.ctx.state !== 'running') await this.ctx.resume();
    return this;
  }

  /** Whether the browser honoured the "raw audio" request. */
  processingReport() {
    const s = this.trackSettings || {};
    return {
      echoCancellation: s.echoCancellation ?? 'unknown',
      noiseSuppression: s.noiseSuppression ?? 'unknown',
      autoGainControl: s.autoGainControl ?? 'unknown',
      sampleRate: this.fs,
      raw: s.echoCancellation === false && s.noiseSuppression === false && s.autoGainControl === false,
    };
  }

  onSamples(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }

  /** AudioContext time (s) of absolute ring sample index i. */
  timeOfSample(i) { return (this.firstFrame + i) / this.fs; }
  sampleAtTime(t) { return Math.round(t * this.fs - this.firstFrame); }

  /** Current position on the AudioContext clock, in seconds. */
  now() { return this.ctx.currentTime; }

  /** The last `seconds` of audio with the AudioContext time of its first sample. */
  snapshot(seconds = this.seconds) {
    const { samples, from } = this.ring.latest(Math.round(seconds * this.fs));
    return { samples, fs: this.fs, t0: this.timeOfSample(from) };
  }

  async stop() {
    this.node?.port.postMessage('stop');
    this.node?.disconnect();
    for (const t of this.stream?.getAudioTracks() ?? []) t.stop();
    await this.ctx?.close();
    this.ctx = null;
  }
}
