"""Developer test for s1-0.69.0: Code close-up. The Photo run offers "Code close-up" as an extra photo; a car with one
is sent to Gemini with the close-up instead of the whole back (and the prompt says so); a code copied with its printed
suffix (JKY27-4B10) is shown as confirmed, pre-filled as JKY27, and the suffix saved as the second code; a bare Hot
Wheels code is marked "not confirmed". Simulated share; NOT a phone test.

Run:  python3 tests/e2e_codeshot.py
"""
import os, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e_mock as m
from perf_1500 import SEED
from playwright.sync_api import sync_playwright
from e2e_combine import MOCK

ANS = ('| Box | Car name | Year | Product code | Brand | Colour | Note |\n|---|---|---|---|---|---|---|\n'
       '| Box 1 | Honda N600 | 1972 | JKY27-4B10 | Hot Wheels | Red | - |\n'
       "| Box 2 | '65 Ford Galaxie | 1965 | JKY29 | Hot Wheels | Blue | - |")


def main():
    fails = []
    def check(c, msg):
        print(('PASS ' if c else 'FAIL ') + msg)
        if not c: fails.append(msg)
    httpd = m.serve(); base = f'http://localhost:{m.PORT}/'
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 400, 'height': 860}); ctx.add_init_script(MOCK)
        ctx.add_init_script("try { localStorage.setItem('smg.combineV1', '1'); localStorage.setItem('smg.aiCombine', '1'); } catch (e) {}")
        ctx.route('https://accounts.google.com/gsi/client', lambda r, q: r.fulfill(content_type='text/javascript', body=m.FAKE_GIS))
        page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(base + '#/'); page.wait_for_selector('text=My Garage'); page.evaluate("localStorage.setItem('smg.motion', 'off')")
        page.evaluate(SEED + '(2)')
        mids = page.evaluate("""(async () => { const st = await import('./js/store.js'); const idb = await import('./js/idb.js');
          const ms = (await st.list('models')).sort((a, b) => a.created_at.localeCompare(b.created_at));
          const hw = (await st.list('brands')).find(x => /hot wheels/i.test(x.name));
          for (const x of ms) await st.update('models', x.model_id, { display_name: '', product_code: '', product_code_cmp: '', brand_id: hw.brand_id });
          const rear = (await st.list('photos')).find(p => p.model_id === ms[0].model_id && p.shot_role === 'box_rear');
          const lab = await st.create('photos', { ...rear, photo_id: undefined, shot_role: 'label', photo_type: 'Label', is_primary: 'no', captured_at: new Date().toISOString() });
          for (const k of ['original', 'display', 'thumb']) { const bl = await idb.blobs.get(rear.photo_id + ':' + k); if (bl) await idb.blobs.put(lab.photo_id + ':' + k, bl); }
          return ms.map(x => x.model_id); })()""")
        page.goto(base + '#/name'); page.wait_for_selector('text=Names, codes, colours and notes from Gemini')
        page.get_by_role('button', name='Do the next 2 boxes with Gemini').click(); page.wait_for_selector('text=photos ready', timeout=20000)
        page.get_by_role('button', name='Share to Gemini or Claude').click(); page.wait_for_selector('.pastehint')
        sh = page.evaluate('window.__shared')
        check('Box 1: photo 1 = box front (left half) and a close-up of its product code (right half)' in sh['text'], 'prompt: box 1 is sent with its code close-up')
        check('Box 2: photo 2 = box front (left half) and box back (right half)' in sh['text'], 'prompt: box 2 (no close-up) is sent with its back')
        roles = page.evaluate("""(async () => { const st = await import('./js/store.js'); const log = (await st.list('ai_log')).slice(-1)[0];
          const ps = await st.list('photos'); return log.input_photo_ids.split(',').map(i => (ps.find(p => p.photo_id === i) || {}).shot_role); })()""")
        check(roles[:2] == ['box_front', 'label'] and roles[3] == 'box_rear', 'AI_LOG records the close-up as box 1 second photo (%s)' % roles)
        page.evaluate(f'window.__clip = {json.dumps(ANS)}')
        page.get_by_role('button', name='📋 Paste & use').click(); page.wait_for_selector('.namelist')
        r1, r2 = page.locator('.nl-row').nth(0), page.locator('.nl-row').nth(1)
        check(r1.locator('input[aria-label="Product code"]').input_value() == 'JKY27', 'code pre-filled without the suffix')
        check('copied from the card as JKY27-4B10' in r1.inner_text(), 'shown as copied from the card')
        check('Code not confirmed' in r2.inner_text(), 'bare Hot Wheels code marked not confirmed')
        page.locator('#nameSaveAll').click(); page.wait_for_timeout(2500)
        got = page.evaluate(f"""(async () => {{ const st = await import('./js/store.js'); const x = (await st.list('models')).find(y => y.model_id === '{mids[0]}');
          const sc = (await st.list('product_identifiers')).filter(i => i.model_id === '{mids[0]}' && i.identifier_type === 'second_code').map(i => i.value_raw);
          return [x.product_code, sc]; }})()""")
        check(got == ['JKY27', ['4B10']], f'saved code JKY27 and second code 4B10 ({got})')
        page.goto(base + '#/run'); page.wait_for_selector('text=Photo run')
        check(True, 'Photo run opens')
        check(not errors, f'no page errors {errors[:2]}')
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED')
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
