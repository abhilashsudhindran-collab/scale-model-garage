"""Developer test for s1-0.106.0: "Find box edges" on the Crop screen. Made-up photos (a red card on a speckled rug; a plain grey
sheet), fake Google. Proves the button works end to end; it does NOT measure how well it finds real boxes.

Run:  python3 tests/e2e_edges.py
"""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e_mock as m
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

QUAD = [(200, 250), (720, 310), (690, 950), (160, 900)]  # tilted box in a 900 x 1200 photo


def photos():
    os.makedirs('/tmp/smg-edges', exist_ok=True)
    import random; random.seed(3)
    im = Image.new('RGB', (900, 1200), (214, 206, 190)); d = ImageDraw.Draw(im)
    for _ in range(9000):  # rug-like speckle, so the background is not a flat colour
        x, y = random.randrange(900), random.randrange(1200); v = random.randrange(150, 245)
        d.rectangle((x, y, x + random.randrange(2, 9), y + random.randrange(1, 4)), fill=(v, v - 8, v - 22))
    d.polygon(QUAD, fill=(190, 40, 40)); d.ellipse((330, 500, 560, 700), fill=(240, 240, 240)); d.rectangle((300, 780, 600, 800), fill=(250, 250, 250))
    im.save('/tmp/smg-edges/front.jpg', quality=92)
    Image.new('RGB', (900, 1200), (200, 200, 200)).save('/tmp/smg-edges/plain.jpg', quality=90)


def main():
    photos()
    fails = []
    def check(c, msg):
        print(('PASS ' if c else 'FAIL ') + msg)
        if not c: fails.append(msg)
    httpd = m.serve(); fake = m.FakeGoogle(); base = f'http://localhost:{m.PORT}/'
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 400, 'height': 860}, is_mobile=True, has_touch=True)
        ctx.route('https://accounts.google.com/gsi/client', lambda r, q: r.fulfill(content_type='text/javascript', body=m.FAKE_GIS))
        ctx.route('https://www.googleapis.com/**', fake.handle); ctx.route('https://sheets.googleapis.com/**', fake.handle)
        page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(base + '#/'); page.wait_for_selector('text=My Garage')
        page.goto(base + '#/run'); page.wait_for_selector('text=Photo run')
        page.select_option('select[aria-label=Brand]', label='Mini GT'); page.wait_for_timeout(200)
        page.get_by_role('button', name='1:64', exact=True).click(); page.wait_for_timeout(200)
        page.get_by_role('button', name='Car visible', exact=True).click(); page.wait_for_timeout(200)
        page.get_by_role('button', name='Done: start shooting').click(); page.wait_for_timeout(200)
        for role, f in [('Box front', 'front'), ('Barcode close-up', 'plain')]:
            with page.expect_file_chooser() as fc: page.get_by_role('button', name=role).click()
            fc.value.set_files(f'/tmp/smg-edges/{f}.jpg'); page.wait_for_timeout(900)
        page.wait_for_selector('text=Car 2 of this run', timeout=8000)
        pids = page.evaluate("(async () => { const ps = await (await import('./js/store.js')).list('photos'); return Object.fromEntries(ps.map(p => [p.shot_role, p.photo_id])); })()")

        # 1. A box on a plain background: the button puts the corners on it
        page.goto(base + f'#/crop/{pids["box_front"]}'); page.wait_for_selector('.cropstage img'); page.wait_for_timeout(800)
        btn = page.get_by_role('button', name='Find box edges')
        check(btn.count() == 1, 'the Crop screen has a Find box edges button')
        before = page.evaluate("[...document.querySelectorAll('.croph')].map(h => h.style.left + ',' + h.style.top)")
        btn.click(); page.wait_for_selector('.toast:has-text("Found the box")', timeout=25000); page.wait_for_timeout(300)
        check('Found the box' in page.locator('.toast').last.inner_text(), 'message says the box was found')
        pts = page.evaluate("[...document.querySelectorAll('.croph')].map(h => [parseFloat(h.style.left) / 100, parseFloat(h.style.top) / 100])")
        want = [(x / 900, y / 1200) for x, y in QUAD]
        diag = (900 ** 2 + 1200 ** 2) ** 0.5
        err = max(((((a[0] - w[0]) * 900) ** 2 + ((a[1] - w[1]) * 1200) ** 2) ** 0.5) / diag for a, w in zip(pts, want))
        check(err < 0.03, f'all four corners within 3% of the box ({err * 100:.1f}%)')
        check(pts != [[float(v) / 100 for v in s.replace('%', '').split(',')] for s in before], 'the corners moved from where they started')
        check(page.locator('.cropstage.bad').count() == 0, 'the outline is valid (not crossed)')

        # 2. Saving without touching a corner is logged as suggested
        page.get_by_role('button', name='Save straightened copy').click(); page.wait_for_url('**#/item/**', timeout=15000)
        log = page.evaluate("(async () => (await (await import('./js/store.js')).list('change_log')).filter(c => c.field === 'crop_corners').map(c => c.reason))()")
        check(log == ['straightened in app, corners suggested'], f'change log says the corners were suggested ({log})')
        saved = page.evaluate(f"(async () => (await (await import('./js/store.js')).list('photos')).find(p => p.photo_id === '{pids['box_front']}').crop_corners)()")
        check(len(json.loads(saved)) == 4, 'corners saved')

        # 3. A photo with no box: says so, leaves the corners alone, and they stay movable
        page.goto(base + f'#/crop/{pids["barcode_closeup"] if "barcode_closeup" in pids else list(pids.values())[1]}'); page.wait_for_selector('.cropstage img'); page.wait_for_timeout(800)
        before = page.evaluate("[...document.querySelectorAll('.croph')].map(h => h.style.left + ',' + h.style.top)")
        page.get_by_role('button', name='Find box edges').click(); page.wait_for_selector('.toast:has-text("Could not find the box edges")', timeout=25000); page.wait_for_timeout(300)
        check('Could not find the box edges' in page.locator('.toast').last.inner_text(), 'plain photo: says it could not find the box')
        after = page.evaluate("[...document.querySelectorAll('.croph')].map(h => h.style.left + ',' + h.style.top)")
        check(before == after, 'corners left where they were')
        check(page.get_by_role('button', name='Find box edges').is_enabled(), 'button usable again')
        check(not errors, f'no page errors {errors[:2]}')
        b.close()
    httpd.shutdown()
    print('\nFAILED' if fails else '\nALL PASS')
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
