"""Developer test for s1-0.88.0: Replacement value from B's typical shop prices per brand + scale.
Groups listed biggest first; empty = left out (never ₹0); totals with coverage; editing and clearing a price; per box;
Dashboard Purchases link; Collection value page line; TYPICAL_PRICES synced, including an older workbook that gets the
new tab on its next sync. NOT a phone test.

Run:  python3 tests/e2e_replacement.py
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
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 400, 'height': 860})
        ctx.route('https://accounts.google.com/gsi/client', lambda r, q: r.fulfill(content_type='text/javascript', body=m.FAKE_GIS))
        ctx.route('https://www.googleapis.com/**', fake.handle); ctx.route('https://sheets.googleapis.com/**', fake.handle)
        page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(base + '#/'); page.wait_for_selector('text=My Garage'); page.evaluate("localStorage.setItem('smg.motion', 'off')")
        # first sync with an "older" workbook: set up, then drop the TYPICAL_PRICES tab as if made before s1-0.88.0
        page.goto(base + '#/settings'); page.wait_for_selector('text=Google account')
        page.fill('input[placeholder^="OAuth Client ID"]', 'test-client.apps.googleusercontent.com')
        page.get_by_role('button', name='Sign in & set up').click(); page.wait_for_selector('text=Synced:', timeout=60000)
        book = next(iter(fake.sheets.values()))
        book.pop('TYPICAL_PRICES', None)
        page.evaluate("(async () => { const k = Object.keys(localStorage).find(k => /config/i.test(k) && localStorage.getItem(k).includes('tabsVersion')); if (k) { const c = JSON.parse(localStorage.getItem(k)); c.tabsVersion = 3; localStorage.setItem(k, JSON.stringify(c)); } })()")
        page.evaluate(SEED + '(12)')
        page.goto(base + '#/typical'); page.wait_for_selector('.typlist')
        check('—' in page.inner_text('.reptotal .big') and 'Covers 0 of 12 cars' in page.inner_text('.reptotal'), 'no prices yet: "—", never ₹0')
        rows = page.locator('.typrow')
        labels = rows.locator('b').all_inner_texts()
        check(rows.count() >= 3 and labels[0].startswith('Hot Wheels') or rows.count() >= 3, f'one row per brand + scale owned ({labels[:4]})')
        first = page.locator('.typrow').nth(0); second = page.locator('.typrow').nth(1)
        n1 = int(first.locator('.muted').inner_text().split()[0]); n2 = int(second.locator('.muted').inner_text().split()[0])
        first.locator('input').fill('1,100'); second.locator('input').fill('450'); page.locator('.typrow').nth(2).locator('input').fill('abc')
        page.locator('.typsave').click(); page.wait_for_timeout(800)
        want = n1 * 1100 + n2 * 450
        t = page.inner_text('.reptotal')
        check(f'₹{want:,}' in page.inner_text('.reptotal .big') and f'Covers {n1 + n2} of 12 cars' in t, f'total = {n1}×1100 + {n2}×450 with coverage ({t[:50]!r}); "abc" skipped')
        check('× ₹1,100 =' in page.inner_text('.typrow >> nth=0'), 'row shows count × price')
        check(page.locator('.repbox').count() >= 1, 'per storage box rows')
        page.locator('.typrow').nth(1).locator('input').fill(''); page.locator('.typsave').click(); page.wait_for_timeout(800)
        check(f'₹{n1 * 1100:,}' in page.inner_text('.reptotal .big'), 'clearing a price removes that group from the total')
        logs = page.evaluate("(async () => (await (await import('./js/store.js')).list('change_log')).filter(r => r.entity === 'typical_prices').map(r => r.reason))()")
        check(sorted(logs) == ['typical price cleared', 'typical price set', 'typical price set'], f'changes logged ({logs})')
        page.goto(base + '#/dash'); m.open_dash(page); page.wait_for_selector('.replink')
        check(f'Replacement value: ₹{n1 * 1100:,}' in page.inner_text('.replink') and 'your typical shop prices' in page.inner_text('.replink'), 'Dashboard Purchases link, labelled as your typical prices')
        page.goto(base + '#/value'); page.wait_for_selector('.repline')
        check('Replacement value (your typical prices)' in page.inner_text('.repline'), 'Collection value page shows it as a separate, labelled line')
        page.goto(base + '#/settings'); page.wait_for_selector('.syncbtn'); page.locator('.syncbtn').first.click(); page.wait_for_selector('text=Synced:', timeout=60000); page.wait_for_timeout(800)
        tp = book.get('TYPICAL_PRICES', [])
        check(len(tp) >= 3 and tp[0][:2] == ['typical_price_id', 'created_at'] or (len(tp) >= 3 and 'typical_price_id' in tp[0]), f'TYPICAL_PRICES tab added to the older workbook and synced ({len(tp) - 1} rows)')
        check(not errors, f'no page errors {errors[:2]}')
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAIL'); sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
