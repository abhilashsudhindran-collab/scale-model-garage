// Unit tests for js/lookup.js ("Do I have it?", s1-0.75.0).
import { matchedIn, haveLookup, words, oneEdit, looksLikeBarcode, looksLikeCode, parseHaveAnswer, carWords } from '../js/lookup.js';
let pass = 0, fail = 0;
const t = (name, cond) => { if (cond) pass++; else { fail++; console.log('FAIL', name); } };
const M = (id, o) => ({ model_id: id, ...o });
const models = [
  M('m1', { display_name: 'Range Rover 1982 Camel Trophy Papua New Guinea Team USA (LHD)', brand_id: 'b_mgt', product_code: 'MGT00509-L', colour_name: 'Yellow' }),
  M('m2', { display_name: 'Lancia Delta HF Integrale Evoluzione Martini Racing (LHD)', brand_id: 'b_mgt', product_code: 'MGT00456-L' }),
  M('m3', { display_name: 'Nissan Skyline GT-R R34', brand_id: 'b_mgt', line_id: 'l_kh', product_code: 'KHMG197' }),
  M('m4', { display_name: "'65 Ford Galaxie", brand_id: 'b_hw', product_code: 'JKY29' }),
  M('m5', { display_name: 'Morris Mini & \'67 Austin Mini Pickup', brand_id: 'b_hw', product_code: 'HKF58' }),
  M('m6', { display_name: 'Nissan Silvia S15', brand_id: 'b_hw', product_code: 'HRT54' }),
  M('m7', { display_name: '', brand_id: 'b_mgt', product_code: '' }),
];
const ids = [
  { model_id: 'm1', identifier_type: 'barcode', value_raw: '4895183674676', value_cmp: '4895183674676' },
  { model_id: 'm5', identifier_type: 'barcode', value_raw: '6947731045358', value_cmp: '6947731045358' },
  { model_id: 'm6', identifier_type: 'barcode', value_raw: '6947731045358', value_cmp: '6947731045358' },
  { model_id: 'm4', identifier_type: 'second_code', value_raw: '4B10', value_cmp: '4B10' },
  { model_id: 'm2', identifier_type: 'barcode', value_raw: '012345678905', value_cmp: '0012345678905' },
];
const names = { brand: { b_mgt: 'Mini GT', b_hw: 'Hot Wheels' }, line: { l_kh: 'Kaido House' } };
const ctx = { models, ids, names, shared: new Set(['6947731045358']), ownedBy: new Map([['m1', [{}]], ['m2', [{}, {}]]]) };
const L = (q) => haveLookup(q, ctx);

