"""Developer test for s1-0.93.0 (cv-03 R14): the Photo run shows "N cars added today · N boxes" once cars were added today,
and tapping it opens the Dashboard. Fake Google; NOT a phone test.

Run:  python3 tests/e2e_todaystrip.py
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
        ctx = b.new_context(viewport={'width': 400, 'height': 860}, is_mobile=True, has_touch=True)
        ctx.route('https://accounts.google.com/gsi/client', lambda r, q: r.fulfill(content_type='text/javascript', body=m.FAKE_GIS))
        ctx.route('https://www.googleapis.com/**', fake.handle); ctx.route('https://sheets.googleapis.com/**', fake.handle)
        page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e))); page.on('dialog', lambda d: d.dismiss())
        page.goto(base + '#/run'); page.wait_for_selector('text=Photo run')
        check(page.locator('.todaystrip').count() == 0, 'no strip before any car is added today')
        page.goto(base + '#/settings'); page.wait_for_selector('text=Settings')
        page.evaluate(SEED, 12)
        page.goto(base + '#/run'); page.wait_for_selector('.todaystrip')
        txt = page.inner_text('.todaystrip')
        check('12 cars added today' in txt, f'strip says 12 cars added today ({txt!r})')
        # R14 "to check" (Medium rule), counted independently of the app's own function
        want = page.evaluate("""(async () => { const s = await import('./js/store.js');
          const [ms, ids, inv] = await Promise.all([s.list('models'), s.list('product_identifiers'), s.list('inventory')]);
          const bc = new Set(ids.filter(i => !i.deleted_at && i.identifier_type === 'barcode' && String(i.value_raw || '').trim()).map(i => i.model_id));
          const today = new Set(inv.filter(i => !i.deleted_at).map(i => i.model_id));
          return ms.filter(m => today.has(m.model_id) && (!String(m.display_name || '').trim() || (!bc.has(m.model_id) && m.barcode_absent !== 'yes') || !m.colour_family)).length; })()""")
        import re
        got = re.search(r'(\d+) to check', txt)
        check((int(got.group(1)) if got else 0) == want, f'strip "to check" count matches an independent count ({want}; strip says {txt!r})')
        check('box' in txt, 'strip counts boxes')
        page.click('.todaystrip'); page.wait_for_selector('.card.hero')
        check(page.evaluate('location.hash') == '#/dash', 'tapping the strip opens the Dashboard')
        check(not errors, f'no page errors {errors}')
        b.close()
    httpd.shutdown()
    print('ALL PASS' if not fails else f'{len(fails)} FAILED'); sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
