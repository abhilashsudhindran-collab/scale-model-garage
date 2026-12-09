// Runs OpenCV.js off the main thread (s1-0.106.0). A worker loaded from its own file is not under the page's meta CSP,
// so the app's strict script rules (no eval) stay as they are; OpenCV's bindings need eval and live only here.
let cv = null;
async function ready() {
  if (cv) return cv;
  importScripts('../vendor/opencv/opencv.js');
  let c = self.cv;
  if (c && typeof c.then === 'function') c = await c;
  else if (c && !c.Mat) await new Promise(r => { c.onRuntimeInitialized = r; });
  cv = c; return c;
}
self.onmessage = async (ev) => {
  const { id, w, h, data } = ev.data;
  const keep = []; const mat = (m) => { keep.push(m); return m; };
  try {
    const cv = await ready();
    postMessage({ id, loaded: true });
    const rgba = mat(cv.matFromArray(h, w, cv.CV_8UC4, new Uint8Array(data))), rgb = mat(new cv.Mat());
    cv.cvtColor(rgba, rgb, cv.COLOR_RGBA2RGB);
    const mask = mat(new cv.Mat()), bgd = mat(new cv.Mat()), fgd = mat(new cv.Mat());
    const m = Math.round(Math.min(w, h) * 0.04);
    cv.grabCut(rgb, mask, new cv.Rect(m, m, w - 2 * m, h - 2 * m), bgd, fgd, 4, cv.GC_INIT_WITH_RECT);
    const fg = mat(new cv.Mat(h, w, cv.CV_8UC1));
    for (let i = 0; i < w * h; i++) { const v = mask.data[i]; fg.data[i] = (v === 1 || v === 3) ? 255 : 0; } // sure or probable box
    const k = mat(cv.getStructuringElement(cv.MORPH_ELLIPSE, new cv.Size(5, 5)));
    cv.morphologyEx(fg, fg, cv.MORPH_OPEN, k); cv.morphologyEx(fg, fg, cv.MORPH_CLOSE, k); // tidy specks and pin-holes
    const cs = mat(new cv.MatVector()), hier = mat(new cv.Mat());
    cv.findContours(fg, cs, hier, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
    let best = -1, area = 0;
    for (let i = 0; i < cs.size(); i++) { const a = cv.contourArea(cs.get(i)); if (a > area) { area = a; best = i; } }
    if (best < 0) { postMessage({ id, result: null }); return; }
    const hull = mat(new cv.Mat()); cv.convexHull(cs.get(best), hull);
    const rr = cv.minAreaRect(hull), rectArea = rr.size.width * rr.size.height;
    const rectness = rectArea > 0 ? cv.contourArea(hull) / rectArea : 0;
    const ap = mat(new cv.Mat()); cv.approxPolyDP(hull, ap, 0.03 * cv.arcLength(hull, true), true);
    const rect = cv.RotatedRect.points(rr).map(p => [p.x, p.y]);
    const poly = ap.rows === 4 ? Array.from({ length: 4 }, (_, i) => [ap.data32S[i * 2], ap.data32S[i * 2 + 1]]) : null;
    postMessage({ id, result: { area: area / (w * h), rectness, rect, poly } });
  } catch (e) { postMessage({ id, error: String((e && e.message) || e) }); }
  finally { for (const m of keep) { try { m.delete(); } catch { /* freed */ } } }
};
