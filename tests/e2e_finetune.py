"""Developer test for s1-0.77.0: Adjust look (per-photo sliders, saved with the photo, original untouched) and
Fine rotate (any angle; trimmed straightened copy; logged; Back to original). Fake data; NOT a phone test.

Run:  python3 tests/e2e_finetune.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e_mock as m
from perf_1500 import SEED
from playwright.sync_api import sync_playwright

PROBE = """(async (pid) => { const idb = await import('./js/idb.js'); const b = await idb.blobs.get(pid + ':cropped'); if (!b) return null;
  const bm = await createImageBitmap(b); const c = document.createElement('canvas'); c.width = bm.width; c.height = bm.height;
  const x = c.getContext('2d'); x.drawImage(bm, 0, 0); const px = (u, v) => Array.from(x.getImageData(Math.floor(u * (bm.width - 1)), Math.floor(v * (bm.height - 1)), 1, 1).data.slice(0, 3));
  return { w: bm.width, h: bm.height, c: [px(0.02, 0.02), px(0.98, 0.02), px(0.98, 0.98), px(0.02, 0.98)], left: px(0.25, 0.5), right: px(0.75, 0.5) }; })"""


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
        page.goto(base + '#/'); page.wait_for_selector('text=My Garage'); page.evaluate("localStorage.setItem('smg.motion', 'off')")
        page.evaluate(SEED + '(1)')
        # A photo with a horizontal stripe (like a box edge) tilted by 6°: grey with a dark band, light top
        mid, pid = page.evaluate("""(async () => { const st = await import('./js/store.js'); const idb = await import('./js/idb.js');
          const c = document.createElement('canvas'); c.width = 1200; c.height = 900; const x = c.getContext('2d');
          x.fillStyle = '#b0a080'; x.fillRect(0, 0, 1200, 900);
          x.save(); x.translate(600, 450); x.rotate(-6 * Math.PI / 180); x.fillStyle = '#2050c0'; x.fillRect(-500, -120, 1000, 240); x.restore();
          const bl = await new Promise(r => c.toBlob(r, 'image/jpeg', .92));
          const ph = (await st.list('photos')).find(p => p.shot_role === 'box_front');
          await idb.blobs.put(ph.photo_id + ':display', bl); await idb.blobs.put(ph.photo_id + ':original', bl);
          return [ph.model_id, ph.photo_id]; })()""")
        # --- Adjust look
        page.goto(base + f'#/item/{mid}'); page.wait_for_selector('.gallery')
        page.locator('.gallery .fig', has_text='Box front').click(); page.wait_for_selector('.lookbtn')
        check(page.locator('.finerotbtn').count() == 1 and page.is_visible('text=90° right ↻'), 'photo options: Adjust look, Fine rotate, 90° buttons')
        page.click('.lookbtn'); page.wait_for_selector('.lookrange'); page.wait_for_timeout(500)
        check(page.locator('.lookrange').count() == 4, 'four sliders: brightness, contrast, colour, warmth')
        page.locator('.look-b').fill('30'); page.locator('.look-s').fill('-40'); page.wait_for_timeout(200)
        f = page.evaluate("document.querySelector('.lookimg').style.filter")
        check('lookprev' in f, f'live preview while sliding ({f})')
        if os.environ.get('SHOTS'): page.screenshot(path='/tmp/look.png', full_page=True)
        page.dispatch_event('.lookcmp', 'pointerdown'); page.wait_for_timeout(100)
        check(page.evaluate("document.querySelector('.lookimg').style.filter") == 'none', 'hold to see the original')
        page.dispatch_event('.lookcmp', 'pointerup')
        page.click('text=Save look'); page.wait_for_selector('.gallery'); page.wait_for_timeout(600)
        look = page.evaluate(f"(async () => (await (await import('./js/store.js')).get('photos', '{pid}')).look)()")
        check('"b":30' in look and '"s":-40' in look, f'look saved with the photo ({look})')
        orig = page.evaluate(f"(async () => {{ const b = await (await import('./js/idb.js')).blobs.get('{pid}:original'); const bm = await createImageBitmap(b); return [bm.width, bm.height, b.size > 1000]; }})()")
        check(orig[:2] == [1200, 900], 'original photo untouched')
        page.wait_for_timeout(500)
        hf = page.evaluate("document.querySelector('.pdp-hero img').style.filter")
        check(hf.startswith('url('), f'car page shows the photo with its look ({hf})')
        logged = page.evaluate(f"(async () => (await (await import('./js/store.js')).list('change_log')).filter(c => c.record_id === '{pid}' && c.field === 'look').length)()")
        check(logged == 1, 'look change logged')
        page.locator('.gallery .fig', has_text='Box front').click() if not page.is_visible('.lookbtn') else None
        check('edited' in page.inner_text('.lookbtn'), 'Adjust look button says edited')
        page.click('.lookbtn'); page.wait_for_selector('.lookrange'); page.click('.lookreset'); page.click('text=Save look'); page.wait_for_selector('.gallery'); page.wait_for_timeout(400)
        look2 = page.evaluate(f"(async () => (await (await import('./js/store.js')).get('photos', '{pid}')).look)()")
        check(look2 == '', 'Reset + Save = back to normal (no look saved)')
        # --- Fine rotate
        page.goto(base + f'#/rotate/{pid}'); page.wait_for_selector('.rotrange'); page.wait_for_timeout(400)
        # drag on the photo: from the right middle, down a bit = clockwise
        box = page.locator('.rotstage').bounding_box(); cx, cy = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
        page.mouse.move(cx + 120, cy); page.mouse.down(); page.mouse.move(cx + 120, cy + 15, steps=5); page.mouse.up()
        d = float(page.inner_text('.rotdeg').replace('°', ''))
        check(5 < d < 9, f'dragging on the photo turns it ({d}°)')
        page.locator('.rotrange').fill('6'); page.wait_for_timeout(100)
        check(page.inner_text('.rotdeg') == '+6.0°', 'slider sets an exact angle')
        page.click('text=+0.1°'); page.click('text=−0.1°')
        check(page.inner_text('.rotdeg') == '+6.0°', '±0.1° steps')
        tr = page.evaluate("document.querySelector('.rotimg').style.transform")
        check('rotate(6deg)' in tr and 'scale(' in tr, f'preview turned and zoomed so no blank corners ({tr})')
        if os.environ.get('SHOTS'): page.screenshot(path='/tmp/rot.png', full_page=True)
        page.click('text=Save rotation'); page.wait_for_selector('.gallery'); page.wait_for_timeout(1500)
        r = page.evaluate(PROBE, pid)
        blue = lambda c: c and c[2] > 140 and c[0] < 90
        bg = lambda c: c and c[0] > 140 and c[2] < 150
        check(r and blue(r['left']) and blue(r['right']), f'band level after turning: blue at the same height left and right ({r and (r["left"], r["right"])})')
        check(r and all(not (x[0] < 30 and x[1] < 30 and x[2] < 30) and not (x[0] > 245 and x[1] > 245 and x[2] > 245) for x in r['c']), f'no blank corners ({r and r["c"]})')
        check(r and abs(r['w'] / r['h'] - 1200 / 900) < 0.03, f'same shape as before ({r and (r["w"], r["h"])})')
        log = page.evaluate(f"(async () => (await (await import('./js/store.js')).list('change_log')).filter(c => c.record_id === '{pid}' && /rotated \\+6°/.test(c.reason)).length)()")
        check(log == 1, 'rotation logged with its angle')
        page.locator('.gallery .fig', has_text='Box front').click() if not page.is_visible('text=Back to original') else None
        page.get_by_role('button', name='Back to original').click(); page.wait_for_timeout(600)
        check(page.evaluate(PROBE, pid) is None, 'Back to original undoes it')
        check(not errors, f'no page errors {errors[:2]}')
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAIL'); sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
