"""Developer test for s1-0.108.0: photo changes made during an upload are kept, and smaller photo copies that failed to
upload are retried or rebuilt. NOT a phone test. Fake Google from e2e_mock.py.

Run:  python3 tests/e2e_photo_safety.py
"""
import io, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e_mock as m
from playwright.sync_api import sync_playwright

CID = 'test-client.apps.googleusercontent.com'
# In-page helpers: T.photo() adds a car with one real photo; T.slow()/T.drop() make uploads slow or fail.
HELP = """async () => { const st = await import('./js/store.js'), { blobs, records } = await import('./js/idb.js'), { newId } = await import('./js/ids.js'),
  { preparePhoto } = await import('./js/images.js'), sy = await import('./js/sync.js'); const real = window.fetch.bind(window); const V = ['original', 'display', 'thumb'];
  window.T = { st, blobs, records, V,
    jpg: (c, w = 1800, hh = 2400) => { const k = document.createElement('canvas'); k.width = w; k.height = hh; const x = k.getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, w, hh); return new Promise(r => k.toBlob(r, 'image/jpeg', 0.9)); },
    async photo(c = 'red') { const md = await st.create('models', { display_name: 'P' }); const id = newId('photos'); const p = await preparePhoto(await T.jpg(c));
      for (const v of V) await blobs.put(`${id}:${v}`, p[v]);
      await st.create('photos', { photo_id: id, model_id: md.model_id, shot_role: 'box_front', original_md5: p.md5 }); return id; },
    // the nth upload (1 = original, 2 = display, 3 = thumb, 4 = cropped) pauses; resolves when it has started
    slow(n) { let k = 0, hit; const started = new Promise(r => { hit = r; }); window.fetch = async (u, o) => { if (String(u).includes('/upload/') && ++k === n) { hit(); await new Promise(r => setTimeout(r, 700)); } return real(u, o); }; return started; },
    drop(ns) { let k = 0; window.fetch = async (u, o) => { if (String(u).includes('/upload/') && ns.includes(++k)) throw new TypeError('network dropped'); return real(u, o); }; },
    ok() { window.fetch = real; },
    sync: () => sy.syncNow({ interactive: true }),
    async get(id) { const r = await st.getRecord('photos', id); const d = r.data; return { role: d.shot_role, deleted: !!d.deleted_at, dirty: r.dirty, err: r.lastError || '', original: d.original_file_id, display: d.display_file_id, thumb: d.thumb_file_id, cropped: d.cropped_file_id, corners: d.crop_corners, conflict: !!r.conflict }; },
    async wipe(id) { for (const v of V) await blobs.remove(`${id}:${v}`); },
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
        def device(fake):
            ctx = b.new_context(viewport={'width': 400, 'height': 860})
            ctx.route('https://accounts.google.com/gsi/client', lambda r, q: r.fulfill(content_type='text/javascript', body=m.FAKE_GIS))
            ctx.route('https://www.googleapis.com/**', fake.handle); ctx.route('https://sheets.googleapis.com/**', fake.handle)
            pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append(str(e))); pg.goto(base + '#/'); pg.wait_for_selector('text=My Garage')
            pg.evaluate(f"localStorage.setItem('smg.clientId', '{CID}')"); pg.evaluate(HELP); pg.evaluate('T.sync()'); return pg
        def row(fake, pid):
            sid = [k for k, f in fake.files.items() if f['appProperties'].get('smgRole') == 'workbook'][0]
            rows = fake.sheets[sid]['PHOTOS']; hits = [r for r in rows[1:] if r[0] == pid]
            return dict(zip(rows[0], hits[0])) if len(hits) == 1 else {'rows': len(hits)}
        def files(fake, pid): return sorted(f['appProperties']['smgVariant'] for f in fake.files.values() if f['appProperties'].get('smgPhotoId') == pid)

        # 1. Change a photo while each of its files is uploading
        for n, name in [(1, 'original'), (2, 'display copy'), (3, 'preview')]:
            fake = m.FakeGoogle(); pg = device(fake)
            pid = pg.evaluate("""async (n) => { const id = await T.photo(); const s = T.slow(n), p = T.sync(); await s; await T.st.update('photos', id, { shot_role: 'box_rear' }); await p; T.ok(); await T.sync(); return id; }""", n)
            g = pg.evaluate('(id) => T.get(id)', pid)
            check(g['role'] == 'box_rear' and row(fake, pid).get('shot_role') == 'box_rear' and g['dirty'] == 0, f'relabelled while the {name} uploads: kept on phone and in the sheet')
            check(files(fake, pid) == ['display', 'original', 'thumb'], f'  each file is in Drive once ({files(fake, pid)})')
            fake = m.FakeGoogle(); pg = device(fake)
            pid, errs = pg.evaluate("""async (n) => { const id = await T.photo(); const s = T.slow(n), p = T.sync(); await s; await T.st.archive('photos', id); await T.wipe(id); const r = await p; T.ok(); const r2 = await T.sync(); return [id, [...r.errors, ...r2.errors]]; }""", n)
            g = pg.evaluate('(id) => T.get(id)', pid)
            check(g['deleted'] and row(fake, pid).get('deleted_at') and g['dirty'] == 0 and not errs, f'removed while the {name} uploads: stays removed, no error ({errs})')
        # brought back later: its smaller copies are rebuilt from the original in Drive
        pg.evaluate("""async (id) => { const d = (await T.st.getRecord('photos', id)).data; await T.st.update('photos', id, { deleted_at: '', display_file_id: '', thumb_file_id: '' }); await T.sync(); }""", pid)
        g = pg.evaluate('(id) => T.get(id)', pid)
        check(not g['deleted'] and g['display'] and g['thumb'], 'restored photo with no smaller copies: rebuilt from the original')

        # 2. Queued behind others and removed before its turn: never uploaded
        fake = m.FakeGoogle(); pg = device(fake)
        pid = pg.evaluate("""async () => { for (let i = 0; i < 3; i++) await T.photo('blue'); const id = await T.photo(); const s = T.slow(1), p = T.sync(); await s;
          const all = (await T.records.byEntity('photos')).map(r => r.id); await T.st.archive('photos', all.at(-1)); await T.wipe(all.at(-1)); await p; T.ok(); await T.sync(); return all.at(-1); }""")
        check(files(fake, pid) == [] and pg.evaluate('(id) => T.get(id)', pid)['deleted'], 'removed while waiting its turn: not uploaded, stays removed')

        # 3. A smaller copy fails: kept as waiting, sent next time, never sent twice
        for ns, name in [([2], 'display copy'), ([3], 'preview')]:
            fake = m.FakeGoogle(); pg = device(fake)
            pid = pg.evaluate("async (ns) => { const id = await T.photo(); T.drop(ns); await T.sync(); T.ok(); return id; }", ns)
            g = pg.evaluate('(id) => T.get(id)', pid)
            check(g['dirty'] == 1 and g['err'] and row(fake, pid).get('original_file_id'), f'{name} fails: photo still waiting, and the original is already in the sheet')
            pg.evaluate('T.sync()'); g = pg.evaluate('(id) => T.get(id)', pid); r = row(fake, pid)
            check(g['dirty'] == 0 and not g['err'] and r.get('display_file_id') and r.get('thumb_file_id'), f'{name}: sent by the next sync')
            check(files(fake, pid) == ['display', 'original', 'thumb'], f'  each file is in Drive once ({files(fake, pid)})')

        # 4. Photos an older version left half uploaded and marked as synced
        HALF = "async ([id, cols, wipe]) => { const r = await T.records.get('photos', id); for (const c of cols) { r.data[c] = ''; r.sync.base[c] = ''; } r.dirty = 0; await T.records.put(r); if (wipe) await T.wipe(id); }"
        def blank_in_sheet(fake, pid, cols):
            sid = [k for k, f in fake.files.items() if f['appProperties'].get('smgRole') == 'workbook'][0]; rows = fake.sheets[sid]['PHOTOS']
            for r in rows[1:]:
                if r[0] == pid:
                    for c in cols: r[rows[0].index(c)] = ''
        cols = ['display_file_id', 'thumb_file_id']
        for wipe in (False, True):
            fake = m.FakeGoogle(); pg = device(fake); pid = pg.evaluate("async () => { const id = await T.photo(); await T.sync(); return id; }")
            pg.evaluate(HALF, [pid, cols, wipe]); blank_in_sheet(fake, pid, cols)
            s = pg.evaluate("T.sync()"); r = row(fake, pid); g = pg.evaluate('(id) => T.get(id)', pid)
            check(r.get('display_file_id') and r.get('thumb_file_id') and g['dirty'] == 0 and s.get('photosRepaired') == 1, f"half-uploaded photo from an older version is completed in one sync ({'files gone from phone' if wipe else 'files on phone'})")
        calls = len(fake.calls); s = pg.evaluate('T.sync()')
        check(s.get('photosRepaired') == 0 and not [c for c in fake.calls[calls:] if 'upload' in c], 'nothing is repaired or uploaded again')
        dims = pg.evaluate("""async (id) => { const b = await T.blobs.get(id + ':thumb'); const i = await createImageBitmap(b); return [i.width, i.height]; }""", pid)
        check(dims == [300, 400], f'rebuilt preview has the usual size ({dims})')

        # 5. Its original is gone from Drive: no endless error, everything else still syncs
        fake = m.FakeGoogle(); pg = device(fake); pid = pg.evaluate("async () => { const id = await T.photo(); await T.sync(); return id; }")
        fake.files.pop(row(fake, pid)['original_file_id']); pg.evaluate(HALF, [pid, cols, True]); blank_in_sheet(fake, pid, cols)
        s = pg.evaluate("async () => { await T.st.create('models', { display_name: 'Other' }); return T.sync(); }")
        check(s['errors'] == [] and s['rowsAppended'] == 1 and s.get('photosRepaired') == 0, 'photo that cannot be repaired never blocks the sync')

        # 6. Straightened again while the first straightened copy uploads: the newer one wins
        fake = m.FakeGoogle(); pg = device(fake)
        pid = pg.evaluate("""async () => { const id = await T.photo(); await T.blobs.put(id + ':cropped', await T.jpg('green', 300, 300)); await T.st.update('photos', id, { crop_corners: '[1]' });
          const s = T.slow(4), p = T.sync(); await s; await T.blobs.put(id + ':cropped', await T.jpg('black', 500, 500)); await T.st.update('photos', id, { crop_corners: '[2]', cropped_file_id: '' }); await p; T.ok(); await T.sync(); return id; }""")
        r = row(fake, pid); from PIL import Image
        size = Image.open(io.BytesIO(fake.blobs[r['cropped_file_id']])).size if r.get('cropped_file_id') else None
        check(r.get('crop_corners') == '[2]' and size == (500, 500), f'straightened again during upload: the newer copy is the one kept ({size})')

        # 7. Two devices complete the same photo: no clash for B to solve
        fake = m.FakeGoogle(); pg = device(fake); pid = pg.evaluate("async () => { const id = await T.photo(); T.drop([2]); await T.sync(); T.ok(); return id; }")
        lap = device(fake); lap.evaluate('T.sync()'); done = row(fake, pid)
        s = pg.evaluate('T.sync()'); g = pg.evaluate('(id) => T.get(id)', pid)
        check(done.get('thumb_file_id') and s['conflicts'] == 0 and not g['conflict'] and g['dirty'] == 0 and g['thumb'] == row(fake, pid)['thumb_file_id'], 'completed on two devices: no clash')

        # 8. Two changes to one record at the same moment are both kept
        both = pg.evaluate("async (id) => { await Promise.all([T.st.update('photos', id, { look: 'A' }), T.st.update('photos', id, { source: 'B' }), T.st.setLocal('photos', id, { note: 1 })]); const r = await T.records.get('photos', id); return [r.data.look, r.data.source, r.note]; }", pid)
        check(both == ['A', 'B', 1], f'changes made at the same moment are all kept ({both})')
        check(not errors, f'no page errors ({errors[:2]})')
        b.close()
    httpd.shutdown()
    print(f"\n{'ALL PASSED' if not fails else str(len(fails)) + ' FAILED'}"); sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
