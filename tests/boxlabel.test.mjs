// Unit tests for js/boxlabel.js (s1-0.105.0): one box, one spelling.
import { canonBox, boxKey, sameBox, twoWayBoxes } from '../js/boxlabel.js';
import { readFileSync } from 'node:fs';
let fails = 0;
const eq = (a, b, msg) => { const ok = JSON.stringify(a) === JSON.stringify(b); console.log((ok ? 'PASS ' : 'FAIL ') + msg + (ok ? '' : `  got ${JSON.stringify(a)}  want ${JSON.stringify(b)}`)); if (!ok) fails++; };

eq(canonBox('Box 3'), 'Box 3', 'already right stays');
eq(canonBox('box 3'), 'Box 3', 'lower case');
eq(canonBox('BOX 3'), 'Box 3', 'upper case');
eq(canonBox('  Box   3 '), 'Box 3', 'extra spaces');
eq(canonBox('Box3'), 'Box 3', 'no space');
eq(canonBox('Box 03'), 'Box 3', 'leading zero');
eq(canonBox('Box 12'), 'Box 12', 'two digits');
eq(canonBox('Shelf  A'), 'Shelf A', 'other names only get tidy spaces');
eq(canonBox('Box 3 spare'), 'Box 3 spare', 'a longer name is not turned into Box 3');
eq(canonBox('Box A'), 'Box A', 'Box with a letter is left alone');
eq(canonBox(''), '', 'empty'); eq(canonBox(null), '', 'null'); eq(canonBox(undefined), '', 'undefined');
eq(boxKey('Box 3'), 'box 3', 'key is lower case');
eq(sameBox('Box 3', ' box  3'), true, 'same box');
eq(sameBox('Box 3', 'Box 30'), false, 'Box 3 is not Box 30');
eq(sameBox('', ''), true, 'two empties are the same (no box)');

eq(twoWayBoxes(['Box 1', 'Box 1', 'Box 2']), [], 'nothing odd, nothing listed');
eq(twoWayBoxes(['Box 3', 'box 3', 'Box 3']), [{ key: 'box 3', canon: 'Box 3', spellings: [{ label: 'Box 3', n: 2 }, { label: 'box 3', n: 1 }] }], 'one box written two ways');
eq(twoWayBoxes(['box 3']).map(g => g.canon), ['Box 3'], 'only the odd spelling exists: still listed, tidied to Box N');
eq(twoWayBoxes(['', null, '  ']), [], 'blank labels ignored');
eq(twoWayBoxes(['Shelf A', 'shelf a', 'shelf a']).map(g => g.canon), ['shelf a'], 'custom name: the most used spelling wins');
eq(twoWayBoxes(['Box 3 ', 'Box 3']).length, 1, 'trailing space counts as odd');

// Drift guard: the screens must use the helper, not raw labels
const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
eq(/import \{[^}]*canonBox[^}]*\} from '\.\/boxlabel\.js'/.test(app), true, 'app.js imports the helper');
eq(/async function boxesInUse\(\)[\s\S]{0,600}canonBox\(/.test(app), true, 'boxesInUse groups by the helper');
eq(/const boxesUsed = new Set\(copies\.map\(i => canonBox\(/.test(app), true, 'Garage header counts by the helper');
const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
eq(sw.includes("./js/boxlabel.js"), true, 'sw.js caches the helper');
process.exit(fails ? 1 : 0);
