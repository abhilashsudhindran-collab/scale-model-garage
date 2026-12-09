// Find the box in a saved photo and suggest its four corners (s1-0.106.0, brief §5 Mode 2 "detect boundaries").
// Suggest only: the Crop screen puts the corners there and B always adjusts or accepts.
//
// Uses OpenCV.js (vendor/opencv, Apache-2.0, 13 MB, ₹0), loaded the first time the button is tapped and cached for offline
// use afterwards; it is never loaded at start-up. Method: GrabCut (cuts the box out of its background, starting from the
// whole photo minus a thin border), then the cut-out's outline is fitted with four corners.
// Two earlier tries that needed no library (edge lines; colour against the background) found the right outline on
// 0 of 4 of B's real photos (textured rug, die-cut blister cards), so they were dropped. GrabCut gave a usable outline on 4 of 4.

const MAX_SIDE = 320;       // the photo is looked at this small; corners come back as 0..1 fractions
const MIN_FILL = 0.08;      // the cut-out must fill at least this share of the photo ...
const MAX_FILL = 0.90;      // ... and not more than this (it then found "everything", i.e. no box)
const MIN_RECTNESS = 0.70;  // the cut-out must be roughly rectangular (its area / the area of its best-fit rectangle)

let worker = null, seq = 0;
const pending = new Map();
let warm = false;                       // true once OpenCV has started in the worker (so the next look is quick)
export const openCvReady = () => warm;

function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL('./edges.worker.js', import.meta.url));
  worker.onmessage = (ev) => {
    const { id, loaded, result, error } = ev.data, p = pending.get(id);
    if (!p) return;
    if (loaded) { warm = true; return; }
    pending.delete(id);
    if (error) p.reject(new Error(error)); else p.resolve(result);
  };
  worker.onerror = (ev) => {
    for (const p of pending.values()) p.reject(new Error('Could not load the box finder. Check your internet connection and try again.'));
    pending.clear(); worker.terminate(); worker = null; ev.preventDefault?.();
  };
  return worker;
}

const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

// Put four corners in order (top-left, top-right, bottom-right, bottom-left) as 0..1 fractions of a w×h image.
export function orderQuad(pts, w, h) {
  const cx = pts.reduce((s, p) => s + p[0], 0) / 4, cy = pts.reduce((s, p) => s + p[1], 0) / 4;
  const a = [...pts].sort((p, q) => Math.atan2(p[1] - cy, p[0] - cx) - Math.atan2(q[1] - cy, q[0] - cx));
  let s = 0; a.forEach((p, i) => { if (p[0] + p[1] < a[s][0] + a[s][1]) s = i; });
  return [0, 1, 2, 3].map(i => a[(s + i) % 4]).map(([x, y]) => [Math.max(0, Math.min(1, x / (w - 1 || 1))), Math.max(0, Math.min(1, y / (h - 1 || 1)))]);
}
export const isConvex4 = (q) => { const s = [cross(q[0], q[1], q[2]), cross(q[1], q[2], q[3]), cross(q[2], q[3], q[0]), cross(q[3], q[0], q[1])]; return s.every(v => v > 0) || s.every(v => v < 0); };

// canvas: the photo drawn on a canvas (any size). Returns { quad, fill, rectness } or null when no box is found.
// Rejects (with a message that can be shown to B) only when the finder itself could not start.
export async function findBox(canvas) {
  const f = Math.min(1, MAX_SIDE / Math.max(canvas.width, canvas.height));
  const w = Math.max(16, Math.round(canvas.width * f)), h = Math.max(16, Math.round(canvas.height * f));
  const small = document.createElement('canvas'); small.width = w; small.height = h;
  const g = small.getContext('2d'); g.drawImage(canvas, 0, 0, w, h);
  const px = g.getImageData(0, 0, w, h);
  const id = ++seq;
  const r = await new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    try { getWorker().postMessage({ id, w, h, data: px.data.buffer }, [px.data.buffer]); } catch (e) { pending.delete(id); reject(new Error('The box finder did not start. Try again.')); }
  });
  return judge(r, w, h);
}

// Decide whether the worker's cut-out is a convincing box, and turn it into four ordered corners (0..1).
export function judge(r, w, h) {
  if (!r || r.area < MIN_FILL || r.area > MAX_FILL || r.rectness < MIN_RECTNESS) return null;
  // the cut-out's own four-sided fit when it has one (keeps perspective), otherwise its best-fit rectangle
  const pts = r.poly && isConvex4(r.poly) ? r.poly : r.rect;
  const q = orderQuad(pts, w, h).map(([x, y]) => [Math.round(x * 10000) / 10000, Math.round(y * 10000) / 10000]);
  return { quad: q, fill: Math.round(r.area * 100) / 100, rectness: Math.round(r.rectness * 100) / 100 };
}
