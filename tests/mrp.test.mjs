// s1-0.84.0: MRP round — prompt, reading Gemini's answer, totals with coverage.
import assert from 'node:assert/strict';
import { buildMrpPrompt, normaliseMrp, normaliseMonth, parseMrpAnswer, mrpTotals, paidTotals, MRP_BATCH } from '../js/mrp.js';

// amounts
assert.equal(normaliseMrp('799'), 799);
assert.equal(normaliseMrp('₹ 1,299.00'), 1299);
assert.equal(normaliseMrp('Rs. 799/-'), 799);
assert.equal(normaliseMrp('MRP ₹299'), 299);
assert.equal(normaliseMrp('INR 499'), 499);
assert.equal(normaliseMrp('1,49,999'), 149999, 'Indian digit grouping');
assert.equal(normaliseMrp('299 (incl. of all taxes)'), 299);
assert.equal(normaliseMrp('-'), null, 'dash = no sticker');
assert.equal(normaliseMrp(''), null);
assert.equal(normaliseMrp('no sticker'), null);
assert.equal(normaliseMrp('8 94735 35910'), null, 'a barcode is not an MRP');
assert.equal(normaliseMrp('5'), null, 'absurdly small → misread');
assert.equal(normaliseMrp('9999999'), null, 'absurdly large → misread');
assert.equal(normaliseMrp('about 800'), null, 'words → not taken');
// months
assert.equal(normaliseMonth('04/2026'), '04/2026');
assert.equal(normaliseMonth('4/26'), '04/2026');
assert.equal(normaliseMonth('Apr 2026'), '04/2026');
assert.equal(normaliseMonth('APR-2026'), '04/2026');
assert.equal(normaliseMonth('13/2026'), '', 'no 13th month');
assert.equal(normaliseMonth('-'), '');
// answers
const reply = `| # | MRP | Mfg month | Import month |
|---|---|---|---|
| 1 | 799 | 04/2026 | 05/2026 |
| 2 | - | - | - |
| **3** | ₹1,299 | Mar 2025 | - |
| 12 | 999 | 01/2026 | 02/2026 |
Note: picture 2 has no sticker.`;
const got = parseMrpAnswer(reply, 3);
assert.deepEqual(got.get(1), { mrp: 799, mfg: '04/2026', imp: '05/2026' });
assert.deepEqual(got.get(2), { mrp: null, mfg: '', imp: '' }, 'looked, no sticker');
assert.deepEqual(got.get(3), { mrp: 1299, mfg: '03/2025', imp: '' });
assert.equal(got.has(12), false, 'numbers outside the batch ignored');
assert.equal(got.size, 3);
const list = parseMrpAnswer('1. 299 | 04/2026 | 05/2026\n2) 450, 1/2025, 2/2025', 2);
assert.deepEqual(list.get(2), { mrp: 450, mfg: '01/2025', imp: '02/2025' }, 'numbered list form');
assert.equal(parseMrpAnswer('| car3.jpg | 599 | - | - |', 3).get(3).mrp, 599, 'file name as the number');
// prompt
const p = buildMrpPrompt(4);
assert.ok(p.includes('car1.jpg to car4.jpg') && p.includes('| # | MRP | Mfg month | Import month |') && /Never guess/.test(p));
assert.equal(MRP_BATCH, 10);
// totals: unknown never counted as 0
assert.deepEqual(mrpTotals([{ mrp_reference_amount: '799' }, { mrp_reference_amount: '' }, { mrp_reference_amount: '1,299' }]), { sum: 2098, known: 2, total: 3 });
assert.deepEqual(paidTotals([{ purchase_price: '650' }, { purchase_price: '' }, { purchase_price: 'x' }]), { sum: 650, known: 1, total: 3 });
console.log('mrp: all checks passed');
