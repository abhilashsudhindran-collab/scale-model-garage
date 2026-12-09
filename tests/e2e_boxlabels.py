"""Developer test for s1-0.105.0: box labels that differ only in capitals or spaces are one box.
Fake Google; NOT a phone test.

Run:  python3 tests/e2e_boxlabels.py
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
    httpd = m.serve(); fake = m.FakeGoogle(); base = f'http://localhost:{m.PORT}/'
    dialogs = []
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 400, 'height': 860}, is_mobile=True, has_touch=True)
        ctx.route('https://accounts.google.com/gsi/client', lambda r, q: r.fulfill(content_type='text/javascript', body=m.FAKE_GIS))
        ctx.route('https://www.googleapis.com/**', fake.handle); ctx.route('https://sheets.googleapis.com/**', fake.handle)
        page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('dialog', lambda dl: (dialogs.append(dl.message), dl.accept()))
        page.goto(base + '#/'); page.wait_for_selector('text=My Garage')
        page.evaluate(SEED + '(12)')
        ev = lambda js: page.evaluate(js)

        # Every owned copy gets a label on purpose: three spellings of Box 3, two of Box 4, the rest no box
        ev("""(async () => { const st = await import('./js/store.js');
          const owned = (await st.list('inventory')).filter(i => i.ownership_status === 'Owned');
          const labels = ['Box 3', 'box 3', 'BOX  3', 'Box 4', 'box4'];
          for (const [k, i] of owned.entries()) await st.update('inventory', i.inventory_id, { storage_location: labels[k] || '' });
          await st.create('storage_boxes', { box_label: 'box 3', box_name: 'Mixed', box_size: 'M' }); })()""")
        page.reload(); page.wait_for_selector('text=My Garage'); page.wait_for_timeout(600)
        txt = page.locator('.ovtext').inner_text()
        check('2 storage boxes in use' in txt, f'Garage header counts two boxes, not five ({txt!r})')

        page.goto(base + '#/dash'); m.open_dash(page); page.wait_for_selector('.card.hero'); page.wait_for_timeout(800)
        hero = page.locator('.card.hero .muted').last.inner_text()
        check('2 storage boxes in use' in hero, f'Dashboard counts two boxes ({hero!r})')
        check(page.locator('.shelfbox').count() == 2, f'shelf has two tiles ({page.locator(".shelfbox").count()})')
        nums = [t.split('\n')[0] for t in page.locator('.shelfbox').all_inner_texts()]
        check(sorted(nums) == ['3', '4'], f'tiles are numbered 3 and 4, once each ({nums})')
        row = page.locator('.checkrow[data-todo="boxtwoways"]')
        check(row.count() == 1 and row.locator('b').inner_text().strip() == '2', 'Data health lists "Box labelled two ways" with 2 boxes')

        # Tidy: one tap, one question, nothing lost
        row.click(); page.wait_for_timeout(1200)
        check(len(dialogs) == 1 and 'written more than one way' in dialogs[0] and 'Box 3' in dialogs[0] and 'Box 4' in dialogs[0], 'one question names the boxes and the spellings')
        check('No car moves' in dialogs[0], 'the question says no car moves')
        got = ev("""(async () => { const st = await import('./js/store.js');
          const owned = (await st.list('inventory')).filter(i => i.ownership_status === 'Owned');
          const log = (await st.list('change_log')).filter(c => c.reason === 'box label tidied');
          const rec = (await st.list('storage_boxes'))[0];
          return { labels: owned.map(i => i.storage_location), log: log.length, rec: rec.box_label, name: rec.box_name }; })()""")
        want = ['Box 3', 'Box 3', 'Box 3', 'Box 4', 'Box 4'] + [''] * (len(got['labels']) - 5)
        check(got['labels'] == want, f'every label now one spelling ({got["labels"][:6]})')
        check(got['log'] == 4, f'each change is logged: 3 cars + the saved box ({got["log"]} entries; two cars were already right)')
        check(got['rec'] == 'Box 3' and got['name'] == 'Mixed', 'the saved box keeps its name and size, only its label is tidied')
        check(page.locator('.checkrow[data-todo="boxtwoways"]').count() == 0, 'the row is gone after the tidy')
        check(page.locator('.shelfbox').count() == 2, 'still two tiles')

        # A fresh two-way label after that shows the row again, and the car page does not offer Box 3 twice
        ev("""(async () => { const st = await import('./js/store.js');
          const i = (await st.list('inventory')).find(x => x.ownership_status === 'Owned' && !x.storage_location);
          await st.update('inventory', i.inventory_id, { storage_location: 'box 4 ' }); window.__mid = i.model_id; })()""")
        mid = ev('window.__mid')
        page.goto(base + f'#/item/{mid}'); page.wait_for_selector('text=Move', timeout=8000)
        page.get_by_role('button', name='Move to another box').first.click() if page.get_by_role('button', name='Move to another box').count() else page.locator('button:has-text("Move")').first.click()
        page.wait_for_selector('.movebox .chip', timeout=5000)
        chips = page.locator('.movebox .chip').all_inner_texts()
        check(sum(1 for c in chips if c.startswith('Box 4')) == 1, f'Move offers Box 4 once ({chips})')
        on = page.locator('.movebox .chip.on')
        check(on.count() == 1 and on.first.inner_text().startswith('Box 4'), 'the copy is shown inside Box 4 although stored as "box 4 "')

        check(not errors, f'no page errors {errors[:2]}')
        b.close()
    httpd.shutdown()
    print('\nFAILED' if fails else '\nALL PASS')
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
