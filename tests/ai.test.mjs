// Unit tests for the AI copy-paste parser (run: node tests/ai.test.mjs). Code logic only, NOT a phone test.
import { noteParts, buildPrompt, parseAnswer, validCode, brandNote } from '../js/ai.js';

let fails = 0, n = 0;
const eq = (a, b, msg) => { n++; const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) { fails++; console.log('FAIL', msg, '\n got ', JSON.stringify(a), '\n want', JSON.stringify(b)); } };

const p = buildPrompt([{ brand: 'Mini GT', scale: '1:64' }, { brand: 'Pop Race' }]);
eq(p.includes('Box 2: photo 3 = box front, photo 4 = box back'), true, 'prompt numbers the photos per box');
eq(p.includes('| Box | Car name | Year | Product code | Brand | Colour |'), true, 'prompt asks for a table with known headings');

// The format we ask for
let r = parseAnswer('Box 1 | Nissan Skyline GT-R R34 | MGT00341-L | Mini GT\nBox 2 | Toyota AE86 | PR64-0161 | POP RACE', 2);
eq(r.items.map(i => [i.n, i.name, i.code, i.brand]), [[1, 'Nissan Skyline GT-R R34', 'MGT00341-L', 'Mini GT'], [2, 'Toyota AE86', 'PR64-0161', 'POP RACE']], 'standard lines');

// Chatty answer, markdown table, bold, dashes for unreadable, extra lines ignored
r = parseAnswer(`Sure! Here you go:
| Box | Name | Code | Brand |
|---|---|---|---|
| 1 | **Porsche 911 GT3 RS** | - | Tarmac Works |
| 2 | Honda NSX-R | T64G-TL017-SL | Tarmac |
Hope this helps.`, 2);
eq(r.items.map(i => [i.n, i.name, i.code]), [[1, 'Porsche 911 GT3 RS', ''], [2, 'Honda NSX-R', 'T64G-TL017-SL']], 'markdown table, bold and "-"');
eq(r.ignored >= 3, true, 'non-answer lines ignored');

// Number glued to the name, unreadable markers
r = parseAnswer('1. Range Rover 1981 Camel Trophy | n/a | unknown', 1);
eq([r.items[0].name, r.items[0].code, r.items[0].brand], ['Range Rover 1981 Camel Trophy', '', ''], '"1." prefix and n/a/unknown → empty');

// Safety: out-of-range numbers, junk codes, control characters, huge text
r = parseAnswer('Box 7 | Ghost | X1 | Y\nBox 1 | Car\u0007 name | =HYPERLINK("http://x") | Brand', 2);
eq(r.items.length, 1, 'box numbers beyond the batch ignored');
eq(r.items[0].name, 'Car name', 'control characters removed');
eq(r.items[0].code, '', 'formula-like code rejected');
eq(r.items[0].notes.length, 1, 'rejected code noted');
r = parseAnswer('Box 1 | ' + 'A'.repeat(500) + ' | HYW58 | Hot Wheels', 1);
eq(r.items[0].name.length, 120, 'name capped at 120 characters');
eq(parseAnswer('Box 1 | A | B | C\nBox 1 | D | E | F', 1).items[0].name, 'A', 'first answer per box wins');

eq(validCode('#18-38322'), true, 'Bburago code valid');
eq(validCode('MGT01311-L'), true, 'Mini GT code valid');
eq(validCode('<script>'), false, 'markup is not a code');
eq(brandNote('MINI GT', 'Mini GT'), '', 'same brand, different case: no note');
eq(brandNote('Kaido House', 'Mini GT').startsWith('AI read the brand'), true, 'different brand: note only');