t('words: accents, apostrophes, punctuation', JSON.stringify(words("'65 Ford Galaxíe (GT-R)")) === JSON.stringify(['65', 'ford', 'galaxie', 'gt', 'r']));
t('oneEdit', oneEdit('skylin', 'skyline') && oneEdit('lancai', 'lancia') === false && oneEdit('suprra', 'supra') && !oneEdit('supra', 'camry'));
t('looksLikeBarcode', looksLikeBarcode('4895183674676') && looksLikeBarcode('4 895183 674676') && !looksLikeBarcode('MGT00509'));
t('looksLikeCode', looksLikeCode('MGT00509-L') && looksLikeCode('jky29') && !looksLikeCode('Range Rover') && !looksLikeCode('4895183674676'));
t('empty', L('').verdict === 'empty' && L('a').verdict === 'empty');
let r = L('4895183674676'); t('barcode exact → yes', r.verdict === 'yes' && r.hits[0].model.model_id === 'm1' && r.kind === 'barcode');
r = L('12345678905 0'.replace(' ', '')); // not a real barcode of ours
t('unknown barcode → no', L('9999999999999').verdict === 'no');
r = L('012345678905'); t('12-digit UPC matches its 13-digit form', r.verdict === 'yes' && r.hits[0].model.model_id === 'm2');
r = L('6947731045358'); t('shared barcode → maybe, both cars listed', r.verdict === 'maybe' && r.hits.length === 2 && r.hits.every(h => /shared/.test(h.why)));
r = L('mgt00509-l'); t('code exact, any case → yes', r.verdict === 'yes' && r.hits[0].model.model_id === 'm1');
r = L('MGT00509-R'); t('same code other version → maybe', r.verdict === 'maybe' && r.hits[0].model.model_id === 'm1' && /other version/.test(r.hits[0].why));
r = L('MGT00509'); t('code without the -L → maybe (other version)', r.verdict === 'maybe' && r.hits[0].model.model_id === 'm1');
r = L('JKY29'); t('Hot Wheels code → yes', r.verdict === 'yes' && r.hits[0].model.model_id === 'm4');
r = L('range rover camel'); t('words in any case → maybe, the car first', r.verdict === 'maybe' && r.hits[0].model.model_id === 'm1');
r = L('camel range'); t('words in any order', r.hits[0]?.model.model_id === 'm1');
r = L('skylne'); t('one typo still finds it', r.hits[0]?.model.model_id === 'm3' && /one letter/.test(r.hits[0].why));
r = L('kaido skyline'); t('line name counts', r.hits[0]?.model.model_id === 'm3');
r = L('nissan'); t('several matches listed', r.hits.length === 2 && r.verdict === 'maybe');
r = L('nissan supra'); t('two words: every word must be there', r.verdict === 'no');
r = L('Nissan Silvia S15 Rocket Bunny'); t('longer name (Gemini): most words → partial maybe', r.verdict === 'maybe' && r.hits.length === 1 && r.hits[0].model.model_id === 'm6' && /3 of 5 words/.test(r.hits[0].why));
r = L('nissan silvia s15'); t('partial matches not shown when a full match exists', r.hits.length === 1 && r.hits[0].why === 'name matches');
r = L('ferrari 250 testa rossa'); t('partial needs 60%: nothing', r.verdict === 'no');
r = L('hot wheels galaxie'); t('brand words count', r.hits[0]?.model.model_id === 'm4');
r = L('65 galaxie'); t('numbers count', r.hits[0]?.model.model_id === 'm4');
r = L('mini'); t('a word must be in the car\'s own name: only the Morris Mini pack', r.hits.length === 1 && r.hits[0].model.model_id === 'm5');
r = L('mini gt range'); t('brand words narrow a name search', r.hits.length === 1 && r.hits[0].model.model_id === 'm1');
r = L('lancia'); t('owned copies do not change a words-only verdict', r.verdict === 'maybe');
r = L('ferrari'); t('nothing → no, no look-alikes for an unrelated word', r.verdict === 'no' && !r.hits.length && !r.closest.length);
r = L('corado'); t('two typos → no match but closest options', r.verdict === 'no' && !r.hits.length);
r = haveLookup('corado', { models: [M('c1', { display_name: "'95 Volkswagen Corrado VR6" }), M('c2', { display_name: 'Ford Mustang' })], names });
t('closest: Corrado for "corado" (one letter missing → also a typo match)', (r.hits[0] || r.closest[0])?.model.model_id === 'c1');
r = haveLookup('corrdo vr6 red', { models: [M('c1', { display_name: "'95 Volkswagen Corrado VR6" }), M('c2', { display_name: 'Ford Mustang' })], names });
t('found when not every word is there (partial match)', r.verdict === 'maybe' && r.hits[0].model.model_id === 'c1');
r = haveLookup('corrdo blue', { models: [M('c1', { display_name: "'95 Volkswagen Corrado VR6" }), M('c2', { display_name: 'Ford Mustang' })], names });
t('closest options when too few words match', r.verdict === 'no' && r.closest.length === 1 && r.closest[0].model.model_id === 'c1');
r = haveLookup('lancai integrale', { models: [M('l1', { display_name: 'Lancia Delta HF Integrale' }), M('l2', { display_name: 'Ford Mustang' })], names });
t('swapped letters still finds it (as a hit or closest)', (r.hits[0] || r.closest[0])?.model.model_id === 'l1');
t('closest empty when there are hits', L('nissan').closest.length === 0);
t('nameless cars never match words; brand alone needs a word from the name', !L('mini gt').hits.some(h => h.model.model_id === 'm7') && L('mini gt').hits.every(h => h.model.model_id === 'm3'));
{ const vw = haveLookup('vw', { models: [M('v1', { display_name: 'Eriba Puck & VW Beetle' }), M('v2', { display_name: "'95 Volkswagen Corrado VR6 & Horizon Hauler" }), M('v3', { display_name: 'Ford Mustang' })], names });
  t('vw finds VW and Volkswagen', vw.hits.length === 2 && vw.hits.every(h => h.model.model_id !== 'v3'));
  const vk = haveLookup('volkswagen beetle', { models: [M('v1', { display_name: 'Eriba Puck & VW Beetle' }), M('v2', { display_name: "'95 Volkswagen Corrado VR6" })], names });
  t('volkswagen finds VW too', vk.hits.length === 1 && vk.hits[0].model.model_id === 'v1');
  const ch = haveLookup('chevy', { models: [M('c1', { display_name: 'Chevrolet Corvette C8' }), M('c2', { display_name: 'Chevy Impala' })], names });
  t('chevy / chevrolet', ch.hits.length === 2);
  const mb = haveLookup('mercedes amg', { models: [M('b1', { display_name: 'Mercedes-Benz AMG GT' }), M('b2', { display_name: 'Merc AMG One' })], names });
  t('mercedes / merc / mercedes-benz', mb.hits.length === 2);
  t('carWords joins parts', carWords('Nissan GT-R R34').includes('gtr') && carWords('Land Rover Defender').includes('landrover'));
  t('gtr finds GT-R', L('gtr').hits[0]?.model.model_id === 'm3');
}
let a = parseHaveAnswer('Mini GT | Range Rover 1982 Camel Trophy | MGT00509-L');
t('answer: one line', a.brand === 'Mini GT' && a.name === 'Range Rover 1982 Camel Trophy' && a.code === 'MGT00509-L');
a = parseHaveAnswer('| Brand | Car name | Product code |\n|---|---|---|\n| **Hot Wheels** | \'65 Ford Galaxie | JKY29 |');
t('answer: markdown table with header', a.brand === 'Hot Wheels' && a.name === "'65 Ford Galaxie" && a.code === 'JKY29');
a = parseHaveAnswer('Tarmac Works | Porsche 911 GT3 R | -');
t('answer: unknown code', a.code === '' && a.name === 'Porsche 911 GT3 R');
a = parseHaveAnswer('This looks like a Nissan Skyline GT-R R34 by Mini GT.');
t('answer: free text kept as the name', /Skyline/.test(a.name) && a.code === '');
a = parseHaveAnswer('Mini GT | Lancia Delta | 4895183674676');
t('answer: barcode digits never taken as the code', a.code === '');
// Keywords (s1-0.76.0): Gemini's search words count as the car's own words
r = haveLookup('godzilla', { models: [M('k1', { display_name: 'Nissan Skyline GT-R R34', keywords: 'Skyline, GT-R, Godzilla, JDM, 1990s' }), M('k2', { display_name: 'Ford Mustang' })], names });
t('keywords: a nickname finds the car', r.hits.length === 1 && r.hits[0].model.model_id === 'k1');
r = haveLookup('camel trophy 4x4', { models: [M('k3', { display_name: 'Range Rover 1982', keywords: 'Range Rover, Camel Trophy, 4x4, rally' })], names });
t('keywords: several keyword words match together', r.hits.length === 1);

// "Found in" line (s1-0.99.3): says which field matched, so a surprise result can be explained
{
  const k = { model_id: 'k1', display_name: 'Pagani Huayra', series: 'Koenigsegg Specials', keywords: 'hypercar swedish' };
  t('found: series', matchedIn(['koenigsegg'], k).join() === 'series: koenigsegg');
  t('found: keywords', matchedIn(['hypercar'], k).join() === 'keywords: hypercar');
  t('found: name preferred when equal', matchedIn(['pagani'], k).join() === 'name: pagani');
  t('found: typo shows the car word', matchedIn(['koenigseg'], k).join() === 'series: koenigsegg');
  t('found: nothing', matchedIn(['zzzzz'], k).length === 0);
  const r = haveLookup('koenigsegg', { models: [k], ids: [], ownedBy: new Map(), names: { brand: {}, line: {} }, shared: new Set() });
  t('hit carries found', r.hits[0] && r.hits[0].found.join() === 'series: koenigsegg');
}
console.log(`${pass}/${pass + fail} passed`); if (fail) process.exit(1);
