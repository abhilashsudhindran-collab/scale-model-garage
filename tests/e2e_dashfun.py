"""Developer test for s1-0.61.0: Dashboard direction A "Living shelf". The hero count ends on the real number (count-up
when Moments are on, immediate when off), "+N this week", one shelf tile per storage box with coloured dots; tapping a
box lifts it and shows its details, Open goes to that box; Today's quests come from real counts and tick only at zero;
the next milestone card; the health ring ends on the score; Moments off → no animation. Fake data; NOT a phone test.

Run:  python3 tests/e2e_dashfun.py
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
        ev = page.evaluate
        page.goto(base + '#/'); page.wait_for_selector('text=My Garage')
        ev(SEED + '(12)')
        ev("""(async () => { const st = await import('./js/store.js'); const ms = await st.list('models');
          for (let i = 0; i < ms.length; i++) await st.update('models', ms[i].model_id, { colour_family: ['red', 'blue', 'white'][i % 3], display_name: i < 9 ? 'Car ' + i : '' }); })()""")
        n = ev("(async () => (await (await import('./js/store.js')).list('inventory')).filter(i => i.ownership_status === 'Owned').length)()")
        boxes = ev("(async () => new Set((await (await import('./js/store.js')).list('inventory')).map(i => i.storage_location).filter(Boolean)).size)()")
        page.goto(base + '#/dash'); m.open_dash(page); page.wait_for_selector('.card.hero'); page.wait_for_timeout(1500)
        big = page.inner_text('.card.hero .big').replace(',', '')
        check(big == str(n), f'count-up ends on the real number ({big} = {n})')
        check('this week' in page.inner_text('.card.hero'), '"+N this week" shown (seeded cars are new)')
        tiles = page.locator('.shelfbox').count()
        check(tiles >= boxes and tiles > 0, f'one shelf tile per storage box ({tiles} tiles, {boxes} boxes in use)')
        dots = page.locator('.shelfbox').first.locator('.dot').count()
        check(dots >= 1, f'a box fills with dots ({dots})')
        check(page.locator('.shelfinfo').is_hidden(), 'box details hidden until a box is tapped')
        page.locator('.shelfbox').nth(1).click(); page.wait_for_timeout(300)
        check(page.locator('.shelfbox.sel').count() == 1 and page.locator('.shelfinfo').is_visible(), 'tap: the box lifts and its details show')
        info = page.inner_text('.shelfinfo'); lab = info.split('\n')[0].split(' · ')[0]
        check('car' in info and ('filling' in info or 'packed' in info or 'empty' in info), f'details: cars and state ({info!r})')
        page.locator('.shelfbox.sel').click(); page.wait_for_timeout(200)
        check(page.locator('.shelfbox.sel').count() == 0 and page.locator('.shelfinfo').is_hidden(), 'tap again: closes')
        page.locator('.shelfbox').nth(1).click(); page.locator('.shelfinfo button', has_text='Open').click(); page.wait_for_selector('.tile')
        check(lab.lower() in page.inner_text('main').lower(), f'Open goes to that box ({lab})')
        page.goto(base + '#/dash'); m.open_dash(page); page.wait_for_selector('.card.quests'); page.wait_for_timeout(300)
        qt = page.inner_text('.card.quests')
        check('Name 3 cars with Gemini' in qt and 'Pack Box' in qt, f"quests from real counts ({qt[:120]!r})")
        # s1-0.83.0: "Today's quests" became "Next up": at most three actions, only things still to do
        check(page.locator('.card.nextup .quest').count() <= 3 and page.locator('.quest.done').count() == 0, 'Next up: at most 3 actions, none already done')
        page.locator('.quest', has_text='Name 3 cars').click(); page.wait_for_selector('text=Name them')
        check(True, 'a quest opens the place to do it')
        page.goto(base + '#/dash'); m.open_dash(page); page.wait_for_selector('.card.hero .heroms')
        mt = page.inner_text('.card.hero .heroms')  # s1-0.83.0: the milestone is a line in the hero
        check('Next milestone: 25 cars' in mt and 'to go' in mt, f'next milestone from the app\'s list ({mt!r})')
        page.wait_for_timeout(1400)
        ring = ev("(() => { const r = document.querySelector('.hl-ring'); return r ? [r.style.getPropertyValue('--p'), r.innerText] : null; })()")
        check(ring and ring[0].strip() + '%' == ring[1].strip(), f'health ring ends on the score {ring}')
        # Moments off: no animation, number immediately
        ev("localStorage.setItem('smg.motion', 'off')")
        page.goto(base + '#/settings'); page.goto(base + '#/dash'); m.open_dash(page); page.wait_for_selector('.card.hero')
        check(page.inner_text('.card.hero .big').replace(',', '') == str(n) and ev("!!document.querySelector('.still')"), 'Moments off: real number at once, no animations')
        check(page.locator('.dot.pop').count() == 0, 'Moments off: dots don\'t pop')
        check(not errors, f'no page errors {errors[:2]}')
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED'); sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
