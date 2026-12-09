"""Developer test for s1-0.99.2: "Do I have it?" (recent cars and results) and the Garage quick search show the
cover photo B chose (the car's primary photo), not just the first box-front photo. Fake Google; NOT a phone test.

Run:  python3 tests/e2e_coverphoto.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e_mock as m
from perf_1500 import SEED
from playwright.sync_api import sync_playwright

PIXEL = """async (sel) => { const img = document.querySelector(sel); if (!img) return 'no image';
  for (let i = 0; i < 40 && !(img.complete && img.naturalWidth); i++) await new Promise(r => setTimeout(r, 100));
  if (!img.naturalWidth) return 'not loaded'; const c = document.createElement('canvas'); c.width = c.height = 20; const x = c.getContext('2d'); x.drawImage(img, 0, 0, 20, 20);
  const d = x.getImageData(10, 3, 1, 1).data; return [d[0], d[1], d[2]]; }"""


def main():
    fails = []
    def check(c, msg):
        print(('PASS ' if c else 'FAIL ') + msg)
        if not c: fails.append(msg)
    httpd = m.serve(); base = f'http://localhost:{m.PORT}/'
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 400, 'height': 860}, is_mobile=True, has_touch=True)
        ctx.route('https://accounts.google.com/gsi/client', lambda r, q: r.fulfill(content_type='text/javascript', body=m.FAKE_GIS))
        page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e))); page.on('dialog', lambda d: d.dismiss())
        page.goto(base + '#/settings'); page.wait_for_selector('text=Settings'); page.evaluate(SEED, 12)
        # the newest car: make its box-REAR photo the chosen cover, and that photo solid blue
        name = page.evaluate("""(async () => { const st = await import('./js/store.js'); const idb = await import('./js/idb.js');
          const ms = (await st.list('models')).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))); const mo = ms[0];
          const rear = (await st.list('photos')).find(p => p.model_id === mo.model_id && p.shot_role === 'box_rear');
          const c = document.createElement('canvas'); c.width = 120; c.height = 150; const x = c.getContext('2d'); x.fillStyle = '#0000ff'; x.fillRect(0, 0, 120, 150);
          await idb.blobs.put(rear.photo_id + ':thumb', await new Promise(r => c.toBlob(r, 'image/jpeg', 0.9)));
          await st.update('models', mo.model_id, { primary_photo_id: rear.photo_id }); return mo.display_name; })()""")
        print('   car:', name)
        page.goto(base + '#/have'); page.wait_for_selector('.haveres .haverow'); page.wait_for_timeout(500)
        px = page.evaluate(PIXEL, '.haveres .haverow img')
        check(isinstance(px, list) and px[2] > 200 and px[0] < 80, f'Do I have it? recent list shows the chosen cover (blue), pixel {px}')
        page.fill('.haveq', name.split(' #')[0] + ' #' + name.split('#')[1]); page.wait_for_timeout(700)
        px = page.evaluate(PIXEL, '.haveres .haverow img')
        check(isinstance(px, list) and px[2] > 200 and px[0] < 80, f'Do I have it? result shows the chosen cover, pixel {px}')
        page.goto(base + '#/'); page.wait_for_selector('input[type=search]'); page.fill('input[type=search]', name.split('#')[1]); page.wait_for_timeout(800)
        px = page.evaluate(PIXEL, '.quickcard img')
        check(isinstance(px, list) and px[2] > 200 and px[0] < 80, f'Garage quick search shows the chosen cover, pixel {px}')
        check(not errors, f'no page errors {errors}')
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED')
    sys.exit(1 if fails else 0)


main()