// B's real Gemini reply (24 Nov, Toyota GR010): a labelled list, not the requested lines.
const gem = `* Car Name: Toyota GR010 Hybrid (Car #7, Toyota Gazoo Racing)
* Car Year: 2024
* Brand: Bburago (Race series)
* Scale: 1:43
* Product / Item Code: 18-38322
* Manufacture Date: 04/2026
* MRP: ₹ 1,750.00
* Importer: Creative Education (Bangalore)`;
r = parseAnswer(gem, 1);
eq(r.items.length, 1, 'Gemini labelled list: one box found');
eq(r.items[0].name, 'Toyota GR010 Hybrid 2024 (Car #7, Toyota Gazoo Racing)', 'Gemini list: name with year');
eq(r.items[0].code, '18-38322', 'Gemini list: product code');
eq(r.items[0].brand, 'Bburago (Race series)', 'Gemini list: brand (importer ignored)');
eq(brandNote(r.items[0].brand, 'Bburago'), '', 'Gemini list: same brand, no note');
const gemTags = `○ Car Name: Toyota GR010 Hybrid (Car #7, Toyota Gazoo Racing) box1-front.jpg
○ Brand: Bburago (Race series) box1-front.jpg +1
○ Product / Item Code: 18-38322 box1-back.jpg`;
r = parseAnswer(gemTags, 1);
eq(r.items[0].code, '18-38322', 'photo-name tags removed from values');
eq(r.items[0].brand, 'Bburago (Race series)', 'tag "+1" removed');
// Several boxes, labelled, with headings or only photo tags
r = parseAnswer(`**Box 1**\n- Car Name: Nissan Skyline\n- Product Code: MGT00341-L\n\n**Box 2:**\n- Model: Supra A80\n- Item No: KHMG001`, 2);
eq(r.items.map(i => i.code).join(','), 'MGT00341-L,KHMG001', 'labelled list with Box headings');
r = parseAnswer(`Car Name: Civic box2-front.jpg\nCode: 64-123 box2-back.jpg`, 3);
eq(r.items[0].n, 2, 'photo tag assigns the box when there are no headings');
eq(parseAnswer('Car Name: Civic', 3).items.length, 0, 'several boxes and no box marker: not guessed');
eq(parseAnswer('Box 1 | Supra | 64-1 | Mini GT\nCar Name: Other', 1).items[0].name, 'Supra', 'requested lines win over a labelled list');

// B's phone, 24 Nov 22:19: Gemini put the brand first, the car name in the code slot, the livery as brand
{
  const B = ['Hot Wheels', 'Mini GT', 'Tarmac Works', 'Pop Race', 'Bburago', 'Kaido House', 'Inno64', 'Majorette'];
  let x = parseAnswer('Box 1 | Kaido House × Mini GT | Nissan Skyline GT-R | Kaido Star Racing V1', 5, B).items[0];
  eq(x.name, 'Nissan Skyline GT-R Kaido Star Racing V1', 'brand in the name slot: car name + livery become the name');
  eq(x.brand, 'Kaido House × Mini GT', 'brand in the name slot: recognised as the brand');
  eq(x.code, '', 'no code given: none invented');
  x = parseAnswer('Box 1 | Kaido House × Mini GT | Nissan Skyline GT-R [R34] Kaido Star Racing V1 | KHMG197', 5, B).items[0];
  eq(x.code, 'KHMG197', 'code found in the last slot');
  eq(x.name, 'Nissan Skyline GT-R [R34] Kaido Star Racing V1', 'name found in the middle slot');
  x = parseAnswer('Box 1 | Mini GT | MGT00123-L | Toyota Supra (A80) 1997', 5, B).items[0];
  eq([x.name, x.code, x.brand].join(' / '), 'Toyota Supra (A80) 1997 / MGT00123-L / Mini GT', 'brand first, name last: sorted');
  x = parseAnswer('Box 1 | Hot Wheels | - | -', 5, B).items[0];
  eq(x.name, '', 'only a brand: no name');
  eq(x.notes.some(n => n.includes('no car name')), true, 'only a brand: noted for the user');
  x = parseAnswer('Box 1 | Toyota GR010 Hybrid 2024 (#7) | 18-38322 | Bburago', 5, B).items[0];
  eq([x.name, x.code, x.brand].join(' / '), 'Toyota GR010 Hybrid 2024 (#7) / 18-38322 / Bburago', 'correct order left as it is');
}

