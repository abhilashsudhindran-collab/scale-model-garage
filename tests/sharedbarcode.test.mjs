// Unit tests for shared barcodes (s1-0.65.0; B, 29 Nov: Hot Wheels Car Culture 2-packs carry one importer sticker
// barcode across the series). Code logic only; NOT a phone test.
import { sharedBarcodes, checkDuplicate } from '../js/rules.js';
let n = 0, fails = 0;
const eq = (a, b, msg) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) { fails++; console.log('FAIL', msg, JSON.stringify(a), '!=', JSON.stringify(b)); } };
const STICKER = '6947731045358';
const car = (id, code, extra = {}) => ({ model_id: id, brand_id: 'hw', code_namespace_id: 'hw', namespace_status: 'confirmed', product_code: code, display_name: '', ...extra });
const bc = (id, v = STICKER, extra = {}) => ({ identifier_type: 'barcode', model_id: id, value_cmp: v, value_raw: v, ...extra });

// 1. What counts as shared
eq([...sharedBarcodes([car('minis', 'HBK97'), car('nissans', 'HBK96')], [bc('minis'), bc('nissans')])], [STICKER], 'different codes → shared');
eq([...sharedBarcodes([car('a', 'HBK97'), car('b', 'hbk97 ')], [bc('a'), bc('b')])], [], 'same code (case/space ignored) → not shared');
eq([...sharedBarcodes([car('a', 'HBK97'), car('b', '')], [bc('a'), bc('b')])], [], 'one car without a code → not shared yet');
eq([...sharedBarcodes([car('a', 'HBK97'), car('b', 'HBK96', { deleted_at: 'x' })], [bc('a'), bc('b')])], [], 'archived car ignored');
eq([...sharedBarcodes([car('a', 'HBK97'), car('b', 'HBK96')], [bc('a'), bc('b', STICKER, { deleted_at: 'x' })])], [], 'removed barcode ignored');
eq([...sharedBarcodes([car('a', 'HBK97'), car('b', 'HBK96')], [bc('a'), { identifier_type: 'barcode', model_id: 'b', value_raw: '6 947731 045358' }])], [STICKER], 'raw value compared like a barcode');

// 2. The duplicate check
const both = [car('minis', 'HBK97'), car('nissans', 'HBK96')], ids = [bc('minis'), bc('nissans')];
let r = checkDuplicate(car('new', ''), both, ids, [STICKER]);
eq(r.possible.length, 0, 'a new pack with a known-shared barcode and no code yet: no false alarm');
r = checkDuplicate(car('new', 'HBK97'), both, ids, [STICKER]);
eq(r.exact.map(x => x.model_id), ['minis'], 'a second Minis pack is still caught, by its code');
const one = [car('minis', 'HBK97')], oneId = [bc('minis')];
r = checkDuplicate(car('new', 'HBK96'), one, oneId, [STICKER]);
eq(r.possible.length, 0, 'same barcode but a different code: different cars, no question');
r = checkDuplicate(car('new', ''), one, oneId, [STICKER]);
eq(r.possible.map(p => p.reason), ['same barcode'], 'first time, no code yet: still asks (can not tell yet)');
r = checkDuplicate(car('new', ''), [car('x', '')], [bc('x', '0027084120134')], ['0027084120134']);
eq(r.possible.map(p => p.reason), ['same barcode'], "a maker's own barcode works as before");

console.log(`${n - fails}/${n} passed`); if (fails) process.exit(1);
