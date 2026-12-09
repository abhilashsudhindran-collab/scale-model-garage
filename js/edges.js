// Find the box in a saved photo and suggest its four corners (s1-0.106.0, brief §5 Mode 2 "detect boundaries").
// Suggest only: the Crop screen puts the corners there and B always adjusts or accepts. No library, no download, ₹0.
// Live camera detection failed twice in Spike 5 (D14); this works on one still photo, so it has time to look properly.
//
// Method: blur, Sobel edges, a line vote (Hough) guided by each edge's direction, the strongest lines, then the
// best four-sided shape made of two pairs of lines. A shape counts only if every side is really drawn on the photo.
// When nothing convincing is found it returns null, so the app says so instead of drawing a wrong outline.

const MAX_SIDE = 288;           // the photo is looked at this small; corners come back as 0..1 fractions
const TOP_LINES = 28;
const SPREAD = 8;               // each edge pixel votes for lines within ±4° of its measured direction
const MIN_AREA = 0.10;          // the box fills at least this share of the photo
const MIN_SIDE_SUPPORT = 0.45;  // each side needs this much of its length on a real edge
const MIN_MEAN_SUPPORT = 0.62;  // and the four sides together this much
const MIN_SCORE = 0.30;         // below this the shape is too doubtful to suggest (set from tests on made-up scenes; re-set from B's real photos)

// Gray values (0..255) for a photo of w×h from RGBA pixel data.
export function grayFromRgba(rgba, w, h) {
  const g = new Float32Array(w * h);
  for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = 0.299 * rgba[j] + 0.587 * rgba[j + 1] + 0.114 * rgba[j + 2];
  return g;
}

// Shrink a gray image so its longest side is MAX_SIDE (box average).
export function shrinkGray(g, w, h, max = MAX_SIDE) {
  const f = Math.max(w, h) / max;
  if (f <= 1) return { g, w, h };
  const nw = Math.max(8, Math.round(w / f)), nh = Math.max(8, Math.round(h / f));
  const out = new Float32Array(nw * nh);
  for (let y = 0; y < nh; y++) {
    const y0 = Math.floor(y * h / nh), y1 = Math.max(y0 + 1, Math.floor((y + 1) * h / nh));
    for (let x = 0; x < nw; x++) {
      const x0 = Math.floor(x * w / nw), x1 = Math.max(x0 + 1, Math.floor((x + 1) * w / nw));
      let s = 0, n = 0;
      for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) { s += g[yy * w + xx]; n++; }
      out[y * nw + x] = s / n;
    }
  }
  return { g: out, w: nw, h: nh };
}

function blur3(g, w, h) {
  const t = new Float32Array(g.length), o = new Float32Array(g.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = g[y * w + Math.max(0, x - 1)], b = g[y * w + x], c = g[y * w + Math.min(w - 1, x + 1)];
    t[y * w + x] = (a + 2 * b + c) / 4;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = t[Math.max(0, y - 1) * w + x], b = t[y * w + x], c = t[Math.min(h - 1, y + 1) * w + x];
    o[y * w + x] = (a + 2 * b + c) / 4;
  }
  return o;
}

// Edge strength and direction (Sobel). Border pixels are left at zero.
function sobel(g, w, h) {
  const mag = new Float32Array(w * h), ang = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    const gx = -g[i - w - 1] - 2 * g[i - 1] - g[i + w - 1] + g[i - w + 1] + 2 * g[i + 1] + g[i + w + 1];
    const gy = -g[i - w - 1] - 2 * g[i - w] - g[i - w + 1] + g[i + w - 1] + 2 * g[i + w] + g[i + w + 1];
    mag[i] = Math.hypot(gx, gy); ang[i] = Math.atan2(gy, gx);
  }
  return { mag, ang };
}

const PI = Math.PI;

