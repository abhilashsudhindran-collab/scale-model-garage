// Auto photo enhancer (s1-0.71.0, B 29 Nov): levels, brightness, a little contrast, mild colour-tint correction,
// worked out per photo from a tiny sample (64 px). On screen it is applied as an SVG filter on the <img> (nothing
// re-saved or re-uploaded; originals never touched, D13.1). Photos sent to Gemini get the same correction plus light
// sharpening, applied to the pixels. Plain JS, no library.

const L = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const GAIN_MAX = 1.35;
export const IDENTITY = Object.freeze({ lo: 0, gain: 1, wb: [1, 1, 1], gamma: 1, contrast: 1, sat: 1 });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Correction for one photo from its RGBA pixels (0–255), or null when it already looks fine.
 *  tint: also correct a colour cast (grey-world, mild, weaker on colourful photos so a red box stays red). */
export function enhanceParams(data, { tint = true } = {}) {
  const n = Math.floor(data.length / 4); if (!n) return null;
  let sr = 0, sg = 0, sb = 0, cnt = 0, sat = 0;
  for (let i = 0; i < n; i++) {
    const r = data[i * 4] / 255, g = data[i * 4 + 1] / 255, b = data[i * 4 + 2] / 255, y = L(r, g, b);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b); sat += mx ? (mx - mn) / mx : 0;
    if (y > 0.08 && y < 0.92) { sr += r; sg += g; sb += b; cnt++; }
  }
  let wb = [1, 1, 1];
  if (tint && cnt > n * 0.2) {
    const m = [sr / cnt, sg / cnt, sb / cnt], grey = (m[0] + m[1] + m[2]) / 3;
    const strength = sat / n > 0.35 ? 0.15 : 0.3; // colourful photo: weaker, the colour is probably real
    wb = m.map(c => clamp(1 + strength * (grey / Math.max(c, 0.01) - 1), 0.92, 1.08));
  }
  const ys = new Float32Array(n); let sum = 0;
  for (let i = 0; i < n; i++) { const y = L(data[i * 4] / 255 * wb[0], data[i * 4 + 1] / 255 * wb[1], data[i * 4 + 2] / 255 * wb[2]); ys[i] = y; sum += y; }
  const sorted = Array.from(ys).sort((a, b) => a - b);
  let lo = sorted[Math.floor(n * 0.01)], hi = sorted[Math.min(n - 1, Math.floor(n * 0.99))];
  let gain = hi - lo > 0.02 ? 1 / (hi - lo) : 1;
  // s1-0.77.0 (B, 30 Nov: "just burning the image a little"): gentler — stretch capped at 1.35 (was 1.8), no extra
  // contrast, and colour strength eased back so stretching the levels doesn't make colours louder.
  if (gain > GAIN_MAX) { gain = GAIN_MAX; lo = clamp((lo + hi) / 2 - 0.5 / gain, 0, 1); }
  if (gain < 1.03) { gain = 1; lo = 0; }
  const m = clamp((sum / n - lo) * gain, 0.02, 0.98);
  let gamma = clamp(Math.log(0.46) / Math.log(m), 0.75, 1.25);
  if (Math.abs(gamma - 1) < 0.05 || (m > 0.38 && m < 0.6)) gamma = 1; // brightness left alone unless clearly off
  if (gain === 1 && gamma === 1 && wb.every(w => Math.abs(w - 1) < 0.02)) return null;
  return { lo, gain, wb, gamma, contrast: 1, sat: clamp(Math.pow(gain, -0.6), 0.8, 1) };
}

/** Per channel: linear slope/intercept (white balance + levels + contrast), then a gamma for brightness. */
export function transfer(p) {
  return p.wb.map(w => ({ slope: w * p.gain * p.contrast, intercept: -p.lo * p.gain * p.contrast + 0.5 * (1 - p.contrast), gamma: p.gamma }));
}

const q = (v) => Math.round(v * 50) / 50; // 0.02 steps, so similar photos share one filter
// Saturation as a 3×3 colour matrix (any strength, 0 = grey, 1 = unchanged, >1 = stronger), Rec. 709 weights.
export function satMatrix(s) {
  const r = 0.2126, g = 0.7152, b = 0.0722;
  return [r + (1 - r) * s, g - g * s, b - b * s, r - r * s, g + (1 - g) * s, b - b * s, r - r * s, g - g * s, b + (1 - b) * s];
}
/** SVG filter markup and a stable id for these params. */
export function svgFilter(p) {
  const t = transfer(p).map(c => ({ slope: q(c.slope), intercept: q(c.intercept), gamma: q(c.gamma) }));
  const sat = q(p.sat ?? 1);
  const id = ('enh' + t.map(c => `${c.slope}_${c.intercept}_${c.gamma}`).join('_') + `_s${sat}`).replace(/[.-]/g, m => (m === '.' ? 'p' : 'm'));
  const f = (tag, attrs) => ['R', 'G', 'B'].map((ch, i) => `<feFunc${ch} ${attrs(t[i])}/>`).join('');
  const xml = `<filter id="${id}" color-interpolation-filters="sRGB"><feComponentTransfer>${f('lin', c => `type="linear" slope="${c.slope}" intercept="${c.intercept}"`)}</feComponentTransfer>`
    + (t.some(c => c.gamma !== 1) ? `<feComponentTransfer>${f('gam', c => `type="gamma" amplitude="1" exponent="${c.gamma}" offset="0"`)}</feComponentTransfer>` : '')
    + (sat !== 1 ? `<feColorMatrix type="matrix" values="${satRows(sat)}"/>` : '') + '</filter>';
  return { id, xml };
}

