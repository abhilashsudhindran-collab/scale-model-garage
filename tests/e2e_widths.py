"""Developer test for s1-0.99.1 (cv-03 R8): the main screens fit at 360, 375 and 400 px: the page never scrolls sideways,
nothing outside a scrolling row runs past the right edge, and the last bottom-bar label is fully visible.
Fake Google; NOT a phone test.

Run:  python3 tests/e2e_widths.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e_mock as m
from perf_1500 import SEED
from playwright.sync_api import sync_playwright

FIND = """() => { const W = document.documentElement.clientWidth; const bad = [];
  document.querySelectorAll('body *').forEach(e => { const r = e.getBoundingClientRect();
    if (r.width > 0 && r.right > W + 1 && !e.closest('.scroll, .shelfgrid, .shelfwrap, .shelfhome, .scrollrow, .chips.scroll, nav.bottom, .toast') && getComputedStyle(e).position !== 'fixed') bad.push((e.className.toString() || e.tagName).slice(0, 30) + '@' + Math.round(r.right)); });
  const last = document.querySelector('nav.bottom a:last-child'); const nav = last ? Math.round(last.getBoundingClientRect().right) : 0;
  return { page: document.documentElement.scrollWidth, W, bad: bad.slice(0, 4), navRight: nav }; }"""


def main():
    fails = []
    def check(c, msg):
        print(('PASS ' if c else 'FAIL ') + msg)
        if not c: fails.append(msg)
    httpd = m.serve(); fake = m.FakeGoogle(); base = f'http://localhost:{m.PORT}/'
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for w in (360, 375, 400):
            ctx = b.new_context(viewport={'width': w, 'height': 812}, is_mobile=True, has_touch=True)
            ctx.route('https://accounts.google.com/gsi/client', lambda r, q: r.fulfill(content_type='text/javascript', body=m.FAKE_GIS))
            ctx.route('https://www.googleapis.com/**', fake.handle); ctx.route('https://sheets.googleapis.com/**', fake.handle)
            page = ctx.new_page(); page.on('dialog', lambda d: d.dismiss())
            page.goto(base + '#/settings'); page.wait_for_selector('text=Settings'); page.evaluate(SEED, 40)
            mid = page.evaluate("(async () => (await (await import('./js/store.js')).list('models'))[4].model_id)()")
            for name, url in [('Garage', '#/'), ('Dashboard', '#/dash'), ('Car page', f'#/item/{mid}'), ('Photo run', '#/run'), ('Settings', '#/settings'), ('Do I have it?', '#/have'), ('Name', '#/name'), ('Import', '#/import')]:
                page.goto(base + url); page.wait_for_timeout(700)
                r = page.evaluate(FIND)
                check(r['page'] <= r['W'] + 1 and not r['bad'] and r['navRight'] <= r['W'] + 1, f'{w}px {name}: fits (page {r["page"]}/{r["W"]}, nav right {r["navRight"]}, over: {r["bad"]})')
            page.goto(base + '#/'); page.wait_for_selector('.viewbar'); page.locator('.viewbar .seg', has_text='List').click(); page.wait_for_timeout(500)
            r = page.evaluate(FIND); check(r['page'] <= r['W'] + 1 and not r['bad'], f'{w}px Garage as a list: fits ({r})')
            ctx.close()
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED')
    sys.exit(1 if fails else 0)


main()
