"""Developer test for s1-0.84.0: MRP round. Prepare → share (simulated) → paste Gemini's table → check page → Save.
Checks: one picture per car named car1..carN with the instructions; "-" rows come unticked; an edited amount is saved
as edited; only ticked cars change; MRP goes on the first owned copy, never on the price paid; totals show coverage
(collection, per storage box, Dashboard Purchases section); the car page shows and edits the MRP; "Ask again".
NOT a phone test (the real Gemini reading of stickers is untested).

Run:  python3 tests/e2e_mrp.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e_mock as m
from perf_1500 import SEED
from playwright.sync_api import sync_playwright

MOCK_SHARE = """
navigator.canShare = (d) => !!(d && d.files && d.files.length);
navigator.share = async (d) => { window.__shared = { n: (d.files || []).length, names: (d.files || []).map(f => f.name), text: d.text }; };
"""
REPLY = """| # | MRP | Mfg month | Import month |
|---|---|---|---|
| 1 | 799 | 04/2026 | 05/2026 |
| 2 | - | - | - |
| 3 | ₹1,299 | Mar 2025 | - |
| 4 | 450 | - | - |"""


def main():
    fails = []
    def check(c, msg):
        print(('PASS ' if c else 'FAIL ') + msg)
        if not c: fails.append(msg)
    httpd = m.serve(); base = f'http://localhost:{m.PORT}/'
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 400, 'height': 860}); ctx.add_init_script(MOCK_SHARE)
        ctx.route('https://accounts.google.com/gsi/client', lambda r, q: r.fulfill(content_type='text/javascript', body=m.FAKE_GIS))
        page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e))); page.on('dialog', lambda d: d.accept())
        page.goto(base + '#/'); page.wait_for_selector('text=My Garage'); page.evaluate("localStorage.setItem('smg.motion', 'off')")
        page.evaluate(SEED + '(4)')
        cars = page.evaluate("""(async () => { const st = await import('./js/store.js'); return (await st.list('models')).sort((a, b) => a.created_at.localeCompare(b.created_at)).map(m => m.model_id); })()""")
        page.evaluate("""(async (id) => { const st = await import('./js/store.js'); const c = (await st.list('inventory')).find(i => i.model_id === id); await st.update('inventory', c.inventory_id, { purchase_price: '650' }); })""", cars[0])
        inv = lambda: page.evaluate("""(async () => { const st = await import('./js/store.js'); const ms = (await st.list('models')).sort((a, b) => a.created_at.localeCompare(b.created_at)).map(m => m.model_id);
          const inv = await st.list('inventory'); return ms.map(id => { const c = inv.find(i => i.model_id === id); return [c.mrp_reference_amount || '', c.mfg_month_text || '', c.import_month_text || '', c.purchase_price || '']; }); })()""")

        page.goto(base + '#/mrp'); page.wait_for_selector('.mrpround')
        check('—' in page.inner_text('.mrptotal .big') and 'known for 0 of 4' in page.inner_text('.mrptotal'), 'no MRP yet: "—", never ₹0')
        check('4 cars have side photos' in page.inner_text('.mrpround'), 'all 4 cars waiting (they have a barcode-side photo)')
        page.locator('.mrpgo').click(); page.wait_for_selector('.mrpshare', timeout=20000)
        page.locator('.mrpshare').click(); page.wait_for_selector('textarea[aria-label="MRP answer"]', timeout=10000)
        sh = page.evaluate('window.__shared')
        check(sh and sh['n'] == 4 and sh['names'] == ['car1.jpg', 'car2.jpg', 'car3.jpg', 'car4.jpg'], f'one picture per car, named car1..car4 ({sh and sh["names"]})')
        check(sh and '| # | MRP | Mfg month | Import month |' in sh['text'] and 'Never guess' in sh['text'], 'instructions go with the pictures')
        log = page.evaluate("(async () => (await (await import('./js/store.js')).list('ai_log')).filter(l => l.prompt_version === 'mrp-v1').length)()")
        check(log == 1, 'AI_LOG records the round (mrp-v1)')
        page.fill('textarea[aria-label="MRP answer"]', REPLY); page.locator('.mrpuseans').click(); page.wait_for_selector('.mrprow')
        rows = page.locator('.mrprow')
        check(rows.count() == 4, f'check page lists the 4 cars ({rows.count()})')
        ticks = page.eval_on_selector_all('.mrprow input[type=checkbox]', 'els => els.map(e => e.checked)')
        check(ticks == [True, False, True, True], f'a "-" row comes unticked, the others ticked ({ticks})')
        check(inv()[0][0] == '', 'nothing saved before Save')
        page.locator('.mrprow').nth(2).locator('.mrpamt').fill('1300')   # B corrects Gemini's reading
        page.locator('.mrprow').nth(3).locator('input[type=checkbox]').uncheck()   # B is unsure: untick
        page.locator('.mrpsave').click(); page.wait_for_timeout(800)
        got = inv()
        check(got[0] == ['799', '04/2026', '05/2026', '650'], f'car 1: MRP and months saved; price paid untouched ({got[0]})')
        check(got[1][0] == '' and got[3][0] == '', f'"-" car and unticked car not saved ({got[1][0]!r}, {got[3][0]!r})')
        check(got[2][:2] == ['1300', '03/2025'], f'car 3: B\'s corrected amount saved ({got[2]})')
        reasons = page.evaluate("(async () => (await (await import('./js/store.js')).list('change_log')).filter(r => r.field === 'mrp_reference_amount').map(r => r.reason).sort())()")
        check(reasons == ['MRP from Gemini, checked by B', 'MRP from Gemini, edited by B'], f'each saved MRP logged, edits marked ({reasons})')
        page.wait_for_selector('.mrptotal')
        check('₹2,099' in page.inner_text('.mrptotal .big') and 'known for 2 of 4' in page.inner_text('.mrptotal'), f'total with coverage ({page.inner_text(".mrptotal")[:60]!r})')
        check(page.locator('.mrpbox').count() >= 2, 'per storage box totals listed')
        ask = page.get_by_role('button', name='Ask again for 2 cars with no MRP read')
        check(ask.count() == 1, 'cars asked but not saved can be asked again')
        ask.click(); page.wait_for_timeout(500)
        check('2 cars have side photos' in page.inner_text('.mrpround'), 'Ask again: those 2 cars wait for the next round')
        # Dashboard: inside Purchases (folded section)
        page.goto(base + '#/dash'); m.open_dash(page); page.wait_for_selector('.mrplink')
        t = page.inner_text('.mrplink')
        check('₹2,099' in t and 'known for 2 of 4' in t and 'not what you paid' in t, f'Dashboard Purchases: MRP with coverage and its meaning ({t!r})')
        # Storage box card: paid and MRP with coverage (car 1 is in Box 1: paid 650, MRP 799)
        page.goto(base + '#/box/1'); page.wait_for_selector('.boxcard .boxmoney')
        bm = page.inner_text('.boxcard .boxmoney')
        check('Paid ₹650' in bm and '(1 of 1 known)' in bm and 'MRP ₹799' in bm, f'box card: paid and MRP with coverage ({bm!r})')
        # Car page: the copy shows the MRP and can edit it
        page.goto(base + f'#/item/{cars[0]}'); page.wait_for_selector('.copyhead, details.copy')
        page.locator('details.copy').first.locator('summary').click(); page.wait_for_timeout(200)
        check(page.locator('details.copy input.mrpin').first.input_value() == '799', 'car page copy shows the MRP')
        page.locator('details.copy input.mrpin').first.fill('Rs. 849/-'); page.locator('details.copy').first.get_by_role('button', name='Save copy').click(); page.wait_for_timeout(600)
        check(inv()[0][0] == '849' and inv()[0][3] == '650', f'MRP edited on the car page, stored as an amount; price paid untouched ({inv()[0]})')
        check(not errors, f'no page errors {errors[:2]}')
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAIL'); sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
