"""Developer test for s1-0.99.5 (cv-03 R9): errors are said in plain English with a way out. Fake Google; NOT a phone test.
A screen that cannot open, a blocked camera and a Google refusal.

Run:  python3 tests/e2e_plainerrors.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e_mock as m
from playwright.sync_api import sync_playwright

DENY_CAMERA = "navigator.mediaDevices.getUserMedia = () => Promise.reject(Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' }));"


def main():
    fails = []
    def check(c, msg):
        print(('PASS ' if c else 'FAIL ') + msg)
        if not c: fails.append(msg)
    httpd = m.serve(); fake = m.FakeGoogle(); base = f'http://localhost:{m.PORT}/'
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 375, 'height': 812}, is_mobile=True, has_touch=True)
        ctx.add_init_script(DENY_CAMERA)
        ctx.route('https://accounts.google.com/gsi/client', lambda r, q: r.fulfill(content_type='text/javascript', body=m.FAKE_GIS))
        ctx.route('https://www.googleapis.com/**', fake.handle); ctx.route('https://sheets.googleapis.com/**', fake.handle)
        page = ctx.new_page(); page.on('dialog', lambda d: d.dismiss()); page.on('console', lambda x: None)
        page.goto(base + '#/settings'); page.wait_for_selector('text=Settings')

        # 1. A screen that cannot open: say so, keep the user safe, offer Try again and Go to Garage
        page.goto(base + '#/dash'); page.wait_for_selector('text=Dashboard')
        page.evaluate("""() => { const orig = IDBObjectStore.prototype.get; window.__fail = true;
          IDBObjectStore.prototype.get = function () { if (window.__fail) throw new Error('boom: store unavailable'); return orig.apply(this, arguments); }; }""")
        page.evaluate("location.hash = '#/review'"); page.wait_for_selector('#screenFailed', timeout=5000)
        t = page.inner_text('#screenFailed')
        check("This screen couldn't open." in t and 'Your cars are safe' in t, f'failed screen says so in plain words ({t[:80]!r})')
        check('Something went wrong' not in t, 'no "Something went wrong" any more')
        check(page.locator('#screenFailed button', has_text='Try again').count() == 1 and page.locator('#screenFailed a', has_text='Go to Garage').count() == 1, 'offers Try again and Go to Garage')
        check('boom: store unavailable' in t and 'Detail:' in t, 'the technical detail is kept, small, under the buttons')
        page.evaluate('window.__fail = false')
        page.locator('#screenFailed button', has_text='Try again').click(); page.wait_for_timeout(600)
        check(page.locator('#screenFailed').count() == 0, 'Try again works once the fault is gone')

        # 2. Google errors are plain English
        r = page.evaluate("""async () => { const g = await import('./js/google.js');
          const w = (m, s, re) => { const e = new g.ApiError(m, s, re); return [e.message, e.detail]; };
          return [w('HTTP 403 POST v3/files — storageQuotaExceeded', 403, false), w('HTTP 500 GET v3/files — x', 500, true), w('Network error: Failed to fetch', 0, true)]; }""")
        check('Drive is full' in r[0][0] and 'HTTP 403' in r[0][1], f'Drive full: {r[0][0]!r}')
        check('busy right now' in r[1][0] and 'HTTP' not in r[1][0], f'server error: {r[1][0]!r}')
        check('No connection to Google' in r[2][0] and 'Failed to fetch' not in r[2][0], f'no network: {r[2][0]!r}')

        # 3. Camera blocked: plain words, with the photo alternative still there
        page.goto(base + '#/have'); page.wait_for_selector('.haveq')
        page.get_by_role('button', name='Scan barcode').click(); page.wait_for_timeout(800)
        t = page.inner_text('.view')
        check('The camera is blocked' in t and 'NotAllowedError' not in t and 'Camera problem' not in t, f'blocked camera says so plainly ({t[t.find("The camera"):][:90]!r})')
        check(page.get_by_role('button', name='Photo or screenshot').count() == 1, 'the photo alternative is still offered')
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED')
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
