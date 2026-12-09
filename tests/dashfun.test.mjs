// s1-0.61.0: Dashboard direction A helpers — this week, best week, next milestone + pace, quests, shelf dots.
import assert from 'node:assert/strict';
import { weekStats, nextMilestone, questList, shelfDots, nextActions, needsCheck } from '../js/dashfun.js';
const now = new Date('2026-11-29T12:00:00Z');
const ago = (d) => new Date(now.getTime() - d * 86400000).toISOString();
// this week vs earlier blocks
assert.deepEqual(weekStats([ago(1), ago(2), ago(3)], now), { thisWeek: 3, best: false }, 'first week ever is not "best week yet"');
assert.deepEqual(weekStats([ago(1), ago(2), ago(3), ago(9), ago(10)], now), { thisWeek: 3, best: true });
assert.deepEqual(weekStats([ago(1), ago(9), ago(10)], now), { thisWeek: 1, best: false });
assert.deepEqual(weekStats([ago(9), 'bad', ''], now), { thisWeek: 0, best: false }, 'nothing this week; bad dates ignored');
// milestone + pace
const M = [25, 50, 100, 250, 500, 750, 1000, 1500, 2000, 3000];
let ms = nextMilestone(312, M, [ago(1), ago(2), ago(8), ago(9)], now);
assert.equal(ms.target, 500); assert.equal(ms.toGo, 188); assert.equal(ms.weeks, 94, 'pace = 2 a week over active weeks');
assert.equal(nextMilestone(40, M, [], now).weeks, null, 'no recent pace → no week estimate');
assert.equal(nextMilestone(50, M, [], now).target, 100, 'exactly on a milestone → the next one');
assert.equal(nextMilestone(3200, M, [], now).target, 4000, 'beyond the list → next thousand');
// quests: done only at zero
let q = questList({ unnamed: 7, noBarcode: 14, noColour: 3, nextBox: { label: 'Box 6', cars: 18 } });
assert.deepEqual(q.map(x => x.key), ['name', 'barcode', 'pack']); assert.ok(q.every(x => !x.done));
assert.match(q[0].title, /Name 7 cars/); assert.match(q[1].title, /Add 14 barcodes/); assert.match(q[2].title, /Pack Box 6/);
q = questList({ unnamed: 0, noBarcode: 1, noColour: 2, nextBox: null });
assert.ok(q[0].done && !q[1].done); assert.match(q[1].title, /Add 1 barcode$/); assert.equal(q[2].key, 'colour');
q = questList({ unnamed: 0, noBarcode: 0, noColour: 0, nextBox: null });
assert.ok(q.every(x => x.done), 'all done');
// shelf dots: max 12, most common colour first, blanks neutral
const sw = (c) => c ? 'C:' + c : 'none';
assert.deepEqual(shelfDots([], sw), []);
let d = shelfDots(['red', 'red', 'blue'], sw); assert.deepEqual(d, ['C:red', 'C:red', 'C:blue']);
d = shelfDots(Array(40).fill('red').concat(Array(8).fill('')), sw);
assert.equal(d.length, 12); assert.equal(d[0], 'C:red'); assert.ok(d.filter(x => x === 'C:red').length >= 9 && d.includes('none'));
// Next up (s1-0.83.0): at most three, most useful first, nothing when all is done
assert.deepEqual(nextActions({ backupDue: false, unnamed: 0, review: 0, nextBox: null, gaps: [{ key: 'nocode', n: 0 }], pending: 0 }), [], 'all caught up → nothing');
let na = nextActions({ backupDue: true, unnamed: 4, review: 2, nextBox: { label: 'Box 3', cars: 12 }, gaps: [{ key: 'nocode', label: 'No product code', n: 9 }], pending: 1 });
assert.deepEqual(na.map(a => a.key), ['backup', 'name', 'review'], 'backup due, then names, then decisions; capped at 3');
na = nextActions({ unnamed: 0, review: 0, nextBox: null, gaps: [{ key: 'nocode', label: 'No product code', n: 2 }, { key: 'nocolour', label: 'No colour', n: 7 }], pending: 3 });
assert.deepEqual(na.map(a => a.key), ['gap:nocolour', 'sync'], 'the biggest gap only, then sync');
assert.equal(na[0].title, 'No colour: 7');
assert.equal(nextActions({ unnamed: 1 })[0].title, 'Name 1 car with Gemini', 'singular');
// "To check" (cv-03 R14, Medium rule): no name, or no barcode (unless marked none), or no colour
const full = { display_name: 'Porsche 911', colour_family: 'red' };
assert.equal(needsCheck(full, true), false, 'complete car → nothing to check');
assert.equal(needsCheck({ ...full, display_name: '  ' }, true), true, 'blank name');
assert.equal(needsCheck(full, false), true, 'no barcode');
assert.equal(needsCheck({ ...full, barcode_absent: 'yes' }, false), false, 'marked "no barcode" is fine');
assert.equal(needsCheck({ display_name: 'X', colour_family: '' }, true), true, 'no colour');
console.log('dashfun: all checks passed');
