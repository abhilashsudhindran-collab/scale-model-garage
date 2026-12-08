// Price evidence (s1-0.85.0, Stage 9 part 1; brief §9B, D3 assisted research). B records prices he finds himself,
// with source, date, type and condition. The app never fetches or scrapes prices and never invents a value.
// No estimate is calculated yet: the "enough evidence" rule (C18) is B's decision, still open.
export const EVIDENCE_TYPES = [
  ['completed_sale', 'Sold price'],
  ['asking', 'Asking price'],
  ['retail', 'Shop price (new)'],
  ['msrp', 'MRP / list price'],
  ['unverified', 'Not sure what kind'],
];
export const typeLabel = (k) => (EVIDENCE_TYPES.find(t => t[0] === k) || [k, k])[1];

// Search links for B to open himself (assisted research; nothing is fetched by the app).
export function searchLinks({ brand = '', name = '', code = '', scale = '' } = {}) {
  const words = [brand, code || name, code && name ? name : '', scale].map(s => String(s || '').trim()).filter(Boolean);
  const q = encodeURIComponent([...new Set(words)].join(' ').replace(/\s+/g, ' ').slice(0, 120));
  if (!q) return [];
  return [
    { key: 'ebay_sold', label: 'eBay sold listings', url: `https://www.ebay.com/sch/i.html?_nkw=${q}&LH_Sold=1&LH_Complete=1` },
    { key: 'ebay', label: 'eBay for sale now', url: `https://www.ebay.com/sch/i.html?_nkw=${q}` },
    { key: 'gshop', label: 'Google Shopping', url: `https://www.google.com/search?tbm=shop&q=${q}` },
    { key: 'google_in', label: 'Google (India shops)', url: `https://www.google.com/search?q=${q}+price+India` },
  ];
}

// Only plain web links are kept and opened (security doc: no javascript:, data:, etc.).
export function safeUrl(u) {
  const t = String(u || '').trim(); if (!t) return '';
  try { const x = new URL(t); return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : ''; } catch { return ''; }
}

// A price as a number (commas and ₹/Rs/$ removed); null when it isn't one.
export function priceNum(v) {
  const t = String(v ?? '').replace(/[₹$€£,\s]|rs\.?|inr|usd/gi, '');
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const n = Number(t); return n > 0 && n < 10000000 ? n : null;
}

// Value in rupees: INR as is; another currency only with a rate B typed (source and date kept). Else null =
// "not computable" (D12.1: a missing exchange rate is never estimated).
export function inrValue(e) {
  const p = priceNum(e.price); if (p == null) return null;
  const cur = String(e.currency || 'INR').toUpperCase();
  if (cur === 'INR') return p;
  const fx = Number(e.fx_rate);
  return fx > 0 && isFinite(fx) ? Math.round(p * fx * 100) / 100 : null;
}

// What the evidence for one car adds up to, without an estimate.
export function evidenceSummary(list) {
  const live = list.filter(e => !e.deleted_at);
  const by = Object.fromEntries(EVIDENCE_TYPES.map(([k]) => [k, 0]));
  for (const e of live) by[e.evidence_type] = (by[e.evidence_type] || 0) + 1;
  const confirmed = live.filter(e => e.match_confirmed === 'yes');
  const sold = confirmed.filter(e => e.evidence_type === 'completed_sale').map(inrValue).filter(v => v != null).sort((a, b) => a - b);
  const latest = live.map(e => e.observed_date).filter(Boolean).sort().pop() || '';
  return { n: live.length, by, confirmed: confirmed.length, soldRange: sold.length ? [sold[0], sold[sold.length - 1]] : null, latest };
}
