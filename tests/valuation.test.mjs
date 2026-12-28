// s1-0.86.0: valuation under rule C18 (B, 8 Dec): ≥2 exact-match sold prices from the last 12 months.
import assert from 'node:assert/strict';
import { RULE, countingEvidence, estimateFor, valueTotals, paperGain } from '../js/valuation.js';

const now = new Date('2026-12-08T10:00:00Z');
const E = (id, type, price, date, exact = 'yes', extra = {}) => ({ evidence_id: id, evidence_type: type, price, currency: 'INR', observed_date: date, match_confirmed: exact, ...extra });
assert.deepEqual(RULE, { minSold: 2, months: 12 });
// only exact-match sold prices from the last 12 months count
const list = [
  E('a', 'completed_sale', '1500', '2026-11-01'),
  E('b', 'completed_sale', '1800', '2026-06-15'),
  E('c', 'completed_sale', '9000', '2025-10-01'),            // older than 12 months
  E('d', 'asking', '2500', '2026-12-01'),                     // asking never counts
  E('e', 'completed_sale', '400', '2026-12-01', 'no'),        // not confirmed as the same product
  E('f', 'completed_sale', '20', '2026-12-02', 'yes', { currency: 'USD' }),  // no rate → not computable
  E('g', 'completed_sale', '1600', '2026-12-03', 'yes', { deleted_at: '2026-12-04' }), // removed
  E('h', 'completed_sale', '1700', '2027-01-01'),             // date in the future → ignored
];
assert.deepEqual(countingEvidence(list, now).map(e => e.evidence_id), ['b', 'a']);
let r = estimateFor(list, now);
assert.equal(r.status, 'valued'); assert.equal(r.value, 1650, 'median of 1500 and 1800'); assert.equal(r.n, 2);
assert.deepEqual(r.range, [1500, 1800]); assert.equal(r.confidence, 'low');
// one sold price is not enough
r = estimateFor([E('a', 'completed_sale', '1500', '2026-11-01'), E('d', 'asking', '2500', '2026-12-01')], now);
assert.equal(r.status, 'insufficient_market_data'); assert.equal(r.value, null); assert.equal(r.need, 1);
assert.equal(estimateFor([], now).need, 2);
// a rate makes a foreign sale count; median of three; confidence grows with evidence
r = estimateFor([E('a', 'completed_sale', '1500', '2026-11-01'), E('b', 'completed_sale', '1800', '2026-06-15'), E('f', 'completed_sale', '20', '2026-12-02', 'yes', { currency: 'USD', fx_rate: '84' })], now);
assert.equal(r.value, 1680); assert.equal(r.confidence, 'medium');
assert.equal(estimateFor(['1', '2', '3', '4', '5'].map((k, i) => E(k, 'completed_sale', String(1000 + i * 100), '2026-10-0' + (i + 1))), now).confidence, 'high');
// totals: unvalued copies apart, never ₹0
const est = new Map([['m1', { status: 'valued', value: 1650 }], ['m2', { status: 'insufficient_market_data', value: null }]]);
const copies = [{ model_id: 'm1', purchase_price: '1000' }, { model_id: 'm1', purchase_price: '' }, { model_id: 'm2', purchase_price: '500' }, { model_id: 'm3' }];
assert.deepEqual(valueTotals(copies, est), { sum: 3300, valued: 2, total: 4, unvalued: 2 });
assert.deepEqual(paperGain(copies, est), { gain: 650, n: 1 }, 'only copies with both an estimate and a price paid');
// s1-0.109.0: "today" is the day on the phone's clock (2:30 am in India is still yesterday in UTC)
if (new Date().getTimezoneOffset() === -330) assert.equal(countingEvidence([E('t', 'completed_sale', '1', '2026-12-28')], new Date('2026-12-27T21:00:00Z')).length, 1);
console.log('valuation: all checks passed');
