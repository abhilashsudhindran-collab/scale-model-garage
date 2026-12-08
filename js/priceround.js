// Gemini price round (s1-0.87.0, B 8 Dec: "cant the market price be fetched automatically?" → option A).
// eBay's sold-price API is limited release and scraping is out (D3), so Gemini (B's own app, which can search the
// web) is asked for recent SOLD prices with a link for each. Its answer is untrusted: every row needs a link, and a
// price counts towards the estimate (rule C18) only after B opens the link and ticks "exact same product".
import { safeUrl, priceNum } from './evidence.js';

export const PRICE_PROMPT_VERSION = 'prices-v1';
export const PRICE_BATCH = 15;
export const SHOP_PROMPT_VERSION = 'shop-v1';
const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'JPY', 'AED', 'SGD', 'AUD', 'CAD', 'HKD', 'MYR', 'THB'];

export function buildPricePrompt(cars, today = new Date()) {
  const from = new Date(today.getTime() - 365 * 86400000).toISOString().slice(0, 10);
  return [
    'Search the web for recent SOLD prices (completed sales, not items still for sale) of these die-cast model cars.',
    'Good places: eBay sold/completed listings, collector marketplaces, auction results.',
    'Reply with ONE table only, with exactly these 6 column headings:',
    '| # | Price | Currency | Sold date | Condition | Link |',
    'Example row:',
    '| 1 | 1499 | INR | 2026-10-12 | sealed, box mint | https://www.ebay.com/itm/123456789 |',
    '',
    `Cars (number. model maker | car name | product code | scale):`,
    ...cars.map((c, i) => `${i + 1}. ${[c.brand || '-', c.name || '-', c.code || '-', c.scale || '-'].join(' | ')}`),
    '',
    `Rules: only sales from ${from} onwards. Only the exact same product (same maker, same product code or casting and version). Up to 3 rows per car, one sale per row, each with the direct link to that sale. Sold date as YYYY-MM-DD. Price as a number only, in the currency of the sale. If you find no sold price for a car, write one row with - in every cell after the number. Never estimate or make up a price or a link. No other text.`,
  ].join('\n');
}

// Shop price round (s1-0.89.0, B 8 Dec: "cant the gemini find the prices from the barcodes online"): the price of the
// car NEW in a shop today, found by product code and barcode, one link per price. A retail reference only.
export function buildShopPrompt(cars, today = new Date()) {
  const d = today.toISOString().slice(0, 10);
  return [
    'Search the web for the CURRENT price of these die-cast model cars sold NEW in shops, preferably shops in India (otherwise anywhere).',
    'Use the product code and the barcode (EAN/UPC) to find the exact product.',
    'Reply with ONE table only, with exactly these 6 column headings:',
    '| # | Price | Currency | Date seen | Shop | Link |',
    'Example row:',
    `| 1 | 1099 | INR | ${d} | Example Toys | https://www.example.in/product/123 |`,
    '',
    'Cars (number. model maker | car name | product code | barcode | scale):',
    ...cars.map((c, i) => `${i + 1}. ${[c.brand || '-', c.name || '-', c.code || '-', c.barcode || '-', c.scale || '-'].join(' | ')}`),
    '',
    `Rules: only the exact same product (same maker, same product code or barcode, same version). New, not used, not auctions. Up to 2 rows per car, one shop per row, each with the direct link to that product page. Date seen as YYYY-MM-DD (today is ${d}). Price as a number only, in the shop's currency. If you find no shop selling it, write one row with - in every cell after the number. Never estimate or make up a price or a link. No other text.`,
  ].join('\n');
}

const normDate = (t) => {
  const s = String(t || '').trim(); let m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  if ((m = s.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/))) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; // day/month/year (India)
  return '';
};

// Rows → Map(n → [{ price, currency, date, condition, url }]). A row is kept only with a number, a known currency,
// a date and a web link; "-" rows mark "looked, found nothing" (empty list). Rows outside 1..expected are ignored.
export function parsePriceAnswer(text, expected) {
  const out = new Map();
  for (const line of String(text || '').split(/\r?\n/)) {
    const t = line.trim(); if (!t || /^\|?\s*:?-{2,}/.test(t)) continue;
    const cells = t.replace(/^\|/, '').replace(/\|\s*$/, '').split('|').map(c => c.replace(/\*\*/g, '').trim());
    if (cells.length < 2) continue;
    const n = Number((cells[0].match(/^\D{0,4}(\d{1,3})\D{0,2}$/) || [])[1]);
    if (!n || n < 1 || n > expected) continue;
    if (!out.has(n)) out.set(n, []);
    const link = (String(cells[5] || '').match(/https?:\/\/[^\s)\]>]+/) || [''])[0];
    const price = priceNum(cells[1]), cur = String(cells[2] || '').toUpperCase().replace(/[^A-Z]/g, '');
    const date = normDate(cells[3]), url = safeUrl(link);
    if (price == null || !CURRENCIES.includes(cur) || !date || !url) continue;
    if (out.get(n).length < 3) out.get(n).push({ price, currency: cur, date, condition: String(cells[4] || '').replace(/^-$/, '').slice(0, 80), url });
  }
  return out;
}

// "ebay.com" from a link, for the Source column
export const sourceOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };
