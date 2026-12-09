// Tests for js/edges.js pure parts (s1-0.106.0): ordering corners and judging the cut-out. The OpenCV step itself runs in a
// browser worker and is covered by tests/e2e_edges.py (made-up photos) and tests/measure_edges.py (B's real photos).
import { orderQuad, isConvex4, judge } from '../js/edges.js';
import { readFileSync, existsSync, statSync } from 'node:fs';
let fails = 0;
const ok = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) fails++; };
const W = 100, H = 200;

// orderQuad: TL, TR, BR, BL whatever order the corners arrive in, as 0..1 fractions
const sq = [[10, 20], [90, 20], [90, 180], [10, 180]];
for (const perm of [[0,1,2,3],[2,3,0,1],[3,2,1,0],[1,3,0,2]]) {
  const q = orderQuad(perm.map(i => sq[i]), W, H);
  ok(q[0][0] < q[1][0] && q[0][1] < q[3][1] && q[2][0] > q[3][0] && q[2][1] > q[1][1], `order ${perm}: TL,TR,BR,BL`);
}
const q0 = orderQuad(sq, W, H);
ok(Math.abs(q0[0][0] - 10 / 99) < 1e-9 && Math.abs(q0[2][1] - 180 / 199) < 1e-9, 'fractions of the image size');
ok(orderQuad([[-5, -5], [120, -5], [120, 300], [-5, 300]], W, H).flat().every(v => v >= 0 && v <= 1), 'clamped into 0..1');
ok(isConvex4(sq) && !isConvex4([[0, 0], [10, 10], [10, 0], [0, 10]]), 'convex check (a bow-tie is rejected)');

// judge: accept a convincing box, refuse the rest
const good = { area: 0.4, rectness: 0.95, poly: sq, rect: sq };
ok(judge(good, W, H)?.quad.length === 4, 'a convincing cut-out gives four corners');
ok(judge(null, W, H) === null, 'nothing cut out -> null');
ok(judge({ ...good, area: 0.05 }, W, H) === null, 'too small -> null');
ok(judge({ ...good, area: 0.95 }, W, H) === null, 'fills the whole photo (no box) -> null');
ok(judge({ ...good, rectness: 0.5 }, W, H) === null, 'not box-shaped -> null');
const tilted = [[12, 30], [88, 20], [95, 170], [5, 185]];
ok(judge({ ...good, poly: tilted }, W, H).quad[0][0] < 0.2, 'a four-sided fit is used (keeps perspective)');
const bow = [[0, 0], [10, 10], [10, 0], [0, 10]];
ok(judge({ ...good, poly: bow, rect: sq }, W, H).quad.length === 4, 'a crossed four-sided fit falls back to the rectangle');
ok(judge({ ...good, poly: null }, W, H).quad.length === 4, 'no four-sided fit falls back to the rectangle');

// wiring guards
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), idx = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
ok(!/unsafe-eval/.test(idx.replace(/'wasm-unsafe-eval'/g, '')), "the page's CSP still has no 'unsafe-eval' (OpenCV runs in a worker)");
ok(/smg-opencv-/.test(sw) && /k !== OPENCV/.test(sw), 'service worker keeps the OpenCV cache across releases');
const shell = sw.match(/const SHELL = \[([\s\S]*?)\];/)[1];
ok(!/opencv/.test(shell) && /edges\.worker\.js/.test(shell), 'the 13 MB file is not in the start-up list; the small worker file is');
const f = new URL('../vendor/opencv/opencv.js', import.meta.url);
ok(existsSync(f) && statSync(f).size > 10e6 && existsSync(new URL('../vendor/opencv/LICENSE.opencv.txt', import.meta.url)), 'OpenCV is vendored with its Apache-2.0 licence');
console.log(fails ? `\n${fails} FAILED` : '\nall passed'); process.exit(fails ? 1 : 0);
