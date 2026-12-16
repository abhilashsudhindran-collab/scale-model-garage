"""Developer test for s1-0.107.0: the To do page (#/todo). Each list's count equals the number of cars shown under it,
and the Dashboard links to the page. Fake data from perf_1500 SEED; NOT a phone test.

Run:  python3 tests/e2e_todo.py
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
        page.goto(base + '#/'); page.wait_for_selector('text=My Garage')
        page.evaluate(SEED + '(12)')
        page.reload(); page.wait_for_selector('text=My Garage')

        page.goto(base + '#/dash'); page.wait_for_selector('text=All To do lists')
        check(page.locator('a[href="#/todo"]').count() >= 1, 'Dashboard links to the To do page')

        page.goto(base + '#/todo'); page.wait_for_selector('h2:has-text("To do")')
        summaries = page.locator('details.todolist summary').all_inner_texts()
        check(len(summaries) == 7, f'seven To do lists ({len(summaries)})')
        ok = True
        for i, s in enumerate(summaries):
            n = int(s.rsplit('·', 1)[1].strip().replace(',', ''))
            page.locator('details.todolist').nth(i).locator('summary').click()
            shown = page.locator('details.todolist').nth(i).locator('a.haverow').count()
            if shown != n: ok = False; print(f'  mismatch {s!r}: shown {shown}')
        check(ok, 'each list count equals the cars shown under it')
        check(page.locator('text=Needs review').count() >= 1, 'Needs review stays a separate link')
        check(not errors, f'no page errors {errors}')
        b.close()
    m.stop(httpd) if hasattr(m, 'stop') else None
    print('\n' + (f'{len(fails)} FAILED' if fails else 'all passed'))
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
