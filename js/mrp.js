// MRP round (s1-0.84.0, B 8 Dec: "i try to take picture of the price sticker if its there anyway in all the pics").
// India import stickers print the MRP (maximum retail price), month of manufacture and month of import. Gemini reads
// them from the photos B already took; the answer is untrusted text, shown on a check page and saved only on B's Save.
// The MRP is a RETAIL REFERENCE. It is never the purchase price and never the market value (brief §9A; D12.1).
export const MRP_PROMPT_VERSION = 'mrp-v1';
export const MRP_BATCH = 10; // one combined picture per car; Chrome on Android shares about 10 files at a time
// Photos that may carry the sticker: every side except the front and the car itself
export const STICKER_ROLES = ['box_rear', 'label', 'box_back', 'box_bottom', 'box_top', 'box_side'];

export function buildMrpPrompt(n) {
  return [
    'Reply with ONE table only, with exactly these 4 column headings:',
    '| # | MRP | Mfg month | Import month |',
    'Example row:',
    '| 1 | 799 | 04/2026 | 05/2026 |',
    '',
    `I am sharing ${n} picture${n === 1 ? '' : 's'}, car1.jpg to car${n}.jpg. Each picture shows the back, bottom or sides of ONE boxed die-cast model car.`,
    'Many boxes carry an India import sticker with "MRP" (maximum retail price, in ₹ or Rs.), a month of manufacture and a month of import.',
    'MRP = the amount printed after "MRP", digits only (e.g. 799). Not any other price, not the barcode, not a product code.',
    'Months as MM/YYYY.',
    'Write - in a cell when there is no sticker or you cannot read it clearly. Never guess a number.',
    'One row per picture number, in order. No other text.',
  ].join('\n');
}

// "₹ 1,299.00" / "Rs. 799/-" / "INR 499" → 1299 / 799 / 499. Anything else (blank, "-", words, absurd sizes) → null.
export function normaliseMrp(text) {
  const t = String(text ?? '').replace(/\*\*/g, '').trim();
  if (!t || /^[-–—?]+$/.test(t) || /^(n\/?a|none|unknown|unreadable|no sticker)$/i.test(t)) return null;
  const m = t.replace(/^(mrp|₹|rs\.?|inr)\s*[:.]?\s*/i, '').replace(/^(₹|rs\.?|inr)\s*/i, '').match(/^(\d{1,3}(?:,\d{2,3})*|\d+)(?:\.(\d{1,2}))?\s*(?:\/-|\/|-)?\s*(?:incl\.?.*|inclusive.*|\(.*\))?$/i);
  if (!m) return null;
  const n = Number(m[1].replace(/,/g, '')) + (m[2] ? Number(`0.${m[2]}`) : 0);
  if (!isFinite(n) || n < 10 || n > 200000) return null; // a die-cast MRP outside ₹10–₹2,00,000 is a misread
  return Math.round(n * 100) / 100;
}

// "04/2026", "4/26", "Apr 2026", "APR-2026" → "04/2026"; anything else → ''.
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
export function normaliseMonth(text) {
  const t = String(text ?? '').replace(/\*\*/g, '').trim().toLowerCase();
  if (!t || /^[-–—?]+$/.test(t)) return '';
  let mm, yy;
  const a = t.match(/^(\d{1,2})\s*[/.\-]\s*(\d{2}|\d{4})$/);
  const b = t.match(/^([a-z]{3})[a-z]*\.?\s*[-/ ]?\s*(\d{2}|\d{4})$/);
  if (a) { mm = Number(a[1]); yy = a[2]; } else if (b && MONTHS.includes(b[1])) { mm = MONTHS.indexOf(b[1]) + 1; yy = b[2]; } else return '';
  if (mm < 1 || mm > 12) return '';
  const y = yy.length === 2 ? 2000 + Number(yy) : Number(yy);
  if (y < 1990 || y > 2100) return '';
  return `${String(mm).padStart(2, '0')}/${y}`;
}

// Table rows "| 3 | 799 | 04/2026 | 05/2026 |" (or "3. 799 | 04/2026 | 05/2026") → Map(n → { mrp, mfg, imp }).
// A row with no readable MRP is kept with mrp null, so the app knows Gemini looked and found no sticker.
export function parseMrpAnswer(text, expected) {
  const out = new Map();
  for (const line of String(text || '').split(/\r?\n/)) {
    const t = line.trim(); if (!t || /^\|?\s*:?-{2,}/.test(t)) continue;
    let cells = t.replace(/^\|/, '').replace(/\|\s*$/, '').split('|').map(c => c.trim());
    if (cells.length < 2) { const mm = t.match(/^(\d{1,3})[.):\-]\s+(.+)$/); if (!mm) continue; cells = [mm[1], ...mm[2].split(/\s*[|,;]\s*/)]; }
    const n = Number((cells[0].replace(/\*\*/g, '').match(/^\D{0,4}(\d{1,3})(?:\.jpg)?\D{0,2}$/i) || [])[1]);
    if (!n || n < 1 || n > expected) continue;
    out.set(n, { mrp: normaliseMrp(cells[1]), mfg: normaliseMonth(cells[2]), imp: normaliseMonth(cells[3]) });
  }
  return out;
}

// Totals with coverage (D12.1 style: unknown is left out, never ₹0). copies: owned INVENTORY rows.
export function mrpTotals(copies) {
  const known = copies.filter(c => normaliseMrp(c.mrp_reference_amount) != null);
  return { sum: known.reduce((a, c) => a + normaliseMrp(c.mrp_reference_amount), 0), known: known.length, total: copies.length };
}
// Paid totals per copy (purchase price only; shipping and refunds stay in the Money page's cost figure).
export function paidTotals(copies) {
  const known = copies.filter(c => String(c.purchase_price ?? '').trim() !== '' && isFinite(Number(c.purchase_price)));
  return { sum: known.reduce((a, c) => a + Number(c.purchase_price), 0), known: known.length, total: copies.length };
}
