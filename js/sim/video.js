// Tiny synthetic "behind the stumps" video for the demo: pitch, stumps,
// a batter with a bat, and the ball coming down the pitch past the bat.

export const DEMO_ZONE = { x: 0.38, y: 0.42, w: 0.24, h: 0.3 };

/**
 * @param {number} ballAt time (s, same clock as t0) the ball reaches the bat
 * @returns {Array<{t, w, h, rgba:Uint8ClampedArray, grey:Uint8Array}>}
 */
export function renderDemoFrames({ t0, seconds, ballAt, fps = 60, w = 240, h = 135, seed = 1 }) {
  const frames = [];
  let s = seed >>> 0;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < seconds * fps; i++) {
    const t = t0 + i / fps;
    const rgba = new Uint8ClampedArray(w * h * 4);
    const put = (x, y, r, g, b) => {
      if (x < 0 || y < 0 || x >= w || y >= h) return;
      const k = 4 * (y * w + x); rgba[k] = r; rgba[k + 1] = g; rgba[k + 2] = b; rgba[k + 3] = 255;
    };
    // sky / ground
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const n = (rnd() - 0.5) * 6;
      if (y < h * 0.3) put(x, y, 150 + n, 180 + n, 215 + n);
      else put(x, y, 70 + n, 120 + n, 60 + n);
    }
    // pitch strip (perspective trapezoid) and stumps at the far end
    for (let y = Math.round(h * 0.3); y < h; y++) {
      const f = (y - h * 0.3) / (h * 0.7), half = 10 + f * 60;
      for (let x = Math.round(w / 2 - half); x < w / 2 + half; x++) put(x, y, 190, 170, 120);
    }
    for (const dx of [-3, 0, 3]) for (let y = Math.round(h * 0.42); y < h * 0.56; y++) put(Math.round(w / 2 + dx), y, 245, 240, 220);
    // batter: body + bat that swings a little near the ball time
    const bx = Math.round(w * 0.47), swing = Math.max(0, 1 - Math.abs(t - ballAt) / 0.06);
    for (let y = Math.round(h * 0.3); y < h * 0.6; y++) for (let x = bx - 6; x < bx + 2; x++) put(x, y, 235, 235, 240);
    for (let k = 0; k < 18; k++) put(Math.round(bx + 4 + k * 0.3 + swing * k * 0.4), Math.round(h * 0.5 + k), 120, 80, 40);
    // ball: from the near end (big, bottom) to the bat (small, centre)
    const u = (t - (ballAt - 0.5)) / 0.5; // 0 at release-ish, 1 at bat
    if (u > 0 && u < 1.25) {
      const cx = w / 2 + 6 * (1 - u), cy = h * (0.95 - 0.37 * u), r = 4 - 2.4 * Math.min(1, u);
      for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++)
        if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) put(x, y, 230, 230, 80);
    }
    const grey = new Uint8Array(w * h);
    for (let j = 0, k = 0; j < grey.length; j++, k += 4) grey[j] = (rgba[k] * 77 + rgba[k + 1] * 150 + rgba[k + 2] * 29) >> 8;
    frames.push({ t, w, h, rgba, grey });
  }
  return frames;
}
