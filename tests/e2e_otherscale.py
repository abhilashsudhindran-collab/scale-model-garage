"""Developer test for s1-0.99.0 (cv-03 R12): every row of scale buttons has an "Other scale" way out.
Box settings, import from gallery and the Photo run set-up. Fake Google; NOT a phone test.

Run:  python3 tests/e2e_otherscale.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e_mock as m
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
        page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e))); page.on('dialog', lambda dl: dl.accept())
        page.goto(base + '#/'); page.wait_for_selector('text=My Garage')

        # 1. Box settings: only a few "Only 1:xx" buttons, plus a list for the rest
        page.locator('.shelfhome .boxtile.newbox').click(); page.wait_for_selector('.boxcard')
        page.locator('.boxcard .chip', has_text='Mixed scales').click(); page.wait_for_timeout(300)
        sel = page.locator('.boxcard select[aria-label="Other scale"]')
        check(sel.count() == 1, 'box settings: has an "Only another scale" list')
        opts = sel.locator('option').all_inner_texts()
        check('1:32' in opts and '1:50' in opts and '1:64' not in opts, f'box settings: list holds the scales with no button, not the common ones ({opts[:4]}…)')
        sel.select_option(label='1:32'); page.wait_for_timeout(400)
        check(page.locator('.boxcard select[aria-label="Other scale"]').input_value() != '', 'box settings: picking 1:32 sticks (shown in the list)')
        check(page.locator('.boxcard .chip.on', has_text='Mixed scales').count() == 0, 'box settings: "Mixed scales" is no longer the chosen one')

        # 2. Import from the gallery
        page.locator('.boxcard button', has_text='Import photos into Box').click(); page.wait_for_selector('text=Import from gallery')
        isel = page.locator('select[aria-label="Other scale"]')
        check(isel.count() == 1, 'import: has an "Other scale" list')
        iopts = isel.locator('option').all_inner_texts()
        check(len(iopts) >= 2 and '1:64' not in iopts, f'import: the list holds the scales that have no button ({iopts[:3]}…)')
        isel.select_option(index=1); page.wait_for_timeout(400)
        check(page.locator('select[aria-label="Other scale"]').input_value() != '', 'import: picking one sticks')

        # 3. Photo run set-up
        page.goto(base + '#/run'); page.wait_for_selector('text=Photo run')
        if page.locator('.chip', has_text='Same scale for all').count():
            page.locator('.chip', has_text='Same scale for all').click(); page.wait_for_timeout(200)
        rsel = page.locator('select[aria-label="Other scale"]')
        check(rsel.count() == 1, 'Photo run: has an "Other scale" list')
        rsel.select_option(label='1:24'); page.wait_for_timeout(400)
        check(page.locator('select[aria-label="Other scale"]').input_value() != '', 'Photo run: picking 1:24 sticks')
        check(not errors, f'no page errors {errors}')
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED')
    sys.exit(1 if fails else 0)


main()
