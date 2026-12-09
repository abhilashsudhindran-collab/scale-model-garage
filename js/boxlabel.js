// One box, one spelling (s1-0.105.0). A storage box label is free text on each car, so "Box 3", "box 3",
// "Box  3" and "Box3" could count as four boxes. canonBox() gives them one spelling; boxKey() is the lower-case
// version used to compare and to look up a box's name or size. Anything that is not "Box <number>" (a shelf
// name, say) only has its spaces tidied: its capitals are kept for showing, but it still compares without them.
export const canonBox = (s) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim();
  const m = t.match(/^box ?(\d+)$/i);
  return m ? `Box ${Number(m[1])}` : t;
};
export const boxKey = (s) => canonBox(s).toLowerCase();
export const sameBox = (a, b) => boxKey(a) === boxKey(b);

// Labels in use that are written more than one way: [{ key, canon, spellings: [{ label, n }] }].
// `labels` is every box label as stored, one entry per car (or per saved box record). The spelling to keep is
// "Box N" for numbered boxes, otherwise the most used spelling (ties: the first one met).
export function twoWayBoxes(labels) {
  const by = new Map();
  for (const raw of labels) {
    const label = String(raw ?? '');
    if (!label.trim()) continue;
    const k = boxKey(label);
    const e = by.get(k) || { key: k, spellings: new Map(), tidy: new Map() };
    e.spellings.set(label, (e.spellings.get(label) || 0) + 1);
    const c = canonBox(label);
    e.tidy.set(c, (e.tidy.get(c) || 0) + 1);
    by.set(k, e);
  }
  const out = [];
  for (const e of by.values()) {
    const numbered = /^box \d+$/.test(e.key);
    const canon = numbered ? canonBox(e.key) : [...e.tidy.entries()].sort((a, b) => b[1] - a[1])[0][0];
    if ([...e.spellings.keys()].some(l => l !== canon)) out.push({ key: e.key, canon, spellings: [...e.spellings.entries()].map(([label, n]) => ({ label, n })) });
  }
  return out;
}