// Lines as { th, rho, w }: points on the line satisfy x·cos(th) + y·sin(th) = rho, th in [0, π).
function houghLines(mag, ang, w, h, thresh) {
  const NT = 180, diag = Math.hypot(w, h), off = Math.ceil(diag), NR = off * 2 + 1; // distance in whole-pixel bins
  const raw = new Float32Array(NT * NR);
  // Every edge pixel casts one vote (not its strength): a long, faint box edge must beat a short, harsh line of print.
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    if (mag[y * w + x] < thresh) continue;
    let a = ang[y * w + x]; if (a < 0) a += PI; if (a >= PI) a -= PI; // direction of the edge's normal, 0..π
    const t0 = Math.round(a / PI * NT);
    for (let dt = -SPREAD; dt <= SPREAD; dt++) { // a measured direction is only good to a few degrees, so vote across them
      let tu = t0 + dt, rho = x * Math.cos(tu / NT * PI) + y * Math.sin(tu / NT * PI);
      if (tu < 0) { tu += NT; rho = -rho; } else if (tu >= NT) { tu -= NT; rho = -rho; } // a line at θ+π is the same line with the sign of ρ flipped
      raw[tu * NR + Math.max(0, Math.min(NR - 1, Math.round(rho) + off))] += 1 - Math.abs(dt) / (SPREAD + 2);
    }
  }
  const at = (a, ti, ri) => { // reading across the θ wrap mirrors ρ
    if (ti < 0 || ti >= NT) { ti = (ti + NT) % NT; ri = 2 * off - ri; }
    return ri < 0 || ri >= NR ? 0 : a[ti * NR + ri];
  };
  const acc = new Float32Array(NT * NR); // smoothed over ±1 in angle and distance
  for (let ti = 0; ti < NT; ti++) for (let ri = 0; ri < NR; ri++) {
    let s = 0; for (let dt = -1; dt <= 1; dt++) for (let dr = -1; dr <= 1; dr++) s += at(raw, ti + dt, ri + dr);
    acc[ti * NR + ri] = s;
  }
  // peaks: local maxima in a 9 (angle) × 9 (distance) neighbourhood
  const peaks = [];
  for (let ti = 0; ti < NT; ti++) for (let ri = 0; ri < NR; ri++) {
    const v = acc[ti * NR + ri];
    if (v < 12) continue;
    let max = true;
    for (let dt = -4; dt <= 4 && max; dt++) for (let dr = -4; dr <= 4; dr++) {
      if ((dt || dr) && at(acc, ti + dt, ri + dr) > v) { max = false; break; }
    }
    if (max) peaks.push({ th: ti / NT * PI, rho: ri - off, w: v });
  }
  peaks.sort((a, b) => b.w - a.w);
  // drop near-duplicates (the angle wraps at π, where rho flips sign)
  const keep = [];
  for (const p of peaks) {
    if (keep.length >= TOP_LINES) break;
    const dup = keep.some(k => {
      let dth = Math.abs(k.th - p.th); let rr = Math.abs(k.rho - p.rho);
      if (dth > PI / 2) { dth = PI - dth; rr = Math.abs(k.rho + p.rho); }
      return dth < 0.12 && rr < 6;
    });
    if (!dup) keep.push(p);
  }
  return keep;
}

// Settle a line onto the edge pixels near it (a straight-line fit), so the corners are not limited by the vote's coarse steps.
function refineLine(line, pts) {
  let { th, rho } = line;
  for (let it = 0; it < 5; it++) {
    const band = [7, 5, 3.5, 2.5, 2][it], tol = [0.40, 0.32, 0.26, 0.2, 0.2][it]; // start wide, then tighten onto the edge
    const c = Math.cos(th), s = Math.sin(th);
    let n = 0, mx = 0, my = 0; const sel = [];
    for (const p of pts) {
      if (Math.abs(p[0] * c + p[1] * s - rho) > band) continue;
      let d = Math.abs(p[2] - th); d = Math.min(d, PI - d); if (d > tol) continue; // direction close to the line's
      sel.push(p); mx += p[0]; my += p[1]; n++;
    }
    if (n < 10) break;
    mx /= n; my /= n;
    let sxx = 0, sxy = 0, syy = 0;
    for (const p of sel) { const dx = p[0] - mx, dy = p[1] - my; sxx += dx * dx; sxy += dx * dy; syy += dy * dy; }
    const axis = 0.5 * Math.atan2(2 * sxy, sxx - syy); // direction the points run along
    let phi = axis + PI / 2; if (phi < 0) phi += PI; if (phi >= PI) phi -= PI;
    th = phi; rho = mx * Math.cos(th) + my * Math.sin(th);
  }
  return { ...line, th, rho };
}