// B's phone, 24 Nov 22:26: same pattern, brand with extras + a long car name in the code slot + event as brand
{
  const B = ['Hot Wheels', 'Mini GT', 'Tarmac Works', 'Pop Race', 'Bburago', 'Kaido House', 'Inno64'];
  const x = parseAnswer('Box 1 | Mini GT (TSM Model) | Chevrolet Corvette Z06 GT3.R #4 | 2025 IMSA Daytona 24 Hrs — Corvette Racing by Pratt Miller Motorsports', 5, B).items[0];
  eq(x.brand, 'Mini GT (TSM Model)', 'brand with "(TSM Model)" recognised as the brand');
  eq(x.code, '', 'a car name is never taken as a code');
  eq(x.name.startsWith('Chevrolet Corvette Z06 GT3.R #4'), true, 'car name starts with the car');
  eq(x.name.includes('Daytona'), true, 'event/livery kept in the name');
  const y = parseAnswer('Box 1 | Mini GT | Chevrolet Corvette Z06 GT3.R #4 | MGT00999-L', 5, B).items[0];
  eq([y.name, y.code].join(' / '), 'Chevrolet Corvette Z06 GT3.R #4 / MGT00999-L', 'brand | car | code order sorted');
}

// B's phone, 24 Nov 22:38: "1995 Presentation" was taken as the code; the real code + barcode went into the name
{
  const B = ['Hot Wheels', 'Mini GT', 'Tarmac Works', 'Pop Race', 'Bburago', 'Kaido House', 'Inno64'];
  const x = parseAnswer('Box 3 | Mini GT (TSM Model) | McLaren F1 GTR | 1995 Presentation | MGT00988 840456393666', 5, B).items[0];
  eq(x.code, 'MGT00988', 'real code chosen, barcode digits dropped');
  eq(x.name, 'McLaren F1 GTR 1995 Presentation', 'year + word stays in the name');
  eq(x.brand, 'Mini GT (TSM Model)', 'brand recognised');
  const y = parseAnswer('Box 1 | Mini GT | McLaren F1 GTR 1995 Presentation | MGT00988 | Mini GT', 5, B).items[0];
  eq([y.name, y.code].join(' / '), 'McLaren F1 GTR 1995 Presentation / MGT00988', 'five parts with brand twice');
  const z = parseAnswer('Box 1 | McLaren F1 GTR 1995 Presentation | MGT00988 | Mini GT', 5, B).items[0];
  eq([z.name, z.code, z.brand].join(' / '), 'McLaren F1 GTR 1995 Presentation / MGT00988 / Mini GT', 'requested order still works');
}

// B's phone, 24 Nov 22:41: barcode digits ended up at the end of the name
{
  const B = ['Hot Wheels', 'Mini GT', 'Bburago', 'Kaido House'];
  for (const line of ['Box 4 | Mini GT (TSM Model) | Toyota Supra VeilSide Combat V-II Red | MGT00999 | 840456311691',
                      'Box 4 | Toyota Supra VeilSide Combat V-II Red 840456311691 | MGT00999 | Mini GT',
                      'Box 4 | Toyota Supra VeilSide Combat V-II Red | MGT00999 840456311691 | Mini GT',
                      'Box 4 | Toyota Supra VeilSide Combat V-II Red (840456311691) | MGT00999 | Mini GT']) {
    const x = parseAnswer(line, 5, B).items[0];
    eq([x.name, x.code].join(' / '), 'Toyota Supra VeilSide Combat V-II Red / MGT00999', 'no barcode in name or code: ' + line.slice(8, 60));
  }
  eq(parseAnswer('Box 1 | Ferrari 499P 2023 #51 | - | Bburago', 5, B).items[0].name, 'Ferrari 499P 2023 #51', 'years and race numbers kept');
}

