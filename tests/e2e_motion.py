"""Developer test for s1-0.100.0 and s1-0.101.0 (duplicate banner fade): Motion v1 steps 3-5 (docs/motion-system-v1.md §3). With motion on: tile press, chip
colour fade, toast fade + 4 px rise, photo viewer fade in and quick fade out (the page underneath works at once), one
shutter flash on the photo just taken. With the in-app Motion Off switch, or the phone's reduce-motion setting: none
of it, and the viewer closes at once. Fake Google; NOT a phone test.

Run:  python3 tests/e2e_motion.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e_mock as m
from perf_1500 import SEED
from playwright.sync_api import sync_playwright

T = '/tmp/smg-motion'
CS = "([sel, prop]) => { const e = document.querySelector(sel); return e ? getComputedStyle(e)[prop] : null; }"


def main():
    fails = []
    def check(c, msg):
        print(('PASS ' if c else 'FAIL ') + msg)
        if not c: fails.append(msg)
    os.makedirs(T, exist_ok=True); open(f'{T}/a.jpg', 'wb').write(m.make_jpeg((150, 90, 40), 3))
    httpd = m.serve(); base = f'http://localhost:{m.PORT}/'
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for mode in ('on', 'off', 'reduced'):
            print(f'--- motion: {mode}')
            ctx = b.new_context(viewport={'width': 400, 'height': 860}, reduced_motion='reduce' if mode == 'reduced' else 'no-preference')
            ctx.route('https://accounts.google.com/gsi/client', lambda r, q: r.fulfill(content_type='text/javascript', body=m.FAKE_GIS))
            page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto(base + '#/'); page.wait_for_selector('text=My Garage')
            if mode == 'off': page.evaluate("localStorage.setItem('smg.motion', 'off')")
            page.evaluate(SEED + '(6)')
            page.evaluate("""(async () => {
              const idb = await import('./js/idb.js'); const st = await import('./js/store.js');
              const ms = (await idb.records.byEntity('models')).sort((a, b) => a.data.created_at.localeCompare(b.data.created_at));
              ms[0].data.display_name = ''; ms[0].data.product_code = ''; ms[0].data.product_code_cmp = '';
              ms[1].data.product_code = 'MGT00001-L'; ms[1].data.product_code_cmp = 'MGT00001-L'; await idb.records.putMany([ms[0], ms[1]]);
              await st.create('ai_log', { ai_log_id: 'ai_mo', prompt_version: 'names-v8' });
              await idb.meta.set('aiSuggest', { [ms[0].id]: { name: 'Motion car', code: 'MGT00777-L', notes: [], logId: 'ai_mo', pv: 5 } });
            })()""")
            on = mode == 'on'
            page.reload(); page.wait_for_selector('.tile', timeout=15000); page.wait_for_timeout(300)
            attr = page.evaluate("document.documentElement.dataset.motion")
            check(attr == ('on' if on else 'off'), f'html data-motion is "{attr}" ({mode})')
            # tile press: a mouse held down on a tile scales it to 0.985 (mouse released elsewhere: no navigation)
            td = page.evaluate(CS, ['.tile', 'transitionDuration'])
            check((td == '0.1s') == on, f'tile transition duration {td} ({mode})')
            page.locator('.tile').first.scroll_into_view_if_needed(); page.wait_for_timeout(200); bx = page.locator('.tile').first.bounding_box()
            page.mouse.move(bx['x'] + 20, bx['y'] + 20); page.mouse.down(); page.wait_for_timeout(300)
            tr = page.evaluate(CS, ['.tile', 'transform'])
            check(('0.985' in (tr or '')) == on, f'tile pressed: transform {tr} ({mode})')
            page.mouse.move(2, 2); page.mouse.up(); page.wait_for_timeout(100)
            # chip colour fade
            cd = page.evaluate(CS, ['.chip', 'transitionDuration'])
            check(((cd or '').split(',')[0].strip() == '0.16s') == on, f'chip colour transition {cd} ({mode})')
            # toast rise
            page.evaluate("(() => { const t = document.createElement('div'); t.className = 'toast ok'; t.textContent = 'x'; document.body.append(t); })()")
            an = page.evaluate(CS, ['.toast', 'animationName'])
            check((an == 'smg-toast-in') == on, f'toast animation {an} ({mode})')
            page.evaluate("document.querySelector('.toast').remove()")
            # shutter flash: Quick capture, take the box front photo
            page.goto(base + '#/add'); page.wait_for_selector('.shot[data-role="box_front"]')
            with page.expect_file_chooser() as fc: page.locator('.shot[data-role="box_front"]').click()
            fc.value.set_files(f'{T}/a.jpg'); page.wait_for_selector('.shot.done[data-role="box_front"]', timeout=15000)
            fl = page.locator('.shot.flash').count()
            check((fl == 1) == on, f'shutter flash on the photo just taken: {fl} tile(s) flashing ({mode})')
            page.wait_for_timeout(500); page.evaluate("document.querySelector('.shot.done').click()"); page.wait_for_timeout(300)
            check(page.locator('.shot.flash').count() == 0, f'no second flash when the page redraws ({mode})')
            # duplicate banner: fades in once when it first appears, not again while the same kind is redrawn
            bname = page.evaluate("(async () => { const st = await import('./js/store.js'); const ms = (await st.list('models')).sort((a, b) => a.created_at.localeCompare(b.created_at)); return (await st.list('brands')).find(b => b.brand_id === ms[1].brand_id).name; })()")
            page.select_option('select >> nth=0', label=bname); page.wait_for_timeout(200)
            code = page.locator('input[autocapitalize=characters]'); code.fill('MGT00001-L'); page.wait_for_timeout(500)
            check(page.locator('.banner.warn').count() == 1, f'possible-match banner shown ({mode})')
            fade1 = page.locator('.banner.warn.fadein').count()
            check((fade1 == 1) == on, f'banner fades in when first shown: {fade1} ({mode})')
            code.fill('mgt00001-l'); page.wait_for_timeout(500)
            fade2 = page.locator('.banner.warn.fadein').count()
            check(page.locator('.banner.warn').count() == 1 and fade2 == 0, f'same kind redrawn: no second fade ({mode})')
            code.fill('ZZZ99999'); page.wait_for_timeout(500)
            fade3 = page.locator('.banner.new.fadein').count()
            check(page.locator('.banner.new').count() == 1 and (fade3 == 1) == on, f'a different kind (not in garage) fades in: {fade3} ({mode})')
            # photo viewer: fade in, quick fade out, page works at once
            page.goto(base + '#/name'); page.wait_for_selector('.nl-pair img'); page.wait_for_timeout(300)
            page.locator('.nl-pair img').first.click(); page.wait_for_selector('.pviewer .pv-img[src]', timeout=5000)
            va = page.evaluate(CS, ['.pviewer', 'animationName'])
            check((va == 'smg-fade-in') == on, f'viewer opens with {va} ({mode})')
            page.locator('.pviewer .pv-x').click(); page.wait_for_timeout(30)
            if on:
                check(page.locator('.pviewer.closing').count() == 1, 'viewer starts a quick fade out')
                check(page.evaluate(CS, ['.pviewer', 'pointerEvents']) == 'none', 'the fading viewer ignores taps (the page underneath works at once)')
                page.wait_for_timeout(500)
            check(page.locator('.pviewer').count() == 0, f'viewer gone ({mode})')
            check(not errors, f'no page errors ({errors[:1]})')
            ctx.close()
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED')
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