function intersect(a, b) {
  const ca = Math.cos(a.th), sa = Math.sin(a.th), cb = Math.cos(b.th), sb = Math.sin(b.th);
  const det = ca * sb - sa * cb;
  if (Math.abs(det) < 1e-6) return null;
  return [(a.rho * sb - sa * b.rho) / det, (ca * b.rho - a.rho * cb) / det];
}
const angDiff = (a, b) => { let d = Math.abs(a - b); if (d > PI / 2) d = PI - d; return d; }; // 0..π/2

const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
function orderCorners(pts) {
  const cx = pts.reduce((s, p) => s + p[0], 0) / 4, cy = pts.reduce((s, p) => s + p[1], 0) / 4;
  const byAngle = [...pts].sort((p, q) => Math.atan2(p[1] - cy, p[0] - cx) - Math.atan2(q[1] - cy, q[0] - cx));
  // start from the corner nearest the top-left (smallest x+y), keep clockwise order: TL, TR, BR, BL
  let s = 0; byAngle.forEach((p, i) => { if (p[0] + p[1] < byAngle[s][0] + byAngle[s][1]) s = i; });
  return [0, 1, 2, 3].map(i => byAngle[(s + i) % 4]);
}
function isConvex(q) {
  const s = [cross(q[0], q[1], q[2]), cross(q[1], q[2], q[3]), cross(q[2], q[3], q[0]), cross(q[3], q[0], q[1])];
  return s.every(v => v > 0) || s.every(v => v < 0);
}
const quadArea = (q) => Math.abs(q.reduce((s, p, i) => s + (p[0] * q[(i + 1) % 4][1] - q[(i + 1) % 4][0] * p[1]), 0)) / 2;

// Share of a side's length (inside the photo) that lies on an edge pixel.
function sideSupport(p, q, mask, w, h) {
  const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const n = Math.max(8, Math.round(len / 1.5));
  let hit = 0, tot = 0;
  for (let i = 0; i <= n; i++) {
    const x = Math.round(p[0] + (q[0] - p[0]) * i / n), y = Math.round(p[1] + (q[1] - p[1]) * i / n);
    if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) continue; // off the photo: not counted either way
    tot++; if (mask[y * w + x]) hit++;
  }
  return tot < Math.max(6, n * 0.4) ? 0 : hit / tot; // a side mostly off the photo cannot be checked
}

