// s1-0.88.0: replacement value from B's typical shop prices per brand + scale.
import assert from 'node:assert/strict';
import { typicalKey, typicalMap, ownedGroups, replacementTotals, typicalNum, shopPriceMap } from '../js/replacement.js';

const models = new Map([
  ['m1', { model_id: 'm1', brand_id: 'mgt', scale_id: 's64' }],
  ['m2', { model_id: 'm2', brand_id: 'mgt', scale_id: 's64' }],
  ['m3', { model_id: 'm3', brand_id: 'bbu', scale_id: 's18' }],
  ['m4', { model_id: 'm4', brand_id: 'bbu', scale_id: 's43' }],
  ['m5', { model_id: 'm5', brand_id: '', scale_id: 's64' }],
]);
const copies = [{ model_id: 'm1' }, { model_id: 'm1' }, { model_id: 'm2' }, { model_id: 'm3' }, { model_id: 'm4' }, { model_id: 'm5' }, { model_id: 'gone' }];
const g = ownedGroups(copies, models);
assert.deepEqual(g.map(x => [x.key, x.n]), [['mgt|s64', 3], ['bbu|s18', 1], ['bbu|s43', 1], ['|s64', 1]], 'groups by brand + scale, biggest first; missing brand kept visible');
const map = typicalMap([
  { brand_id: 'mgt', scale_id: 's64', price: '1,100' },
  { brand_id: 'bbu', scale_id: 's18', price: '₹4500' },
  { brand_id: 'bbu', scale_id: 's43', price: '' },            // not set → left out
  { brand_id: 'x', scale_id: 'y', price: '999', deleted_at: '2026-12-08' },
]);
assert.equal(map.get(typicalKey('mgt', 's64')), 1100);
assert.equal(map.has(typicalKey('bbu', 's43')), false);
assert.equal(map.has('x|y'), false, 'removed rows ignored');
assert.deepEqual(replacementTotals(copies, models, map), { sum: 3 * 1100 + 4500, covered: 4, total: 7, fromShop: 0 }, 'copies without a typical price are left out, never ₹0');
// s1-0.89.0: a confirmed shop price found online wins over the typical price, per car
const shop = shopPriceMap([
  { model_id: 'm1', evidence_type: 'retail', match_confirmed: 'yes', price: '999', currency: 'INR', observed_date: '2026-11-01' },
  { model_id: 'm1', evidence_type: 'retail', match_confirmed: 'yes', price: '1,049', currency: 'INR', observed_date: '2026-12-01' }, // latest wins
  { model_id: 'm4', evidence_type: 'retail', match_confirmed: 'yes', price: '20', currency: 'USD', fx_rate: '84', observed_date: '2026-12-01' },
  { model_id: 'm2', evidence_type: 'retail', match_confirmed: 'no', price: '1', currency: 'INR' },        // not confirmed
  { model_id: 'm3', evidence_type: 'completed_sale', match_confirmed: 'yes', price: '9999', currency: 'INR' }, // a sale, not a shop price
  { model_id: 'm5', evidence_type: 'retail', match_confirmed: 'yes', price: '30', currency: 'USD' },      // no rate
]);
assert.deepEqual([...shop].sort(), [['m1', 1049], ['m4', 1680]]);
assert.deepEqual(replacementTotals(copies, models, map, shop), { sum: 2 * 1049 + 1100 + 4500 + 1680, covered: 5, total: 7, fromShop: 3 }, 'shop price per car first, typical price for the rest');
assert.equal(typicalNum('abc'), null);
assert.equal(typicalNum('0'), null);
console.log('replacement: all checks passed');
