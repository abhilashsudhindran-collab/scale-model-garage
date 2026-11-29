"""Developer test for s1-0.67.0: Redo with Gemini (B, 29 Nov). A saved car (named, coloured, with a note) goes back
into the next Gemini round from its car page; it's sent without its old name; the check page pre-fills Gemini's new
name and code with the saved ones shown, and colour / note are replaced only when ticked. Cancel takes it out.
Simulated share; NOT a phone test.

Run:  python3 tests/e2e_redo.py
"""
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e_mock as m
from perf_1500 import SEED
from playwright.sync_api import sync_playwright
from e2e_combine import MOCK

ANS = ('| Box | Car name | Year | Product code | Brand | Colour | Note |\n|---|---|---|---|---|---|---|\n'
       "| Box 1 | '96 Nissan 180SX Type X | 1996 | HKF30 | Hot Wheels | Black | History: The 180SX outlived the S13 Silvia it was based on. |\n"
       '| Box 1 | Nissan SilEighty | - | HKF30 | Hot Wheels | White | Fun fact: The SilEighty began as a home-made fix. |')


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
        page.evaluate(SEED + '(2)')
        mid = page.evaluate("""(async () => { const st = await import('./js/store.js'); const ms = (await st.list('models')).sort((a, b) => a.created_at.localeCompare(b.created_at));
          for (const x of ms) await st.update('models', x.model_id, { display_name: 'Done car ' + x.model_id.slice(-3), product_code: 'X' + x.model_id.slice(-3), product_code_cmp: 'X' + x.model_id.slice(-3), colour_family: 'red', colour_name: 'Red', car_note: 'Old note.', car_note_source: 'gemini' });
          await st.update('models', ms[0].model_id, { display_name: 'Nissan SilEighty', product_code: '', product_code_cmp: '', colour_family: 'black', car_note: 'Only about the SilEighty.' });
          return ms[0].model_id; })()""")
        page.goto(base + f'#/item/{mid}'); page.wait_for_selector('.redobtn')
        # Cancel path first
        page.locator('.redobtn').click(); page.wait_for_selector('text=Names, codes, colours and notes from Gemini')
        page.goto(base + f'#/item/{mid}'); page.wait_for_selector('.redorow')
        check('In your next Gemini round' in page.inner_text('.redorow'), 'car page says it is in the next round')
        page.locator('.redorow').get_by_role('button', name='Cancel').click(); page.wait_for_selector('.redobtn')
        check(page.evaluate("(async () => Object.keys(await (await import('./js/idb.js')).meta.get('aiRedo', {})).length)()") == 0, 'Cancel takes it out')
        page.locator('.redobtn').click(); page.wait_for_selector('text=Names, codes, colours and notes from Gemini')
        btn = page.get_by_role('button', name='Do the next 1 box with Gemini')
        check(btn.count() == 1, 'the Name page offers a round for the redo car (others are complete)')
        btn.click(); page.wait_for_selector('text=photos ready', timeout=20000)
        page.get_by_role('button', name='Share to Gemini or Claude').click(); page.wait_for_selector('.pastehint')
        sh = page.evaluate('window.__shared')
        check('already named' not in sh['text'] and 'SilEighty' not in sh['text'], 'sent without its saved name (fresh reading)')
        page.evaluate(f'window.__clip = {json.dumps(ANS)}')
        page.get_by_role('button', name='📋 Paste & use').click(); page.wait_for_selector('.namelist')
        row = page.locator('.nl-row').first
        check(row.locator('input[aria-label="Name"]').input_value() == "'96 Nissan 180SX Type X 1996 & Nissan SilEighty", "Gemini's new name pre-filled")
        check(row.locator('input[aria-label="Product code"]').input_value() == 'HKF30', 'pack code pre-filled')
        t = row.inner_text()
        check('Saved name: Nissan SilEighty' in t and 'you pick what replaces' in t, 'saved name shown next to the new one')
        uc, un = row.locator('input[aria-label="Use Gemini colour"]'), row.locator('input[aria-label="Use Gemini note"]')
        check(uc.count() == 1 and un.count() == 1, 'tick boxes for colour and note')
        check(not uc.is_checked() and un.is_checked(), 'colour unticked (same black as saved), note ticked (different)')
        un.uncheck()
        page.locator('#nameSaveAll').click(); page.wait_for_timeout(2500)
        got = page.evaluate(f"""(async () => {{ const st = await import('./js/store.js'); const x = (await st.list('models')).find(y => y.model_id === '{mid}');
          const log = (await st.list('change_log')).filter(c => c.record_id === '{mid}' && c.reason === 'redo with Gemini').map(c => c.field);
          const rd = await (await import('./js/idb.js')).meta.get('aiRedo', {{}});
          return [x.display_name, x.product_code, x.colour_family, x.car_note, log, Object.keys(rd).length]; }})()""")
        print('   saved:', got)
        check(got[0] == "'96 Nissan 180SX Type X 1996 & Nissan SilEighty" and got[1] == 'HKF30', 'name and code replaced on Save')
        check(got[2] == 'black' and got[3] == 'Only about the SilEighty.', 'unticked note kept; colour unchanged')
        check('display_name' in got[4], 'name change logged as "redo with Gemini"')
        check(got[5] == 0, 'car leaves the redo list after saving')
        check(not errors, f'no page errors {errors[:2]}')
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED')
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