// Main entry. gray: Float32Array of w×h. Returns { quad: [[x,y]×4] as 0..1 fractions, TL,TR,BR,BL, score } or null.
export function findBox(gray, w0, h0) {
  const { g: g0, w, h } = shrinkGray(gray, w0, h0);
  const g = blur3(blur3(g0, w, h), w, h);
  const { mag, ang } = sobel(g, w, h);
  // edge threshold from the photo itself: strong edges are well above the typical edge
  let s = 0, s2 = 0, n = 0; for (let i = 0; i < mag.length; i++) { s += mag[i]; s2 += mag[i] * mag[i]; n++; }
  const mean = s / n, sd = Math.sqrt(Math.max(0, s2 / n - mean * mean));
  const thresh = Math.max(24, mean + 0.9 * sd);
  const mask = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (mag[y * w + x] >= thresh * 0.7) {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) mask[(y + dy) * w + x + dx] = 1; // thickened by one pixel
  }
  const pts = []; // strong edge pixels with their direction, for settling the lines
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (mag[y * w + x] >= thresh) { let a = ang[y * w + x]; if (a < 0) a += PI; if (a >= PI) a -= PI; pts.push([x, y, a]); }
  let lines = houghLines(mag, ang, w, h, thresh).map(l => refineLine(l, pts));
  { const uniq = []; // lines that settled onto the same edge are one line
    for (const l of lines) if (!uniq.some(k => { let dth = Math.abs(k.th - l.th), rr = Math.abs(k.rho - l.rho); if (dth > PI / 2) { dth = PI - dth; rr = Math.abs(k.rho + l.rho); } return dth < 0.05 && rr < 4; })) uniq.push(l);
    lines = uniq; }
  if (lines.length < 4) return null;

  const area0 = w * h, diag = Math.hypot(w, h), mx = w * 0.08, my = h * 0.08;
  let best = null;
  for (let a = 0; a < lines.length; a++) for (let b = a + 1; b < lines.length; b++) {
    if (angDiff(lines[a].th, lines[b].th) > 0.44) continue; // pair 1: roughly parallel (≤ 25°)
    for (let c = 0; c < lines.length; c++) for (let d = c + 1; d < lines.length; d++) {
      if (c === a || c === b || d === a || d === b) continue;
      if (angDiff(lines[c].th, lines[d].th) > 0.44) continue; // pair 2: roughly parallel
      const cross90 = angDiff(lines[a].th, lines[c].th); // between the pairs: roughly square (55°..90°)
      if (cross90 < 0.96) continue;
      const P = [intersect(lines[a], lines[c]), intersect(lines[a], lines[d]), intersect(lines[b], lines[d]), intersect(lines[b], lines[c])];
      if (P.some(p => !p || p[0] < -mx || p[0] > w - 1 + mx || p[1] < -my || p[1] > h - 1 + my)) continue;
      if (!isConvex(P)) continue;
      const area = quadArea(P);
      if (area < MIN_AREA * area0 || area > 1.15 * area0) continue;
      const sides = [0, 1, 2, 3].map(i => Math.hypot(P[(i + 1) % 4][0] - P[i][0], P[(i + 1) % 4][1] - P[i][1]));
      if (Math.min(...sides) < 0.12 * diag) continue;
      const ratio = (sides[0] + sides[2]) / (sides[1] + sides[3]);
      if (ratio < 0.3 || ratio > 3.4) continue; // boxes are card-shaped, not slivers
      const sup = [0, 1, 2, 3].map(i => sideSupport(P[i], P[(i + 1) % 4], mask, w, h));
      const mean4 = (sup[0] + sup[1] + sup[2] + sup[3]) / 4, min4 = Math.min(...sup);
      if (min4 < MIN_SIDE_SUPPORT || mean4 < MIN_MEAN_SUPPORT) continue;
      const score = mean4 * Math.sqrt(area / area0);
      if (!best || score > best.score) best = { P, score, mean4, min4 };
    }
  }
  if (!best || best.score < MIN_SCORE) return null;
  const q = orderCorners(best.P).map(([x, y]) => [Math.max(0, Math.min(1, x / (w - 1))), Math.max(0, Math.min(1, y / (h - 1)))]);
  return { quad: q, score: Math.round(best.score * 1000) / 1000, support: Math.round(best.mean4 * 100) / 100 };
}

// How far apart two sets of corners are: largest gap between matching corners, as a share of the photo's diagonal
// (both as 0..1 fractions of a w×h photo). Used by the tests and the measuring script.
export function cornerError(a, b, w, h) {
  const d = Math.hypot(w, h);
  return Math.max(...a.map((p, i) => Math.hypot((p[0] - b[i][0]) * w, (p[1] - b[i][1]) * h) / d));
}
