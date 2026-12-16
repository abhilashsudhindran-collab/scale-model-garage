// s1-0.107.0: the seven To do lists. Each car appears once per kind of problem it has; counts are list lengths.
import assert from 'node:assert/strict';
import { TODO_TYPES, todoLists } from '../js/todo.js';
assert.deepEqual(TODO_TYPES.map((t) => t.key), ['names', 'codes', 'photos', 'storage', 'brands', 'duplicates', 'sync']);
const rows = [
  { id: 'a', data: { nameless: true } },
  { id: 'b', data: { nameless: false } },
];
const tests = { noname: (r) => r.data.nameless, nocode: (r) => r.id === 'a', nobarcode: () => false, nophoto: () => false,
  nobox: () => true, nobrand: () => false, noscale: () => false, nocolour: (r) => r.id === 'b', dupes: () => false, pending: () => false };
const lists = Object.fromEntries(todoLists(rows, tests).map((l) => [l.key, l.items.map((r) => r.id)]));
assert.deepEqual(lists.names, ['a']);
assert.deepEqual(lists.codes, ['a']);
assert.deepEqual(lists.storage, ['a', 'b']);
assert.deepEqual(lists.brands, ['b']);
assert.deepEqual(lists.sync, []);
console.log('todo.test.mjs ok');
