"""Developer test for s1-0.72.0 (B, 29 Nov): after a car saves in the Photo run, all its photos (front, barcode, extras)
show as tiles; tap one to Retake (new photo, old one hidden) or Remove; when the next car's Box front is taken the tiles
shrink to "Car N saved ✓ · N photos". NOT a phone test.

Run:  python3 tests/e2e_lastset.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e_mock as m
from playwright.sync_api import sync_playwright

T = '/tmp/smg-lastset'


def main():
    fails = []
    def check(c, msg):
        print(('PASS ' if c else 'FAIL ') + msg)
        if not c: fails.append(msg)
    os.makedirs(T, exist_ok=True)
    for i, col in enumerate([(150, 90, 40), (40, 90, 150), (90, 150, 40), (200, 200, 60), (60, 60, 60), (120, 30, 160), (30, 160, 160), (160, 60, 60)]):
        open(f'{T}/{i}.jpg', 'wb').write(m.make_jpeg(col, i + 2))
    import io, barcode
    from barcode.writer import ImageWriter
    from PIL import Image
    def bc_photo(path, digits12):
        buf = io.BytesIO(); barcode.get('ean13', digits12, writer=ImageWriter()).write(buf, {'module_width': 0.6, 'module_height': 20, 'quiet_zone': 8, 'font_size': 10})
        bc = Image.open(io.BytesIO(buf.getvalue())).convert('RGB'); img = Image.new('RGB', (1600, 1200), (235, 235, 232)); img.paste(bc, (400, 400)); img.save(path, 'JPEG', quality=92)
    bc_photo(f'{T}/wrongbc.jpg', '400638133393'); bc_photo(f'{T}/rightbc.jpg', '871125700050')
    httpd = m.serve(); base = f'http://localhost:{m.PORT}/'
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 400, 'height': 860})
        ctx.route('https://accounts.google.com/gsi/client', lambda r, q: r.fulfill(content_type='text/javascript', body=m.FAKE_GIS))
        page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e))); page.on('dialog', lambda d: d.accept())
        def idle():
            for _ in range(80):
                if page.locator('.sidesaving').count() == 0: return
                page.wait_for_timeout(250)
        page.goto(base + '#/'); page.wait_for_selector('text=My Garage'); page.evaluate("localStorage.setItem('smg.motion', 'off')")
        k = [0]
        def pick(btn):
            with page.expect_file_chooser() as fc: btn.click()
            fc.value.set_files(f'{T}/{k[0] % 8}.jpg'); k[0] += 1
        def shoot(role, f=None):
            if f:
                with page.expect_file_chooser() as fc: page.locator('button.runshot', has_text=role).click()
                fc.value.set_files(f)
            else: pick(page.locator('button.runshot', has_text=role))
            page.wait_for_selector(f'text={role} ✓', timeout=15000); page.wait_for_timeout(600)
        def saved_new():
            page.wait_for_timeout(1500)
            if page.is_visible('text=Different model: save new'): page.get_by_role('button', name='Different model: save new').click(); page.wait_for_timeout(1200)
        models = lambda: page.evaluate("""(async () => { const st = await import('./js/store.js'); const br = await st.list('brands'); const ps = await st.list('photos');
          return (await st.list('models')).filter(m => !m.deleted_at).sort((a, b) => a.created_at.localeCompare(b.created_at)).map(m => [br.find(b => b.brand_id === m.brand_id)?.name || '', ps.filter(p => p.model_id === m.model_id).map(p => p.shot_role).sort().join(',')]); })()""")

        page.locator('.shelfhome .boxtile.newbox').click(); page.wait_for_selector('.boxcard')
        page.locator('.boxcard .chip', has_text='Mixed brands').click(); page.wait_for_timeout(300)
        page.locator('.boxcard .chip', has_text='Only 1:43').click(); page.wait_for_timeout(300)
        page.get_by_role('button', name='Fill Box 1').click(); page.wait_for_selector('.banner.fill')
        if page.is_visible('text=Done: start shooting'):
            page.get_by_role('button', name='Car visible', exact=True).click(); page.get_by_role('button', name='Done: start shooting').click(); page.wait_for_timeout(200)
        live = lambda: page.evaluate("""(async () => { const st = await import('./js/store.js'); const m = (await st.list('models')).filter(x => !x.deleted_at)[0];
          return (await st.list('photos')).filter(p => p.model_id === m.model_id && !p.deleted_at).map(p => p.shot_role + ':' + p.photo_id); })()""")
        bcs = lambda: page.evaluate("""(async () => { const st = await import('./js/store.js'); return (await st.list('product_identifiers')).filter(i => i.identifier_type === 'barcode' && !i.deleted_at).map(i => i.value_raw); })()""")
        shoot('Box front'); shoot('Barcode close-up', f'{T}/wrongbc.jpg'); page.wait_for_selector('text=Which brand is this car?')
        page.select_option('select[aria-label="Brand for this car"]', label='Mini GT'); saved_new()
        check(bcs() == ['4006381333931'], f'the wrong box\'s barcode was read and saved ({bcs()})')
        # s1-0.72.0: the next button is on screen after each photo, and sits above the car just done
        vis = page.evaluate("(() => { const b = document.querySelector('.seqshot') || document.querySelector('button.runshot'); if (!b) return null; const r = b.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom), innerHeight]; })()")
        page.screenshot(path=f'{T}/after-save.png')
        check(vis and vis[0] >= 0 and vis[1] <= vis[2], f'next button on screen without scrolling ({vis})')
        # s1-0.80.0: the next button lives in the bar pinned above the bottom menu; the car just done comes before the extras
        order = page.evaluate("(() => { const b = document.querySelector('.runbar button.runshot'), lc = document.querySelector('.card.lastcar'), ex = document.querySelector('.card.extras'); return b && lc && ex ? ['button in bar', lc.compareDocumentPosition(ex) & 4 ? 'lastcar<extras' : 'extras<lastcar'] : null; })()")
        check(order == ['button in bar', 'lastcar<extras'], f'order: next button in the bottom bar, car just done, extra-photo buttons ({order})')
        strip = page.locator('.card.lastcar .shot')
        check(page.is_visible('text=Car 1 · saved ✓') and strip.count() == 2, f'saved car shown as tiles ({strip.count()})')
        # s1-0.96.0 (cv-03 R13): the saved car says what and where
        what = page.inner_text('.card.lastcar .lastwhat') if page.locator('.card.lastcar .lastwhat').count() else ''
        check(('Box' in what or 'no storage box' in what) and ' · ' in what, f'saved car shows brand/scale and box ({what!r})')
        pick(page.locator('.card.extras').get_by_role('button', name='Back', exact=True)); page.wait_for_selector('text=Back added to car 1', timeout=15000); idle(); page.wait_for_timeout(300)
        check(page.locator('.card.lastcar .shot').count() == 3 and 'Back ✓' in page.inner_text('.card.lastcar'), 'extra photo joins the tiles (3)')
        page.locator('.card.lastcar').scroll_into_view_if_needed(); page.screenshot(path=f'{T}/lastset.png')
        before = live()
        page.get_by_role('button', name='Retake or remove: back').click(); page.wait_for_selector('.shotsel')
        pick(page.locator('.shotsel').get_by_role('button', name='Retake')); page.wait_for_selector('text=Back retaken', timeout=15000); page.wait_for_timeout(600)
        after = live()
        old_back = [x for x in before if x.startswith('box_back')][0]; new_back = [x for x in after if x.startswith('box_back')]
        check(len(after) == 3 and old_back not in after and len(new_back) == 1, f'Retake: Back replaced, still 3 photos ({after})')
        page.get_by_role('button', name='Retake or remove: back').click(); page.wait_for_selector('.shotsel')
        page.locator('.shotsel').get_by_role('button', name='Remove').click(); page.wait_for_timeout(800)
        check(len(live()) == 2 and page.locator('.card.lastcar .shot').count() == 2, 'Remove: Back gone (2 photos)')
        # Retake the barcode photo: the wrong barcode goes, the right one is read from the new photo
        page.get_by_role('button', name='Retake or remove: barcode').click(); page.wait_for_selector('.shotsel')
        with page.expect_file_chooser() as fc: page.locator('.shotsel').get_by_role('button', name='Retake').click()
        fc.value.set_files(f'{T}/rightbc.jpg'); page.wait_for_selector('text=Barcode close-up retaken', timeout=15000); page.wait_for_timeout(600)
        check(bcs() == ['8711257000508'], f'retaken barcode photo: wrong barcode replaced by the new one ({bcs()})')
        shoot('Box front')
        check(page.locator('.card.lastcar').count() == 0 and 'Car 1 saved ✓ · 2 photos' in page.inner_text('.lastline'), 'next car started: strip shrinks to one line')
        check(not errors, f'no page errors {errors[:2]}')
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED')
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
