"""Developer test for s1-0.102.0: the Photo run "you may already own this" question fades in once, only with motion on. NOT a phone test.
Headless Chrome at phone size against the FAKE Google from e2e_mock.py. Needs: pip install python-barcode.

Run:  python3 tests/e2e_motion_run.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e_mock as m
from e2e_p1 import box_rear_with_barcode, EAN
from playwright.sync_api import sync_playwright

SHOTS = '/tmp/smg-mrun'


def main():
    fails = []
    def check(cond, msg):
        print(('PASS ' if cond else 'FAIL ') + msg)
        if not cond: fails.append(msg)

    httpd = m.serve()
    fake = m.FakeGoogle()
    tmp = '/tmp/smg-mrun-img'; os.makedirs(tmp, exist_ok=True); os.makedirs(SHOTS, exist_ok=True)
    for k, c, s in [('a', (150, 90, 40), 3), ('b', (40, 90, 150), 5), ('c', (90, 150, 40), 7)]:
        open(f'{tmp}/{k}.jpg', 'wb').write(m.make_jpeg(c, s))
    box_rear_with_barcode(f'{tmp}/rear_bc.jpg')
    base = f'http://localhost:{m.PORT}/'

    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = browser.new_context(viewport={'width': 400, 'height': 860}, is_mobile=True, has_touch=True)
        page = ctx.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('dialog', lambda d: d.accept())
        ctx.route('https://accounts.google.com/gsi/client', lambda r, q: r.fulfill(content_type='text/javascript', body=m.FAKE_GIS))
        ctx.route('https://www.googleapis.com/**', fake.handle)
        ctx.route('https://sheets.googleapis.com/**', fake.handle)
        ev = lambda js: page.evaluate(js)
        listm = lambda: ev("(async () => (await (await import('./js/store.js')).list('models')))()")

        def shoot(label, path):
            with page.expect_file_chooser() as fc:
                page.get_by_role('button', name=f'{label}').click()
            fc.value.set_files(path)

        def wait_for(cond, ms=8000):
            for _ in range(ms // 100):
                if cond(): return True
                page.wait_for_timeout(100)
            return False

        # Entry point from Quick capture
        page.goto(base + '#/add'); page.wait_for_selector('text=Quick capture')
        page.get_by_text('Photo run: photos now, names later').click(); page.wait_for_selector('text=Photo run')
        check(page.is_visible('text=for this run to start'), 'run asks for brand and scale first')

        # Run settings
        page.select_option('select[aria-label=Brand]', label='Mini GT'); page.wait_for_timeout(250)

        page.get_by_role('button', name='1:64', exact=True).click(); page.wait_for_timeout(250)
        page.fill('input.boxin', '3'); page.wait_for_timeout(100)
        page.get_by_role('button', name='Car visible', exact=True).click(); page.wait_for_timeout(250)
        page.get_by_role('button', name='Done: start shooting').click(); page.wait_for_timeout(300)
        shoot('Box front', f'{tmp}/a.jpg'); page.wait_for_selector('button:has-text("Barcode close-up")')
        shoot('Barcode close-up', f'{tmp}/rear_bc.jpg')
        wait_for(lambda: page.is_visible('text=Car 2 of this run'))
        shoot('Box front', f'{tmp}/b.jpg'); page.wait_for_selector('button:has-text("Barcode close-up")')
        shoot('Barcode close-up', f'{tmp}/rear_bc.jpg')
        check(wait_for(lambda: page.is_visible('text=You may already own this')), 'same barcode pauses the run')
        n1 = page.locator('.banner.warn.fadein').count()
        check(n1 == 1, f'question fades in when it first appears ({n1})')
        page.evaluate("window.dispatchEvent(new HashChangeEvent('hashchange'))"); page.wait_for_timeout(400)
        n2 = page.locator('.banner.warn.fadein').count()
        check(page.is_visible('text=You may already own this') and n2 == 0, f'no second fade when the screen redraws ({n2})')
        page.get_by_role('button', name='Different model: save new').click()
        check(wait_for(lambda: page.is_visible('text=Car 3 of this run')), 'run goes on')
        check(not errors, f'no page errors ({errors[:1]})')
        browser.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED')
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
