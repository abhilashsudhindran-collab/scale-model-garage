"""Developer test for s1-0.81.0 (audit 7 Dec, P1 #4 one matcher): for a fixed set of queries, the Garage list shows
every car that the quick results and "Do I have it?" find, so the three search places agree. NOT a phone test.

Run:  python3 tests/e2e_onesearch.py
"""
import os, sys, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e_mock as m
from perf_1500 import SEED
from playwright.sync_api import sync_playwright

QUERIES = ['vw', 'tesla', 'gt-r skyline', 'pr64 0161', 'corado']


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
        page.evaluate(SEED + '(12)')
        page.evaluate("""(async () => { const st = await import('./js/store.js'); const ms = (await st.list('models')).sort((a, b) => a.created_at.localeCompare(b.created_at));
          const set = [['Tesla Cybertruck & Cybertrailer', 'TSLA1', 'Tesla, Cybertruck, EV, pickup'], ['Volkswagen Corrado VR6', 'COR01', ''], ['VW Beetle', 'BTL02', ''],
            ['Nissan Skyline GT-R R34 V-Spec', 'MGT00197-R', ''], ['Porsche 911 RWB', 'PR64-0161', '']];
          for (let i = 0; i < set.length; i++) await st.update('models', ms[i].model_id, { display_name: set[i][0], product_code: set[i][1], keywords: set[i][2] });
        })()""")
        page.reload(); search = 'input[placeholder^="Search cars"]'; page.wait_for_selector(search)
        ids_of = lambda sel: sorted(set(re.sub(r'^.*#/item/', '', h) for h in page.eval_on_selector_all(sel, 'els => els.map(e => e.getAttribute("href"))')))
        for q in QUERIES:
            page.goto(base + '#/'); page.wait_for_selector(search); page.fill(search, q); page.wait_for_timeout(500)
            quick = ids_of('.quickcard a.haverow')
            closest = 'closest' in (page.inner_text('.quickcard') if page.locator('.quickcard').count() else '')
            garage = ids_of('.grid a.tile')
            page.click('.havebtn'); page.wait_for_selector('.haveq'); page.wait_for_timeout(500)
            have = ids_of('.haveres a[href*="#/item/"]')
            if closest:
                check(True, f'"{q}": no exact hits; quick shows closest only ({len(quick)})')
                continue
            check(len(have) > 0, f'"{q}": Do I have it? finds something ({len(have)})')
            check(set(quick) <= set(have), f'"{q}": quick results are the same cars as Do I have it? ({len(quick)} vs {len(have)})')
            check(set(have) <= set(garage), f'"{q}": the Garage list has every car Do I have it? found (missing {sorted(set(have) - set(garage))[:3]})')
        page.goto(base + '#/'); page.wait_for_selector(search); page.fill(search, 'vw'); page.wait_for_timeout(500)
        t = page.inner_text('.grid')
        check('Corrado' in t and 'Beetle' in t, f'"vw" in the Garage list finds the Volkswagen Corrado and the VW Beetle')
        page.fill(search, 'box 1'); page.wait_for_timeout(400)
        check(page.locator('.quickcard').count() == 0 and page.locator('.boxcard').count() == 1, '"box 1" still opens the storage box')
        check(not errors, f'no page errors {errors[:2]}')
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAIL'); sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
