"""Developer test for s1-0.86.0 (Stage 9 part 2, rule C18 by B: ≥2 exact-match sold prices from the last 12 months).
Collection value page: total with coverage, per storage box, highest-value cars, paper gain vs price paid (labelled
not realised), "Update collection value" saves a snapshot (VALUATION_RUNS + VALUE_HISTORY, synced), Dashboard link,
storage box card value line, a car with one sold price + an asking price stays unvalued. NOT a phone test.

Run:  python3 tests/e2e_valuation.py
"""
import os, sys, datetime
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e_mock as m
from perf_1500 import SEED
from playwright.sync_api import sync_playwright


def main():
    fails = []
    def check(c, msg):
        print(('PASS ' if c else 'FAIL ') + msg)
        if not c: fails.append(msg)
    d = lambda days: (datetime.date.today() - datetime.timedelta(days=days)).isoformat()
    httpd = m.serve(); fake = m.FakeGoogle(); base = f'http://localhost:{m.PORT}/'
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 400, 'height': 860})
        ctx.route('https://accounts.google.com/gsi/client', lambda r, q: r.fulfill(content_type='text/javascript', body=m.FAKE_GIS))
        ctx.route('https://www.googleapis.com/**', fake.handle); ctx.route('https://sheets.googleapis.com/**', fake.handle)
        page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(base + '#/'); page.wait_for_selector('text=My Garage'); page.evaluate("localStorage.setItem('smg.motion', 'off')")
        page.evaluate(SEED + '(3)')
        page.evaluate("""(async (ds) => { const st = await import('./js/store.js');
          const ms = (await st.list('models')).sort((a, b) => a.created_at.localeCompare(b.created_at)); const inv = await st.list('inventory');
          const copy = (mid) => inv.find(i => i.model_id === mid);
          await st.update('inventory', copy(ms[0].model_id).inventory_id, { purchase_price: '1000' });
          const add = (mid, type, price, date, exact) => st.create('price_evidence', { model_id: mid, evidence_type: type, price, currency: 'INR', observed_date: date, match_confirmed: exact });
          await add(ms[0].model_id, 'completed_sale', '1500', ds[0], 'yes'); await add(ms[0].model_id, 'completed_sale', '1800', ds[1], 'yes');
          await add(ms[1].model_id, 'completed_sale', '900', ds[0], 'yes'); await add(ms[1].model_id, 'asking', '5000', ds[0], 'yes');
          await add(ms[2].model_id, 'completed_sale', '700', ds[2], 'yes'); await add(ms[2].model_id, 'completed_sale', '800', ds[0], 'yes');
          return true; })""", [d(10), d(100), d(500)])
        page.goto(base + '#/value'); page.wait_for_selector('.valtotal')
        t = page.inner_text('.valtotal')
        check('₹1,650' in page.inner_text('.valtotal .big') and 'Estimated for 1 of 3 cars' in t and '2 without enough market data' in t, f'only car 1 qualifies (2 recent exact sold); total with coverage ({t[:90]!r})')
        check('▲ ₹650 on paper' in t and 'Not a realised gain' in t, 'paper gain vs price paid, labelled not realised')
        check(page.locator('.valtop').count() == 1 and '₹1,650' in page.inner_text('.valtop'), 'highest-value cars list')
        check(page.locator('.valbox').count() >= 1, 'per storage box rows')
        page.locator('.valupdate').click(); page.wait_for_timeout(900)
        runs = page.evaluate("(async () => { const st = await import('./js/store.js'); return [(await st.list('valuation_runs')).map(r => [r.status, r.total_estimated_value, r.valued_copies, r.owned_copies, r.coverage_pct]), (await st.list('value_history')).map(r => [r.status, r.estimated_value, r.evidence_count])]; })()")
        check(runs[0] == [['complete', '1650', '1', '3', '33']] and runs[1] == [['valued', '1650', '2']], f'snapshot saved: run + one value row ({runs})')
        check(page.locator('.valrun').count() == 1, 'history lists the snapshot')
        page.goto(base + '#/dash'); m.open_dash(page); page.wait_for_selector('.valuelink')
        check('Estimated value: ₹1,650' in page.inner_text('.valuelink') and 'for 1 of 3 cars' in page.inner_text('.valuelink'), 'Dashboard Purchases: value with coverage')
        page.goto(base + '#/box/2'); page.wait_for_selector('.boxcard .boxmoney')
        bm = page.inner_text('.boxcard .boxmoney')
        check('Value —' in bm and '(0 of 1)' in bm, f'box with the 1-sold + asking car: no value, never ₹0 ({bm!r})')
        page.goto(base + '#/settings'); page.wait_for_selector('text=Google account')
        page.fill('input[placeholder^="OAuth Client ID"]', 'test-client.apps.googleusercontent.com')
        page.get_by_role('button', name='Sign in & set up').click(); page.wait_for_selector('text=Synced:', timeout=60000)
        book = next(iter(fake.sheets.values()))
        check(len(book.get('VALUATION_RUNS', [])) - 1 == 1 and len(book.get('VALUE_HISTORY', [])) - 1 == 1, 'snapshot synced to the Sheet')
        check(not errors, f'no page errors {errors[:2]}')
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAIL'); sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