const satRows = (s) => { const m = satMatrix(s).map(v => Math.round(v * 10000) / 10000); return `${m[0]} ${m[1]} ${m[2]} 0 0 ${m[3]} ${m[4]} ${m[5]} 0 0 ${m[6]} ${m[7]} ${m[8]} 0 0 0 0 0 1 0`; };

// Look (s1-0.77.0, B: "separate fine controls"): B's own settings for one photo, saved with it (PHOTOS.look) and
// shown on every device. { auto: start from the automatic correction?, b: brightness, c: contrast, s: colour,
// w: warmth } — each −50…+50, 0 = unchanged. Nothing is re-saved; originals untouched (D13.1).
export const LOOK_KEYS = ['b', 'c', 's', 'w'];
export function parseLook(text) {
  let o; try { o = typeof text === 'string' ? JSON.parse(text || 'null') : text; } catch { o = null; }
  if (!o || typeof o !== 'object') return null;
  const out = { auto: o.auto !== false };
  for (const k of LOOK_KEYS) out[k] = clamp(Math.round(Number(o[k]) || 0), -50, 50);
  return out;
}
export const lookIsPlain = (l) => !l || (l.auto && LOOK_KEYS.every(k => !l[k])); // same as no look saved
/** Params for a look: the automatic correction (or none) with B's sliders on top. */
export function lookParams(look, autoP) {
  const base = look.auto && autoP ? autoP : IDENTITY;
  const w = look.w / 50 * 0.08; // warmth: ±8% red/blue at the ends
  return {
    lo: base.lo, gain: base.gain,
    wb: base.wb.map((v, i) => v * (i === 0 ? 1 + w : i === 2 ? 1 - w : 1)),
    gamma: clamp(base.gamma * Math.pow(2, -look.b / 50 * 0.6), 0.4, 2.5), // brighter = lower gamma
    contrast: (base.contrast ?? 1) * (1 + look.c / 50 * 0.35),
    sat: clamp((base.sat ?? 1) * (1 + look.s / 50 * 0.6), 0, 2),
  };
}
export const isIdentity = (p) => !p || (p.gain === 1 && p.lo === 0 && p.gamma === 1 && (p.contrast ?? 1) === 1 && (p.sat ?? 1) === 1 && p.wb.every(v => v === 1));

/** Apply to full-size pixels (for Gemini): the same correction, then light sharpening (unsharp, 3×3). */
export function applyToImageData(img, p, { sharpen = 0.35 } = {}) {
  const { data, width: w, height: h } = img, t = transfer(p);
  const lut = t.map(c => { const a = new Uint8ClampedArray(256); for (let v = 0; v < 256; v++) { const y = clamp(v / 255 * c.slope + c.intercept, 0, 1); a[v] = Math.round(Math.pow(y, c.gamma) * 255); } return a; });
  const [l0, l1, l2] = lut;
  for (let i = 0; i < data.length; i += 4) { data[i] = l0[data[i]]; data[i + 1] = l1[data[i + 1]]; data[i + 2] = l2[data[i + 2]]; }
  if ((p.sat ?? 1) !== 1) {
    const m = satMatrix(p.sat);
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      data[i] = m[0] * r + m[1] * g + m[2] * b; data[i + 1] = m[3] * r + m[4] * g + m[5] * b; data[i + 2] = m[6] * r + m[7] * g + m[8] * b;
    }
  }
  if (sharpen > 0 && w > 2 && h > 2) {
    // Unsharp mask on the 4 neighbours, written out per channel. The array clamps every value to 0-255 on write.
    const src = new Uint8ClampedArray(data), W = w * 4, k = sharpen, q = sharpen / 4;
    for (let y = 1; y < h - 1; y++) {
      let i = (y * w + 1) * 4;
      for (let x = 1; x < w - 1; x++, i += 4) {
        let v = src[i]; data[i] = v + k * v - q * (src[i - 4] + src[i + 4] + src[i - W] + src[i + W]);
        v = src[i + 1]; data[i + 1] = v + k * v - q * (src[i - 3] + src[i + 5] + src[i + 1 - W] + src[i + 1 + W]);
        v = src[i + 2]; data[i + 2] = v + k * v - q * (src[i - 2] + src[i + 6] + src[i + 2 - W] + src[i + 2 + W]);
      }
    }
  }
  return img;
}
