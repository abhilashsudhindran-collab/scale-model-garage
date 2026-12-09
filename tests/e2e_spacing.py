"""Developer test for s1-0.99.6 (cv-03 R6): things that are separate groups do not touch. Found by eye on 9 Dec:
the car page's "Add a note" and "Add keywords" buttons touched, "Redo with Gemini" sat flush on the photo, and the
Dashboard hero ran two separate footnotes together. Fake Google; NOT a phone test.

Run:  python3 tests/e2e_spacing.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e_mock as m
from perf_1500 import SEED
from playwright.sync_api import sync_playwright

GAP = """([a, b, axis]) => { const A = document.querySelector(a), B = document.querySelector(b); if (!A || !B) return null;
  const x = A.getBoundingClientRect(), y = B.getBoundingClientRect(); return Math.round(axis === 'x' ? y.left - x.right : y.top - x.bottom); }"""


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
            page = ctx.new_page(); page.on('dialog', lambda d: d.dismiss())
            page.goto(base + '#/settings'); page.wait_for_selector('text=Settings'); page.evaluate("localStorage.setItem('smg.motion', 'off')"); page.evaluate(SEED, 20)
            mid = page.evaluate("(async()=>(await (await import('./js/store.js')).list('models'))[4].model_id)()")
            page.goto(base + f'#/item/{mid}'); page.wait_for_selector('.addnote'); page.wait_for_timeout(500)
            g = page.evaluate(GAP, ['.addnote', '.addkw', 'x'])
            check(g is not None and g >= 8, f'{w}px car page: "Add a note" and "Add keywords" are {g} px apart (needs 8 or more)')
            g = page.evaluate(GAP, ['.redobtn', '.pdp-hero', 'y'])
            check(g is not None and g >= 8, f'{w}px car page: "Redo with Gemini" is {g} px above the photo (needs 8 or more)')
            page.goto(base + '#/dash'); page.wait_for_selector('.card.hero'); page.wait_for_timeout(500)
            g1 = page.evaluate(GAP, ['.card.hero .bar', '.card.hero .bar + .muted.small', 'y'])
            g2 = page.evaluate(GAP, ['.card.hero .bar + .muted.small', '.card.hero .bar + .muted.small + .muted', 'y'])
            check(g1 is not None and g2 is not None and g2 >= 8 and g2 >= 2 * g1 - 1, f'{w}px Dashboard hero: the footnote hugs its bar ({g1} px) and the facts below sit further off ({g2} px)')
            ctx.close()
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED')
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
