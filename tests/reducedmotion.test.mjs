// s1-0.101.0: reduced motion lives in one place in css/app.css, and still names every animated thing the five older
// blocks used to stop. Add a selector to the block when you add an animation.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
const blocks = css.match(/@media \(prefers-reduced-motion: reduce\)\s*\{/g) || [];
assert.equal(blocks.length, 1, `one reduced-motion block (found ${blocks.length})`);
const start = css.indexOf('@media (prefers-reduced-motion: reduce)');
const block = css.slice(start, css.indexOf('\n}\n', start) + 3);
assert.ok(/animation-duration: \.01ms !important/.test(block) && /transition-duration: \.01ms !important/.test(block), 'global slow-to-nothing rule');
const stopAnim = ['.moment', '.moment *', '.shelf .boxtile', '.selck', '.chip::before', '.nl-row.flipin', '.sr-ticks i.c::after', '.journey li.next i', '.shelfbox', '.shelfbox .dot.pop', '.view-dash .bars .bt > span', '.boxlook .tub .dot'];
const stopTrans = ['.moment', '.moment *', '.shelf .boxtile', '.selck', '.chip::before', '.nl-row.flipin', '.cd-in', '.sr-img', '.shelfbox', '.shelfbox .dot.pop', '.view-dash .bars .bt > span'];
const rule = (prop) => (block.match(new RegExp(`([^{}]+)\\{[^{}]*${prop}: none !important`, 'g')) || []).join(' ');
const a = rule('animation'), t = rule('transition');
for (const sel of stopAnim) assert.ok(a.includes(sel), `animation stopped for ${sel}`);
for (const sel of stopTrans) assert.ok(t.includes(sel), `transition stopped for ${sel}`);
console.log('reducedmotion.test.mjs ok');
