"""Developer test for s1-0.63.0 (B, 29 Nov): in a Gemini round the page lands on the paste box: right after sharing,
and every time you come back to the app from Gemini while a reply is still to paste. Not while you're typing in it,
and never when nothing is waiting. Simulated share and app switch; NOT a phone test.

Run:  python3 tests/e2e_pastejump.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e_mock as m
from perf_1500 import SEED
from playwright.sync_api import sync_playwright
from e2e_combine import MOCK

BACK = """() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
  document.dispatchEvent(new Event('visibilitychange')); }"""


def main():
    fails = []
    def check(c, msg):
        print(('PASS ' if c else 'FAIL ') + msg)
        if not c: fails.append(msg)
    httpd = m.serve(); base = f'http://localhost:{m.PORT}/'
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 400, 'height': 560}); ctx.add_init_script(MOCK)
        ctx.route('https://accounts.google.com/gsi/client', lambda r, q: r.fulfill(content_type='text/javascript', body=m.FAKE_GIS))
        page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(base + '#/'); page.wait_for_selector('text=My Garage'); page.evaluate("localStorage.setItem('smg.motion', 'off')")
        page.evaluate(SEED + '(8)')
        page.evaluate("""(async () => { const idb = await import('./js/idb.js'); const ms = await idb.records.byEntity('models');
          for (const r of ms) Object.assign(r.data, { display_name: '', product_code: '', product_code_cmp: '', colour_family: '', car_note: '' });
          await idb.records.putMany(ms); })()""")
        top = lambda: page.evaluate("Math.round(document.querySelector('.aicard').getBoundingClientRect().top)")
        page.goto(base + '#/name'); page.wait_for_selector('text=Names, codes, colours and notes from Gemini')
        page.wait_for_timeout(300); y0 = page.evaluate('scrollY'); page.evaluate(BACK); page.wait_for_timeout(400)
        check(page.evaluate('scrollY') == y0, 'coming back with nothing to paste: the page does not move')
        page.get_by_role('button', name='Do the next').first.click(); page.wait_for_selector('text=photos ready', timeout=20000)
        page.evaluate("window.scrollTo(0, document.body.scrollHeight)"); page.wait_for_timeout(100)
        page.get_by_role('button', name='Share to Gemini or Claude').click(); page.wait_for_selector('.pastehint'); page.wait_for_timeout(600)
        t = top(); check(0 <= t <= 110, f'after sharing: the paste box is at the top of the screen (card top {t}px)')
        check(page.evaluate("document.activeElement?.getAttribute('aria-label')") != 'Name', 'the one-car Name box does not grab focus (it scrolled the page past the paste box)')
        page.evaluate("window.scrollTo(0, document.body.scrollHeight)"); page.wait_for_timeout(100)
        before = top(); page.evaluate(BACK); page.wait_for_timeout(500); t = top()
        check(before != t and 0 <= t <= 110, f'coming back from Gemini: jumps to the paste box ({before}px -> {t}px)')
        page.focus('.aicard textarea'); page.evaluate("window.scrollTo(0, 0)"); page.wait_for_timeout(100)
        before = top(); page.evaluate(BACK); page.wait_for_timeout(500)
        check(top() == before, 'while typing in the paste box: no jump')
        check(not errors, f'no page errors {errors[:2]}')
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED')
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
