// Rolling buffer of small video frames with their presentation times.
//
// Each frame keeps a JPEG-free small RGBA copy for the replay strip and a
// greyscale copy for motion. Times come from requestVideoFrameCallback
// (`mediaTime` / `expectedDisplayTime`) mapped onto the AudioContext clock.

export class FrameRing {
  constructor({ seconds = 6, fps = 60, width = 320 } = {}) {
    this.max = Math.ceil(seconds * fps * 1.1);
    this.width = width;
    this.frames = [];
  }

  push(frame) {
    this.frames.push(frame);
    if (this.frames.length > this.max) this.frames.shift();
  }

  /** Frames whose time is in [t0, t1]. */
  between(t0, t1) { return this.frames.filter(f => f.t >= t0 && f.t <= t1); }

  get fps() {
    const f = this.frames;
    if (f.length < 2) return 0;
    return (f.length - 1) / (f[f.length - 1].t - f[0].t);
  }

  clear() { this.frames = []; }
}

/** Downscale a video element into RGBA + grey, reusing one canvas. */
export function makeGrabber(width) {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d', { willReadFrequently: true });
  return video => {
    const w = width, h = Math.round(width * video.videoHeight / video.videoWidth) || Math.round(width * 9 / 16);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    ctx.drawImage(video, 0, 0, w, h);
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data, grey = new Uint8Array(w * h);
    for (let i = 0, j = 0; j < grey.length; i += 4, j++) grey[j] = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
    return { image: img, grey, w, h };
  };
}
