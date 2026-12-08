// s1-0.85.0: price evidence helpers (Stage 9 part 1).
import assert from 'node:assert/strict';
import { searchLinks, safeUrl, priceNum, inrValue, evidenceSummary, typeLabel } from '../js/evidence.js';

const L = searchLinks({ brand: 'Mini GT', name: 'Nissan Skyline GT-R R34', code: 'MGT00197-R', scale: '1:64' });
assert.equal(L.length, 4);
assert.ok(L[0].url.startsWith('https://www.ebay.com/sch/i.html?_nkw=Mini%20GT%20MGT00197-R%20Nissan%20Skyline') && L[0].url.includes('LH_Sold=1'), 'sold listings first, code in the search');
assert.ok(L.every(l => l.url.startsWith('https://')));
assert.deepEqual(searchLinks({}), [], 'nothing to search for → no links');
assert.equal(safeUrl('https://www.ebay.com/itm/123'), 'https://www.ebay.com/itm/123');
assert.equal(safeUrl('javascript:alert(1)'), '', 'script links refused');
assert.equal(safeUrl('data:text/html,hi'), '');
assert.equal(safeUrl('not a link'), '');
assert.equal(priceNum('₹1,299'), 1299);
assert.equal(priceNum('Rs. 450'), 450);
assert.equal(priceNum('$24.99'), 24.99);
assert.equal(priceNum('about 20'), null);
assert.equal(priceNum('0'), null);
assert.equal(inrValue({ price: '799', currency: 'INR' }), 799);
assert.equal(inrValue({ price: '24.99', currency: 'USD' }), null, 'no rate → not computable, never guessed');
assert.equal(inrValue({ price: '20', currency: 'USD', fx_rate: '84.5' }), 1690);
const S = evidenceSummary([
  { evidence_type: 'completed_sale', price: '1500', currency: 'INR', match_confirmed: 'yes', observed_date: '2026-11-02' },
  { evidence_type: 'completed_sale', price: '20', currency: 'USD', fx_rate: '84', match_confirmed: 'yes', observed_date: '2026-12-01' },
  { evidence_type: 'completed_sale', price: '900', currency: 'INR', match_confirmed: 'no', observed_date: '2026-10-01' },
  { evidence_type: 'asking', price: '2500', currency: 'INR', match_confirmed: 'yes', observed_date: '2026-12-05' },
  { evidence_type: 'asking', price: '9', currency: 'INR', deleted_at: '2026-12-06' },
]);
assert.equal(S.n, 4, 'removed evidence not counted');
assert.equal(S.by.completed_sale, 3); assert.equal(S.by.asking, 1);
assert.equal(S.confirmed, 3);
assert.deepEqual(S.soldRange, [1500, 1680], 'sold range uses only exact-match sold prices; asking prices never mixed in');
assert.equal(S.latest, '2026-12-05');
assert.equal(typeLabel('completed_sale'), 'Sold price');
console.log('evidence: all checks passed');
