// s1-0.87.0: Gemini price round — prompt and reading the answer.
import assert from 'node:assert/strict';
import { buildPricePrompt, parsePriceAnswer, sourceOf, PRICE_BATCH } from '../js/priceround.js';

const p = buildPricePrompt([{ brand: 'Mini GT', name: 'Nissan Skyline GT-R R34', code: 'MGT00197-R', scale: '1:64' }, { brand: 'Hot Wheels', name: 'Honda N600', code: '', scale: '1:64' }], new Date('2026-12-08T00:00:00Z'));
assert.ok(p.includes('| # | Price | Currency | Sold date | Condition | Link |'));
assert.ok(p.includes('1. Mini GT | Nissan Skyline GT-R R34 | MGT00197-R | 1:64') && p.includes('2. Hot Wheels | Honda N600 | - | 1:64'));
assert.ok(p.includes('from 2025-12-08 onwards') && /Never estimate or make up/.test(p) && /SOLD/.test(p));
assert.equal(PRICE_BATCH, 15);
const reply = `| # | Price | Currency | Sold date | Condition | Link |
|---|---|---|---|---|---|
| 1 | 1,499 | INR | 2026-10-12 | sealed | https://www.ebay.com/itm/111 |
| 1 | 24.99 | usd | 03/11/2026 | box worn | [listing](https://www.ebay.com/itm/222) |
| 1 | 30 | USD | 2026-11-20 | - | no link |
| 1 | 18 | USD | 2026-09-01 | loose | https://www.ebay.com/itm/333 |
| 1 | 19 | USD | 2026-08-01 | loose | https://www.ebay.com/itm/444 |
| 2 | - | - | - | - | - |
| 3 | 999 | INR | 2026-10-01 | sealed | https://www.ebay.com/itm/555 |
| 1 | 1200 | INR | 2026-10-12 | sealed | javascript:alert(1) |`;
const got = parsePriceAnswer(reply, 2);
assert.equal(got.get(1).length, 3, 'max 3 rows per car; rows without a web link dropped');
assert.deepEqual(got.get(1)[0], { price: 1499, currency: 'INR', date: '2026-10-12', condition: 'sealed', url: 'https://www.ebay.com/itm/111' });
assert.deepEqual(got.get(1)[1], { price: 24.99, currency: 'USD', date: '2026-11-03', condition: 'box worn', url: 'https://www.ebay.com/itm/222' }, 'day/month/year and markdown link read');
assert.deepEqual(got.get(2), [], '"-" row: looked, nothing found');
assert.equal(got.has(3), false, 'numbers outside the batch ignored');
assert.equal(sourceOf('https://www.ebay.com/itm/1'), 'ebay.com');
console.log('priceround: all checks passed');
