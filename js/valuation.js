// Valuation (s1-0.86.0, Stage 9 part 2; brief §9B). Rule C18, decided by B on 8 Dec 2026:
// an estimate needs at least 2 sold prices for the exact same product from the last 12 months. Asking prices,
// shop prices, list prices and unconfirmed matches never count. Fewer → "Insufficient Market Data", never a guess.
import { inrValue } from './evidence.js';

export const RULE = { minSold: 2, months: 12 };

const DAY = 86400000;
// The date on B's own clock, as the price form writes it (s1-0.109.0: the UTC date is still yesterday until 5:30 am in India)
const localDay = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
// The evidence that counts under the rule, oldest first
export function countingEvidence(list, now = new Date()) {
  const from = localDay(new Date(now.getTime() - RULE.months * 30.44 * DAY)), today = localDay(now);
  return list.filter(e => !e.deleted_at && e.evidence_type === 'completed_sale' && e.match_confirmed === 'yes'
    && String(e.observed_date || '') >= from && String(e.observed_date || '') <= today && inrValue(e) != null)
    .sort((a, b) => String(a.observed_date).localeCompare(String(b.observed_date)));
}

const median = (xs) => { const s = [...xs].sort((a, b) => a - b), k = s.length >> 1; return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2; };

// One product: { status: 'valued' | 'insufficient_market_data', value, n, need, range, confidence, evidenceIds }
export function estimateFor(list, now = new Date()) {
  const ev = countingEvidence(list, now);
  const vals = ev.map(inrValue);
  if (ev.length < RULE.minSold) return { status: 'insufficient_market_data', value: null, n: ev.length, need: RULE.minSold - ev.length, range: null, confidence: null, evidenceIds: ev.map(e => e.evidence_id) };
  return { status: 'valued', value: Math.round(median(vals)), n: ev.length, need: 0, range: [Math.min(...vals), Math.max(...vals)],
    confidence: ev.length >= 5 ? 'high' : ev.length >= 3 ? 'medium' : 'low', evidenceIds: ev.map(e => e.evidence_id) };
}

// Owned copies → total with coverage. A copy takes its product's estimate (condition differences are not adjusted;
// the screen says so). Unvalued copies are counted apart, never as ₹0.
export function valueTotals(copies, estimateByModel) {
  let sum = 0, valued = 0;
  for (const c of copies) { const e = estimateByModel.get(c.model_id); if (e && e.status === 'valued') { sum += e.value; valued++; } }
  return { sum, valued, total: copies.length, unvalued: copies.length - valued };
}

// On paper only: estimate minus price paid, for copies where both are known. Never called a realised gain.
export function paperGain(copies, estimateByModel) {
  let gain = 0, n = 0;
  for (const c of copies) {
    const e = estimateByModel.get(c.model_id), paid = Number(c.purchase_price);
    if (e && e.status === 'valued' && String(c.purchase_price ?? '').trim() !== '' && isFinite(paid)) { gain += e.value - paid; n++; }
  }
  return { gain, n };
}
