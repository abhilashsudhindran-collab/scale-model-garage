"""Developer test for s1-0.109.0: restore with more than one device, starter brands, and a restore during a sync.
NOT a phone test. Fake Google from e2e_mock.py.   Run:  python3 tests/e2e_restore_devices.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e_mock as m
from playwright.sync_api import sync_playwright

CID = 'test-client.apps.googleusercontent.com'
HELP = """async () => { const st = await import('./js/store.js'), db = await import('./js/idb.js'), sy = await import('./js/sync.js'), bk = await import('./js/backup.js'), se = await import('./js/setup.js');
  const real = window.fetch.bind(window);
  window.T = { st, db, sy, bk, se, real,
    async car(n, extra = {}) { const br = await st.list('brands'), sc = await st.list('scales');
      const md = await st.create('models', { brand_id: br[0]?.brand_id || '', scale_id: sc[0]?.scale_id || '', display_name: n, namespace_status: 'confirmed', ...extra });
      const inv = await st.create('inventory', { model_id: md.model_id, ownership_status: 'Owned', storage_location: 'Box 1' });
      const id = await st.create('product_identifiers', { model_id: md.model_id, identifier_type: 'barcode', value_raw: '1', value_cmp: '1' }); return [md.model_id, inv.inventory_id, id.identifier_id]; },
    sync: () => sy.syncNow({ interactive: true }),
    backup: async () => bk.backupNow(await se.getConfig()),
    async restore() { const b = (await bk.listBackups()).filter(x => x.kind === 'manual').at(-1); const p = await st.pendingSummary();
      if (sy.restoreNow) return sy.restoreNow(b); await bk.restoreBackup(await se.getConfig(), b, { pending: p }); await se.seedLocal(); },
    names: async () => (await st.list('models')).map(x => x.display_name).sort(),
    rec: (e, i) => st.getRecord(e, i),
  }; }"""


def main():
    fails = []
    def check(c, msg):
        print(('PASS ' if c else 'FAIL ') + msg)
        if not c: fails.append(msg)
    httpd = m.serve(); base = f'http://localhost:{m.PORT}/'
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        errors = []
        def device(fake, sync=True):
            ctx = b.new_context(viewport={'width': 400, 'height': 860})
            ctx.route('https://accounts.google.com/gsi/client', lambda r, q: r.fulfill(content_type='text/javascript', body=m.FAKE_GIS))
            ctx.route('https://www.googleapis.com/**', fake.handle); ctx.route('https://sheets.googleapis.com/**', fake.handle)
            pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e))); pg.goto(base + '#/'); pg.wait_for_selector('text=My Garage')
            pg.evaluate(f"localStorage.setItem('smg.clientId', '{CID}')"); pg.evaluate(HELP)
            if sync: pg.evaluate('T.sync()')
            return pg
        def mains(fake): return [k for k, f in fake.files.items() if f['appProperties'].get('smgRole') == 'workbook' and not f['trashed']]
        def rows(fake, tab, sid=None):
            r = fake.sheets[sid or mains(fake)[0]].get(tab, []); return [dict(zip(r[0], x)) for x in r[1:]] if r else []
        def row(fake, tab, i, sid=None): return next((r for r in rows(fake, tab, sid) if list(r.values())[0] == i), None)
        def orphans(fake):
            ids = {r['model_id'] for r in rows(fake, 'MODELS')}; brands = {r['brand_id'] for r in rows(fake, 'BRANDS')}
            return [r for t in ('INVENTORY', 'PRODUCT_IDENTIFIERS') for r in rows(fake, t) if r['model_id'] not in ids] + [r for r in rows(fake, 'MODELS') if r['brand_id'] and r['brand_id'] not in brands]
        def story():  # A backed up; then B on both devices
            fake = m.FakeGoogle(); lap = device(fake); a = lap.evaluate("T.car('Car A')"); lap.evaluate('T.sync()'); lap.evaluate('T.backup()')
            bb = lap.evaluate("T.car('Car B')"); lap.evaluate('T.sync()'); ph = device(fake); return fake, lap, ph, a, bb

        # 1. Nothing waiting on the phone: it moves to the restored sheet
        fake, lap, ph, a, bb = story(); old = mains(fake)[0]
        lap.evaluate('T.restore()'); lap.evaluate('T.sync()'); new = mains(fake)
        check(len(new) == 1 and new[0] != old, 'one main sheet after the restore')
        ph.reload(); ph.wait_for_selector('text=My Garage'); ph.evaluate(HELP)
        ph.click('#status'); ph.wait_for_selector('text=restored from a backup', timeout=15000)
        check(True, 'the phone says the collection was restored')
        ph.wait_for_timeout(1500)
        check(ph.evaluate('T.names()') == ['Car A'], f"phone shows the restored collection ({ph.evaluate('T.names()')})")
        n = len(rows(fake, 'MODELS', old)); c = ph.evaluate("T.car('Car NEW')"); ph.evaluate('T.sync()'); lap.evaluate('T.sync()')
        check(row(fake, 'MODELS', c[0]) and len(rows(fake, 'MODELS', old)) == n and lap.evaluate('T.names()') == ['Car A', 'Car NEW'], 'a new car on the phone reaches the restored sheet and the other device, not the old sheet')
        check(not orphans(fake), 'no loose rows')

        # 2. Unsent changes on the phone are carried over
        fake, lap, ph, a, bb = story()
        gone = lap.evaluate("T.car('Car GONE')"); lap.evaluate('T.sync()'); ph.evaluate('T.sync()')
        cc = ph.evaluate("T.car('Car C')")
        ph.evaluate("([a, b, g]) => Promise.all([T.st.update('models', a, { car_note: 'my note' }), T.st.create('inventory', { model_id: b, ownership_status: 'Owned', storage_location: 'Box 9' }), T.st.archive('models', g)])", [a[0], bb[0], gone[0]])
        lap.evaluate('T.restore()'); lap.evaluate('T.sync()'); lap.evaluate("(a) => T.st.update('models', a, { colour_name: 'Red' })", a[0]); lap.evaluate('T.sync()')
        s = ph.evaluate('T.sync()'); lap.evaluate('T.sync()'); ra = row(fake, 'MODELS', a[0])
        check(row(fake, 'MODELS', cc[0]) and row(fake, 'INVENTORY', cc[1]) and row(fake, 'PRODUCT_IDENTIFIERS', cc[2]), 'a car added but not synced arrives whole')
        check(ra['car_note'] == 'my note' and ra['colour_name'] == 'Red', f"an unsent edit joins what the other device changed after the restore ({ra['car_note']}, {ra['colour_name']})")
        inv = [r for r in rows(fake, 'INVENTORY') if r['model_id'] == bb[0]]
        check(row(fake, 'MODELS', bb[0]) and len(inv) == 2 and row(fake, 'PRODUCT_IDENTIFIERS', bb[2]), f'a new copy of a car the backup lacks brings that whole car ({len(inv)} copies)')
        check(row(fake, 'MODELS', gone[0]) is None and not orphans(fake) and s['conflicts'] == 0, 'a car removed on the phone and not in the backup stays out; no loose rows')
        check(lap.evaluate('T.names()') == ph.evaluate('T.names()') == ['Car A', 'Car B', 'Car C'], f"both devices show the same cars ({ph.evaluate('T.names()')})")
        check(all(len({list(r.values())[0] for r in rows(fake, t)}) == len(rows(fake, t)) for t in ('MODELS', 'INVENTORY', 'BRANDS', 'PRODUCT_IDENTIFIERS')), 'no row written twice')

        # 3. An older app version kept syncing to the replaced sheet after the restore: that work is moved too
        fake, lap, ph, a, bb = story(); old = mains(fake)[0]; lap.evaluate('T.restore()'); lap.evaluate('T.sync()')
        ph.wait_for_timeout(50)
        late = ph.evaluate("""async (a) => { const c = await T.car('Car LATE'); await T.st.update('models', a, { car_note: 'late note' });
          for (const r of await T.db.records.dirty()) { r.dirty = 0; r.sync = { base: { ...r.data } }; await T.db.records.put(r); } return c; }""", a[0])
        ph.evaluate('T.sync()')
        check(row(fake, 'MODELS', late[0]) and row(fake, 'INVENTORY', late[1]) and row(fake, 'MODELS', a[0])['car_note'] == 'late note', 'work saved to the old sheet after the restore is moved to the restored one')
        check(row(fake, 'MODELS', bb[0]) is None, 'cars the restore took away do not come back')

        # 4. The old sheet was put in the bin, or deleted for good, before the phone synced
        for how in ('trashed', 'deleted'):
            fake, lap, ph, a, bb = story(); old = mains(fake)[0]; lap.evaluate('T.restore()'); lap.evaluate('T.sync()')
            if how == 'trashed': fake.files[old]['trashed'] = True
            else: fake.files.pop(old)
            ph.evaluate('T.sync()')
            check(ph.evaluate('T.names()') == ['Car A'] and len(mains(fake)) == 1, f'old sheet {how}: the phone still finds the restored one')

        # 5. Two restores in a row while the phone was away
        fake, lap, ph, a, bb = story(); lap.evaluate('T.restore()'); lap.evaluate('T.sync()'); lap.evaluate('T.restore()'); lap.evaluate('T.sync()'); ph.evaluate('T.sync()')
        check(ph.evaluate('T.se.getConfig()')['workbookId'] == mains(fake)[0], 'two restores in a row: the phone lands on the newest')
        # a stale device never backs up or restores from the replaced sheet
        fake, lap, ph, a, bb = story(); lap.evaluate('T.restore()'); lap.evaluate('T.sync()'); k = len(fake.files)
        msg = ph.evaluate("T.backup().then(() => 'made', e => e.message)")
        check('Sync' in msg and len(fake.files) == k, f'"Back up now" on a device still on the old sheet asks to sync first ({msg})')

        # 6. Restore while a sync is running: waits, then restores; no ghost cars
        fake, lap, ph, a, bb = story(); ph.evaluate("T.car('Car NEWER')"); ph.evaluate('T.sync()')
        lap.evaluate("""async () => { let hit; const st = new Promise(r => { hit = r; }); let first = true;
          window.fetch = async (u, o) => { const r = await T.real(u, o); if (first && String(u).includes('batchGet') && String(u).includes('MODELS')) { first = false; hit(); await new Promise(r => setTimeout(r, 2000)); } return r; };
          const p = T.sync(); await st; await T.restore(); await p; window.fetch = T.real; await T.sync(); }""")
        check(lap.evaluate('T.names()') == [r['display_name'] for r in rows(fake, 'MODELS')] == ['Car A'], f"restore during a sync: app and sheet agree ({lap.evaluate('T.names()')})")
        # something typed while the restore runs is kept
        fake, lap, ph, a, bb = story()
        d = lap.evaluate("""async () => { let hit; const st = new Promise(r => { hit = r; }); window.fetch = async (u, o) => { if (String(u).includes('/copy')) { hit(); await new Promise(r => setTimeout(r, 400)); } return T.real(u, o); };
          const p = T.restore(); await st; const c = await T.car('Car DURING'); await p; window.fetch = T.real; await T.sync(); return c; }""")
        check(row(fake, 'MODELS', d[0]) and lap.evaluate('T.names()') == ['Car A', 'Car DURING'], 'a car added while the restore runs is kept')

        # 7. Marking the old sheet fails: the collection stays on the current sheet
        fake, lap, ph, a, bb = story(); old = mains(fake)[0]
        msg = lap.evaluate("""async (old) => { window.fetch = async (u, o) => { if (o?.method === 'PATCH' && String(u).includes(old)) throw new TypeError('network dropped'); return T.real(u, o); }; const r = await T.restore().then(() => 'done', e => e.message); window.fetch = T.real; await T.sync(); return r; }""", old)
        check(mains(fake) == [old] and lap.evaluate('T.names()') == ['Car A', 'Car B'], f'restore cut off: nothing changed, still one main sheet ({msg})')

        # 8. Starter brands: renamed and removed ones survive a new device and a restore
        fake = m.FakeGoogle(); ph = device(fake)
        x, y, z = ph.evaluate("async () => { const b = await T.st.list('brands'); await T.st.update('brands', b[0].brand_id, { name: 'RENAMED' }); await T.st.archive('brands', b[1].brand_id); const s = (await T.st.list('scales'))[0]; await T.st.update('scales', s.scale_id, { label: '1:999' }); await T.sync(); return [b[0].brand_id, b[1].brand_id, s.scale_id]; }")
        good = lambda: row(fake, 'BRANDS', x)['name'] == 'RENAMED' and row(fake, 'BRANDS', y)['deleted_at'] and row(fake, 'SCALES', z)['label'] == '1:999'
        v = row(fake, 'BRANDS', x)['version']; nd = device(fake)
        check(good() and row(fake, 'BRANDS', x)['version'] == v, 'a new device leaves renamed and removed starter brands and scales alone')
        check(nd.evaluate("(i) => T.rec('brands', i)", x)['data']['name'] == 'RENAMED' and nd.evaluate("(i) => T.rec('brands', i)", y)['data']['deleted_at'], '  and shows them as you left them')
        nd = device(fake, sync=False); nd.evaluate("(x) => T.st.update('brands', x, { code_example: 'ABC' })", x); s = nd.evaluate('T.sync()')
        check(good() and row(fake, 'BRANDS', x)['code_example'] == 'ABC' and s['conflicts'] == 0, 'a starter brand edited on a new device before its first sync: both changes kept')
        ph.evaluate('T.sync()'); ph.evaluate('T.backup()'); ph.evaluate('T.restore()'); ph.evaluate('T.sync()')
        check(good(), 'a restore keeps the renamed and removed starter brands held in the backup')

        check(not errors, f'no page errors ({errors[:2]})')
        b.close()
    httpd.shutdown()
    print(f"\n{'ALL PASSED' if not fails else str(len(fails)) + ' FAILED'}"); sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
