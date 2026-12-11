// Snickometer drawing: the high-passed waveform around the ball passing the
// bat, like the TV graphic, with the search window and classified sounds.
import { CLASSES } from '../config.js';

/** Peak-hold min/max per pixel column of x[from..to). */
export function columns(x, from, to, width) {
  const cols = new Array(width);
  const span = (to - from) / width;
  for (let c = 0; c < width; c++) {
    let lo = 0, hi = 0;
    const a = Math.max(0, Math.floor(from + c * span)), b = Math.min(x.length, Math.floor(from + (c + 1) * span));
    for (let i = a; i < b; i++) { const v = x[i]; if (v < lo) lo = v; if (v > hi) hi = v; }
    cols[c] = [lo, hi];
  }
  return cols;
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} o
 * @param {Float32Array} o.signal  high-passed audio
 * @param {number} o.fs
 * @param {number} o.t0, o.t1      shown span, seconds into the signal
 * @param {number|null} o.centre   ball-at-bat time (s into the signal)
 * @param {number} o.windowMs      half-width of the search window
 * @param {Array} o.events         analysed events (time, cls, pEdge)
 * @param {number|null} o.cursor   current replay time (s into the signal)
 */
export function drawSnicko(ctx, w, h, { signal, fs, t0, t1, centre = null, windowMs = 120, events = [], cursor = null, best = null }) {
  ctx.fillStyle = '#05080f';
  ctx.fillRect(0, 0, w, h);
  const X = t => ((t - t0) / (t1 - t0)) * w;
  const mid = h / 2;

  // search window
  if (centre !== null) {
    const a = X(centre - windowMs / 1000), b = X(centre + windowMs / 1000);
    ctx.fillStyle = 'rgba(251,191,36,.10)';
    ctx.fillRect(a, 0, b - a, h);
    ctx.strokeStyle = 'rgba(251,191,36,.7)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(X(centre), 0); ctx.lineTo(X(centre), h); ctx.stroke();
    ctx.setLineDash([]);
  }

  // waveform, scaled to the loudest part of the view (with a floor so silence stays flat)
  const cols = columns(signal, Math.round(t0 * fs), Math.round(t1 * fs), Math.max(1, Math.round(w)));
  let peak = 1e-4;
  for (const [lo, hi] of cols) peak = Math.max(peak, -lo, hi);
  const k = (mid - 6) / peak;
  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 1;
  ctx.beginPath();
  cols.forEach(([lo, hi], c) => { ctx.moveTo(c + 0.5, mid - hi * k); ctx.lineTo(c + 0.5, mid - lo * k + 0.5); });
  ctx.stroke();

  // classified sounds
  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const e of events) {
    if (e.time < t0 || e.time > t1) continue;
    const x = X(e.time), col = CLASSES[e.cls]?.colour ?? '#fff';
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(x, 12); ctx.lineTo(x - 5, 2); ctx.lineTo(x + 5, 2); ctx.closePath(); ctx.fill();
    if (e === best || e.cls === 'edge') ctx.fillText(e.cls === 'edge' ? `EDGE ${Math.round(e.pEdge * 100)}%` : e.cls, x, 24);
  }

  if (cursor !== null) {
    ctx.strokeStyle = '#fff';
    ctx.beginPath(); ctx.moveTo(X(cursor), 0); ctx.lineTo(X(cursor), h); ctx.stroke();
  }

  // time scale: ms from the ball time (or from the view start)
  ctx.fillStyle = '#64748b';
  ctx.textAlign = 'left';
  const ref = centre ?? t0;
  for (const ms of [-200, -100, 0, 100, 200]) {
    const t = ref + ms / 1000;
    if (t < t0 || t > t1) continue;
    ctx.fillText(`${ms > 0 ? '+' : ''}${ms} ms`, X(t) + 3, h - 4);
  }
}

/** Scrolling live trace for the live screen: one column per call. */
export class LiveTrace {
  constructor(canvas) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d');
    this.peakHold = 1e-3;
  }
  push(lo, hi) {
    const { c, ctx } = this;
    ctx.drawImage(c, -2, 0);
    ctx.fillStyle = '#05080f';
    ctx.fillRect(c.width - 2, 0, 2, c.height);
    this.peakHold = Math.max(this.peakHold * 0.999, -lo, hi, 0.01);
    const mid = c.height / 2, k = (mid - 2) / this.peakHold;
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(c.width - 2, mid - hi * k, 2, Math.max(1, (hi - lo) * k));
  }
}
