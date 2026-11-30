"""Developer test for s1-0.76.0 keywords: the naming round's Keywords box (saved only on Save), the text-only
keywords round for cars already named (copy list → paste reply → check → Save), the car page edit, and the
Garage search / "Do I have it?" finding cars by keyword. Gemini is simulated. NOT a phone test.

Run:  python3 tests/e2e_keywords.py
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
        page.on('dialog', lambda d: d.accept('Skyline, GT-R, Godzilla, R34, JDM'))
        page.goto(base + '#/'); page.wait_for_selector('text=My Garage'); page.evaluate("localStorage.setItem('smg.motion', 'off')")
        page.evaluate(SEED + '(5)')
        ids = page.evaluate("""(async () => {
          const idb = await import('./js/idb.js'); const st = await import('./js/store.js');
          const ms = (await idb.records.byEntity('models')).sort((a, b) => a.data.created_at.localeCompare(b.data.created_at));
          const names = ['', 'Range Rover 1982 Camel Trophy', 'Nissan Skyline GT-R R34', 'Nissan Silvia S15', 'Ford Mustang 1969'];
          ms.forEach((r, k) => { r.data.display_name = names[k]; r.data.colour_family = 'red'; r.data.car_note = k ? 'Fun fact: x' : ''; r.data.car_note_source = k ? 'you' : ''; if (!k) { r.data.product_code = ''; r.data.product_code_cmp = ''; } });
          await idb.records.putMany(ms);
          const asked = {}; for (const r of ms.slice(1)) asked[r.id] = new Date().toISOString(); await idb.meta.set('aiAsked', asked);
          await st.create('ai_log', { ai_log_id: 'ai_kw', prompt_version: 'names-v12' });
          await idb.meta.set('aiSuggest', { [ms[0].id]: { name: 'Volkswagen Corrado VR6', code: 'JHX95', colour: 'Blue', carNote: '', keywords: 'VW, Corrado, VR6, 1990s', notes: [], logId: 'ai_kw', pv: 7 } });
          return ms.map(r => r.id);
        })()""")
        # 1) naming round: keywords box, editable, saved only on Save
        page.goto(base + '#/name'); page.wait_for_selector('.namelist')
        kw = page.locator('.nl-row input[aria-label="Keywords"]')
        check(kw.count() == 1 and kw.input_value() == 'VW, Corrado, VR6, 1990s', "Gemini's keywords shown in an editable box")
        got = page.evaluate(f"(async () => (await (await import('./js/store.js')).get('models', '{ids[0]}')).keywords || '')()")
        check(got == '', 'nothing saved before Save')
        check(page.locator('.kwcard').count() == 0, 'keyword round stays hidden while photo-round suggestions wait')
        if os.environ.get('SHOTS'): page.screenshot(path='/tmp/kw-check.png')
        kw.fill('VW, Corrado, VR6, 1990s, hot hatch coupe'); page.click('#nameSaveAll'); page.wait_for_timeout(800)
        got = page.evaluate(f"(async () => (await (await import('./js/store.js')).get('models', '{ids[0]}')).keywords || '')()")
        check(got == 'VW, Corrado, VR6, 1990s, hot hatch coupe', f'Save stores the edited keywords ({got!r})')
        logged = page.evaluate(f"(async () => (await (await import('./js/store.js')).list('change_log')).filter(c => c.record_id === '{ids[0]}' && c.field === 'keywords').length)()")
        check(logged == 1, 'the keyword change is logged')
        # 2) retroactive round for the 4 named cars without keywords
        page.goto(base + '#/name'); page.wait_for_selector('.kwcard')
        check('4 named cars have no keywords' in page.inner_text('.kwcard'), 'keyword card counts the named cars without keywords')
        page.click('.kwgo'); page.wait_for_selector('.kwcard textarea')
        clip = page.evaluate('window.__clip')
        check('1. ' in clip and 'Range Rover 1982 Camel Trophy' in clip and '| # | Keywords |' in clip and 'Volkswagen Corrado' not in clip, 'copied list: the 4 cars, numbered, no car that already has keywords')
        check(page.evaluate("window.__shared") is None, 'no photos shared in the keyword round')
        n_logs = page.evaluate("(async () => (await (await import('./js/store.js')).list('ai_log')).filter(l => l.prompt_version === 'keywords-v1').length)()")
        check(n_logs == 1, 'the round is in AI_LOG')
        order = [l.split('|')[1].strip() for l in clip.split('\n') if l[:2] in ('1.', '2.', '3.', '4.')]
        ans = {'Range Rover 1982 Camel Trophy': 'Range Rover, Camel Trophy, 4x4, rally, 1980s', 'Nissan Skyline GT-R R34': 'Skyline, GT-R, Godzilla, R34, JDM',
               'Nissan Silvia S15': 'Silvia, S15, drift, JDM', 'Ford Mustang 1969': '-'}
        reply = '| # | Keywords |\n|---|---|\n' + '\n'.join(f'| {k + 1} | {ans[n]} |' for k, n in enumerate(order))
        page.fill('.kwcard textarea', reply); page.click('.kwuse'); page.wait_for_selector('.kwrow')
        check(page.locator('.kwrow').count() == 3, 'three cars to check (the "-" one skipped)')
        if os.environ.get('SHOTS'): page.screenshot(path='/tmp/kw-round.png', full_page=True)
        page.locator('.kwrow', has_text='Silvia').locator('input[type=checkbox]').uncheck()
        page.locator('.kwrow', has_text='Range Rover').locator('input.nl-kw').fill('Range Rover, Camel Trophy, 4x4, rally')
        page.click('.kwsave'); page.wait_for_timeout(800)
        kws = page.evaluate("(async () => Object.fromEntries((await (await import('./js/store.js')).list('models')).map(m => [m.display_name, m.keywords || ''])))()")
        check(kws['Range Rover 1982 Camel Trophy'] == 'Range Rover, Camel Trophy, 4x4, rally' and kws['Nissan Skyline GT-R R34'] == 'Skyline, GT-R, Godzilla, R34, JDM', 'ticked ones saved, with edits')
        check(kws['Nissan Silvia S15'] == '' and kws['Ford Mustang 1969'] == '', 'unticked and "-" ones not saved')
        conf = page.evaluate("(async () => { const l = (await (await import('./js/store.js')).list('ai_log')).find(x => x.prompt_version === 'keywords-v1'); return Object.keys(JSON.parse(l.confirmed_values || '{}')).length; })()")
        check(conf == 2, 'AI_LOG records what B confirmed')
        page.goto(base + '#/name'); page.wait_for_timeout(600)
        check(page.locator('.kwgo').count() == 0, 'cars Gemini already had a go at are not sent again')
        score = page.inner_text('.gscore summary') if page.locator('.gscore').count() else ''
        check('of 1 right' in score or not score, f'keyword rounds are not counted in "How Gemini did" ({score!r})')
        # 3) search and Do I have it
        page.goto(base + '#/'); page.wait_for_selector('.havebtn'); page.click('.havebtn'); page.wait_for_selector('.haveq')
        page.fill('.haveq', 'godzilla'); page.wait_for_timeout(300)
        r = page.inner_text('.haveres')
        check('Skyline' in r, f'"Do I have it?" finds the car by a keyword ({r[:60]!r})')
        page.goto(base + '#/'); page.wait_for_selector('input[placeholder^="Search cars"]')
        page.fill('input[placeholder^="Search cars"]', 'camel trophy'); page.wait_for_timeout(500)
        t = page.inner_text('.grid')  # the list only: Car of the day is random
        check('Range Rover' in t and 'Skyline' not in t, 'Garage search finds by keyword')
        # 4) car page: chips and Edit
        page.goto(base + f'#/item/{ids[3]}'); page.wait_for_selector('.addkw')
        page.click('.addkw'); page.wait_for_selector('.kwline')
        chips = page.locator('.kwline .kwchip').count()
        check(chips == 5, f'car page: typed keywords saved and shown as chips ({chips})')
        if os.environ.get('SHOTS'): page.screenshot(path='/tmp/kw-car.png')
        check(not errors, f'no page errors {errors[:2]}')
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAIL'); sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
