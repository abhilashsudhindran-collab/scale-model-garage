"""Developer test for s1-0.72.1 (B, 29 Nov: "a slight delay after the barcode picture"): the barcode is read while the
photo copies are made; the photo that completes a car writes no throwaway draft, but when the run stops to ask (brand
per car) the draft is still written, so a reload keeps both photos and the barcode. NOT a phone test.

Run:  python3 tests/e2e_fastbc.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e_mock as m
from playwright.sync_api import sync_playwright

T = '/tmp/smg-fastbc'


def main():
    fails = []
    def check(c, msg):
        print(('PASS ' if c else 'FAIL ') + msg)
        if not c: fails.append(msg)
    os.makedirs(T, exist_ok=True)
    for i, col in enumerate([(150, 90, 40), (40, 90, 150)]):
        open(f'{T}/{i}.jpg', 'wb').write(m.make_jpeg(col, i + 2))
    import io, barcode
    from barcode.writer import ImageWriter
    from PIL import Image
    def bc_photo(path, digits12):
        buf = io.BytesIO(); barcode.get('ean13', digits12, writer=ImageWriter()).write(buf, {'module_width': 0.6, 'module_height': 20, 'quiet_zone': 8, 'font_size': 10})
        bc = Image.open(io.BytesIO(buf.getvalue())).convert('RGB'); img = Image.new('RGB', (1600, 1200), (235, 235, 232)); img.paste(bc, (400, 400)); img.save(path, 'JPEG', quality=92)
    bc_photo(f'{T}/bc1.jpg', '400638133393'); bc_photo(f'{T}/bc2.jpg', '871125700050')
    httpd = m.serve(); base = f'http://localhost:{m.PORT}/'
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 400, 'height': 860})
        ctx.route('https://accounts.google.com/gsi/client', lambda r, q: r.fulfill(content_type='text/javascript', body=m.FAKE_GIS))
        page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e))); page.on('dialog', lambda d: d.accept())
        page.goto(base + '#/'); page.wait_for_selector('text=My Garage'); page.evaluate("localStorage.setItem('smg.motion', 'off')")
        def shoot(role, f):
            with page.expect_file_chooser() as fc: page.locator('button.runshot', has_text=role).click()
            fc.value.set_files(f)
        draft = lambda: page.evaluate("""(async () => { const { meta, blobs } = await import('./js/idb.js'); const d = await meta.get('captureDraft', null);
          if (!d) return null; const ph = d.photos || {}; const have = [];
          for (const [r, x] of Object.entries(ph)) if (await blobs.get(`draft:${x.photoId}:original`)) have.push(r);
          return { roles: have.sort(), barcode: d.barcode?.raw || '' }; })()""")
        bcs = lambda: page.evaluate("""(async () => { const st = await import('./js/store.js'); return (await st.list('product_identifiers')).filter(i => i.identifier_type === 'barcode' && !i.deleted_at).map(i => i.value_raw).sort(); })()""")
        # watch draft writes of the barcode photo
        page.evaluate("""(async () => { const { blobs } = await import('./js/idb.js'); const put = blobs.put.bind(blobs); window.__draftPuts = [];
          blobs.put = (k, v) => { if (String(k).startsWith('draft:')) window.__draftPuts.push(k); return put(k, v); }; })()""")

        page.locator('.shelfhome .boxtile.newbox').click(); page.wait_for_selector('.boxcard')
        page.locator('.boxcard .chip', has_text='Mixed brands').click(); page.wait_for_timeout(300)
        page.locator('.boxcard .chip', has_text='Only 1:43').click(); page.wait_for_timeout(300)
        page.get_by_role('button', name='Fill Box 1').click(); page.wait_for_selector('.banner.fill')
        if page.is_visible('text=Done: start shooting'):
            page.get_by_role('button', name='Car visible', exact=True).click(); page.get_by_role('button', name='Done: start shooting').click(); page.wait_for_timeout(200)
        shoot('Box front', f'{T}/0.jpg'); page.wait_for_selector('text=Box front ✓', timeout=15000); page.wait_for_timeout(800)
        puts_front = page.evaluate('window.__draftPuts.length')
        check(puts_front == 3, f'front photo kept as a draft (3 copies, {puts_front})')
        # 1) Run stops for the brand: the draft is written after all, with both photos and the barcode
        shoot('Barcode close-up', f'{T}/bc1.jpg'); page.wait_for_selector('text=Which brand is this car?', timeout=15000); page.wait_for_timeout(1200)
        d = draft()
        check(d and d['roles'] == ['box_front', 'box_rear'] and d['barcode'] == '4006381333931', f'stopped for the brand: draft has both photos and the barcode ({d})')
        page.reload(); page.wait_for_timeout(2500)
        d2 = draft()
        check(d2 and d2['roles'] == ['box_front', 'box_rear'], f'after a reload the car in progress is still there ({d2})')
        page.goto(base + '#/run'); page.wait_for_timeout(2000)
        if page.is_visible('select[aria-label="Brand for this car"]'):
            page.select_option('select[aria-label="Brand for this car"]', label='Mini GT'); page.wait_for_timeout(2500)
            if page.is_visible('text=Different model: save new'): page.get_by_role('button', name='Different model: save new').click(); page.wait_for_timeout(1500)
        check(bcs() == ['4006381333931'], f'car 1 saved with its barcode after the reload ({bcs()})')
        # 2) Car 2 completes without a stop (brand kept): no draft copy of its barcode photo is written
        page.evaluate("""(async () => { const { blobs } = await import('./js/idb.js'); const put = blobs.put.bind(blobs); window.__draftPuts = [];
          blobs.put = (k, v) => { if (String(k).startsWith('draft:')) window.__draftPuts.push(k); return put(k, v); }; })()""")
        page.wait_for_selector('button.runshot', timeout=10000)
        shoot('Box front', f'{T}/1.jpg'); page.wait_for_selector('text=Box front ✓', timeout=15000); page.wait_for_timeout(800)
        n1 = page.evaluate('window.__draftPuts.length')
        if page.is_visible('select[aria-label="Brand for this car"]'): page.select_option('select[aria-label="Brand for this car"]', label='Mini GT')
        shoot('Barcode close-up', f'{T}/bc2.jpg')
        saw = False
        for _ in range(60):
            if page.locator('.savingcar').count(): saw = True
            if len(bcs()) == 2: break
            page.wait_for_timeout(150)
        page.wait_for_timeout(1000)
        if page.is_visible('text=Different model: save new'): page.get_by_role('button', name='Different model: save new').click(); page.wait_for_timeout(1500)
        n2 = page.evaluate('window.__draftPuts.length')
        check(bcs() == ['4006381333931', '8711257000508'], f'car 2 saved with its barcode ({bcs()})')
        check(n2 == n1, f'no throwaway draft for the barcode photo ({n1} → {n2} draft writes)')
        print('INFO saving line seen:', saw)
        check(draft() is None or not draft()['roles'], f'no draft left after the save ({draft()})')
        page.screenshot(path=f'{T}/after.png')
        check(not errors, f'no page errors ({errors[:2]})')
        b.close()
    httpd.shutdown()
    print('ALL PASS' if not fails else f'{len(fails)} FAIL'); sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
