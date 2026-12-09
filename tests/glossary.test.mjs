// Unit tests for js/glossary.js (s1-0.103.0): every term is complete, unique, and still appears in the app.
import { readFileSync } from 'node:fs';
import { GLOSSARY, searchGlossary } from '../js/glossary.js';
let pass = 0, fail = 0;
const t = (name, cond) => { if (cond) pass++; else { fail++; console.log('FAIL', name); } };

t('has entries', GLOSSARY.length >= 15);
t('every entry has a term and a meaning of at least 20 characters', GLOSSARY.every(e => e.term && e.means && e.means.length >= 20));
t('terms are unique', new Set(GLOSSARY.map(e => e.term.toLowerCase())).size === GLOSSARY.length);
t('no technical words in meanings', GLOSSARY.every(e => !/API|IndexedDB|schema|sheet row|JSON|HTTP/i.test(e.means)));
t('the audit terms are all defined', ['Needs review', 'To check', 'Data health', 'Remove', 'Discard', 'Storage box', 'Car', 'MRP', 'Replacement value', 'Market value'].every(w => GLOSSARY.some(e => e.term === w)));

// Drift guard: a term that is a label on screen must still be in the app code (else the glossary explains a word that is gone).
const src = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8') + readFileSync(new URL('../js/health.js', import.meta.url), 'utf8');
for (const w of ['Needs review', 'To check', 'Data health', 'Box journey', 'Removed', 'Discard', 'Undo last car', 'Market value', 'Collection value', 'Replacement value', 'Possible match', 'Sealed']) {
  t(`"${w}" still appears in the app`, src.includes(w));
}
t('Data health bands match the app', /Excellent/.test(src) && /Getting there/.test(src) && /Needs work/.test(src) && /95/.test(src) && /80/.test(src) && /60/.test(src));
t('the Photo run "to check" rule matches the glossary', /nobarcode/.test(src));

t('empty search returns everything', searchGlossary('').length === GLOSSARY.length);
t('search finds by term', searchGlossary('mrp').some(e => e.term === 'MRP'));
t('search finds by meaning', searchGlossary('asking prices').some(e => e.term === 'Market value'));
t('every typed word must match', searchGlossary('mrp sticker').length >= 1 && searchGlossary('mrp zzqx').length === 0);
t('search ignores capitals', searchGlossary('DATA HEALTH').some(e => e.term === 'Data health'));
console.log(`glossary: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
