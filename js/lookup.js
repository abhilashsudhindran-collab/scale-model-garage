// "Do I have it?" (s1-0.75.0, B 30 Nov: "a search / quick scan for what I find online or at a shop, or a name, to see
// if I already have it"). Pure matching, no browser APIs, so it can be unit-tested. Everything runs on the phone's own
// copy of the collection, so it works offline in a shop.
//
// Rules:
// - Barcode (8-14 digits): exact match on saved barcodes. A barcode shared by several products (sharedBarcodes) is a
//   clue only, never a "yes" on its own (s1-0.65.0).
// - Product code: exact match (trim + upper-case, D11) on the product code or a second code. The same code with a
//   different ending (MGT00123-L vs -R, JKY27 vs JKY27-4B10) is shown as "same code, other version": a maybe.
// - Words: every word typed must appear in the car's name, brand, line, code or colour (start of a word, or one typo
//   for words of 5+ letters), and at least one in its own name or code ("Mini GT" alone lists nothing). If no car has
//   every word, cars with most of them (3+ words typed, at least 2 and 60% matching) are listed as a partial match. A "yes" needs an exact barcode or code; words only ever give a "maybe".
import { codeCmp, barcodeCmp } from './rules.js';

export function words(s) {
  return String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/['’]/g, '').split(/[^a-z0-9]+/).filter(Boolean);
}

// Edit distance of at most 1 (one letter added, dropped or changed).
export function oneEdit(a, b) {
  if (a === b) return true;
  const la = a.length, lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  let i = 0, j = 0, edits = 0;
  while (i < la && j < lb) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (la > lb) i++; else if (lb > la) j++; else { i++; j++; }
  }
  return edits + (la - i) + (lb - j) <= 1;
}

// Common short forms of car makes and names (s1-0.75.1, B 30 Nov: "vw" should also find "Volkswagen Corrado").
// Each group's words count as the same word, in both directions. Only well-known, unambiguous ones.
const SYNONYM_GROUPS = [
  ['vw', 'volkswagen'], ['merc', 'mercedes', 'benz'], ['chevy', 'chevrolet'], ['lambo', 'lamborghini'],
  ['caddy', 'cadillac'], ['beemer', 'bimmer', 'bmw'], ['vette', 'corvette'], ['landy', 'landrover'],
  ['alfa', 'alfaromeo'], ['aston', 'astonmartin'], ['rolls', 'rollsroyce'], ['mclaren', 'maclaren'],
];
const SYN = new Map(); SYNONYM_GROUPS.forEach(g => g.forEach(w => SYN.set(w, g)));
export const synonyms = (w) => SYN.get(w) || [w];
// A car's words plus joined forms of names written in parts ("GT-R" also as "gtr", "Land Rover" also as "landrover")
export function carWords(text) {
  const ws = words(text);
  const out = new Set(ws);
  for (const m of String(text || '').toLowerCase().matchAll(/[a-z0-9]+(?:[-'.][a-z0-9]+)+/g)) out.add(m[0].replace(/[-'.]/g, ''));
  for (let i = 0; i + 1 < ws.length; i++) out.add(ws[i] + ws[i + 1]);
  return [...out];
}

// How well one typed word matches a car's words: 3 = whole word, 2 = start of a word, 1 = one typo, 0 = no match.
// The word's short forms count too (vw = volkswagen).
function wordScore(q, hay) {
  let best = 0;
  for (const alt of synonyms(q)) { best = Math.max(best, wordScore1(alt, hay)); if (best === 3) break; }
  return best;
}
// Where in a car each typed word was found, for the "why" line: ["name: koenigsegg", "keywords: koenigsegg"] (s1-0.99.3)
const FIELD_LABELS = [['display_name', 'name'], ['product_code', 'code'], ['colour_name', 'colour'], ['variant', 'variant'], ['series', 'series'], ['release_year', 'year'], ['keywords', 'keywords']];
export function matchedIn(qs, m, brandLine = '') {
  const out = [];
  const fields = [...FIELD_LABELS.map(([k, label]) => [label, m[k]]), ['brand', brandLine]];
  for (const q of qs) {
    let best = null;
    for (const [label, val] of fields) {
      if (!val) continue;
      const ws = carWords(val);
      const sc = wordScore(q, ws);
      if (!sc || (best && best.sc >= sc)) continue;
      const w = ws.find(x => x === q) || ws.find(x => x.startsWith(q)) || ws.find(x => oneEdit(q, x.length > q.length + 1 ? x.slice(0, q.length) : x)) || ws.find(x => synonyms(q).includes(x)) || ws[0];
      best = { sc, text: `${label}: ${w}` };
    }
    if (best) out.push(best.text);
  }
  return [...new Set(out)];
}
function wordScore1(q, hay) {
  let best = 0;
  for (const w of hay) {
    if (w === q) return 3;
    if (w.startsWith(q) && (q.length >= 2 || /^\d$/.test(q))) best = Math.max(best, 2);
    else if (q.length >= 5 && !/^\d+$/.test(q) && oneEdit(q, w.length > q.length + 1 ? w.slice(0, q.length) : w)) best = Math.max(best, 1);
  }
  return best;
}

// Levenshtein distance, stopping early once it is above max (small words only).
export function editDistance(a, b, max = 2) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let rowMin = i;
    for (let j = 1; j <= b.length; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); rowMin = Math.min(rowMin, cur[j]); }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}
