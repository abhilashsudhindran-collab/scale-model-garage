"""Developer test for s1-0.31.0: Settings → Check sync (read-only comparison of the phone with the Sheet and Drive).
Story: import 2 cars with photos → sync → check = all good → damage the fake Google (duplicate row, missing row,
binned photo, changed photo) → check reports each → nothing written by the check. Fake Google; NOT a phone test.

Run:  python3 tests/e2e_audit.py
"""
import os, sys, time, copy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e_mock as m
from playwright.sync_api import sync_playwright

CID = 'test-client.apps.googleusercontent.com'


def main():
    fails = []
    def check(c, msg):
        print(('PASS ' if c else 'FAIL ') + msg)
        if not c: fails.append(msg)
    d = '/tmp/smg-audit'; os.makedirs(d, exist_ok=True); t0 = time.time() - 3600
    for k in range(4):
        open(f'{d}/p{k}.jpg', 'wb').write(m.make_jpeg((60 + 40 * k, 120, 180), 4 + k)); os.utime(f'{d}/p{k}.jpg', (t0 + k * 10, t0 + k * 10))
    httpd = m.serve(); fake = m.FakeGoogle(); base = f'http://localhost:{m.PORT}/'
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 400, 'height': 860})
        ctx.route('https://accounts.google.com/gsi/client', lambda r, q: r.fulfill(content_type='text/javascript', body=m.FAKE_GIS))
        ctx.route('https://www.googleapis.com/**', fake.handle); ctx.route('https://sheets.googleapis.com/**', fake.handle)
        page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e))); page.on('dialog', lambda dl: dl.accept())
        page.goto(base + '#/'); page.wait_for_selector('text=My Garage'); page.evaluate(f"localStorage.setItem('smg.clientId', '{CID}')")
        def sync():
            page.goto(base + '#/'); page.wait_for_selector('#status'); page.click('#status')
            for _ in range(200):
                if page.inner_text('#status') == 'All synced': return True
                page.wait_for_timeout(200)
            return False
        # 2 cars with photos via the gallery import
        page.locator('.shelfhome .boxtile.newbox').click(); page.wait_for_selector('.boxcard')
        page.locator('.boxcard button', has_text='📥 Import photos into Box').click(); page.wait_for_selector('text=📥 Import from gallery')
        page.select_option('select[aria-label="Brand for imported cars"]', label='Mini GT'); page.wait_for_timeout(300)
        page.locator('.chip', has_text='1:64').first.click(); page.wait_for_timeout(300)
        with page.expect_file_chooser() as fc: page.get_by_role('button', name='Pick photos from the gallery').click()
        fc.value.set_files([f'{d}/p{k}.jpg' for k in range(4)]); page.wait_for_selector('.importgrid')
        page.get_by_role('button', name='Import 2 cars').click(); page.wait_for_url('**/#/name', timeout=60000)
        page.goto(base + '#/settings'); page.wait_for_selector('#auditCard')
        check(not page.locator('#auditCard button').is_disabled() and 'quick sign-in' in page.inner_text('#auditCard'), 's1-0.71.1: signed out, the check is still available (it renews the sign-in)')
        check(sync(), 'sync finished (All synced)')
        page.goto(base + '#/settings'); page.wait_for_selector('#auditCard')
        page.get_by_role('button', name='Check that everything reached Google').click(); page.wait_for_selector('.auditres', timeout=30000)
        txt = page.inner_text('.auditres'); print('   ', txt.splitlines()[0])
        check('All good: 2 cars in the sheet once, 4 photo files intact' in txt, 'all good after a clean sync (2 cars, 4 photo files)')
        before = copy.deepcopy(fake.sheets)
        # damage: duplicate a MODELS row, drop an INVENTORY row, bin one photo, change another
        wb = [k for k, f in fake.files.items() if f['appProperties'].get('smgRole') == 'workbook'][0]
        sh = fake.sheets[wb]
        sh['MODELS'].append(list(sh['MODELS'][1]))
        del sh['INVENTORY'][1]
        ph = page.evaluate("(async () => (await (await import('./js/store.js')).list('photos')).map(p => p.original_file_id))()")
        fake.files[ph[0]]['trashed'] = True
        fake.files[ph[1]]['md5'] = 'not-the-same'
        damaged = copy.deepcopy(fake.sheets)
        page.get_by_role('button', name='Check again').click(); page.wait_for_timeout(300); page.wait_for_selector('#auditCard button:not([disabled])', timeout=30000)
        txt = page.inner_text('.auditres'); print('   ', ' | '.join(txt.splitlines()[:6]))
        check('4 problems found' in txt, 'problems counted (4)')
        check('car appears twice in the sheet' in txt, 'duplicate row reported')
        check('copy is on this phone but not in the sheet' in txt, 'missing row reported')
        check('photo file is in the Drive bin' in txt and 'photo file is different from what was uploaded' in txt, 'binned and changed photo files reported')
        check(fake.sheets == damaged, 'the check wrote nothing to the sheet')
        page.reload(); page.wait_for_selector('.auditres')
        check('4 problems found' in page.inner_text('.auditres'), 'last result kept after reopening Settings')
        check('not on this phone' not in txt, 'no false "not on this phone" rows (starter brands/scales counted)')
        # s1-0.71.1: sign-in expired → the check renews it and runs (B, 29 Nov)
        page.evaluate("(async () => (await import('./js/google.js')).signOut())()")
        page.goto(base + '#/settings'); page.wait_for_selector('#auditCard')
        page.get_by_role('button', name='Check again').click(); page.wait_for_timeout(500); page.wait_for_selector('#auditCard button:not([disabled])', timeout=30000)
        when = page.inner_text('.auditres').splitlines()[-1]
        check(page.evaluate("(async () => (await import('./js/google.js')).hasToken())()") and 'Checked' in when and 'Check stopped' not in page.inner_text('body'), f'expired sign-in renewed, check ran ({when})')
        # s1-0.73.0: a photo removed before it was uploaded is not counted as missing
        page.evaluate("""(async () => { const idb = await import('./js/idb.js'); const st = await import('./js/store.js');
          const m0 = (await st.list('models'))[0]; const p = await st.create('photos', { model_id: m0.model_id, shot_role: 'box_back', deleted_at: st.nowIso() });
          const r = await idb.records.get('photos', p.photo_id); await idb.records.put({ ...r, dirty: 0 }); })()""")
        # a PHOTOS row written twice, the second copy older (lower version) than the first
        ph_rows = sh['PHOTOS']; dup = list(ph_rows[1]); vcol = ph_rows[0].index('version'); dup[vcol] = '0'; ph_rows.append(dup)
        page.goto(base + '#/settings'); page.wait_for_selector('#auditCard')
        page.get_by_role('button', name='Check again').click(); page.wait_for_timeout(500); page.wait_for_selector('.tidybtn', timeout=30000)
        txt = page.inner_text('.auditres')
        check('photo record is on this phone but not in the sheet' not in txt and '5 problems found' in txt, f'removed-before-upload photo not counted; 2 duplicates + 3 others ({txt.splitlines()[0]})')
        check('Tidy duplicate rows (2)' in page.inner_text('#auditCard'), 'Tidy duplicate rows (2) offered')
        backups_before = sum(1 for f in fake.files.values() if f['appProperties'].get('smgRole') != 'workbook' and 'backup' in f['name'].lower())
        page.locator('.tidybtn').click(); page.wait_for_selector('text=Removed 2 extra rows', timeout=30000)
        page.wait_for_timeout(500); page.wait_for_selector('#auditCard button:not([disabled])', timeout=30000); page.wait_for_timeout(800)
        backups_after = sum(1 for f in fake.files.values() if f['appProperties'].get('smgRole') != 'workbook' and 'backup' in f['name'].lower())
        check(backups_after == backups_before + 1, f'backup made before tidying ({backups_before} → {backups_after})')
        ids = lambda tab: [r[0] for r in sh[tab][1:]]
        check(len(ids('MODELS')) == len(set(ids('MODELS'))) == 2 and len(ids('PHOTOS')) == len(set(ids('PHOTOS'))), 'no id twice in MODELS or PHOTOS any more')
        kept = [r for r in sh['PHOTOS'][1:] if r[0] == dup[0]][0]
        check(str(kept[vcol]) != '0', 'the newer copy (higher version) was kept')
        log = page.evaluate("(async () => (await (await import('./js/store.js')).list('change_log')).filter(c => c.field === 'duplicate_rows_removed').map(c => c.record_id).sort())()")
        check(log == ['MODELS', 'PHOTOS'], f'logged in the change log ({log})')
        txt = page.inner_text('.auditres')
        check('appears twice' not in txt and '3 problems found' in txt and page.locator('.tidybtn').count() == 0, f'checked again: duplicates gone, other problems still shown ({txt.splitlines()[0]})')
        # s1-0.73.0: one sync at a time across windows. Window 1 holds the sync lock; window 2's sync must wait for it.
        page2 = ctx.new_page(); page2.goto(base + '#/'); page2.wait_for_selector('#status')
        page2.evaluate("(async () => (await import('./js/google.js')).signIn())()"); page2.wait_for_timeout(300)
        check(page2.evaluate("(async () => (await import('./js/google.js')).hasToken())()"), 'window 2 signed in')
        page.evaluate("""(async () => { const st = await import('./js/store.js'); await st.create('models', { display_name: 'Lock test car' }); })()""")
        page.evaluate("navigator.locks.request('smg-sync', () => new Promise(r => { window.__release = r; })); 0")
        page.wait_for_timeout(200)
        reads = lambda: sum(1 for c in fake.calls if c.endswith('values:batchGet'))
        r0 = reads()
        page2.evaluate("(async () => { const s = await import('./js/sync.js'); window.__p = s.syncNow({}).then(() => 'ok', e => String(e)); })()")
        page2.wait_for_timeout(1200)
        check(reads() == r0, f'window 2 waits while window 1 holds the sync ({r0} → {reads()} sheet reads)')
        page.evaluate('window.__release()')
        res2 = page2.evaluate('window.__p')
        n = sum(1 for r in sh['MODELS'][1:] if 'Lock test car' in r)
        check(res2 == 'ok' and reads() > r0 and n == 1, f'then window 2 syncs: the new car is in the sheet once ({res2}, {n})')
        page2.close()
        check(not errors, f'no page errors {errors[:2]}')
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED')
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
