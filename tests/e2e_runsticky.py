"""Developer test for s1-0.70.0 (B, 29 Nov): in a mixed box the brand picked for one car stays for the next cars
("Brand kept … · Change"), and the extra photos taken after the barcode on one car (Back, then Top) become the order
for the next cars: the big button walks through them, Skip for one car, Clear. NOT a phone test.

Run:  python3 tests/e2e_runsticky.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e_mock as m
from playwright.sync_api import sync_playwright

T = '/tmp/smg-sticky'


def main():
    fails = []
    def check(c, msg):
        print(('PASS ' if c else 'FAIL ') + msg)
        if not c: fails.append(msg)
    os.makedirs(T, exist_ok=True)
    for i, col in enumerate([(150, 90, 40), (40, 90, 150), (90, 150, 40), (200, 200, 60), (60, 60, 60), (120, 30, 160), (30, 160, 160), (160, 60, 60)]):
        open(f'{T}/{i}.jpg', 'wb').write(m.make_jpeg(col, i + 2))
    httpd = m.serve(); base = f'http://localhost:{m.PORT}/'
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 400, 'height': 860})
        ctx.route('https://accounts.google.com/gsi/client', lambda r, q: r.fulfill(content_type='text/javascript', body=m.FAKE_GIS))
        page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e))); page.on('dialog', lambda d: d.accept())
        def idle():
            for _ in range(80):
                if page.locator('.sidesaving').count() == 0: return
                page.wait_for_timeout(250)
        page.goto(base + '#/'); page.wait_for_selector('text=My Garage'); page.evaluate("localStorage.setItem('smg.motion', 'off')")
        k = [0]
        def pick(btn):
            with page.expect_file_chooser() as fc: btn.click()
            fc.value.set_files(f'{T}/{k[0] % 8}.jpg'); k[0] += 1
        def shoot(role):
            pick(page.locator('button.runshot', has_text=role)); page.wait_for_selector(f'text={role} ✓', timeout=15000); page.wait_for_timeout(600)
        def saved_new():
            page.wait_for_timeout(1500)
            if page.is_visible('text=Different model: save new'): page.get_by_role('button', name='Different model: save new').click(); page.wait_for_timeout(1200)
        models = lambda: page.evaluate("""(async () => { const st = await import('./js/store.js'); const br = await st.list('brands'); const ps = await st.list('photos');
          return (await st.list('models')).filter(m => !m.deleted_at).sort((a, b) => a.created_at.localeCompare(b.created_at)).map(m => [br.find(b => b.brand_id === m.brand_id)?.name || '', ps.filter(p => p.model_id === m.model_id).map(p => p.shot_role).sort().join(',')]); })()""")

        page.locator('.shelfhome .boxtile.newbox').click(); page.wait_for_selector('.boxcard')
        page.locator('.boxcard .chip', has_text='Mixed brands').click(); page.wait_for_timeout(300)
        page.locator('.boxcard .chip', has_text='Only 1:43').click(); page.wait_for_timeout(300)
        page.get_by_role('button', name='Fill Box 1').click(); page.wait_for_selector('.banner.fill')
        if page.is_visible('text=Done: start shooting'):
            page.get_by_role('button', name='Car visible', exact=True).click(); page.get_by_role('button', name='Done: start shooting').click(); page.wait_for_timeout(200)

        # Car 1: brand asked, picked; then Back and Top as extra photos (this teaches the order)
        shoot('Box front'); shoot('Barcode close-up'); page.wait_for_selector('text=Which brand is this car?')
        page.select_option('select[aria-label="Brand for this car"]', label='Mini GT'); saved_new()
        check(len(models()) == 1, 'car 1 saved after picking the brand')
        card = page.locator('.card.extras')
        pick(card.get_by_role('button', name='Back', exact=True)); page.wait_for_selector('text=Back added to car 1', timeout=15000); page.wait_for_timeout(500)
        pick(page.locator('.card.extras').get_by_role('button', name='Top', exact=True)); page.wait_for_selector('text=Top added to car 1', timeout=15000); page.wait_for_timeout(500)
        check('After the barcode: Back → Top' in page.inner_text('.seqrow'), 'the order Back → Top is remembered and shown')
        check(page.locator('button.runshot', has_text='Box front').count() == 1, 'car 1 does not repeat its own extras; next car can start')

        # Car 2: brand kept (no question), then the big button walks Back → Top
        check('Brand kept: Mini GT' in page.inner_text('.keptrow'), 'brand kept line shown for car 2')
        shoot('Box front'); shoot('Barcode close-up'); saved_new()
        check(len(models()) == 2 and models()[1][0] == 'Mini GT' and not page.is_visible('text=Which brand is this car?'), f'car 2 saved with the kept brand, no question ({models()})')
        nxt = page.locator('button.seqshot')
        page.locator('.keptrow, .seqrow').first.scroll_into_view_if_needed(); page.screenshot(path=f'{T}/seq.png')
        check(nxt.count() == 1 and 'Back of car 2' in nxt.inner_text() and page.locator('button.runshot', has_text='Box front').count() == 0, 'big button asks for Back of car 2 (next car waits)')
        pick(nxt); page.wait_for_selector('button.seqshot:has-text("Top of car 2")', timeout=15000)
        check(True, 'then Top of car 2')
        pick(page.locator('button.seqshot')); page.wait_for_selector('button.runshot:has-text("Box front")', timeout=15000)
        idle(); check('box_back' in models()[1][1] and 'box_top' in models()[1][1], f'car 2 has its Back and Top photos ({models()[1][1]})')

        # Car 3: Skip the order for this one car
        shoot('Box front'); shoot('Barcode close-up'); saved_new()
        page.get_by_role('button', name='Skip Back and Top for this car').click(); page.wait_for_timeout(300)
        check(page.locator('button.runshot', has_text='Box front').count() == 1 and 'Back → Top' in page.inner_text('.seqrow'), 'Skip: next car can start, order kept')

        # Change the brand: asked again for the next car
        page.locator('.keptrow').get_by_role('button', name='Change').click(); page.wait_for_timeout(300)
        shoot('Box front'); shoot('Barcode close-up')
        try: page.wait_for_selector('text=Which brand is this car?', timeout=8000); asked = True
        except Exception: asked = False
        check(asked, 'after Change the brand is asked again')
        page.select_option('select[aria-label="Brand for this car"]', label='Hot Wheels'); saved_new()
        check(models()[3][0] == 'Hot Wheels', 'new brand saved')
        page.get_by_role('button', name='Skip Back and Top for this car').click(); page.wait_for_timeout(300)
        check('Brand kept: Hot Wheels' in page.inner_text('.keptrow'), 'the new brand is kept from then on')

        # Clear the order
        page.locator('.seqrow').get_by_role('button', name='Clear').click(); page.wait_for_timeout(300)
        check(page.locator('.seqrow').count() == 0, 'Clear removes the order')
        check(not errors, f'no page errors {errors[:2]}')
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED')
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
