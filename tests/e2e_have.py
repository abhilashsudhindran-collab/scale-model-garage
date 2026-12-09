"""Developer test for s1-0.75.0 "Do I have it?": type a name/code/barcode, a photo with a barcode, and the Gemini
round trip (share simulated, answer pasted). Live camera scan can't run headless. NOT a phone test.

Run:  python3 tests/e2e_have.py
"""
import os, sys, io
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e_mock as m
from perf_1500 import SEED
from playwright.sync_api import sync_playwright
from e2e_combine import MOCK

T = '/tmp/smg-have'


def main():
    fails = []
    def check(c, msg):
        print(('PASS ' if c else 'FAIL ') + msg)
        if not c: fails.append(msg)
    os.makedirs(T, exist_ok=True)
    import barcode
    from barcode.writer import ImageWriter
    from PIL import Image
    buf = io.BytesIO(); barcode.get('ean13', '489518367467', writer=ImageWriter()).write(buf, {'module_width': 0.6, 'module_height': 20, 'quiet_zone': 8})
    bc = Image.open(io.BytesIO(buf.getvalue())).convert('RGB'); img = Image.new('RGB', (1600, 1200), (235, 235, 232)); img.paste(bc, (400, 400)); img.save(f'{T}/bc.jpg', 'JPEG', quality=92)
    open(f'{T}/listing.jpg', 'wb').write(m.make_jpeg((180, 40, 40), 5))
    httpd = m.serve(); base = f'http://localhost:{m.PORT}/'
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 400, 'height': 860}); ctx.add_init_script(MOCK)
        ctx.route('https://accounts.google.com/gsi/client', lambda r, q: r.fulfill(content_type='text/javascript', body=m.FAKE_GIS))
        page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(base + '#/'); page.wait_for_selector('text=My Garage'); page.evaluate("localStorage.setItem('smg.motion', 'off')")
        page.evaluate(SEED + '(6)')
        page.evaluate("""(async () => { const st = await import('./js/store.js'); const ms = (await st.list('models')).sort((a, b) => a.created_at.localeCompare(b.created_at));
          await st.update('models', ms[0].model_id, { display_name: 'Range Rover 1982 Camel Trophy', product_code: 'MGT00509-L', product_code_cmp: 'MGT00509-L' });
          await st.update('models', ms[1].model_id, { display_name: 'Nissan Skyline GT-R R34', product_code: 'KHMG197', product_code_cmp: 'KHMG197' });
          await st.update('models', ms[2].model_id, { display_name: 'Nissan Silvia S15', product_code: 'MGT00222-R', product_code_cmp: 'MGT00222-R' });
          await st.update('models', ms[3].model_id, { display_name: '', product_code: '', product_code_cmp: '' });
          for (const i of await st.list('product_identifiers')) if (i.identifier_type === 'barcode') await st.archive('product_identifiers', i.identifier_id).catch(() => {});
          await st.create('product_identifiers', { model_id: ms[0].model_id, identifier_type: 'barcode', value_raw: '4895183674676', value_cmp: '4895183674676', source: 'scan' });
        })()""")
        # Garage quick search names the field that matched, including hidden ones (s1-0.99.3)
        page.evaluate("""(async () => { const st = await import('./js/store.js'); const ms = (await st.list('models')).sort((a, b) => a.created_at.localeCompare(b.created_at));
          await st.update('models', ms[4].model_id, { display_name: 'Pagani Huayra', series: 'Koenigsegg Specials' }); })()""")
        page.reload(); page.wait_for_selector('input[type=search]'); page.fill('input[type=search]', 'Koenigsegg'); page.wait_for_timeout(300)
        qt = page.inner_text('.quickres'); check('Pagani Huayra' in qt and 'Found in series: koenigsegg' in qt, f'Garage quick search says where it matched ({qt[:100]!r})')
        page.fill('input[type=search]', ''); page.wait_for_timeout(200)
        page.goto(base + '#/'); page.wait_for_selector('.havebtn'); page.click('.havebtn'); page.wait_for_selector('.haveq')
        check(page.evaluate("document.activeElement?.classList.contains('haveq')"), 'opens with the search box ready to type')
        # R11 (cv-03): never opens blank: recently added cars show before anything is typed; searches are remembered
        start = page.inner_text('.haveres')
        n_rows = page.locator('.haveres .haverow').count()
        check('Recently added' in start and 1 <= n_rows <= 5, f'empty box shows the recently added cars ({n_rows} rows)')
        check('Recent searches' not in start, 'no recent searches the first time')
        page.fill('.haveq', 'Range Rover'); page.press('.haveq', 'Enter'); page.wait_for_timeout(250); page.fill('.haveq', ''); page.wait_for_timeout(250)
        check(page.locator('.haveres .chip', has_text='Range Rover').count() == 1, 'the search just made is offered as a recent search')
        page.click('.haveres .chip'); page.wait_for_timeout(250)
        check(page.input_value('.haveq') == 'Range Rover' and page.locator('.haveres .haverow').count() >= 1, 'tapping a recent search fills the box and searches')
        page.fill('.haveq', ''); page.wait_for_timeout(250)
        def q(text):
            page.fill('.haveq', text); page.wait_for_timeout(250)
            return page.inner_text('.haveres') if page.locator('.haveres .card').count() else ''
        r = q('mgt00509-l'); check(r.startswith('You have it') and 'Range Rover' in r and 'copy owned' in r, f'exact code → You have it, copies shown ({r[:60]!r})')
        r = q('MGT00509-R'); check(r.startswith('Maybe') and 'other version' in r, 'same code other ending → Maybe')
        r = q('camel range rover'); check(r.startswith('Maybe') and 'Range Rover' in r and 'Names can be close' in r, 'words in any order → Maybe with a caution')
        r = q('nissan')
        if os.environ.get('SHOTS'): page.screenshot(path='/tmp/have-maybe.png', full_page=False)
        check('2 cars to check' in r, f'two Nissans listed ({r[:40]!r})')
        r = q('skyline'); check('Found in name: skyline' in r, f'result says which field matched ({r[:90]!r})')
        r = q('skylne'); check('Skyline' in r and 'one letter different' in r, 'one typo still finds the Skyline')
        r = q('ferrari f40'); check(r.startswith('Not in your garage') and "can't be ruled out" in r, 'not found → No, with the note about cars without a name or code')
        r = q('skyln gtr'); check('Closest in your garage' in r or 'Skyline' in r, f'typos: closest options shown ({r[:80]!r})')
        r = q('nisan silva'); check('Silvia' in r, f'two typos still list the Silvia ({r[:80]!r})')
        r = q('silvai pink'); check(r.startswith('') and 'Closest in your garage' in r and 'Silvia' in r, f'no match → closest options listed ({r[:90]!r})')
        r = q('4895183674676'); check(r.startswith('You have it') and 'same barcode' in r, 'typed barcode → You have it')
        page.locator('.haverow').first.click(); page.wait_for_selector('.pdp-hero, .pdp', timeout=5000)
        check('#/item/' in page.url, 'tapping a result opens the car')
        page.go_back(); page.wait_for_selector('.haveq')
        check(page.input_value('.haveq') == '4895183674676', 'the search is kept when coming back')
        # photo with a barcode
        page.fill('.haveq', ''); page.wait_for_timeout(100)
        with page.expect_file_chooser() as fc: page.get_by_role('button', name='Photo or screenshot').click()
        fc.value.set_files(f'{T}/bc.jpg'); page.wait_for_selector('text=Barcode read from the photo', timeout=20000); page.wait_for_timeout(300)
        r = page.inner_text('.haveres'); check(r.startswith('You have it') and 'Range Rover' in r, 'photo with a barcode → read and found')
        # listing photo without a barcode → Gemini
        with page.expect_file_chooser() as fc: page.get_by_role('button', name='Photo or screenshot').click()
        fc.value.set_files(f'{T}/listing.jpg'); page.wait_for_selector('text=No barcode in this photo', timeout=20000)
        page.click('.askgem'); page.wait_for_selector('.havegem textarea', timeout=10000)
        sh = page.evaluate('window.__shared')
        check(sh and sh['n'] == 1 and sh['names'] == ['car.jpg'] and 'ONE line' in (sh['text'] or ''), f'shared one photo copy with the question ({sh and sh["names"]})')
        page.evaluate("window.__clip = 'Mini GT | Nissan Silvia S15 Rocket Bunny | MGT00222-R'")
        page.get_by_role('button', name='Paste & search').click(); page.wait_for_timeout(400)
        check(page.input_value('.haveq') == 'MGT00222-R', 'Gemini\'s code fills the search')
        r = page.inner_text('.haveres'); check(r.startswith('You have it') and 'Silvia' in r, 'and finds the car')
        if os.environ.get('SHOTS'): page.screenshot(path='/tmp/have-gemini.png', full_page=True)
        check('Gemini says:' in page.inner_text('.havegem') and 'not checked' in page.inner_text('.havegem'), 'Gemini\'s answer shown as not checked')
        page.get_by_role('button', name='Search the name').click(); page.wait_for_timeout(300)
        check(page.input_value('.haveq') == 'Nissan Silvia S15 Rocket Bunny', 'Search the name button')
        r = page.inner_text('.haveres'); check(r.startswith('Maybe') and 'Silvia' in r and '3 of 5 words match' in r, 'Gemini\'s longer name still finds the car as a partial match')
        log = page.evaluate("(async () => (await (await import('./js/store.js')).list('ai_log')).filter(l => l.prompt_version === 'have-v1').map(l => [l.ai_response_raw, l.suggested_values]))()")
        check(len(log) == 1 and 'Silvia' in log[0][0] and 'MGT00222-R' in log[0][1], 'the answer is kept in AI_LOG')
        check(not errors, f'no page errors {errors[:2]}')
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED')
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
