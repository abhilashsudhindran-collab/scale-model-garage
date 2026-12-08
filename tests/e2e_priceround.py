"""Developer test for s1-0.87.0: Gemini price round on the Collection value page. Copy list → paste Gemini's table →
check page (rows without a link dropped, nothing ticked by default) → B ticks → Save. Only ticked sales are saved as
exact-match sold prices; with 2 recent ones the car gets an estimate (rule C18); other currency without a rate stays
"not computable"; Ask again. NOT a phone test (Gemini's real web answers are untested).

Run:  python3 tests/e2e_priceround.py
"""
import os, sys, datetime
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e_mock as m
from perf_1500 import SEED
from playwright.sync_api import sync_playwright

MOCK = "Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.__clip = t; }, readText: async () => window.__clip || '' }, configurable: true });"


def main():
    fails = []
    def check(c, msg):
        print(('PASS ' if c else 'FAIL ') + msg)
        if not c: fails.append(msg)
    d = lambda days: (datetime.date.today() - datetime.timedelta(days=days)).isoformat()
    httpd = m.serve(); base = f'http://localhost:{m.PORT}/'
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 400, 'height': 860}); ctx.add_init_script(MOCK)
        ctx.route('https://accounts.google.com/gsi/client', lambda r, q: r.fulfill(content_type='text/javascript', body=m.FAKE_GIS))
        page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(base + '#/'); page.wait_for_selector('text=My Garage'); page.evaluate("localStorage.setItem('smg.motion', 'off')")
        page.evaluate(SEED + '(3)')
        page.goto(base + '#/value'); page.wait_for_selector('.priceround')
        check('3 named cars have no estimate yet' in page.inner_text('.priceround') or '2 named cars have no estimate yet' in page.inner_text('.priceround'), f'named cars without an estimate are offered ({page.inner_text(".priceround")[:60]!r})')
        page.locator('.prgo').click(); page.wait_for_selector('textarea[aria-label="Prices answer"]')
        clip = page.evaluate('window.__clip')
        check('| # | Price | Currency | Sold date | Condition | Link |' in clip and 'SOLD' in clip and '1. Hot Wheels | Nissan Skyline #0 | MGT00000-L' in clip, 'the list is copied with the table format and the cars')
        reply = f"""| # | Price | Currency | Sold date | Condition | Link |
|---|---|---|---|---|---|
| 1 | 1500 | INR | {d(20)} | sealed | https://www.ebay.com/itm/111 |
| 1 | 1700 | INR | {d(60)} | sealed | https://www.ebay.com/itm/222 |
| 1 | 900 | INR | {d(30)} | loose | https://www.ebay.com/itm/333 |
| 1 | 1600 | INR | {d(10)} | sealed | no link given |
| 2 | 20 | USD | {d(15)} | sealed | https://www.ebay.com/itm/444 |
| 3 | - | - | - | - | - |"""
        page.fill('textarea[aria-label="Prices answer"]', reply); page.locator('.pruse').click(); page.wait_for_selector('.prrow')
        check(page.locator('.prrow').count() == 4, f'4 sales with a link (the one without a link dropped) ({page.locator(".prrow").count()})')
        check(page.eval_on_selector_all('.prrow input[type=checkbox]', 'els => els.every(e => !e.checked)'), 'nothing ticked until B checks the sale')
        check(page.locator('.prrow a[target=_blank][rel*=noopener]').count() == 4, 'each sale has a safe "Open the sale" link')
        check('Gemini found no sold price with a link' in page.inner_text('.priceround'), 'car with "-" says nothing was found')
        boxes = page.locator('.prrow input[type=checkbox]')
        boxes.nth(0).check(); boxes.nth(1).check(); boxes.nth(3).check()   # B rejects the loose one (₹900); ticks the USD one with no rate
        page.locator('.prsave').click(); page.wait_for_timeout(900)
        ev = page.evaluate("(async () => (await (await import('./js/store.js')).list('price_evidence')).map(e => [e.evidence_type, e.price, e.currency, e.match_confirmed, e.source_name]).sort())()")
        check(len(ev) == 3 and all(e[0] == 'completed_sale' and e[3] == 'yes' and 'found by Gemini' in e[4] for e in ev) and not any(e[1] == '900' for e in ev), f'only ticked sales saved, as confirmed sold prices ({ev})')
        logs = page.evaluate("(async () => (await (await import('./js/store.js')).list('change_log')).filter(r => r.reason === 'sold price from Gemini, confirmed by B').length)()")
        check(logs == 3, 'each saved sale logged')
        page.wait_for_selector('.valtotal')
        t = page.inner_text('.valtotal')
        check('₹1,600' in page.inner_text('.valtotal .big') and 'Estimated for 1 of 3 cars' in t, f'car 1 now valued: middle of ₹1,500 and ₹1,700 ({t[:60]!r})')
        ask = page.get_by_role('button', name='Ask again for 2 cars still without an estimate')
        check(ask.count() == 1, 'cars still without an estimate can be asked again')
        check(not errors, f'no page errors {errors[:2]}')
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAIL'); sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
