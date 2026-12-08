"""Developer test for s1-0.89.0: "Find shop prices with Gemini" on the Replacement value page. The copied list carries
product codes AND barcodes; Gemini's table → check page (link needed, nothing pre-ticked) → ticked prices saved as
confirmed retail evidence ("shop price, found by Gemini"); a car with a shop price uses it in the replacement total
instead of the typical price; shop prices never make a market-value estimate (rule C18 counts sold prices only).
NOT a phone test (Gemini's real web answers are untested).

Run:  python3 tests/e2e_shopround.py
"""
import os, sys, datetime
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e_mock as m
from perf_1500 import SEED
from playwright.sync_api import sync_playwright

MOCK = "Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.__clip = t; }, readText: async () => window.__clip || '' }, configurable: true });" \
       "navigator.share = async (d) => { window.__shared = d; };"


def main():
    fails = []
    def check(c, msg):
        print(('PASS ' if c else 'FAIL ') + msg)
        if not c: fails.append(msg)
    today = datetime.date.today().isoformat()
    httpd = m.serve(); base = f'http://localhost:{m.PORT}/'
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 400, 'height': 860}); ctx.add_init_script(MOCK)
        ctx.route('https://accounts.google.com/gsi/client', lambda r, q: r.fulfill(content_type='text/javascript', body=m.FAKE_GIS))
        page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(base + '#/'); page.wait_for_selector('text=My Garage'); page.evaluate("localStorage.setItem('smg.motion', 'off')")
        page.evaluate(SEED + '(3)')
        ids = page.evaluate("""(async () => { const st = await import('./js/store.js'); const ms = (await st.list('models')).sort((a, b) => a.created_at.localeCompare(b.created_at));
          await st.create('product_identifiers', { model_id: ms[0].model_id, identifier_type: 'barcode', value_raw: '4897115123456', value_cmp: '4897115123456' });
          // typical price for the first car's brand + scale, so the swap to the shop price is visible
          await st.create('typical_prices', { brand_id: ms[0].brand_id, scale_id: ms[0].scale_id, price: '500', currency: 'INR' });
          return ms.map(m => m.model_id); })()""")
        page.goto(base + '#/typical'); page.wait_for_selector('.shopround')
        before = page.inner_text('.reptotal .big')
        page.locator('.shopround .prgo').click(); page.wait_for_selector('textarea[aria-label="Prices answer"]')
        clip = page.evaluate('window.__clip')
        shared = page.evaluate('window.__shared')
        check(shared and shared.get('text') == clip, 's1-0.90.0: the list opens the share sheet (pick Gemini); also copied as backup')
        check('null' not in page.inner_text('.shopround'), 'no stray "null" in the card')
        import re
        check('| # | Price | Currency | Date seen | Shop | Link |' in clip and re.search(r'\| MGT\d{5}-[LR] \| \d{12,13} \|', clip) and 'NEW' in clip, 'list carries product codes and barcodes, asks for the price new')
        reply = f"""| # | Price | Currency | Date seen | Shop | Link |
|---|---|---|---|---|---|
| 1 | 1,099 | INR | {today} | Toy Shop India | https://www.example.in/p/1 |
| 1 | 1,299 | INR | {today} | Other Shop | no link |
| 2 | - | - | - | - | - |"""
        page.fill('textarea[aria-label="Prices answer"]', reply); page.locator('.shopround .pruse').click(); page.wait_for_selector('.shopround .prrow')
        check(page.locator('.shopround .prrow').count() == 1, 'only the row with a link is offered')
        check(not page.locator('.shopround .prrow input[type=checkbox]').is_checked(), 'nothing ticked until B opens the shop page')
        check('Open the shop page' in page.inner_text('.shopround') and 'Gemini found no shop selling it' in page.inner_text('.shopround'), 'shop wording; car 2 "no shop" shown')
        page.locator('.shopround .prrow input[type=checkbox]').check(); page.locator('.shopround .prsave').click(); page.wait_for_timeout(900)
        ev = page.evaluate("(async () => (await (await import('./js/store.js')).list('price_evidence')).map(e => [e.model_id, e.evidence_type, e.price, e.match_confirmed, e.source_name, e.condition_text]))()")
        check(ev == [[ids[0], 'retail', '1099', 'yes', 'Toy Shop India (found by Gemini)', 'new']], f'saved as a confirmed shop price (retail, new) ({ev})')
        page.wait_for_selector('.reptotal')
        t = page.inner_text('.reptotal')
        check('1 car uses a shop price found online' in t and '₹1,099' in page.inner_text('.reptotal .big'), f'replacement total uses the shop price for that car (was {before}, now {page.inner_text(".reptotal .big")})')
        page.goto(base + f'#/item/{ids[0]}'); page.wait_for_selector('details.valuecard'); page.locator('details.valuecard summary').click(); page.wait_for_timeout(200)
        vc = page.inner_text('details.valuecard')
        check('Shop price (new): ₹1,099' in vc and 'Insufficient Market Data' in vc, 'car page lists it as a shop price; it never makes a market-value estimate')
        check(not errors, f'no page errors {errors[:2]}')
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAIL'); sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