// Looser likeness for "closest options" (s1-0.75.1, B 30 Nov: "the closest options"): 0..1 per typed word.
function closeness(q, hay) {
  let best = 0;
  for (const alt of synonyms(q)) for (const w of hay) {
    if (w === alt) return 1;
    if (w.startsWith(alt) && alt.length >= 2) best = Math.max(best, 0.85);
    else if (alt.length >= 4 && w.length >= 4 && editDistance(alt, w.slice(0, alt.length + 1), 2) <= 2) best = Math.max(best, alt.length >= 6 || editDistance(alt, w, 1) <= 1 ? 0.7 : 0.5);
    else if (alt.length >= 3 && w.includes(alt)) best = Math.max(best, 0.6);
  }
  return best;
}

const baseCode = (c) => codeCmp(c).replace(/[-/ ]+[A-Z0-9]{1,5}$/, '');
export const looksLikeBarcode = (q) => /^\d[\d\s]{6,16}\d$/.test(String(q).trim()) && barcodeCmp(q).length >= 8 && barcodeCmp(q).length <= 14;
export const looksLikeCode = (q) => { const t = String(q).trim(); return /^[A-Za-z0-9#][A-Za-z0-9#\-/.]{2,19}$/.test(t) && /\d/.test(t) && !looksLikeBarcode(t); };

// models: live (not archived) MODELS rows; ids: PRODUCT_IDENTIFIERS; ownedBy: Map model_id → owned copies;
// names: { brand: {id: name}, line: {id: name} }; shared: Set of shared barcode value_cmp.
// Returns { verdict: 'yes' | 'maybe' | 'no' | 'empty', kind, hits: [{ model, why, exact, score }] (best first, max 12),
//   closest: up to 5 look-alikes when nothing matched ({ model, why, score }) }.
export function haveLookup(query, { models, ids = [], ownedBy = new Map(), names = { brand: {}, line: {} }, shared = new Set() }) {
  const q = String(query || '').trim();
  if (q.length < 2) return { verdict: 'empty', kind: 'empty', hits: [] };
  const hits = new Map(); // model_id → hit
  const add = (m, why, exact, score, found) => { const h = hits.get(m.model_id); if (!h || score > h.score) hits.set(m.model_id, { model: m, why, exact: exact || h?.exact || false, score, found: found || [] }); };
  const byId = new Map(models.map(m => [m.model_id, m]));
  const live = (i) => !i.deleted_at && byId.has(i.model_id);
  let kind = 'words';
  const closest = [];

  if (looksLikeBarcode(q)) {
    kind = 'barcode';
    const b = barcodeCmp(q);
    for (const i of ids) if (live(i) && i.identifier_type === 'barcode' && barcodeCmp(i.value_cmp || i.value_raw) === b) {
      const sh = shared.has(i.value_cmp);
      add(byId.get(i.model_id), sh ? 'same barcode, but this barcode is shared by several cars in a series' : 'same barcode', !sh, sh ? 60 : 100);
    }
  }
  if (looksLikeCode(q)) {
    kind = kind === 'barcode' ? 'barcode' : 'code';
    const c = codeCmp(q.replace(/^#/, '')), cb = baseCode(c);
    for (const m of models) {
      const mc = codeCmp(String(m.product_code || '').replace(/^#/, ''));
      if (!mc) continue;
      if (mc === c) add(m, 'same product code', true, 100);
      else if (cb.length >= 4 && baseCode(mc) === cb) add(m, `same code, other version (${m.product_code})`, false, 70);
    }
    for (const i of ids) if (live(i) && i.identifier_type === 'second_code' && codeCmp(i.value_raw) === c) add(byId.get(i.model_id), 'same second code', false, 65);
  }
  // Words: always tried (a code can also be part of a name), a "maybe" at best
  const qs = [...new Set(words(q))].filter(w => w.length >= 2 || /^\d$/.test(w));
  if (qs.length) {
    const partial = []; // most words match (Gemini's names are often longer than B's): used only when no car has every word
    const need = Math.max(2, Math.ceil(qs.length * 0.6));
    for (const m of models) {
      const own = carWords([m.display_name, m.product_code, m.colour_name, m.variant, m.series, m.release_year, m.keywords].filter(Boolean).join(' '));
      if (!own.length) continue; // a car with no name or code can't be found by words
      const hay = [...own, ...carWords([names.brand[m.brand_id], names.line[m.line_id]].filter(Boolean).join(' '))];
      const sc = qs.map(w => wordScore(w, hay));
      const matched = sc.filter(Boolean).length;
      if (!qs.some(w => wordScore(w, own))) continue; // at least one word in the car's own name or code, not only its brand
      if (matched < qs.length) { // not every word typed is there
        if (qs.length >= 3 && matched >= need) partial.push({ m, score: 5 + matched * 10 / qs.length, why: `${matched} of ${qs.length} words match` });
        continue;
      }
      const score = 10 + sc.reduce((a, b) => a + b, 0) * 5 / qs.length + (sc.some(x => x === 1) ? -5 : 0);
      add(m, sc.some(x => x === 1) ? 'similar name (one letter different)' : 'name matches', false, Math.min(55, score), matchedIn(qs, m, [names.brand[m.brand_id], names.line[m.line_id]].filter(Boolean).join(' ')));
    }
    if (!hits.size) for (const x of partial) add(x.m, x.why, false, x.score);
    // Nothing found: the closest cars by likeness, for B to look through (never a "maybe" on their own)
    if (!hits.size) {
      for (const m of models) {
        const own = carWords([m.display_name, m.product_code, m.colour_name, m.variant, m.series, m.release_year, m.keywords].filter(Boolean).join(' '));
        if (!own.length) continue;
        const hay = [...own, ...carWords([names.brand[m.brand_id], names.line[m.line_id]].filter(Boolean).join(' '))];
        const per = qs.map(w => closeness(w, hay));
        if (!qs.some(w => closeness(w, own) >= 0.5)) continue;
        const score = per.reduce((a, b) => a + b, 0) / qs.length;
        if (score >= 0.35) closest.push({ model: m, score, why: per.some(x => x === 1) ? 'some words match' : 'similar spelling' });
      }
      closest.sort((a, b) => b.score - a.score || String(a.model.display_name).localeCompare(String(b.model.display_name)));
      closest.splice(5);
    }
  }
  const list = [...hits.values()].sort((a, b) => b.score - a.score || (ownedBy.get(b.model.model_id)?.length || 0) - (ownedBy.get(a.model.model_id)?.length || 0) || String(a.model.display_name).localeCompare(String(b.model.display_name))).slice(0, 12);
  const verdict = list.some(h => h.exact) ? 'yes' : list.length ? 'maybe' : 'no';
  return { verdict, kind, hits: list, closest: list.length ? [] : closest };
}

// Gemini's answer for one photo ("Brand | Car name | Product code", s1-0.75.0): untrusted text, used only to fill the
// search. Tolerates a markdown table, a header row, bold marks and "-" for unknown. Returns { brand, name, code }.
export const HAVE_PROMPT = 'What die-cast model car is this? Reply with ONE line only, exactly in this form:\n'
  + 'Brand | Car name (make, model, version, livery) | Product code\n'
  + 'Example: Mini GT | Range Rover 1982 Camel Trophy | MGT00509-L\n'
  + 'Product code = the model\'s own catalogue number as printed (not the barcode digits). Write - for anything you cannot read. Do not guess. No other text.';
export function parseHaveAnswer(text) {
  const lines = String(text || '').replace(/\*\*/g, '').split(/\r?\n/).map(s => s.trim()).filter(Boolean)
    .filter(s => !/^\|?\s*:?-{3,}/.test(s) && !/^\|?\s*brand\s*\|/i.test(s));
  const clean = (s) => { const t = String(s || '').trim().replace(/^[-–—]+$/, '').replace(/^(["`“])(.*)(["`”])$/, '$2').trim(); return /^(n\/?a|unknown|none|-)$/i.test(t) ? '' : t; };
  const row = lines.find(s => s.split('|').filter(x => x.trim()).length >= 2);
  if (row) {
    const [brand = '', name = '', code = ''] = row.split('|').map(s => s.trim()).filter((s, i, a) => !(s === '' && (i === 0 || i === a.length - 1)));
    const c = clean(code).split(/\s+/)[0] || '';
    return { brand: clean(brand), name: clean(name), code: looksLikeCode(c) ? c : '' };
  }
  // Free text instead of the asked-for line: keep the words that can describe a car; only a long code-like word
  // (5+ characters, 2+ digits, e.g. MGT00509-L) is taken as a code, so "R34" stays part of the name.
  const one = lines[0] || '';
  const strip = (w) => w.replace(/^[(\[,."]+|[)\],.:;!?"]+$/g, '');
  const code = (one.split(/\s+/).map(strip).find(w => w.length >= 5 && (w.match(/\d/g) || []).length >= 2 && looksLikeCode(w)) || '');
  const FILLER = new Set(['this', 'that', 'looks', 'look', 'like', 'a', 'an', 'the', 'is', 'it', 'its', 'by', 'model', 'car', 'appears', 'to', 'be', 'of', 'i', 'think', 'seems', 'likely', 'die-cast', 'diecast', 'scale', 'from']);
  const name = one.split(/\s+/).map(strip).filter(w => w && w !== code && !FILLER.has(w.toLowerCase())).join(' ');
  return { brand: '', name, code };
}
