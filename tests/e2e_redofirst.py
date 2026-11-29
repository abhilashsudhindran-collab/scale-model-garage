"""Developer test for s1-0.73.2 (B, 29 Nov: after "Redo with Gemini" on the Range Rover, the share held an older
batch without it). With a batch already prepared, Redo on another car throws that batch away; the new batch is
prepared afresh with the redo car first, even with many unnamed boxes waiting. Simulated share; NOT a phone test.

Run:  python3 tests/e2e_redofirst.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e_mock as m
from perf_1500 import SEED
from playwright.sync_api import sync_playwright
from e2e_combine import MOCK


def main():
    fails = []
    def check(c, msg):
        print(('PASS ' if c else 'FAIL ') + msg)
        if not c: fails.append(msg)
    httpd = m.serve(); base = f'http://localhost:{m.PORT}/'
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 400, 'height': 860}); ctx.add_init_script(MOCK)
        ctx.route('https://accounts.google.com/gsi/client', lambda r, q: r.fulfill(content_type='text/javascript', body=m.FAKE_GIS))
        page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(base + '#/'); page.wait_for_selector('text=My Garage'); page.evaluate("localStorage.setItem('smg.motion', 'off')")
        page.evaluate(SEED + '(14)')
        mid = page.evaluate("""(async () => { const st = await import('./js/store.js'); const ms = (await st.list('models')).sort((a, b) => a.created_at.localeCompare(b.created_at));
          for (const x of ms.slice(0, 13)) await st.update('models', x.model_id, { display_name: '', product_code: '', product_code_cmp: '' });
          const t = ms[13]; await st.update('models', t.model_id, { display_name: 'Range Rover test car', product_code: 'MGT00509-L', product_code_cmp: 'MGT00509-L', colour_family: 'yellow', colour_name: 'Yellow', car_note: 'A note.', car_note_source: 'gemini' });
          return t.model_id; })()""")
        page.goto(base + '#/name'); page.get_by_role('button', name='Do the next 10 boxes with Gemini').click()
        page.wait_for_selector('text=Share to Gemini or Claude', timeout=30000)
        # Redo on the named car while that batch waits to be shared
        page.goto(base + f'#/item/{mid}'); page.wait_for_selector('.redobtn'); page.locator('.redobtn').click()
        page.wait_for_selector('text=Names, codes, colours and notes from Gemini')
        page.wait_for_selector('text=Share to Gemini or Claude', timeout=30000)
        page.get_by_role('button', name='Share to Gemini or Claude').click(); page.wait_for_selector('.pastehint')
        ids = page.evaluate("(async () => (await (await import('./js/idb.js')).meta.get('aiBatch', {})).ids || [])()")
        sh = page.evaluate('window.__shared')
        check(len(ids) == 10 and ids[0] == mid, f'the shared batch was prepared afresh with the redo car first ({len(ids)} boxes, first is the redo car: {bool(ids) and ids[0] == mid})')
        check('Range Rover test car' not in sh['text'], 'redo car sent without its saved name')
        check(not errors, f'no page errors {errors[:2]}')
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED')
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
