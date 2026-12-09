"""Developer test for s1-0.104.0: Restore for removed photos (car page), brands (Brands screen) and wishlist items.
Fake Google; NOT a phone test.

Run:  python3 tests/e2e_restore_more.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e_mock as m
from perf_1500 import SEED
from playwright.sync_api import sync_playwright


def main():
    fails = []
    def check(c, msg):
        print(('PASS ' if c else 'FAIL ') + msg)
        if not c: fails.append(msg)
    httpd = m.serve(); fake = m.FakeGoogle(); base = f'http://localhost:{m.PORT}/'
    dialogs = []
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 400, 'height': 860}, is_mobile=True, has_touch=True)
        ctx.route('https://accounts.google.com/gsi/client', lambda r, q: r.fulfill(content_type='text/javascript', body=m.FAKE_GIS))
        ctx.route('https://www.googleapis.com/**', fake.handle); ctx.route('https://sheets.googleapis.com/**', fake.handle)
        page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('dialog', lambda dl: (dialogs.append(dl.message), dl.accept()))
        page.goto(base + '#/'); page.wait_for_selector('text=My Garage')
        page.evaluate(SEED + '(12)')
        ev = lambda js: page.evaluate(js)

        # ---- photos: three photos on one car: one removed in the app (comes back), one retaken (does not), one never uploaded (does not)
        mid = ev("""(async () => { const st = await import('./js/store.js'); const ms = await st.list('models'); const m = ms.find(x => x.display_name);
          const mk = async (role, fid) => (await st.create('photos', { model_id: m.model_id, shot_role: role, photo_type: 'box', original_file_id: fid })).photo_id;
          const a = await mk('box_front', 'drive-a'), r = await mk('box_rear', 'drive-b'), n = await mk('detail', '');
          await st.archive('photos', a); await st.logChange('photos', a, 'deleted_at', '', 'removed', 'photo removed in app');
          await st.archive('photos', r); await st.logChange('photos', r, 'deleted_at', '', 'retaken as x', 'photo retaken in Photo run');
          await st.archive('photos', n); await st.logChange('photos', n, 'deleted_at', '', 'removed', 'photo removed in app');
          return m.model_id; })()""")
        page.goto(base + f'#/item/{mid}'); page.wait_for_selector('.removedphotos', state='attached', timeout=8000)
        check(page.locator('.removedphotos summary').inner_text().strip() == 'Removed photos (1)', 'only the photo removed in the app, and kept in Drive, is listed')
        page.locator('.removedphotos summary').click()
        check('Box front' in page.locator('.removedphotos').inner_text(), 'it names the photo (Box front)')
        page.locator('.removedphotos button', has_text='Restore').click(); page.wait_for_timeout(600)
        back = ev("""(async () => { const st = await import('./js/store.js'); return (await st.list('photos')).filter(p => p.original_file_id === 'drive-a' && !p.deleted_at).length; })()""")
        check(back == 1, 'Restore brings the photo back')
        check(page.locator('.removedphotos').count() == 0, 'the Removed photos list is gone when nothing is left to restore')
        logged = ev("""(async () => { const st = await import('./js/store.js'); return (await st.list('change_log')).some(c => c.entity === 'photos' && c.reason === 'photo restored'); })()""")
        check(logged, 'the restore is written to the change log')

        # ---- brands: one unused brand removed (comes back), one merged away (does not)
        ev("""(async () => { const st = await import('./js/store.js');
          const a = await st.create('brands', { name: 'Zed Test Brand', record_status: 'confirmed' });
          await st.archive('brands', a.brand_id); await st.logChange('brands', a.brand_id, 'deleted_at', '', 'archived', 'unused brand removed');
          const b = await st.create('brands', { name: 'Merged Away Brand', record_status: 'confirmed' });
          await st.archive('brands', b.brand_id); await st.logChange('brands', b.brand_id, 'merged_into', '', 'x', 'merged into x'); })()""")
        page.goto(base + '#/brands'); page.wait_for_selector('.removedbrands', state='attached', timeout=8000)
        check(page.locator('.removedbrands summary').inner_text().strip() == 'Removed brands (1)', 'only the unused brand removed is listed, not the merged one')
        page.locator('.removedbrands summary').click()
        check('Zed Test Brand' in page.locator('.removedbrands').inner_text() and 'Merged Away' not in page.locator('.removedbrands').inner_text(), 'it names the brand')
        page.locator('.removedbrands button', has_text='Restore').click(); page.wait_for_timeout(600)
        check('Zed Test Brand' in page.inner_text('body') and page.locator('.removedbrands').count() == 0, 'the brand is back in the Brands list')

        # ---- wishlist: remove then restore
        page.goto(base + '#/wish'); page.wait_for_selector('text=Wishlist')
        ev("""(async () => { const st = await import('./js/store.js'); await st.create('wishlist', { object_name: 'Test Wish Car', status: 'wanted', priority: 'high' }); })()""")
        page.reload(); page.wait_for_selector('text=Test Wish Car')
        page.locator('.wish', has_text='Test Wish Car').locator('button', has_text='Not any more').click(); page.wait_for_timeout(300)
        page.locator('summary', has_text='Got / dropped').click()
        page.locator('.wish', has_text='Test Wish Car').locator('button', has_text='Remove').click(); page.wait_for_timeout(500)
        check(any('restore it from Removed' in d for d in dialogs), 'the remove question says where to restore from')
        check(page.locator('.wish', has_text='Test Wish Car').count() == 0, 'the item leaves the list')
        check(page.locator('.removedwish summary').inner_text().strip() == 'Removed · 1', 'it appears under Removed · 1')
        page.locator('.removedwish summary').click()
        page.locator('.removedwish button', has_text='Restore').click(); page.wait_for_timeout(500)
        check(page.locator('.wish', has_text='Test Wish Car').count() == 1 and page.locator('.removedwish').count() == 0, 'Restore puts it back on the wishlist')
        check(not errors, f'no page errors ({errors[:1]})')
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED')
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
