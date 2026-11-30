"""Developer test for s1-0.76.1: typing in the home search shows quick matches right under the box, and
"Do I have it?" opens with what was typed. NOT a phone test.

Run:  python3 tests/e2e_homesearch.py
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
    httpd = m.serve(); base = f'http://localhost:{m.PORT}/'
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 400, 'height': 860})
        ctx.route('https://accounts.google.com/gsi/client', lambda r, q: r.fulfill(content_type='text/javascript', body=m.FAKE_GIS))
        page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(base + '#/'); page.wait_for_selector('text=My Garage'); page.evaluate("localStorage.setItem('smg.motion', 'off')")
        page.evaluate(SEED + '(8)')
        page.evaluate("""(async () => { const st = await import('./js/store.js'); const ms = (await st.list('models')).sort((a, b) => a.created_at.localeCompare(b.created_at));
          await st.update('models', ms[0].model_id, { display_name: 'Tesla Cybertruck & Cybertrailer', keywords: 'Tesla, Cybertruck, EV, pickup' });
          await st.update('models', ms[1].model_id, { display_name: 'Volkswagen Corrado VR6' });
          await st.update('models', ms[2].model_id, { display_name: 'VW Beetle' });
        })()""")
        page.reload(); search = 'input[placeholder^="Search cars"]'; page.wait_for_selector(search)
        check(page.locator('.quickcard').count() == 0, 'no quick matches while the search is empty')
        page.fill(search, 'Tesla'); page.wait_for_timeout(300)
        q = page.locator('.quickcard')
        check(q.count() == 1 and 'Tesla Cybertruck' in q.inner_text(), 'typing shows the match right away')
        top = page.evaluate("document.querySelector('.quickcard').getBoundingClientRect().top")
        check(top < 860 - 300, f'matches sit right under the search box, above the keyboard area (top {round(top)} px)')
        if os.environ.get('SHOTS'): page.screenshot(path='/tmp/homesearch.png')
        page.fill(search, 'vw'); page.wait_for_timeout(300)
        t = q.inner_text(); check('Corrado' in t and 'Beetle' in t and '2 matches' in t, f'same smart search as Do I have it ("vw" → both) ({t[:60]!r})')
        page.fill(search, 'cybertrk'); page.wait_for_timeout(300)
        check('Cybertruck' in q.inner_text(), 'a typo still finds it (or lists it as closest)')
        page.locator('.quickcard .haverow').first.click(); page.wait_for_timeout(500)
        check('#/item/' in page.url, 'tapping a match opens the car')
        page.goto(base + '#/'); page.wait_for_selector(search); page.fill(search, 'Tesla'); page.wait_for_timeout(200)
        page.click('.havebtn'); page.wait_for_selector('.haveq')
        check(page.input_value('.haveq') == 'Tesla', 'Do I have it? opens with what was typed')
        page.wait_for_timeout(300)
        check('Tesla Cybertruck' in page.inner_text('.haveres'), '…and its results already showing')
        page.goto(base + '#/'); page.wait_for_selector(search); page.fill(search, 'box 1'); page.wait_for_timeout(300)
        check(page.locator('.quickcard').count() == 0, '"box 1" still just picks the storage box')
        check(not errors, f'no page errors {errors[:2]}')
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAIL'); sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
