// s1-0.109.0: what a device keeps when a backup was restored.
import assert from 'node:assert/strict';
import { carryOver } from '../js/carry.js';
const T0 = '2026-12-01T00:00:00Z', RESTORE = '2026-12-10T00:00:00Z', LATE = '2026-12-11T00:00:00Z';
const R = (entity, id, data = {}, o = {}) => ({ key: `${entity}:${id}`, entity, id, data: { updated_at: T0, version: '1', ...data }, dirty: 0, sync: { base: { version: '1', ...data } }, ...o });
const sheet = (...rs) => new Map(rs.map(r => [r.key, { ...r.data }]));
const keys = (rs) => rs.map(r => r.key).sort();
const A = R('models', 'A'), B = R('models', 'B', { brand_id: 'BR' }), BR = R('brands', 'BR'), iB = R('inventory', 'iB', { model_id: 'B' }), old = R('inventory', 'gone', { model_id: 'B', deleted_at: T0 });
const all = [A, B, BR, iB, old];
// nothing waiting: nothing kept
assert.deepEqual(carryOver(all, sheet(A), RESTORE), []);
// a new copy of a car the backup lacks brings the whole car and its brand, not its removed copies
const copy = R('inventory', 'i2', { model_id: 'B' }, { dirty: 1, sync: { base: null } });
let k = carryOver([...all, copy], sheet(A), RESTORE);
assert.deepEqual(keys(k), ['brands:BR', 'inventory:i2', 'inventory:iB', 'models:B']);
assert.ok(k.every(r => r.dirty === 1 && r.sync.base === null), 'sent as new rows');
// an unsynced edit of a car the backup has: merged field by field, and nothing else comes along
k = carryOver([{ ...A, dirty: 1, conflict: { fields: ['x'] } }, B, BR, iB], sheet(A), RESTORE);
assert.deepEqual(keys(k), ['models:A']); assert.equal(k[0].sync.base.version, '0'); assert.equal(k[0].conflict, undefined);
// removed here and not in the backup: stays out
assert.deepEqual(carryOver([{ ...B, dirty: 1, data: { ...B.data, deleted_at: LATE } }], sheet(A), RESTORE), []);
// synced to the old sheet after the restore: moved; without a restore time it is not
const late = R('models', 'L', { updated_at: LATE });
assert.deepEqual(keys(carryOver([late, B], sheet(A), RESTORE)), ['models:L']);
assert.deepEqual(carryOver([late], sheet(A)), []);
// history rows never pull a car along
assert.deepEqual(keys(carryOver([B, R('change_log', 'c', { record_id: 'B', model_id: 'B' }, { dirty: 1, sync: { base: null } })], sheet(A), RESTORE)), ['change_log:c']);
console.log('carry: all checks passed');
