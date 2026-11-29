// Unit tests for 2-packs and sets in Gemini's reply (s1-0.66.0). Uses B's real reply of 29 Nov (Hot Wheels Car
// Culture 2-packs): one row per car with the same Box number, codes written "HBL96 / HKF58". Code logic only.
import { parseAnswer, buildPrompt, PROMPT_VERSION } from '../js/ai.js';
let n = 0, fails = 0;
const eq = (a, b, msg) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) { fails++; console.log('FAIL', msg, JSON.stringify(a), '!=', JSON.stringify(b)); } };
const REAL = `| Box | Car name | Year | Product code | Brand | Colour | Note |
|---|---|---|---|---|---|---|
| Box 1 | BMW 3.0 CSL Race Car | 1973 | HBL96 / HKF58 | Hot Wheels (Car Culture 2-Pack) | White / Blue / Red (#12) | Homologation "Batmobile" coupe featuring iconic BMW Motorsport stripes and Goodyear sponsorship. |
| Box 1 | BMW M3 (E46) Race Car | 2001 | HBL96 / HKF58 | Hot Wheels (Car Culture 2-Pack) | White / Blue / Red (#3) | Inspired by the dominant V8-powered M3 GTR endurance racer livery. |
| Box 2 | '99 Honda Civic Type R (EK9) | 1999 | HBL96 / HRT54 | Hot Wheels (Car Culture 2-Pack) | Yellow / Black | Famous Spoon Sports tuning house demo livery with contrasting carbon-black hood. |
| Box 2 | Honda Civic Type R (FL5) | 2023 | HBL96 / HRT54 | Hot Wheels (Car Culture 2-Pack) | Blue / Yellow (#95) | Modern Spoon Sports endurance racing livery pairing signature blue and sunlight yellow. |
| Box 3 | Lamborghini Countach LP 5000 QV | 1988 | HBL96 / HRR74 | Hot Wheels (Car Culture 2-Pack) | Red | Quattrovalvole variant featuring four valves per cylinder and an iconic rear wing. |
| Box 3 | Lancia Stratos Zero | 1970 | HBL96 / HRR74 | Hot Wheels (Car Culture 2-Pack) | Silver | Marcello Gandini's ultra-low Bertone wedge concept that birthed the Stratos rally legend. |`;
const r = parseAnswer(REAL, 3).items;
eq(r.length, 3, 'three boxes, not six rows');
eq(r.map(x => x.name), ['BMW 3.0 CSL Race Car 1973 & BMW M3 (E46) Race Car 2001', "'99 Honda Civic Type R (EK9) 1999 & Honda Civic Type R (FL5) 2023", 'Lamborghini Countach LP 5000 QV 1988 & Lancia Stratos Zero 1970'], 'both cars in the name');
eq(r.map(x => x.code), ['HKF58', 'HRT54', 'HRR74'], 'series code HBL96 dropped, pack code kept');
eq(r[0].colour, 'White / Blue / Red (#12)', 'first car colour for the colour family');
eq(r[0].notes.filter(t => t.startsWith('Colour:')).length, 2, 'both colours in the notes');
eq(r[0].notes[0], '2 cars in this box (pack or set), saved as one entry: BMW 3.0 CSL Race Car 1973 & BMW M3 (E46) Race Car 2001', 'says it is a pack, with both names');
eq(r[0].carNote.includes('Batmobile') && r[0].carNote.includes('M3 GTR'), true, 'both notes kept');
// One car per box still works, and a code repeated on two boxes alone is still refused
const single = parseAnswer(`| Box | Car name | Year | Product code | Brand | Colour | Note |\n|---|---|---|---|---|---|---|\n| Box 1 | Honda N600 | 1972 | HRT81 | Hot Wheels | Red | - |\n| Box 2 | '65 Ford Galaxie | 1965 | HRT81 | Hot Wheels | Blue | - |`, 2).items;
eq(single.map(x => [x.name, x.code]), [['Honda N600 1972', ''], ["'65 Ford Galaxie 1965", '']], 'same lone code on two boxes still refused');
eq(single[0].notes.some(t => /pack or set/.test(t)), false, 'single cars are not called packs');
// Two different codes for one pack: not guessed
const two = parseAnswer(`| Box | Car name | Year | Product code | Brand | Colour | Note |\n|---|---|---|---|---|---|---|\n| Box 1 | Car A | - | HKF58 | Hot Wheels | Red | - |\n| Box 1 | Car B | - | HKF59 | Hot Wheels | Blue | - |`, 1).items;
eq([two[0].name, two[0].code], ['Car A & Car B', ''], 'two different codes for one pack → no code, note');
// One box only: "HBL96 / HKF30" can't be told apart → no code, note
const one = parseAnswer(`| Box | Car name | Year | Product code | Brand | Colour | Note |\n|---|---|---|---|---|---|---|\n| Box 1 | Car A | - | HBL96 / HKF30 | Hot Wheels | Red | - |\n| Box 1 | Car B | - | HBL96 / HKF30 | Hot Wheels | Blue | - |`, 1).items;
eq([one[0].code, one[0].notes.some(t => /two codes \(HBL96, HKF30\)/.test(t))], ['', true], 'one box with two codes: not guessed');
// s1-0.69.0: code copied with its printed suffix → code + second code; other brands' dashes untouched
const suf = parseAnswer(`| Box | Car name | Year | Product code | Brand | Colour | Note |\n|---|---|---|---|---|---|---|\n| Box 1 | Honda N600 | 1972 | JKY27-4B10 | Hot Wheels | Red | - |\n| Box 2 | Supra | - | MGT00999-L | Mini GT | Red | - |\n| Box 3 | X | - | PR64-240 | Para64 | Red | - |`, 3).items;
eq(suf.map(x => [x.code, x.codeSuffix || '']), [['JKY27', '4B10'], ['MGT00999-L', ''], ['PR64-240', '']], 'suffix split only for the Hot Wheels shape');
eq(buildPrompt([{ codeShot: true }], { combined: true }).includes('a close-up of its product code (right half)'), true, 'prompt says when the right half is a code close-up');
eq(buildPrompt([{}]).includes('write "JKY27-4B10", not "JKY27"'), true, 'prompt asks for the code with its suffix');
// Prompt asks for one row per box
eq(PROMPT_VERSION, 'names-v11', 'prompt version');
eq(buildPrompt([{}]).includes('still ONE row for that box'), true, 'prompt explains packs');
console.log(`${n - fails}/${n} passed`); if (fails) process.exit(1);
