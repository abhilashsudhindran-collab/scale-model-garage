"""Developer test for s1-0.71.0: auto photo enhancer. A dull photo is shown with an enhance filter in the Garage and on
its car page; "Show original" turns it off for that photo only; the Settings switch turns it off everywhere; the file
sent to Gemini is enhanced (different pixels, brighter). Fake data; NOT a phone test.

Run:  python3 tests/e2e_enhance.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e_mock as m
from perf_1500 import SEED
from playwright.sync_api import sync_playwright

SHARE = """
window.__shared = null; window.__clip = '';
navigator.canShare = (d) => !!(d && d.files && d.files.length);
navigator.share = async (d) => { const means = []; for (const f of d.files || []) { const bm = await createImageBitmap(f); const c = document.createElement('canvas'); c.width = 64; c.height = 48; const g = c.getContext('2d'); g.drawImage(bm, 0, 0, 64, 48);
  const px = g.getImageData(0, 0, 64, 48).data; let s = 0; for (let i = 0; i < px.length; i += 4) s += px[i] + px[i + 1] + px[i + 2]; means.push(s / (px.length / 4) / 3); }
  window.__shared = { n: (d.files || []).length, means, text: d.text }; };
Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t) => { window.__clip = t; }, readText: async () => window.__clip }, configurable: true });
"""

DULL = """(async () => { const st = await import('./js/store.js'); const idb = await import('./js/idb.js');
  const mk = async (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    for (let x = 0; x < w; x++) { const v = 40 + Math.round(x / w * 60); g.fillStyle = `rgb(${v + 12},${v + 6},${v - 10})`; g.fillRect(x, 0, 1, h); }
    return await new Promise(r => c.toBlob(r, 'image/jpeg', 0.92)); };
  const ms = (await st.list('models')).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const ph = (await st.list('photos')).filter(p => p.model_id === ms[0].model_id);
  for (const p of ph) { await idb.blobs.put(p.photo_id + ':thumb', await mk(160, 120)); await idb.blobs.put(p.photo_id + ':display', await mk(800, 600)); }
  return [ms[0].model_id, ms[0].primary_photo_id || ph[0].photo_id]; })()"""


def main():
    fails = []
    def check(c, msg):
        print(('PASS ' if c else 'FAIL ') + msg)
        if not c: fails.append(msg)
    httpd = m.serve(); base = f'http://localhost:{m.PORT}/'
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = b.new_context(viewport={'width': 400, 'height': 860}); ctx.add_init_script(SHARE); ctx.add_init_script("try { localStorage.setItem('smg.aiCombine', '0'); } catch (e) {}")
        ctx.route('https://accounts.google.com/gsi/client', lambda r, q: r.fulfill(content_type='text/javascript', body=m.FAKE_GIS))
        page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(base + '#/'); page.wait_for_selector('text=My Garage'); page.evaluate("localStorage.setItem('smg.motion', 'off')")
        page.evaluate(SEED + '(3)')
        mid, pid = page.evaluate(DULL)
        page.goto(base + f'#/item/{mid}'); page.wait_for_selector('.pdp-hero img'); page.wait_for_timeout(800)
        filt = page.evaluate("document.querySelector('.pdp-hero img').style.filter")
        check(filt.startswith('url("#enh') or filt.startswith('url(#enh'), f'car page photo enhanced ({filt[:30]})')
        check(page.evaluate("!!document.querySelector('svg defs filter[id^=enh]')"), 'SVG filter added to the page')
        tog = page.locator('.enhtog')
        check(tog.is_visible() and tog.inner_text() == 'Show original', 'before/after button shown')
        page.screenshot(path='/tmp/enh-on.png')
        tog.click(); page.wait_for_timeout(300)
        check(page.evaluate("document.querySelector('.pdp-hero img').style.filter") == '' and tog.inner_text() == '✨ Enhance', 'Show original: this photo plain')
        page.screenshot(path='/tmp/enh-off.png')
        tog.click(); page.wait_for_timeout(300)
        check(page.evaluate("document.querySelector('.pdp-hero img').style.filter") != '', 'Enhance again')
        # Gemini file: the shared photos are enhanced (brighter than the dull original)
        page.evaluate("""(async () => { const st = await import('./js/store.js'); for (const x of await st.list('models')) await st.update('models', x.model_id, { display_name: '', product_code: '', product_code_cmp: '' }); })()""")
        page.goto(base + '#/name'); page.wait_for_selector('text=Names, codes, colours and notes from Gemini')
        page.locator('button', has_text='with Gemini').first.click(); page.wait_for_selector('text=photos ready', timeout=20000)
        page.get_by_role('button', name='Share to Gemini or Claude').click()
        for _ in range(60):
            if page.evaluate('!!window.__shared'): break
            page.wait_for_timeout(250)
        means = page.evaluate('window.__shared.means')
        check(means[0] > 73 + 25, f'photo sent to Gemini is enhanced (dull 73 → {means[0]:.0f})')
        # Settings switch off → plain everywhere
        page.goto(base + '#/settings'); page.wait_for_selector('#enhChips')
        page.locator('#enhChips').get_by_role('button', name='Off').click(); page.wait_for_timeout(400)
        page.goto(base + f'#/item/{mid}'); page.wait_for_selector('.pdp-hero img'); page.wait_for_timeout(800)
        check(page.evaluate("document.querySelector('.pdp-hero img').style.filter") == '' and page.locator('.enhtog').count() == 0, 'switched off in Settings: no filter, no button')
        page.goto(base + '#/settings'); page.wait_for_selector('#enhChips')
        page.locator('#enhChips').get_by_role('button', name='On').click(); page.wait_for_timeout(300)
        page.goto(base + '#/'); page.wait_for_selector('.tile img'); page.wait_for_timeout(1200)
        n = page.evaluate("[...document.querySelectorAll('.tile img')].filter(i => i.style.filter.includes('enh')).length")
        check(n >= 1, f'Garage tiles enhanced too ({n})')
        check(not errors, f'no page errors {errors[:2]}')
        b.close()
    httpd.shutdown()
    print('\nALL PASS' if not fails else f'\n{len(fails)} FAILED')
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