// B's REAL Gemini reply (24 Nov 22:47): a table with its own headings, extra columns and notes below
{
  const r = parseAnswer(`| Box | Brand | Scale | Car Name | Year | Product Code | Color / Livery | Barcode / UPC |
|---|---|---|---|---|---|---|---|
| Box 1 | MINI GT (TSM Model) | 1:64 | Aston Martin DB10 (007 Spectre) | — | MGT00733 (or similar 007 release; sticker obscured) | Silver | 8 10152 14254 7 (partially blurred) |
| Box 2 | Pop Race | 1:64 | Mazda RX-7 RE-Amemiya | — | PR64-240 | Pink / Dark Blue (RE-Amemiya livery) | PR640240 (internal SKU) |
| Box 3 | Pop Race | 1:64 | Aston Martin Aramco AMR23 | 2023 (AMR23) | PR64-198 | British Racing Green (Aston Martin Aramco F1 Team) | 8 972027 000042 (partially blurred) |
| Box 4 | PARA64 | 1:64 | Cizeta-Moroder V16T (Lights down, LHD) | 1991 | PA-55483 | Rosso Diablo | 0 092999 554839 |
| Box 5 | PARA64 | 1:64 | De Tomaso Pantera (Lights down, LHD) | 1972 | PA-55644 | Red / Black | 0 092999 556446 |
Additional Packaging Notes
 * Box 1: Includes India import sticker (MRP: ₹1999.00, imported April 2026) and official Aston Martin hologram seal (0024727488).
 * Box 4: Marked 2022 Release 3 on the bottom edge; includes India import sticker (MRP: ₹1499.00, imported July 2023).
 * Box 5: Marked 2024 Release 2 on the bottom edge.
`, 5, ['Mini GT', 'Pop Race', 'Para64']);
  eq(r.items.map(i => [i.n, i.name, i.code, i.brand]), [
    [1, 'Aston Martin DB10 (007 Spectre)', '', 'MINI GT (TSM Model)'],
    [2, 'Mazda RX-7 RE-Amemiya', 'PR64-240', 'Pop Race'],
    [3, 'Aston Martin Aramco AMR23 2023', 'PR64-198', 'Pop Race'],
    [4, 'Cizeta-Moroder V16T (Lights down, LHD) 1991', 'PA-55483', 'PARA64'],
    [5, 'De Tomaso Pantera (Lights down, LHD) 1972', 'PA-55644', 'PARA64']], 'real Gemini table: every column read by its heading');
  eq(r.items[0].notes.some(n => n.includes("wasn't sure of the code")), true, 'unsure code ("or similar; sticker obscured") becomes a note, not a code');
  eq(r.items.every(i => !/\d{6,}/.test(i.name)), true, 'no barcode digits in any name');
  eq(r.items[3].colour, 'Rosso Diablo', 'colour column kept for later');
}

// B's 2nd REAL Gemini reply (24 Nov 23:01): "Item" column, assortment codes
{
  const r = parseAnswer(`| Item | Brand / Series | Car Name / Team | Scale / Set No. | Product Code |
|---|---|---|---|---|
| Box 1 | Hot Wheels Silver Series — Vintage Club 1968 | Custom '70 Honda N600 (Orange, Motul #2) | 1:64 (2/5) | HRT81 |
| Box 2 | Hot Wheels Silver Series — Vintage Club 1968 | '65 Ford Galaxie (Red/Gold, #65) | 1:64 (4/5) | HRT81 |
| Box 3 | Hot Wheels Premium — Formula 1 (2025) | Aston Martin Aramco Formula One Team (#18) | 1:64 | JKD87 (Asst. HRV11) |
| Box 4 | Hot Wheels Premium — Formula 1 (2025) | Oracle Red Bull Racing (#1) | 1:64 | JKD83 (Asst. HRV11) |
| Box 5 | WERK83 | Ferrari 250 Testa Rossa (#6) | 1:18 | W1800902 |`, 5, ['Hot Wheels', 'Mini GT']);
  eq(r.items.map(i => [i.n, i.name, i.code]), [
    [1, "Custom '70 Honda N600 (Orange, Motul #2)", ''],
    [2, "'65 Ford Galaxie (Red/Gold, #65)", ''],
    [3, 'Aston Martin Aramco Formula One Team (#18)', 'JKD87'],
    [4, 'Oracle Red Bull Racing (#1)', 'JKD83'],
    [5, 'Ferrari 250 Testa Rossa (#6)', 'W1800902']], '"Item" is the box column; Product Code column used');
  eq(r.items[0].notes[0].includes('same code (HRT81)'), true, 'same code on two boxes = assortment code: not pre-filled, explained');
  eq(r.items[2].code, 'JKD87', '"(Asst. HRV11)" left out of the code');
}

