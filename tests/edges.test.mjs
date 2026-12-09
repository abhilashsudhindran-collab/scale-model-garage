// Tests for js/edges.js (s1-0.106.0): finding a box's corners in a photo. These are MADE-UP scenes (a dark card with printed
// stripes on a plain or cluttered background), not B's photos: they prove the code works, not how well it does on real boxes.
// D14's bar for shipping (80% on 20 real boxes, no false outlines) is measured separately on B's photos.
import { findBox, cornerError, grayFromRgba, shrinkGray } from '../js/edges.js';
import { readFileSync } from 'node:fs';
let fails = 0;
const ok = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) fails++; };

// fixed seed: the same made-up scenes every run
let r = 7; const rnd = () => (r = (r * 1664525 + 1013904223) >>> 0) / 4294967296;
const W = 480, H = 360;
function inside(x, y, q) { let s = 0; for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4]; const c = (b[0]-a[0])*(y-a[1]) - (b[1]-a[1])*(x-a[0]); s += c >= 0 ? 1 : -1; } return Math.abs(s) === 4; }
function scene(quad, { clutter = 0, contrast = 90 }) {
  const g = new Float32Array(W * H);
  const bgv = 150 + rnd() * 80, fillv = Math.max(20, bgv - contrast + (rnd()-0.5)*20);
  // clutter: random faint bars/rectangles on the background and printed stripes on the box
  const rects = Array.from({ length: clutter }, () => ({ x: rnd()*W, y: rnd()*H, w: 20+rnd()*120, h: 4+rnd()*40, v: bgv + (rnd()-0.5)*70 }));
  const cx = quad ? quad.reduce((s,p)=>s+p[0],0)/4 : 0, cy = quad ? quad.reduce((s,p)=>s+p[1],0)/4 : 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let v = bgv + (x/W)*10;
    for (const q of rects) if (x>q.x && x<q.x+q.w && y>q.y && y<q.y+q.h) v = q.v;
    if (quad) { let cov = 0; for (let sy = 0; sy < 3; sy++) for (let sx = 0; sx < 3; sx++) if (inside(x+(sx+.5)/3, y+(sy+.5)/3, quad)) cov++;
      if (cov) { let bv = fillv; if (cov === 9) { if (Math.hypot(x-cx,y-cy) < 55) bv = bgv+20; if ((y|0)%14 < 2 && Math.abs(x-cx)<90) bv = bgv; if (Math.hypot(x-cx-60,y-cy+50)<25) bv = 40; } v = v + (bv - v) * cov/9; } }
    g[y*W+x] = v + (rnd()-0.5)*10;
  }
  return g;
}
function randQuad() {
  const sc = 0.3 + rnd()*0.5, w = W*sc*(0.8+rnd()*0.3), h = H*sc*(0.9+rnd()*0.4), ang = (rnd()-0.5)*0.7;
  const cx = W/2 + (rnd()-.5)*W*0.2, cy = H/2 + (rnd()-.5)*H*0.2, c = Math.cos(ang), s = Math.sin(ang);
  const base = [[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]].map(([x,y]) => [x + (rnd()-.5)*w*0.12, y + (rnd()-.5)*h*0.12]); // perspective-ish jitter
  return base.map(([x,y]) => [cx + x*c - y*s, cy + x*s + y*c]);
}

// 1. A spread of boxes: upright, tilted up to 20 degrees, a little perspective, 30-80% of the frame, with and without clutter
let hit = 0, wrong = 0, none = 0; const N = 60; const errs = [];
for (let i = 0; i < N; i++) {
  const q = randQuad(); const clutter = i % 3 === 0 ? 14 : i % 3 === 1 ? 6 : 0;
  const res = findBox(scene(q, { clutter, contrast: 60 + rnd() * 80 }), W, H);
  if (!res) { none++; continue; }
  const e = cornerError(res.quad, q.map(([x, y]) => [Math.max(0, Math.min(1, x / W)), Math.max(0, Math.min(1, y / H))]), W, H);
  errs.push(e); if (e < 0.04) hit++; else wrong++;
}
console.log(`  made-up boxes: right ${hit}, wrong ${wrong}, nothing found ${none} of ${N}`);
ok(hit / N >= 0.8, `at least 80% of made-up boxes found within 4% of the photo diagonal (${hit}/${N})`);
errs.sort((a, b) => a - b);
ok(errs[errs.length >> 1] < 0.01, `the typical corner is within 1% of the diagonal (median ${(errs[errs.length >> 1] * 100).toFixed(2)}%)`);

// 2. No box in the photo: must say so, not invent an outline
let fp = 0; const M = 40;
for (let i = 0; i < M; i++) if (findBox(scene(null, { clutter: i % 2 ? 18 : 4 }), W, H)) fp++;
ok(fp === 0, `no outline invented on ${M} photos with no box (${fp} false)`);
const flat = new Float32Array(W * H).fill(180);
ok(findBox(flat, W, H) === null, 'a blank photo gives nothing');

// 3. Shape of the answer
{
  const q = [[100, 60], [380, 60], [380, 300], [100, 300]]; const res = findBox(scene(q, { clutter: 0, contrast: 100 }), W, H);
  ok(res && res.quad.length === 4 && res.quad.every(p => p.every(v => v >= 0 && v <= 1)), 'four corners, each between 0 and 1');
  const [tl, tr, br, bl] = res.quad;
  ok(tl[0] < tr[0] && bl[0] < br[0] && tl[1] < bl[1] && tr[1] < br[1], 'corners in order: top-left, top-right, bottom-right, bottom-left');
  const rot = findBox(scene(q.map(([x, y]) => [W - x, H - y]), { clutter: 0, contrast: 100 }), W, H);
  ok(rot && rot.quad[0][0] < rot.quad[1][0] && rot.quad[0][1] < rot.quad[3][1], 'order stays top-left first when the box sits elsewhere in the photo');
}

// 4. A large photo is looked at small, and the corners still come back as fractions of the whole photo
{
  const BW = 1200, BH = 900, g = new Float32Array(BW * BH); g.fill(210);
  const x0 = 300, x1 = 900, y0 = 200, y1 = 700;
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) g[y * BW + x] = 70;
  const res = findBox(g, BW, BH);
  ok(res && cornerError(res.quad, [[0.25, 200 / 900], [0.75, 200 / 900], [0.75, 700 / 900], [0.25, 700 / 900]], BW, BH) < 0.02, 'a 1200x900 photo: corners still right');
  const t0 = performance.now(); findBox(g, BW, BH); const ms = performance.now() - t0;
  ok(ms < 800, `fast enough for a phone (${ms.toFixed(0)} ms here, 1200x900 photo)`);
}
{ const rgba = new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 255]); const gr = grayFromRgba(rgba, 2, 1);
  ok(Math.abs(gr[0] - 76.2) < 0.5 && Math.abs(gr[1] - 149.7) < 0.5, 'gray conversion weights green most'); }
{ const s = shrinkGray(new Float32Array(1000 * 500).fill(5), 1000, 500, 250); ok(s.w === 250 && s.h === 125, 'shrinking keeps the shape'); }

// 5. Wired in, and cached for offline use
const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
ok(/import \{ findBox, grayFromRgba \} from '\.\/edges\.js'/.test(app), 'app.js imports the finder');
ok(/Find box edges/.test(app), 'the Crop screen has the button');
ok(readFileSync(new URL('../sw.js', import.meta.url), 'utf8').includes('./js/edges.js'), 'sw.js caches the finder');
process.exit(fails ? 1 : 0);
