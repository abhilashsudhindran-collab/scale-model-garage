// Unit tests for the auto photo enhancer (s1-0.71.0). Synthetic pixels; code logic only, NOT a phone test.
import { enhanceParams, transfer, svgFilter, applyToImageData, parseLook, lookParams, lookIsPlain, satMatrix, isIdentity, IDENTITY } from '../js/enhance.js';
let n = 0, fails = 0;
const ok = (c, msg) => { n++; if (!c) { fails++; console.log('FAIL', msg); } };
const img = (w, h, fn) => { const d = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < w * h; i++) { const [r, g, b] = fn(i, w); d.set([r, g, b, 255], i * 4); } return d; };
const meanL = (d) => { let s = 0; for (let i = 0; i < d.length; i += 4) s += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]; return s / (d.length / 4) / 255; };
const spread = (d) => { const ys = []; for (let i = 0; i < d.length; i += 4) ys.push(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]); ys.sort((a, b) => a - b); return (ys[Math.floor(ys.length * 0.99)] - ys[Math.floor(ys.length * 0.01)]) / 255; };

// 1. A dull, dark photo is stretched and brightened
const dull = img(64, 48, (i) => { const v = 40 + (i % 64); return [v, v, v]; }); // 40..103: dark, low contrast
const pd = enhanceParams(dull);
ok(pd && pd.gain >= 1.3 && pd.gain <= 1.35, `dull dark photo: stretched, gently (capped at 1.35, s1-0.77.0) (${JSON.stringify(pd)})`);
const out = applyToImageData({ data: new Uint8ClampedArray(dull), width: 64, height: 48 }, pd, { sharpen: 0 });
ok(meanL(out.data) > meanL(dull) + 0.15 && spread(out.data) > spread(dull) * 1.3, `brighter and more contrast after (${meanL(dull).toFixed(2)}→${meanL(out.data).toFixed(2)})`);
// 1b. A very dark but full-range photo gets brighter through gamma
const dark = img(64, 48, (i) => { const v = Math.round(Math.pow((i % 64) / 63, 2.6) * 255); return [v, v, v]; });
const pk = enhanceParams(dark); ok(pk && pk.gamma < 1, `dark photo: gamma brightens (${pk && pk.gamma.toFixed(2)})`);
// 2. A photo that already spans the range at mid brightness is left alone
const good = img(64, 48, (i) => { const v = Math.round((i % 64) / 63 * 255); return [v, v, v]; });
ok(enhanceParams(good) === null, 'well exposed photo: no change');
// 3. A yellow tint from room light is reduced, gently; switched off → no tint correction
const warm = img(64, 48, (i) => { const v = 60 + Math.round((i % 64) / 63 * 150); return [Math.min(255, v + 25), v + 10, Math.max(0, v - 25)]; });
const pw = enhanceParams(warm);
ok(pw && pw.wb[2] > 1.02 && pw.wb[0] < 0.99 && pw.wb.every(w => w >= 0.92 && w <= 1.08), `warm tint: blue up, red down, at most 8% (${pw && pw.wb.map(x => x.toFixed(3))})`);
const pn = enhanceParams(warm, { tint: false });
ok(!pn || pn.wb.every(w => w === 1), 'tint switch off: no colour change');
// 4. A strongly red box stays red (colourful photo → weaker correction, capped)
const red = img(64, 48, (i) => (i % 64) < 48 ? [200, 30, 30] : [180, 180, 180]);
const pr = enhanceParams(red);
const rr = applyToImageData({ data: new Uint8ClampedArray(red), width: 64, height: 48 }, pr || { lo: 0, gain: 1, wb: [1, 1, 1], gamma: 1, contrast: 1 }, { sharpen: 0 });
ok(rr.data[0] > rr.data[1] * 3 && rr.data[0] > 150, `red box stays clearly red after (${rr.data[0]},${rr.data[1]},${rr.data[2]})`);
ok(!pr || pr.wb[0] >= 0.92, 'red reduced by at most 8%');
// 5. SVG filter: sRGB, linear + gamma, same params → same id
const f1 = svgFilter(pk), f2 = svgFilter({ ...pk });
ok(f1.id === f2.id && /^enh[\w]+$/.test(f1.id), 'stable, safe filter id');
ok(f1.xml.includes('color-interpolation-filters="sRGB"') && f1.xml.includes('type="linear"') && f1.xml.includes('type="gamma"'), 'filter markup: sRGB, linear and gamma');
// 6. Transfer maths: maps lo to ~0 and hi to ~1 before contrast/gamma
const t = transfer({ lo: 0.2, gain: 2, wb: [1, 1, 1], gamma: 1, contrast: 1 })[0];
ok(Math.abs(0.2 * t.slope + t.intercept) < 1e-9 && Math.abs(0.7 * t.slope + t.intercept - 1) < 1e-9, 'levels map lo→0 and hi→1');
// 7. Sharpening raises local contrast at an edge
const edge = img(8, 8, (i, w) => (i % w) < 4 ? [100, 100, 100] : [160, 160, 160]);
const se = applyToImageData({ data: new Uint8ClampedArray(edge), width: 8, height: 8 }, { lo: 0, gain: 1, wb: [1, 1, 1], gamma: 1, contrast: 1 }, { sharpen: 0.35 });
const at = (x, y) => se.data[(y * 8 + x) * 4];
ok(at(3, 3) < 100 && at(4, 3) > 160, `edge sharpened (${at(3, 3)} | ${at(4, 3)})`);
// s1-0.77.0: colours not made louder by the stretch; B's own look (sliders)
const satOf = (d) => { let s = 0; for (let i = 0; i < d.length; i += 4) { const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]); s += mx - mn; } return s / (d.length / 4); };
const colourDull = img(64, 48, (i) => { const v = 50 + (i % 60); return [v + 20, v, v - 15]; });
const pc = enhanceParams(colourDull, { tint: false });
const outC = applyToImageData({ data: new Uint8ClampedArray(colourDull), width: 64, height: 48 }, pc, { sharpen: 0 });
ok(satOf(outC.data) <= satOf(colourDull) * 1.15, `stretch doesn't push colours (${satOf(colourDull).toFixed(1)} → ${satOf(outC.data).toFixed(1)})`);
ok(parseLook('{"auto":false,"b":80,"c":"x"}').b === 50 && parseLook('{"auto":false,"b":80}').c === 0 && parseLook('bad') === null, 'look: read safely, values kept within ±50');
ok(lookIsPlain(parseLook('{"auto":true}')) && !lookIsPlain(parseLook('{"auto":false}')), 'look: auto with no slider moved = same as no look');
ok(isIdentity(lookParams(parseLook('{"auto":false}'), pd)), 'look: auto off + sliders at 0 = photo exactly as taken');
const lp = lookParams(parseLook('{"auto":false,"b":25,"c":25,"s":-50,"w":50}'), null);
ok(lp.gamma < 1 && lp.contrast > 1 && lp.sat < 0.5 && lp.wb[0] > 1 && lp.wb[2] < 1, `look: brighter, more contrast, less colour, warmer (${JSON.stringify(lp)})`);
const grey = applyToImageData({ data: new Uint8ClampedArray([200, 50, 50, 255]), width: 1, height: 1 }, { ...IDENTITY, sat: 0 }, { sharpen: 0 }).data;
ok(Math.abs(grey[0] - grey[1]) <= 1 && Math.abs(grey[1] - grey[2]) <= 1, `colour at 0 = grey (${[...grey].slice(0, 3)})`);
ok(Math.abs(satMatrix(1)[0] - 1) < 1e-9 && /feColorMatrix/.test(svgFilter({ ...IDENTITY, sat: 1.4 }).xml) && !/feColorMatrix/.test(svgFilter(IDENTITY).xml), 'svg filter carries the colour matrix only when colour changes');
console.log(`${n - fails}/${n} passed`); if (fails) process.exit(1);
