// To do lists (audit 7 Dec P1 #2; B chose these seven kinds of problem on 16 Dec).
// Pure grouping: each car appears once in every kind of problem it has. Tests come from app.js (same checks as the
// Garage filters), so a list's count is always the length of the list shown.
export const TODO_TYPES = [
  { key: 'names', label: 'Names', checks: ['noname'] },
  { key: 'codes', label: 'Codes', checks: ['nocode', 'nobarcode'] },
  { key: 'photos', label: 'Photos', checks: ['nophoto'] },
  { key: 'storage', label: 'Storage', checks: ['nobox'] },
  { key: 'brands', label: 'Brands, scale and colour', checks: ['nobrand', 'noscale', 'nocolour'] },
  { key: 'duplicates', label: 'Duplicates', checks: ['dupes'] },
  { key: 'sync', label: 'Sync', checks: ['pending'] },
];

// rows: [{ id, data }]; tests: { checkKey: (row) => boolean }
export function todoLists(rows, tests) {
  return TODO_TYPES.map((t) => ({ ...t, items: rows.filter((r) => t.checks.some((k) => tests[k] && tests[k](r))) }));
}
