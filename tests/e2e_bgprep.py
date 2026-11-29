"""Developer test for s1-0.73.1 (B, 29 Nov: "Saving…" stayed a long time after Save on the Gemini check page):
after Save the page comes back at once and the next boxes' photos are prepared in the background
("Getting the next N boxes ready…"), then the share button appears. Photo reading is slowed on purpose. NOT a phone test.

Run:  python3 tests/e2e_bgprep.py
"""
import os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e_mock as m
from perf_1500 import SEED
from playwright.sync_api import sync_playwright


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
        page.evaluate(SEED + '(8)')
        page.evaluate("""(async () => {
          const idb = await import('./js/idb.js'); const st = await import('./js/store.js');
          const ms = (await idb.records.byEntity('models')).sort((a, b) => a.data.created_at.localeCompare(b.data.created_at));
          ms.forEach(r => { r.data.display_name = ''; r.data.product_code = ''; r.data.product_code_cmp = ''; });
          await idb.records.putMany(ms);
          await st.create('ai_log', { ai_log_id: 'ai_bg', prompt_version: 'names-v11' });
          const sugg = {}; ms.slice(0, 2).forEach((r, i) => { sugg[r.id] = { name: 'Saved car ' + i, code: 'MGT0010' + i + '-L', notes: [], logId: 'ai_bg', pv: 7 }; });
          await idb.meta.set('aiSuggest', sugg);
          // slow photo reading (like downloads from Drive on a phone): 1.5 s per display copy
          const get = idb.blobs.get.bind(idb.blobs);
          idb.blobs.get = async (k) => { if (String(k).endsWith(':display')) await new Promise(r => setTimeout(r, 1500)); return get(k); };
        })()""")
        page.evaluate("location.hash = '#/name'"); page.wait_for_selector('#nameSaveAll')
        t = time.time(); page.click('#nameSaveAll')
        page.wait_for_selector('.aiprepping', timeout=10000); dt = time.time() - t
        check(dt < 1.5, f'page back with "Getting the next boxes ready…" straight after Save ({dt:.2f} s; photo reading takes 1.5 s each)')
        check('Getting the next 6 boxes ready' in page.inner_text('.aiprepping') and page.locator('.aiprepping').is_disabled(), 'busy button names the boxes and cannot be tapped')
        check(page.locator('#nameSaveAll').count() == 0, 'the saved suggestions are gone from the page')
        t2 = time.time(); page.wait_for_selector('text=/Share to Gemini or Claude|Copy instructions and get the photos/', timeout=60000); print(f'   photos ready after {time.time() - t2:.1f} s more')
        check(page.locator('.aiprepping').count() == 0, 'share button appears once the photos are ready')
        check(not errors, f'no page errors {errors[:2]}')
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED')
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
