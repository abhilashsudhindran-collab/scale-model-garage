"""Developer test for s1-0.103.0: Settings -> "What do these words mean?". Fake Google; NOT a phone test.

Run:  python3 tests/e2e_words.py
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
    httpd = m.serve(); fake = m.FakeGoogle(); base = f'http://localhost:{m.PORT}/'
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for w in (360, 400):
            ctx = b.new_context(viewport={'width': w, 'height': 812}, is_mobile=True, has_touch=True)
            ctx.route('https://accounts.google.com/gsi/client', lambda r, q: r.fulfill(content_type='text/javascript', body=m.FAKE_GIS))
            ctx.route('https://www.googleapis.com/**', fake.handle); ctx.route('https://sheets.googleapis.com/**', fake.handle)
            page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto(base + '#/settings'); page.wait_for_selector('text=Settings')
            page.locator('.linkcard', has_text='What do these words mean?').click()
            page.wait_for_selector('.wordrow')
            n = page.locator('.wordrow').count()
            check(n >= 15, f'the screen lists the words ({n}) at {w} px')
            check(page.evaluate('document.documentElement.scrollWidth <= innerWidth'), f'no sideways scroll at {w} px')
            page.fill('input[type=search]', 'mrp sticker'); page.wait_for_timeout(100)
            check(page.locator('.wordrow').count() >= 1 and page.locator('.wordrow', has_text='MRP').count() == 1, 'search narrows the list to MRP')
            page.fill('input[type=search]', 'zzqx'); page.wait_for_timeout(100)
            check(page.locator('.wordrow').count() == 0 and page.locator('button', has_text='Show all words').count() == 1, 'no match says so and offers "Show all words"')
            page.locator('button', has_text='Show all words').click(); page.wait_for_timeout(100)
            check(page.locator('.wordrow').count() == n and page.input_value('input[type=search]') == '', 'the button clears the search and shows every word')
            page.locator('a.back', has_text='Settings').click(); page.wait_for_selector('text=Google account')
            check(True, 'back goes to Settings')
            check(not errors, f'no page errors ({errors[:1]})')
            ctx.close()
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED')
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
