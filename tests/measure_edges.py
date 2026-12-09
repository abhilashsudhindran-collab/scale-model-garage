"""Measuring script for "Find box edges" (D14's bar: right outline on at least 80% of ~20 real boxes, no false outlines on
plain backgrounds). Runs the app's own finder (js/edges.js) on every photo in a folder, draws the suggested outline on a
copy, and writes a contact sheet to judge by eye. It does not decide right or wrong: a person looks at the sheet.

Run:  python3 tests/measure_edges.py /path/to/photos [/path/to/output]
Output: <output>/sheet.jpg (all photos, outline drawn, numbered), <output>/results.json (corners and score per photo).
"""
import glob, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import e2e_mock as m
from PIL import Image, ImageDraw, ImageOps
from playwright.sync_api import sync_playwright

MAX = 288


def main():
    src = sys.argv[1] if len(sys.argv) > 1 else '/mnt/user-data/uploads'
    out = sys.argv[2] if len(sys.argv) > 2 else '/tmp/edges_out'
    os.makedirs(out, exist_ok=True)
    files = sorted(f for f in glob.glob(os.path.join(src, '*')) if f.lower().endswith(('.jpg', '.jpeg', '.png', '.webp')))
    httpd = m.serve(); base = f'http://localhost:{m.PORT}/'
    results = []; tiles = []
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        page = b.new_context().new_page(); page.goto(base + '#/'); page.wait_for_selector('text=My Garage')
        for n, f in enumerate(files, 1):
            im = ImageOps.exif_transpose(Image.open(f)).convert('RGB')  # as the phone shows it
            W, H = im.size; k = min(1, MAX / max(W, H)); sm = im.resize((max(8, round(W * k)), max(8, round(H * k))), Image.BILINEAR)
            gray = list(sm.convert('L').getdata())
            t = page.evaluate("""async ([g, w, h]) => { const e = await import('./js/edges.js'); const t0 = performance.now();
                const r = e.findBox(Float32Array.from(g), w, h); return { r, ms: performance.now() - t0 }; }""", [gray, sm.size[0], sm.size[1]])
            r = t['r']
            view = im.copy(); view.thumbnail((420, 420)); d = ImageDraw.Draw(view); vw, vh = view.size
            if r:
                pts = [(x * vw, y * vh) for x, y in r['quad']]
                d.line(pts + [pts[0]], fill=(255, 0, 255), width=4)
                for (x, y) in pts: d.ellipse((x - 6, y - 6, x + 6, y + 6), outline=(255, 255, 0), width=3)
            label = f"{n}  {'score ' + str(r['score']) if r else 'NO OUTLINE'}"
            d.rectangle((0, 0, 170, 22), fill=(0, 0, 0)); d.text((4, 4), label, fill=(255, 255, 255))
            tiles.append(view)
            results.append({'n': n, 'file': os.path.basename(f), 'found': bool(r), 'score': r and r['score'], 'corners': r and r['quad'], 'ms': round(t['ms'])})
        b.close()
    httpd.shutdown()
    cols = 4; rows = (len(tiles) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * 424, rows * 424), (30, 30, 30))
    for i, t in enumerate(tiles): sheet.paste(t, ((i % cols) * 424 + 2, (i // cols) * 424 + 2))
    sheet.save(os.path.join(out, 'sheet.jpg'), quality=85)
    json.dump(results, open(os.path.join(out, 'results.json'), 'w'), indent=1)
    found = sum(1 for r in results if r['found'])
    print(f'{len(results)} photos: outline suggested on {found}, nothing found on {len(results) - found}. Sheet: {out}/sheet.jpg')
    print('slowest', max((r['ms'] for r in results), default=0), 'ms')


if __name__ == '__main__':
    main()