// s1-0.20.0: Note column (fun fact / history / pop culture / casting)
{
  const r = parseAnswer(`| Box | Car name | Year | Product code | Brand | Colour | Note |
|---|---|---|---|---|---|---|
| Box 1 | Aston Martin DB10 (007 Spectre) | 2015 | - | Mini GT | Silver | Pop culture: Built only for the James Bond film Spectre; it was never sold to the public. |
| Box 2 | McLaren F1 GTR 1995 Presentation | 1995 | MGT00988 | Mini GT | Orange | - |`, 5, ['Mini GT']);
  eq(r.items[0].carNote.startsWith('Pop culture: Built only'), true, 'note read from the Note column');
  eq(r.items[1].carNote, '', '"-" = no note');
  eq(r.items[0].colour, 'Silver', 'colour still read');
  eq(noteParts('Pop culture: Built for Spectre.').kind, 'pop', 'pop culture tag');
  eq(noteParts('History: Won Le Mans in 1995.').label, 'History', 'history tag');
  eq(noteParts('Casting: First Mini GT casting of this car.').kind, 'casting', 'casting tag');
  eq(noteParts('Fun fact - It has a centre seat.').body, 'It has a centre seat.', 'fun fact with a dash');
  eq(noteParts('Just a sentence.').label, 'Note', 'untagged note');
  const p = buildPrompt([{ brand: 'Mini GT', name: 'McLaren F1 GTR' }], { extras: true });
  eq(p.includes('| Note |') && p.includes('already named: McLaren F1 GTR') && p.includes('the Colour and the Note'), true, 'extras prompt asks for colour and note of named cars');
}

// B's 3rd REAL Gemini reply (25 Nov 11:24): Gemini's own headings, no Box column, no Colour/Note (instructions not pasted)
{
  const r = parseAnswer(`| Brand | Model Name | Year / Event | Scale | Product / Item Code | Additional Details |
|---|---|---|---|---|---|
| Bburago | Toyota GR010 Hybrid #7 (Toyota Gazoo Racing) | 2024 | 1:43 | 18-38322 | Race series; Mfg: 04/2026; MRP: ₹1,750.00 |
| Kaido House x Mini GT | Nissan Skyline GT-R (R34) Kaido Star Racing V1 #25 | — | 1:64 | KHMG197 | UPC: 840456303788 |
| Mini GT | Chevrolet Corvette Z06 GT3.R #4 (Corvette Racing by Pratt Miller Motorsports) | 2025 IMSA Daytona 24 Hrs | 1:64 | MGT01007 | UPC: 840456308310 |
| Mini GT | McLaren F1 GTR | 1995 Presentation | 1:64 | MGT00949 | UPC: 840456307863 |
| Mini GT | Toyota Supra VeilSide Combat V-I (Red) | — | 1:64 | MGT00999 | UPC: 840456311691 |`, 5, ['Mini GT', 'Bburago', 'Kaido House']);
  eq(r.items.map(i => [i.n, i.code]), [[1, '18-38322'], [2, 'KHMG197'], [3, 'MGT01007'], [4, 'MGT00949'], [5, 'MGT00999']], 'no Box column: rows in order; codes from "Product / Item Code"');
  eq(r.items[1].name, 'Nissan Skyline GT-R (R34) Kaido Star Racing V1 #25', '"Model Name" read as the name');
  eq(r.items.every(i => !i.carNote && !i.colour), true, '"Additional Details" (MRP, UPC) is never taken as a note');
  eq(buildPrompt([{}]).includes('Example row:') && buildPrompt([{}]).includes('Treasure Hunt'), true, 'prompt has an example row and asks for casting facts');
}

