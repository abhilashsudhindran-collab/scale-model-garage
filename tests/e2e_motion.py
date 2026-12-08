"""Developer test for s1-0.91.0: motion v1 steps 3-5 (from docs/motion-system-v1.md), with Motion on and off.
  - the page tells CSS whether Motion is on (html[data-motion]);
  - on: tiles get a press transition; toasts fade + rise; the photo viewer fades in and fades out on close, and the
    page underneath is tappable at once (no blocking); a photo just taken flashes its tile once, not on later redraws;
  - off: none of that animates; the viewer closes instantly; nothing waits.
NOT a phone test (feel and speed on Android 10 to be judged by B).

Run:  python3 tests/e2e_motion.py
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
    os.makedirs('/tmp/smg-motion', exist_ok=True)
    for i in range(3): open(f'/tmp/smg-motion/{i}.jpg', 'wb').write(m.make_jpeg((60 + 50 * i, 90, 140), i + 2))
    httpd = m.serve(); base = f'http://localhost:{m.PORT}/'
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for mode in ('on', 'off'):
            ctx = b.new_context(viewport={'width': 400, 'height': 860})
            ctx.route('https://accounts.google.com/gsi/client', lambda r, q: r.fulfill(content_type='text/javascript', body=m.FAKE_GIS))
            page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e))); page.on('dialog', lambda d: d.accept())
            page.goto(base + '#/'); page.wait_for_selector('text=My Garage'); page.evaluate(f"localStorage.setItem('smg.motion', '{mode}')")
            page.evaluate(SEED + '(6)')
            page.goto(base + '#/settings'); page.goto(base + '#/'); page.wait_for_selector('.tile')
            check(page.evaluate("document.documentElement.dataset.motion") == mode, f'[{mode}] page marks Motion {mode} for the styles')
            tr = page.evaluate("getComputedStyle(document.querySelector('.tile')).transitionProperty")
            check(('transform' in tr) == (mode == 'on'), f'[{mode}] tile press transition {"present" if mode == "on" else "absent"} ({tr})')
            page.evaluate("(async () => { const b = [...document.querySelectorAll('button')].find(x => /Sync|Sign in/.test(x.textContent)); })()")
            # toast
            page.goto(base + '#/settings'); page.wait_for_selector('text=Settings')
            page.evaluate("(() => { const t = document.createElement('div'); })()")
            page.evaluate("(async () => { const mod = await import('./js/app.js').catch(() => null); })()")
            # use a real toast: Look section toggles show one; fall back to any toast on the name page
            page.goto(base + '#/typical'); page.wait_for_selector('.typsave'); page.locator('.typsave').click(); page.wait_for_selector('.toast')
            an = page.evaluate("getComputedStyle(document.querySelector('.toast')).animationName")
            check((an == 'smg-toast-in') == (mode == 'on'), f'[{mode}] toast fade+rise {"on" if mode == "on" else "off"} ({an})')
            # photo viewer (Gemini check page)
            page.evaluate("""(async () => { const idb = await import('./js/idb.js'); const st = await import('./js/store.js');
              const ms = (await idb.records.byEntity('models')).sort((a, b) => a.data.created_at.localeCompare(b.data.created_at));
              ms[0].data.display_name = ''; await idb.records.putMany([ms[0]]);
              await st.create('ai_log', { ai_log_id: 'ai_mo', prompt_version: 'names-v8' });
              await idb.meta.set('aiSuggest', { [ms[0].id]: { name: 'Motion car', code: '', notes: [], logId: 'ai_mo', pv: 5 } }); })()""")
            page.goto(base + '#/name'); page.wait_for_selector('.nl-row .nl-pair img')
            page.locator('.nl-row .nl-pair img').first.click(); page.wait_for_selector('.pviewer')
            van = page.evaluate("getComputedStyle(document.querySelector('.pviewer')).animationName")
            check((van == 'smg-fade-in') == (mode == 'on'), f'[{mode}] viewer fades in only with Motion on ({van})')
            page.locator('.pv-x').click()
            st = page.evaluate("(() => { const v = document.querySelector('.pviewer'); if (!v) return 'gone'; const pe = getComputedStyle(v).pointerEvents; const c = document.elementFromPoint(200, 430); return [v.classList.contains('closing'), pe, !!c && !c.closest('.pviewer')]; })()")
            if mode == 'on': check(st != 'gone' and st[0] and st[1] == 'none' and st[2], f'[on] viewer fades out without blocking taps underneath ({st})')
            else: check(st == 'gone', f'[off] viewer closes instantly ({st})')
            page.wait_for_timeout(300)
            check(page.locator('.pviewer').count() == 0, f'[{mode}] viewer removed after closing')
            # shutter flash in Quick capture: the tile of the photo just taken, once
            page.goto(base + '#/add'); page.wait_for_selector('text=Quick capture')
            with page.expect_file_chooser() as fc: page.locator('button.shot', has_text='Box front').first.click()
            fc.value.set_files('/tmp/smg-motion/0.jpg'); page.wait_for_selector('button.shot.done', timeout=15000)
            first = page.evaluate("document.querySelectorAll('button.shot.justshot').length")
            check(first == 1, f'[{mode}] photo just taken: its tile marked once ({first})')
            jan = page.evaluate("(() => { const t = document.querySelector('button.shot.justshot'); return t ? getComputedStyle(t).animationName : 'none'; })()")
            check((jan == 'smg-shutter') == (mode == 'on'), f'[{mode}] shutter flash {"plays" if mode == "on" else "stays still"} ({jan})')
            page.goto(base + '#/settings'); page.goto(base + '#/add'); page.wait_for_selector('button.shot.done')
            check(page.evaluate("document.querySelectorAll('button.shot.justshot').length") == 0, f'[{mode}] no flash again on a later redraw')
            check(not errors, f'[{mode}] no page errors {errors[:2]}')
            ctx.close()
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAIL'); sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
