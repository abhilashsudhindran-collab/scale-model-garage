// s1-0.88.0: replacement value from B's typical shop prices per brand + scale.
import assert from 'node:assert/strict';
import { typicalKey, typicalMap, ownedGroups, replacementTotals, typicalNum } from '../js/replacement.js';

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
assert.deepEqual(replacementTotals(copies, models, map), { sum: 3 * 1100 + 4500, covered: 4, total: 7 }, 'copies without a typical price are left out, never ₹0');
assert.equal(typicalNum('abc'), null);
assert.equal(typicalNum('0'), null);
console.log('replacement: all checks passed');
