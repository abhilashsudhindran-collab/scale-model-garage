"""Developer test for s1-0.80.0 (audit 7 Dec, P1 #1 capture rhythm): in the Photo run the next photo button, Skip and
Save sit in a bar pinned above the bottom menu. Checks, at 400 x 860 and 360 x 640:
  - the next button is fully on screen after every photo and save, without the test scrolling;
  - the app never scrolls the page by itself during the run (scroll position unchanged after each photo / save);
  - once the photo order is taught (car 1: front, barcode, Back, Top), car 2 needs no scrolling at all;
  - the bar stays small (at most a third of the screen);
  - a wrong photo of the car just saved is removed from its tile (tile -> Remove, then the confirm).
NOT a phone test.

Run:  python3 tests/e2e_runbar.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e_mock as m
from playwright.sync_api import sync_playwright

T = '/tmp/smg-runbar'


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
        for (W, H) in [(400, 860), (360, 640)]:
            tag = f'{W}x{H}'
            ctx = b.new_context(viewport={'width': W, 'height': H})
            ctx.route('https://accounts.google.com/gsi/client', lambda r, q: r.fulfill(content_type='text/javascript', body=m.FAKE_GIS))
            page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e))); page.on('dialog', lambda d: d.accept())
            page.goto(base + '#/'); page.wait_for_selector('text=My Garage'); page.evaluate("localStorage.setItem('smg.motion', 'off')")
            k = [0]
            def idle():
                for _ in range(80):
                    if page.locator('.sidesaving').count() == 0: break
                    page.wait_for_timeout(250)
                page.wait_for_timeout(300)
            def bar_state():
                return page.evaluate("""(() => { const bar = document.querySelector('.runbar'); const btn = bar && (bar.querySelector('button.runshot') || bar.querySelector('button.wide'));
                  if (!btn) return null; const r = btn.getBoundingClientRect(), br = bar.getBoundingClientRect();
                  return { top: r.top, bottom: r.bottom, h: innerHeight, barH: br.height, text: btn.textContent.trim(), y: scrollY }; })()""")
            def on_screen(label):
                s = bar_state()
                ok = bool(s) and s['top'] >= 0 and s['bottom'] <= s['h']
                check(ok, f'{tag} {label}: next button on screen without scrolling ({s and [round(s["top"]), round(s["bottom"]), s["h"], s["text"]]})')
                return s
            def shoot_bar(expect_text):
                y0 = page.evaluate('scrollY')
                btn = page.locator('.runbar button.runshot')
                check(expect_text in btn.inner_text(), f'{tag} bar asks for "{expect_text}" ({btn.inner_text()!r})')
                box = btn.bounding_box(); cx, cy = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
                hit = page.evaluate(f"(() => {{ const e = document.elementFromPoint({cx}, {cy}); return !!e?.closest('.runbar'); }})()")
                check(hit, f'{tag} nothing covers the bar button')
                with page.expect_file_chooser() as fc: btn.click()  # already on screen, so Playwright does not scroll
                fc.value.set_files(f'{T}/{k[0] % 8}.jpg'); k[0] += 1
                page.wait_for_timeout(900); idle()
                return y0
            def same_scroll(y0, label):
                y1 = page.evaluate('scrollY')
                check(abs(y1 - y0) < 2, f'{tag} {label}: the app did not scroll the page ({y0} -> {y1})')

            page.locator('.shelfhome .boxtile.newbox').click(); page.wait_for_selector('.boxcard')
            page.locator('.boxcard .chip', has_text='Mixed brands').click(); page.wait_for_timeout(300)
            page.locator('.boxcard .chip', has_text='Only 1:43').click(); page.wait_for_timeout(300)
            page.get_by_role('button', name='Fill Box 1').click(); page.wait_for_selector('.banner.fill')
            if page.is_visible('text=Done: start shooting'):
                page.get_by_role('button', name='Car visible', exact=True).click(); page.get_by_role('button', name='Done: start shooting').click(); page.wait_for_timeout(200)
            page.evaluate('scrollTo(0, 0)'); page.wait_for_timeout(200)

            # ---- car 1: front, barcode, brand, then teach the order Back -> Top ----
            s = on_screen('start'); check(s and s['barH'] <= H / 3, f'{tag} bar is at most a third of the screen ({s and round(s["barH"])} px)')
            y0 = shoot_bar('Box front'); same_scroll(y0, 'after Box front'); on_screen('after Box front')
            y0 = shoot_bar('Barcode'); page.wait_for_selector('text=Which brand is this car?', timeout=15000)
            check(page.locator('.runbar').count() == 0 or page.locator('.runbar .savingcar').count() == 0, f'{tag} no "saving" line while the brand is still asked')
            pick = page.locator('.brandpick'); r = pick.bounding_box()
            check(r and r['y'] < H, f'{tag} brand question on screen ({r and round(r["y"])})')
            page.select_option('select[aria-label="Brand for this car"]', label='Mini GT'); page.wait_for_timeout(1500)
            if page.is_visible('text=Different model: save new'): page.get_by_role('button', name='Different model: save new').click(); page.wait_for_timeout(1200)
            page.wait_for_selector('text=Car 1 · saved ✓', timeout=15000)
            y_after_save = page.evaluate('scrollY')
            check(y_after_save > 0 or page.evaluate('document.documentElement.scrollHeight <= innerHeight + 2'), f'{tag} no jump to the top after the save (scrollY {y_after_save})')
            on_screen('after car 1 saved')
            # teach the order: Back, then Top (chips in the extras card: the one place a scroll is allowed)
            for side in ['Back', 'Top']:
                chip = page.locator('.card.extras').get_by_role('button', name=side, exact=True)
                with page.expect_file_chooser() as fc: chip.click()
                fc.value.set_files(f'{T}/{k[0] % 8}.jpg'); k[0] += 1
                page.wait_for_selector(f'text={side} added to car 1', timeout=15000); idle()
            on_screen('after extras on car 1')
            # Remove a wrong photo from the car just saved: tile -> Remove (+ confirm)
            n_before = page.locator('.card.lastcar .shot').count()
            page.get_by_role('button', name='Retake or remove: top').click(); page.wait_for_selector('.shotsel')
            page.locator('.shotsel').get_by_role('button', name='Remove').click(); page.wait_for_timeout(900)
            check(page.locator('.card.lastcar .shot').count() == n_before - 1, f'{tag} wrong photo removed from its tile ({n_before} -> {page.locator(".card.lastcar .shot").count()})')

            # ---- car 2: everything from the bar, no scrolling needed ----
            page.evaluate('scrollTo(0, 0)'); page.wait_for_timeout(200)
            scrolls0 = page.evaluate('scrollY')
            y0 = shoot_bar('Box front'); same_scroll(y0, 'car 2 Box front')
            y0 = shoot_bar('Barcode'); page.wait_for_timeout(1500)
            if page.locator('.brandpick select').count(): page.select_option('select[aria-label="Brand for this car"]', label='Mini GT'); page.wait_for_timeout(1500)
            else: check(page.is_visible('text=Brand kept'), f'{tag} car 2 keeps the brand from car 1 (no question)')
            if page.is_visible('text=Different model: save new'): page.get_by_role('button', name='Different model: save new').click(); page.wait_for_timeout(1200)
            page.wait_for_selector('text=Car 2 · saved ✓', timeout=15000)
            on_screen('car 2 saved')
            seq = page.locator('.runbar button.seqshot')
            check(seq.count() == 1 and 'Back of car 2' in seq.inner_text(), f'{tag} remembered order: bar asks for Back of car 2 ({seq.inner_text() if seq.count() else None!r})')
            check(page.locator('.runbar button.skip').count() == 1, f'{tag} Skip sits beside it in the bar')
            y0 = page.evaluate('scrollY')
            with page.expect_file_chooser() as fc: seq.click()
            fc.value.set_files(f'{T}/{k[0] % 8}.jpg'); k[0] += 1; page.wait_for_timeout(900); idle()
            same_scroll(y0, 'car 2 Back'); on_screen('car 2 after Back')
            nxt = page.locator('.runbar button.runshot')
            check(nxt.count() >= 1, f'{tag} bar still offers the next photo after Back')
            page.screenshot(path=f'{T}/{tag}-car2.png')
            check(not errors, f'{tag} no page errors {errors[:2]}')
            ctx.close()
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED')
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
