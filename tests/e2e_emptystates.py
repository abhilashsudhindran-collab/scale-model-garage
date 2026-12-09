"""Developer test for s1-0.99.4 (cv-03 R10): empty screens end in an action. Fake Google; NOT a phone test.

Run:  python3 tests/e2e_emptystates.py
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
        ctx = b.new_context(viewport={'width': 375, 'height': 812}, is_mobile=True, has_touch=True)
        ctx.route('https://accounts.google.com/gsi/client', lambda r, q: r.fulfill(content_type='text/javascript', body=m.FAKE_GIS))
        ctx.route('https://www.googleapis.com/**', fake.handle); ctx.route('https://sheets.googleapis.com/**', fake.handle)
        page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e))); page.on('dialog', lambda d: d.dismiss())
        page.goto(base + '#/settings'); page.wait_for_selector('text=Settings')
        # Nothing catalogued yet: Dashboard, Insights and the Garage each offer a photo run
        for name, url in [('Dashboard', '#/dash'), ('Collection insights', '#/insights')]:
            page.goto(base + url); page.wait_for_timeout(500)
            check(page.locator('a.btn', has_text='Start a photo run').count() == 1, f'empty {name} has a "Start a photo run" button')
        page.goto(base + '#/'); page.wait_for_timeout(500)
        check('No cars yet.' in page.inner_text('#view, main') and page.locator('.card ~ a.btn, a.btn:has-text("Start a photo run")').count() >= 1, 'empty Garage says so and has a "Start a photo run" button')
        page.locator('a.btn', has_text='Start a photo run').first.click(); page.wait_for_timeout(400)
        check(page.url.endswith('#/run'), 'the button opens the photo run')
        # Some cars, a search that finds nothing: a button clears it
        page.evaluate(SEED, 6); page.goto(base + '#/'); page.reload(); page.wait_for_selector('input[type=search]')
        page.fill('input[type=search]', 'zzqxjv'); page.wait_for_timeout(400)
        check('Nothing matches.' in page.inner_text('#view, main'), 'search with no result says "Nothing matches."')
        page.locator('#clearFilters').click(); page.wait_for_timeout(500)
        back = page.evaluate("document.querySelectorAll('a[href^=\"#/item/\"]').length")
        check(page.input_value('input[type=search]') == '' and page.locator('#clearFilters').count() == 0 and back >= 1, f'the button clears the search and the cars come back ({back} cars)')
        # A box with no cars keeps its own "Fill Box N" button above the message
        page.fill('input[type=search]', 'Box 99'); page.wait_for_timeout(500)
        t = page.inner_text('#view, main')
        check('No cars in this box yet.' in t and page.get_by_role('button', name='Fill Box 99').count() == 1, 'a box with no cars still has its Fill button')
        check(not errors, f'no page errors {errors}')
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED')
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
