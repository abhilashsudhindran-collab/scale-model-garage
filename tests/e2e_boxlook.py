"""Developer test for s1-0.62.0: storage boxes, style 3 "Colour + peek". On the Garage shelf, the Dashboard shelf and the
Dashboard storage-boxes card every box has a coloured lid with its number, cars inside as colour dots and "N cars" under
it; Box 1 and Box 5 share a colour, Box 1 and Box 2 don't; a box not named "Box N" shows its name; the box label gets the
same colour; Moments off -> no dot animation. Fake data; NOT a phone test.

Run:  python3 tests/e2e_boxlook.py
"""
import os, sys, re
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
        ev("""(async () => { const st = await import('./js/store.js'); const ms = await st.list('models');
          for (let i = 0; i < ms.length; i++) await st.update('models', ms[i].model_id, { colour_family: ['red', 'blue', 'white'][i % 3] });
          const inv = (await st.list('inventory')).filter(i => i.ownership_status === 'Owned');
          const where = ['Box 1', 'Box 1', 'Box 1', 'Box 2', 'Box 2', 'Box 5', 'Shelf A'];
          for (let i = 0; i < inv.length; i++) await st.update('inventory', inv[i].inventory_id, { storage_location: where[i % where.length] }); })()""")
        page.reload(); page.wait_for_selector('.shelfhome .boxtile:not(.newbox)')
        tile = lambda sel, k: page.locator(f'{sel}:is([aria-label^="{k},"],[aria-label^="{k}:"])').first
        lid = lambda t: t.locator('.boxlook .lid')
        bg = lambda t: lid(t).evaluate("e => getComputedStyle(e).backgroundColor")
        g1, g2, g5, ga = (tile('.shelfhome .boxtile', k) for k in ('Box 1', 'Box 2', 'Box 5', 'Shelf A'))
        check(lid(g1).locator('b').inner_text() == '1' and lid(g2).locator('b').inner_text() == '2', 'Garage: lid shows the box number')
        check(bg(g1) == bg(g5) and bg(g1) != bg(g2), f'Garage: Box 1 = Box 5 colour, Box 2 different ({bg(g1)}, {bg(g2)}, {bg(g5)})')
        check(re.search(r'\d+ cars?', g1.locator('.bxl').inner_text()) is not None, f'Garage: "N cars" under the box ({g1.locator(".bxl").inner_text()!r})')
        check(g1.locator('.tub .dot').count() >= 1, 'Garage: cars visible inside as dots')
        check(ga.locator('.bxname').inner_text() == 'Shelf A' and g1.locator('.bxname').count() == 0, 'a box not named "Box N" shows its name; Box 1 does not repeat it')
        check(page.locator('.shelfhome .boxtile.newbox .boxlook.plus').count() == 1, 'New box tile still there')
        garage1 = bg(g1)
        page.goto(base + '#/dash'); m.open_dash(page); page.wait_for_selector('.shelfbox'); page.wait_for_timeout(1200)
        d1, d2 = tile('.shelfbox', 'Box 1'), tile('.shelfbox', 'Box 2')
        check(d1.count() == 1 and bg(d1) != bg(d2) and lid(d1).locator('b').inner_text() == '1', 'Dashboard shelf: same coloured, numbered lids')
        check(d1.locator('.tub .dot').count() >= 1 and 'car' in d1.locator('.lab').inner_text(), 'Dashboard shelf: dots inside and car count')
        c1 = tile('.card .shelf .boxtile', 'Box 1')
        check(c1.count() == 1 and bg(c1) == garage1, 'Dashboard storage card: same colour as the Garage')
        ev("localStorage.setItem('smg.motion', 'off')"); page.goto(base + '#/'); page.reload(); page.wait_for_selector('.shelfhome .boxtile:not(.newbox)')
        check(page.locator('.shelfhome .tub .dot.pop').count() == 0, 'Moments off: the dots do not pop in')
        page.screenshot(path='/tmp/boxlook-garage.png')
        check(not errors, f'no page errors {errors}')
        b.close()
    httpd.shutdown()
    print('ALL PASS' if not fails else f'{len(fails)} FAILED'); sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
