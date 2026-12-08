"""Developer test for s1-0.85.0 (Stage 9 part 1): Market value card on the car page. Search links (eBay sold first,
with the product code), add prices of each kind, asking never mixed with sold, another currency without a rate is
"not computable", script links refused, status stays "Insufficient Market Data" (no estimate until B's rule, C18),
remove is logged, and PRICE_EVIDENCE rows reach the (fake) Sheet. NOT a phone test.

Run:  python3 tests/e2e_value.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e_mock as m
from perf_1500 import SEED
from playwright.sync_api import sync_playwright


def main():
    fails = []
    def check(c, msg):
        print(('PASS ' if c else 'FAIL ') + msg)
        if not c: fails.append(msg)
    httpd = m.serve(); fake = m.FakeGoogle(); base = f'http://localhost:{m.PORT}/'
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 400, 'height': 860})
        ctx.route('https://accounts.google.com/gsi/client', lambda r, q: r.fulfill(content_type='text/javascript', body=m.FAKE_GIS))
        ctx.route('https://www.googleapis.com/**', fake.handle); ctx.route('https://sheets.googleapis.com/**', fake.handle)
        page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e))); page.on('dialog', lambda d: d.accept())
        page.goto(base + '#/'); page.wait_for_selector('text=My Garage'); page.evaluate("localStorage.setItem('smg.motion', 'off')")
        page.evaluate(SEED + '(2)')
        mid = page.evaluate("(async () => { const st = await import('./js/store.js'); const m = (await st.list('models')).sort((a, b) => a.created_at.localeCompare(b.created_at))[0]; await st.update('models', m.model_id, { display_name: 'Nissan Skyline GT-R R34', product_code: 'MGT00197-R' }); return m.model_id; })()")
        page.goto(base + f'#/item/{mid}'); page.wait_for_selector('details.valuecard')
        vc = page.locator('details.valuecard'); vc.locator('summary').click(); page.wait_for_timeout(200)
        check('Insufficient Market Data' in vc.inner_text() and 'No prices recorded' in vc.inner_text() and 'needs 2 sold prices' in vc.inner_text(), 'no prices: "Insufficient Market Data", says what is needed')
        links = vc.locator('a.chip').evaluate_all('els => els.map(e => [e.textContent, e.href, e.rel])')
        check(len(links) == 4 and 'eBay sold' in links[0][0] and 'LH_Sold=1' in links[0][1] and 'MGT00197-R' in links[0][1], f'search links: eBay sold first, with the code ({links[:1]})')
        check(all('noopener' in l[2] for l in links), 'search links open safely in a new tab')
        def add(kind, price, cur='INR', fx='', src='eBay', url='', exact=True):
            vc = page.locator('details.valuecard')
            if not vc.evaluate('d => d.open'): vc.locator('summary').click()
            vc.locator('select[aria-label="Kind of price"]').select_option(label=kind)
            vc.locator('input[aria-label="Price"]').fill(price); vc.locator('select[aria-label="Currency"]').select_option(cur)
            vc.locator('input[aria-label="Exchange rate to rupees"]').fill(fx); vc.locator('input[aria-label="Source"]').fill(src)
            vc.locator('input[aria-label="Link"]').fill(url)
            box = vc.locator('input[aria-label="Exact same product"]')
            if exact: box.check()
            vc.locator('button.evadd').click(); page.wait_for_timeout(700)
        add('Sold price', '1,500', url='https://www.ebay.com/itm/1')
        add('Asking price', '30', cur='USD', src='eBay US')
        add('Sold price', '20', cur='USD', fx='84', src='eBay US')
        add('Sold price', '900', src='WhatsApp group', exact=False)
        n_before = page.locator('details.valuecard .evrow').count()
        add('Sold price', '999', url='javascript:alert(1)')
        check(page.locator('details.valuecard .evrow').count() == n_before, 'a javascript: link is refused (price not added)')
        t = page.inner_text('details.valuecard')
        check(page.locator('details.valuecard .evrow').count() == 4, f'4 prices listed ({page.locator("details.valuecard .evrow").count()})')
        kinds = page.eval_on_selector_all('details.valuecard .evrow b', 'els => els.map(e => e.textContent.split(":")[0])')
        check(kinds.count('Sold price') == 3 and kinds.count('Asking price') == 1, f'each price keeps its kind: sold and asking apart ({kinds})')
        check('Middle of 2 sold prices' in t and '(₹1,500–₹1,680)' in t, 'range from exact-match sold prices only (₹900 unconfirmed and the asking price left out)')
        check('not computable' in t, 'USD without a rate: "not computable", never guessed')
        # s1-0.86.0 (rule C18: ≥2 exact-match sold prices, last 12 months): ₹1,500 and $20 at 84 = ₹1,680 → middle ₹1,590
        check('Estimated value: ₹1,590' in t and 'Asking prices are not used' in t, f'estimate from the 2 exact-match sold prices only ({t[:80]!r})')
        page.locator('details.valuecard .evrow', has_text='WhatsApp group').get_by_role('button', name='Remove this price (Sold price)').click(); page.wait_for_timeout(600)
        check(page.locator('details.valuecard .evrow').count() == 3, 'Remove: price gone from the card')
        logs = page.evaluate("(async () => (await (await import('./js/store.js')).list('change_log')).filter(r => r.entity === 'price_evidence').map(r => r.reason))()")
        check(logs.count('price evidence added by B') == 4 and logs.count('price evidence removed') == 1, f'adds and removal logged ({logs})')
        # sync to the (fake) Sheet
        page.goto(base + '#/settings'); page.wait_for_selector('text=Google account')
        page.fill('input[placeholder^="OAuth Client ID"]', 'test-client.apps.googleusercontent.com')
        page.get_by_role('button', name='Sign in & set up').click(); page.wait_for_selector('text=Synced:', timeout=60000)
        book = next(iter(fake.sheets.values()))
        pe = book.get('PRICE_EVIDENCE', [])
        check(len(pe) - 1 == 4, f'PRICE_EVIDENCE synced to the Sheet, the removed one marked ({len(pe) - 1} rows)')
        check(not errors, f'no page errors {errors[:2]}')
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAIL'); sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
