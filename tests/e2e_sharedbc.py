"""Developer test for s1-0.65.0: shared barcodes (B, 29 Nov: one importer sticker barcode on every Hot Wheels Car
Culture 2-pack). Two cars with the same barcode but different codes: the car page says the barcode is shared,
Needs review doesn't list them as the same car, and the merge suggestion doesn't use the barcode. Two cars with the
same barcode and no codes are still flagged. Fake data; NOT a phone test.

Run:  python3 tests/e2e_sharedbc.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e_mock as m
from perf_1500 import SEED
from playwright.sync_api import sync_playwright

SETUP = """(async () => { const st = await import('./js/store.js'); const ms = (await st.list('models')).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const set = [['Morris Mini & 67 Austin Mini Pickup', 'HBK97'], ['96 Nissan 180SX Type X & Nissan SilEighty', 'HBK96'], ['Unnamed pack one', ''], ['Unnamed pack two', '']];
  for (let i = 0; i < 4; i++) await st.update('models', ms[i].model_id, { display_name: set[i][0], product_code: set[i][1], product_code_cmp: set[i][1] });
  const ids = await st.list('product_identifiers');
  for (const x of ids) if (x.identifier_type === 'barcode' && ms.slice(0, 4).some(mm => mm.model_id === x.model_id)) await st.update('product_identifiers', x.identifier_id, { deleted_at: new Date().toISOString() });
  const add = (mid, v) => st.create('product_identifiers', { model_id: mid, identifier_type: 'barcode', value_raw: v, value_cmp: v, source: 'test' });
  await add(ms[0].model_id, '6947731045358'); await add(ms[1].model_id, '6947731045358');
  await add(ms[2].model_id, '0027084120134'); await add(ms[3].model_id, '0027084120134');
  return ms.slice(0, 4).map(x => x.model_id); })()"""


def main():
    fails = []
    def check(c, msg):
        print(('PASS ' if c else 'FAIL ') + msg)
        if not c: fails.append(msg)
    httpd = m.serve(); base = f'http://localhost:{m.PORT}/'
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 400, 'height': 860})
        ctx.route('https://accounts.google.com/gsi/client', lambda r, q: r.fulfill(content_type='text/javascript', body=m.FAKE_GIS))
        page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(base + '#/'); page.wait_for_selector('text=My Garage'); page.evaluate("localStorage.setItem('smg.motion', 'off')")
        page.evaluate(SEED + '(6)')
        mids = page.evaluate(SETUP)
        page.goto(base + f'#/item/{mids[0]}'); page.wait_for_selector('.sharedbc', state='attached'); page.wait_for_timeout(600)
        note = page.inner_text('.sharedbc') if page.locator('.sharedbc').is_visible() else page.evaluate("document.querySelector('.sharedbc').textContent")
        check('Shared barcode: also on 1 other car' in note, f'car page says the barcode is shared ({note[:70]!r})')
        page.goto(base + f'#/item/{mids[2]}'); page.wait_for_selector('.sharedbc', state='attached'); page.wait_for_timeout(600)
        check(page.evaluate("document.querySelector('.sharedbc').textContent") == '', 'a barcode on cars without different codes: no shared note')
        page.goto(base + '#/review'); page.wait_for_timeout(1200)
        txt = page.inner_text('main')
        check('Morris Mini' not in txt and 'Nissan 180SX' not in txt, 'Needs review: the two different packs are not listed as the same car')
        check('Unnamed pack one' in txt, 'Needs review: same barcode with no codes is still flagged')
        cands = page.evaluate(f"""(async () => {{ const st = await import('./js/store.js'); const rules = await import('./js/rules.js');
          const ms = await st.list('models'), ids = await st.list('product_identifiers'); return [...rules.sharedBarcodes(ms, ids)]; }})()""")
        check(cands == ['6947731045358'], f'only the sticker barcode counts as shared ({cands})')
        check(not errors, f'no page errors {errors[:2]}')
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED')
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
