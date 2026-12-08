"""Developer test for s1-0.83.0 (audit 7 Dec, P1 #2 + #3): Dashboard hierarchy and one To do list.
  - with 1,500 cars at 400 x 860, the first screen shows the hero and "Next up" with at most 3 actions;
  - at most 5 sections open by default; every folded section opens with one tap and keeps its content;
  - an opened section stays open on the next visit;
  - Collection insights is one tap away on its own page;
  - each To do row's count equals the length of the list it opens (40 cars, so no paging).
NOT a phone test.

Run:  python3 tests/e2e_dashorder.py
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
        for n_cars in (1500, 40):
            ctx = b.new_context(viewport={'width': 400, 'height': 860})
            ctx.route('https://accounts.google.com/gsi/client', lambda r, q: r.fulfill(content_type='text/javascript', body=m.FAKE_GIS))
            page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto(base + '#/'); page.wait_for_selector('text=My Garage'); page.evaluate("localStorage.setItem('smg.motion', 'off')")
            page.evaluate(SEED + f'({n_cars})')
            page.goto(base + '#/settings'); page.goto(base + '#/dash'); page.wait_for_selector('.card.nextup', timeout=60000); page.wait_for_timeout(400)
            tag = f'{n_cars} cars'
            if n_cars == 1500:
                hero = page.locator('.card.hero').bounding_box(); nu = page.locator('.card.nextup').bounding_box()
                acts = page.locator('.card.nextup .quest').count()
                check(hero and hero['y'] < 860, f'{tag}: hero on the first screen')
                check(nu and nu['y'] < 860, f'{tag}: Next up starts on the first screen (top {nu and round(nu["y"])} px)')
                check(1 <= acts <= 3, f'{tag}: Next up shows 1 to 3 actions ({acts})')
                page.screenshot(path='/tmp/dash-first.png')
                opened = page.evaluate("""[...document.querySelector('#view > .view').children].filter(e => (e.matches('.card') || e.matches('details')) && !(e.matches('details') && !e.open)).length""")
                check(opened <= 5, f'{tag}: at most 5 sections open by default ({opened})')
                secs = page.locator('details.dsec')
                keys = page.eval_on_selector_all('details.dsec', 'els => els.map(e => e.dataset.sec)')
                check(set(['money', 'dist', 'boxes']) <= set(keys), f'{tag}: Purchases, brand/scale and storage boxes are folded sections ({keys})')
                check(all(not o for o in page.eval_on_selector_all('details.dsec', 'els => els.map(e => e.open)')), f'{tag}: all folded by default')
                want = {'money': '.purchases', 'dist': '.barrow', 'boxes': '.shelfbox, .boxtile'}
                for k, sel in want.items():
                    page.locator(f'details.dsec[data-sec="{k}"] > summary').click(); page.wait_for_timeout(250)
                    check(page.locator(f'details.dsec[data-sec="{k}"]').locator(sel).first.is_visible(), f'{tag}: one tap opens "{k}" and shows its content')
                page.goto(base + '#/settings'); page.goto(base + '#/dash'); page.wait_for_selector('.card.nextup'); page.wait_for_timeout(300)
                check(page.evaluate("document.querySelector('details.dsec[data-sec=money]').open"), f'{tag}: an opened section stays open on the next visit')
                page.locator('a.insightslink').click(); page.wait_for_selector('text=Collection insights')
                check(page.url.endswith('#/insights') and page.locator('.facts .fact').count() >= 3, f'{tag}: insights one tap away on their own page')
            else:
                rows = page.eval_on_selector_all('.card.todo .checkrow', 'els => els.map(e => [e.dataset.todo, Number(e.querySelector("b").textContent.replace(/,/g, ""))])')
                check(len(rows) >= 2, f'{tag}: To do lists several kinds of problem ({rows})')
                check(len(set(r[0] for r in rows)) == len(rows), f'{tag}: one row per kind of problem')
                for key, n in rows:
                    if key == 'noname': continue  # opens the Name tab, not a Garage list
                    page.goto(base + '#/dash'); page.wait_for_selector('.card.todo')
                    page.locator(f'.card.todo .checkrow[data-todo="{key}"]').click(); page.wait_for_selector('.grid', timeout=15000); page.wait_for_timeout(400)
                    tiles = page.locator('.grid a.tile').count()
                    check(tiles == n, f'{tag}: To do "{key}" says {n}, its list has {tiles}')
                page.goto(base + '#/dash'); page.wait_for_selector('.card.todo')
                check(page.locator('.card.todo .reviewlink').count() == 1, f'{tag}: Needs review sits under To do as the decisions list')
                check(page.locator('.card.health').count() == 1 and page.locator('.stat').count() == 0 and page.locator("text=Today's quests").count() == 0, f'{tag}: one To do card replaces status tiles, quests and the separate lists')
            check(not errors, f'{tag}: no page errors {errors[:2]}')
            ctx.close()
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAIL'); sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
