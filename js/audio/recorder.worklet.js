// AudioWorklet: forwards raw mic samples to the main thread in ~20 ms
// batches, stamped with the audio clock (currentFrame), so every sample has
// an exact time on the AudioContext timeline.

class RecorderProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.batch = new Float32Array(1024);
    this.fill = 0;
    this.startFrame = 0;
    this.port.onmessage = e => { if (e.data === 'stop') this.stopped = true; };
  }

  process(inputs) {
    if (this.stopped) return false;
    const ch = inputs[0]?.[0];
    if (!ch) return true;
    if (this.fill === 0) this.startFrame = currentFrame;
    // Mix nothing: channel 0 only (phone mics are mono or near-identical).
    let i = 0;
    while (i < ch.length) {
      const take = Math.min(ch.length - i, this.batch.length - this.fill);
      this.batch.set(ch.subarray(i, i + take), this.fill);
      this.fill += take; i += take;
      if (this.fill === this.batch.length) {
        this.port.postMessage({ frame: this.startFrame, samples: this.batch }, [this.batch.buffer]);
        this.batch = new Float32Array(1024);
        this.fill = 0;
        this.startFrame = currentFrame + i;
      }
    }
    return true;
  }
}

registerProcessor('edge-recorder', RecorderProcessor);
