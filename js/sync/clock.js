// Mapping between the page clock (performance.now, ms) and the audio clock
// (AudioContext.currentTime, s). getOutputTimestamp gives matching pairs; we
// smooth the offset because each reading jitters by a few ms.

export class ClockMap {
  constructor(ctx) {
    this.ctx = ctx;
    this.offset = null;    // audioTime - perf/1000
    this.alpha = 0.1;
  }

  sample() {
    const ts = this.ctx.getOutputTimestamp?.();
    let off;
    if (ts && ts.performanceTime > 0) off = ts.contextTime - ts.performanceTime / 1000;
    else off = this.ctx.currentTime - performance.now() / 1000;
    this.offset = this.offset === null ? off : this.offset + this.alpha * (off - this.offset);
    return this.offset;
  }

  toAudio(perfMs) {
    if (this.offset === null) this.sample();
    return perfMs / 1000 + this.offset;
  }

  /** Keep the offset fresh in the background. */
  run(everyMs = 250) {
    this.sample();
    this.timer = setInterval(() => this.sample(), everyMs);
    return () => clearInterval(this.timer);
  }
}