// B's phone 25 Nov 12:34: a long Gemini note was cut mid-word ("…between 195")
{
  const long = 'History: Featuring signature pontoon fenders for brake cooling, the 250 Testa Rossa won multiple World Sportscar Championships and Le Mans victories between 1958 and 1961, and is one of the most valuable classic cars ever sold at auction.';
  const r = parseAnswer(`| Box | Car name | Year | Product code | Brand | Colour | Note |\n|---|---|---|---|---|---|---|\n| Box 1 | Ferrari 250 Testa Rossa (#6) | 1958 | W1800902 | Werk83 | Red | ${long} |`, 5, ['Werk83']);
  eq(r.items[0].carNote, long, 'a long note is kept whole (no cut mid-word)');
  const huge = 'Fun fact: ' + 'word '.repeat(150);
  const r2 = parseAnswer(`| Box | Car name | Note |\n|---|---|---|\n| Box 1 | X Car | ${huge} |`, 5, []);
  eq(r2.items[0].carNote.endsWith('…') && r2.items[0].carNote.length <= 452 && !/wor…$/.test(r2.items[0].carNote), true, 'a very long note ends at a whole word with …');
}

{ // combined mode (s1-0.29.0): one picture per box, front left / back right
  const pc = buildPrompt([{ brand: 'Mini GT' }, { brand: 'Tarmac Works' }, {}], { combined: true });
  eq(/3 boxes, 3 photos/.test(pc), true, 'combined prompt counts one photo per box');
  eq(pc.includes('Box 2: photo 2 = box front (left half) and box back (right half)'), true, 'combined prompt: photo k = box k, front left, back right');
  eq(/front on the left and its back on the right/.test(pc), true, 'combined prompt explains the layout');
  const ps = buildPrompt([{}, {}]);
  eq(ps.includes('photo 3 = box front') && !/left half/.test(ps), true, 'separate prompt unchanged');
}

// s1-0.90.1: B's real Gemini answer (8 Dec, 18:54), a labelled list with "Catalogue Keywords:" and its value on the next line
{
  const g = `* Model: Koenigsegg Sadair's Spear (Jesko Odin / Sadair's Spear #7165)
 * Maker: Gryning Model (Resin 64)
 * Scale: 1:64
 * Color / Finish: Exposed Carbon Black with white and green accents
 * Edition: Limited Edition 031 / 199
Catalogue Keywords:
Koenigsegg, Sadair's Spear, Jesko, hypercar, Swedish, track car, carbon fiber, supercar, V8, Megacar, Odin
Would you like a deeper breakdown of the real-world car's history or custom fields formatted for your collection sheet?`;
  const r = parseAnswer(g, 1);
  const it = r.items[0] || {};
  eq(it.name, "Koenigsegg Sadair's Spear (Jesko Odin / Sadair's Spear #7165)", 'labelled: name from Model');
  eq(it.brand, 'Gryning Model (Resin 64)', 'labelled: brand from Maker');
  eq(/Koenigsegg/.test(it.keywords || '') && /Megacar/.test(it.keywords || '') && /hypercar/.test(it.keywords || ''), true, `labelled: keywords from the line after "Catalogue Keywords:" (${it.keywords})`);
  eq(/Would you like/.test(it.keywords || ''), false, 'labelled: only one line taken as keywords');
  eq(it.colour, 'Exposed Carbon Black with white and green accents', 'labelled: colour from Color / Finish');
  eq(it.carNote, 'Limited Edition 031 / 199', 'labelled: edition kept as a note');
  eq(it.code, '', 'labelled: "Catalogue Keywords" is not read as a product code');
  const same = parseAnswer('Name: Porsche 911\nKeywords: Porsche, 911, Carrera', 1).items[0];
  eq(/Carrera/.test(same.keywords), true, 'labelled: keywords on the same line');
}

console.log(fails ? `${fails} of ${n} AI parser tests FAILED` : `All ${n} AI parser tests passed`);
process.exit(fails ? 1 : 0);
