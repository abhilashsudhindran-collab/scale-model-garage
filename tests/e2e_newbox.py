"""Developer test for the 7 Dec storage-shelf decisions (B): empty boxes stay visible with an "Empty" label and a count
("· N empty" in the overview); "New box" offers "Fill Box N" for each empty box, plus "＋ New Box M" for the next number;
filling a box opens it the same way as tapping it. Fake data; NOT a phone test.

Run:  python3 tests/e2e_newbox.py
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
        ev = page.evaluate
        page.goto(base + '#/'); page.wait_for_selector('text=My Garage')
        ev(SEED + '(12)')
        # One empty storage box, created the way "New box" creates one.
        ev("""(async () => { const st = await import('./js/store.js');
          await st.create('storage_boxes', { box_label: 'Box 40', box_name: '', box_size: '' }); })()""")
        page.reload(); page.wait_for_selector('text=My Garage')

        check(page.get_by_text('Empty', exact=True).count() >= 1, 'empty box shows the "Empty" label on the shelf')
        check(page.get_by_text('1 empty').count() >= 1, 'overview counts the empty box ("1 empty")')

        page.get_by_role('button', name='Add a new storage box').click()
        page.wait_for_selector('.newboxpick')
        check(page.locator('.newboxpick').is_visible(), '"New box" opens the fill-or-new choice')
        check(page.get_by_role('button', name='Fill Box 40').count() == 1, 'choice offers "Fill Box 40"')
        check(page.locator('.newboxpick button', has_text='New Box').count() == 1, 'choice also offers the next new number')

        page.get_by_role('button', name='Fill Box 40').click()
        page.wait_for_timeout(300)
        check(page.locator('.newboxpick').count() == 0, 'choice closes after picking a box')
        check(page.locator('input[type=search]').input_value() == 'Box 40', 'filling Box 40 opens it like tapping the box')

        check(not errors, f'no page errors {errors}')
        b.close()
    httpd.shutdown()
    print('ALL PASS' if not fails else f'{len(fails)} FAILED')
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
