// Fixed-size ring buffer of audio samples with a running sample counter, so
// any stretch can be read back by absolute sample index.

export class SampleRing {
  constructor(capacity) {
    this.buf = new Float32Array(capacity);
    this.written = 0;            // total samples ever written
  }
  get capacity() { return this.buf.length; }
  push(chunk) {
    const n = this.buf.length;
    let src = chunk;
    if (src.length > n) src = src.subarray(src.length - n);
    const at = (this.written + chunk.length - src.length) % n;
    const first = Math.min(src.length, n - at);
    this.buf.set(src.subarray(0, first), at);
    if (first < src.length) this.buf.set(src.subarray(first), 0);
    this.written += chunk.length;
  }
  /** Oldest absolute sample index still held. */
  get oldest() { return Math.max(0, this.written - this.buf.length); }
  /** Copy samples [from, to) (absolute indices, clamped to what is held). */
  read(from, to) {
    from = Math.max(from, this.oldest); to = Math.min(to, this.written);
    const out = new Float32Array(Math.max(0, to - from));
    const n = this.buf.length;
    for (let i = 0; i < out.length; i++) out[i] = this.buf[(from + i) % n];
    return { samples: out, from };
  }
  /** The last `count` samples. */
  latest(count) { return this.read(this.written - count, this.written); }
}
