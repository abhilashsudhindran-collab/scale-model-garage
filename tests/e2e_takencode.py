"""Developer test for s1-0.68.0 (B, 29 Nov): Gemini gave only the series code HBL96, already saved on another pack.
On the check page that code is not pre-filled; a note names the other car and says what to do. A code nobody else has
is still pre-filled. Fake data; NOT a phone test.

Run:  python3 tests/e2e_takencode.py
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
    httpd = m.serve(); base = f'http://localhost:{m.PORT}/'
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 400, 'height': 860})
        ctx.route('https://accounts.google.com/gsi/client', lambda r, q: r.fulfill(content_type='text/javascript', body=m.FAKE_GIS))
        page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(base + '#/'); page.wait_for_selector('text=My Garage'); page.evaluate("localStorage.setItem('smg.motion', 'off')")
        page.evaluate(SEED + '(3)')
        page.evaluate("""(async () => { const st = await import('./js/store.js'); const idb = await import('./js/idb.js');
          const ms = (await st.list('models')).sort((a, b) => a.created_at.localeCompare(b.created_at));
          await st.update('models', ms[0].model_id, { display_name: 'Morris Mini & 67 Austin Mini Pickup', product_code: 'HBL96', product_code_cmp: 'HBL96' });
          await st.update('models', ms[1].model_id, { display_name: '', product_code: '', product_code_cmp: '' });
          await st.update('models', ms[2].model_id, { display_name: '', product_code: '', product_code_cmp: '' });
          await st.create('ai_log', { ai_log_id: 'ai_t', input_photo_ids: '', ai_response_raw: 'x', prompt_version: 'names-v10' });
          await idb.meta.set('aiSuggest', { [ms[1].model_id]: { name: 'Lamborghini Countach LP 5000 QV & Lancia Stratos Zero', code: 'HBL96', brand: 'Hot Wheels', notes: [], logId: 'ai_t', pv: 6 },
                                            [ms[2].model_id]: { name: 'Nissan 180SX & Nissan SilEighty', code: 'HKF30', brand: 'Hot Wheels', notes: [], logId: 'ai_t', pv: 6 } }); })()""")
        page.goto(base + '#/name'); page.wait_for_selector('.namelist'); page.wait_for_timeout(500)
        rows = page.locator('.nl-row')
        lam = rows.filter(has_text='already on Morris Mini')
        check(lam.count() == 1, 'note names the car that already has HBL96')
        check(lam.locator('input[aria-label="Product code"]').input_value() == '', 'HBL96 not pre-filled')
        other = [rows.nth(i).locator('input[aria-label="Product code"]').input_value() for i in range(rows.count())]
        check('HKF30' in other, f'a code nobody else has is still pre-filled ({other})')
        check(not errors, f'no page errors {errors[:2]}')
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED')
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
