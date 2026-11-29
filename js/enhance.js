// Auto photo enhancer (s1-0.71.0, B 29 Nov): levels, brightness, a little contrast, mild colour-tint correction,
// worked out per photo from a tiny sample (64 px). On screen it is applied as an SVG filter on the <img> (nothing
// re-saved or re-uploaded; originals never touched, D13.1). Photos sent to Gemini get the same correction plus light
// sharpening, applied to the pixels. Plain JS, no library.

const L = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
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
  if (gain > 1.8) { gain = 1.8; lo = clamp((lo + hi) / 2 - 0.5 / gain, 0, 1); }
  if (gain < 1.03) { gain = 1; lo = 0; }
  const m = clamp((sum / n - lo) * gain, 0.02, 0.98);
  let gamma = clamp(Math.log(0.46) / Math.log(m), 0.75, 1.25);
  if (Math.abs(gamma - 1) < 0.05 || (m > 0.38 && m < 0.6)) gamma = 1; // brightness left alone unless clearly off
  if (gain === 1 && gamma === 1 && wb.every(w => Math.abs(w - 1) < 0.02)) return null;
  return { lo, gain, wb, gamma, contrast: 1.06 };
}

/** Per channel: linear slope/intercept (white balance + levels + contrast), then a gamma for brightness. */
export function transfer(p) {
  return p.wb.map(w => ({ slope: w * p.gain * p.contrast, intercept: -p.lo * p.gain * p.contrast + 0.5 * (1 - p.contrast), gamma: p.gamma }));
}

const q = (v) => Math.round(v * 50) / 50; // 0.02 steps, so similar photos share one filter
/** SVG filter markup and a stable id for these params. */
export function svgFilter(p) {
  const t = transfer(p).map(c => ({ slope: q(c.slope), intercept: q(c.intercept), gamma: q(c.gamma) }));
  const id = 'enh' + t.map(c => `${c.slope}_${c.intercept}_${c.gamma}`).join('_').replace(/[.-]/g, m => (m === '.' ? 'p' : 'm'));
  const f = (tag, attrs) => ['R', 'G', 'B'].map((ch, i) => `<feFunc${ch} ${attrs(t[i])}/>`).join('');
  const xml = `<filter id="${id}" color-interpolation-filters="sRGB"><feComponentTransfer>${f('lin', c => `type="linear" slope="${c.slope}" intercept="${c.intercept}"`)}</feComponentTransfer>`
    + (t.some(c => c.gamma !== 1) ? `<feComponentTransfer>${f('gam', c => `type="gamma" amplitude="1" exponent="${c.gamma}" offset="0"`)}</feComponentTransfer>` : '') + '</filter>';
  return { id, xml };
}

/** Apply to full-size pixels (for Gemini): the same correction, then light sharpening (unsharp, 3×3). */
export function applyToImageData(img, p, { sharpen = 0.35 } = {}) {
  const { data, width: w, height: h } = img, t = transfer(p);
  const lut = t.map(c => { const a = new Uint8ClampedArray(256); for (let v = 0; v < 256; v++) { const y = clamp(v / 255 * c.slope + c.intercept, 0, 1); a[v] = Math.round(Math.pow(y, c.gamma) * 255); } return a; });
  const [l0, l1, l2] = lut;
  for (let i = 0; i < data.length; i += 4) { data[i] = l0[data[i]]; data[i + 1] = l1[data[i + 1]]; data[i + 2] = l2[data[i + 2]]; }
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
