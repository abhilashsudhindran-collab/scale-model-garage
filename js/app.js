// Scale Model Garage — Stage 1 (quick-capture slice, D22). Screens: Garage list · Add (quick capture) · Item · Settings.
import * as store from './store.js';
import { blobs, meta, records, requestPersistentStorage, storageEstimate } from './idb.js';
import { preparePhoto, pickPhoto } from './images.js';
import { liveScan, scanPhoto } from './barcode.js';
import { haveLookup, HAVE_PROMPT, parseHaveAnswer } from './lookup.js';
import { codeCmp, barcodeCmp, gtinCheckOk, assignNamespace, duplicateCheckStatus, checkDuplicate, searchMatch, sharedBarcodes } from './rules.js';
import { SHOT_ROLES, CONDITIONS, SCHEMA_VERSION, TABS, SYNCED_ENTITIES, headersFor } from './schema.js';
import { syncNow, isSyncing, tidyDuplicateRows, restoreNow } from './sync.js';
import { getClientId, setClientId, hasToken, signIn, tokenMinutesLeft, drive } from './google.js';
import { getConfig, seedLocal } from './setup.js';
import { newId, isId } from './ids.js';
import { resolveName, moreBrands, KNOWN_BRANDS, looksLike, normName } from './brands.js';
import { COLOUR_FAMILIES, familyFrom, familyLabel, familySwatch } from './colours.js';
import { weekStats, nextMilestone, questList, shelfDots, nextActions, needsCheck } from './dashfun.js';
import * as ev from './evidence.js';
import { RULE as VALUE_RULE, estimateFor, valueTotals, paperGain } from './valuation.js';
import { GLOSSARY, searchGlossary } from './glossary.js';
import { typicalKey, typicalMap, ownedGroups, replacementTotals, typicalNum, shopPriceMap } from './replacement.js';
import { PRICE_PROMPT_VERSION, PRICE_BATCH, buildPricePrompt, parsePriceAnswer, sourceOf, SHOP_PROMPT_VERSION, buildShopPrompt } from './priceround.js';
import { MRP_PROMPT_VERSION, MRP_BATCH, STICKER_ROLES, buildMrpPrompt, parseMrpAnswer, normaliseMrp, mrpTotals, paidTotals } from './mrp.js';
import { boxColour, lidText } from './boxlook.js';
import { enhanceParams, svgFilter, applyToImageData, parseLook, lookParams, lookIsPlain, isIdentity, LOOK_KEYS, IDENTITY } from './enhance.js';
import { newTimer, touch, seconds, paceFromTimes } from './timing.js';
import { straighten, validQuad, fineRotateQuad, fitScale } from './crop.js';
import { toCsv, zip, collectionRows } from './export.js';
import { runAudit } from './audit.js';
import { growthSeries, decadeOf, tallyBy, share } from './insights.js';
import { PRIORITIES, priorityRank, ownedMatches, safeUrl, priceNum } from './wishlist.js';
import { healthScore, healthWord } from './health.js';
import { todoLists } from './todo.js';
import { SORTS, sortCompare } from './sort.js';
import { buildReview } from './review.js';
import { suggestLine, cleanLineName } from './lines.js';
import { extractCodes, imagesOnly } from './share.js';
import { recheckTargets, runRecheck, recheckSummary } from './recheck.js';
import { EVENT_TYPES, DISPOSALS, eventLabel, copyMoney, splitByPrice, totals as moneyTotals, num as moneyNum } from './money.js';
import { driveIn, packed as packedMoment, checkMilestone, lightsHtml, motionOn, syncMotionAttr, MILESTONES } from './moments.js';
import { backupIfDue, backupNow, lastBackup, listBackups, photoBackupLocal, photoBackupFromSheet, recordPhotoBackup } from './backup.js';
import { plainError } from './plainerr.js';
import { canonBox, boxKey, sameBox, twoWayBoxes } from './boxlabel.js';
import { photoBackupDue, folderSizeGB, newest, EVERY_DAYS } from './photobackup.js';
import { LOOKUP_KIND, INBOX_KIND, FORMAT as HELPER_FORMAT, LOOKUP_ENTITIES, buildLookup, helperBoxes, boxRecords, planImport, applyPlan, unzip, fileText, photoPath, PHOTO_VARIANTS, cleanInboxRecord } from './helper.js';
import { buildPrompt, parseAnswer, brandNote, noteParts, PROMPT_VERSION, MAX_BATCH, MAX_BATCH_COMBINED, COMBINED_SUFFIX, normaliseKeywords, buildKeywordPrompt, parseKeywordAnswer, KEYWORDS_PROMPT_VERSION, KEYWORDS_BATCH } from './ai.js';

export const APP_VERSION = 's1-0.109.0';
const $ = (s, r = document) => r.querySelector(s);
const view = () => $('#view');
// Line icons instead of emoji (DV-0.1: no decorative clutter). Fixed markup, no user data.
const ICON = {
  edit: '<path d="M4 20h4l10.5-10.5-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5"/>',
  camera: '<path d="M4 8.5h3.2l1.8-2.5h6l1.8 2.5H20V19H4z"/><circle cx="12" cy="13.2" r="3.4"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  box: '<path d="M3.5 7.5 12 3.5l8.5 4v9L12 20.5l-8.5-4z"/><path d="M3.5 7.5 12 11.5l8.5-4M12 11.5v9"/>',
  car: '<path d="M3 15.5V12l2.2-4.5h13.6L21 12v3.5"/><path d="M3 15.5h18M6.5 18.5a1.5 1.5 0 1 0 0-.01M17.5 18.5a1.5 1.5 0 1 0 0-.01M5.5 11.5h13"/>',
  star: '<path d="m12 3.8 2.4 5 5.4.7-4 3.8 1 5.4-4.8-2.7-4.8 2.7 1-5.4-4-3.8 5.4-.7z"/>',
  cart: '<path d="M3.5 5h2.5l2 10h9.5l2-7.5H7"/><circle cx="9.5" cy="19" r="1.2"/><circle cx="16.5" cy="19" r="1.2"/>',
  receipt: '<path d="M6 3.5h12V21l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  play: '<path d="M8 5.5v13l11-6.5z"/>',
  building: '<path d="M4 20h16M6 20V9l6-4 6 4v11M10 20v-5h4v5"/>',
  film: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8 5v14M16 5v14M4 9.5h4M4 14.5h4M16 9.5h4M16 14.5h4"/>',
  puzzle: '<path d="M9 4.5h3.5v2a1.8 1.8 0 1 0 3.5 0v-2H19V9h-2a1.8 1.8 0 1 0 0 3.5h2V19H4.5V12.5h2a1.8 1.8 0 1 0 0-3.5h-2V4.5z"/>',
  sliders: '<path d="M5 7h14M5 12h14M5 17h14"/><circle cx="9" cy="7" r="2" fill="var(--surface)"/><circle cx="15" cy="12" r="2" fill="var(--surface)"/><circle cx="8" cy="17" r="2" fill="var(--surface)"/>',
  sparkle: '<path d="M12 3.5 13.8 9 19.5 10.8 13.8 12.6 12 18.5 10.2 12.6 4.5 10.8 10.2 9z"/><path d="M18.5 3.5v3M17 5h3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  clipboard: '<rect x="6" y="5" width="12" height="16" rx="2"/><path d="M9 5V3.5h6V5M9.5 11h5M9.5 15h5"/>',
  download: '<path d="M12 4v10M8 10.5l4 4 4-4M5 19h14"/>',
  tag: '<path d="M3.5 12.5 12 4h7.5v7.5L11 20z"/><circle cx="15.5" cy="8.5" r="1"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/>',
  list: '<path d="M5 7h14M5 12h14M5 17h14"/>',
  grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1"/>',
  key: '<circle cx="8" cy="15" r="3.5"/><path d="M10.5 12.5 19 4M16 7l2.5 2.5"/>',
  bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
  checkcircle: '<circle cx="12" cy="12" r="8.5"/><path d="m8.5 12.3 2.4 2.4 4.6-5"/>',
  gem: '<path d="M6 4h12l3 5-9 11L3 9z"/><path d="M3 9h18M9 4l3 5 3-5M12 9v11"/>',
  image: '<rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1.4"/><path d="m5 17 5-4.5 3.5 3 2.5-2L20 16"/>',
  bolt: '<path d="M13 3 5 13.5h6L10 21l8-10.5h-6z"/>',
  xcircle: '<circle cx="12" cy="12" r="8.5"/><path d="m9 9 6 6M15 9l-6 6"/>',
  lock: '<rect x="5.5" y="10.5" width="13" height="9.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>',
  refresh: '<path d="M19 8a7.5 7.5 0 0 0-13-1.5L4.5 8M5 16a7.5 7.5 0 0 0 13 1.5L19.5 16M4.5 4v4h4M19.5 20v-4h-4"/>',
  dot: '<circle cx="12" cy="12" r="4"/>',
  print: '<path d="M7 9V4h10v5M7 17H5v-6h14v6h-2M7 14h10v6H7z"/>',
  ruler: '<path d="M4 17 17 4l3 3L7 20z"/><path d="m8 13 2 2M11 10l2 2M14 7l2 2"/>',
  alert: '<path d="M12 4 21 19H3z"/><path d="M12 10v4M12 16.5v.5"/>',
};
// status: 'ok' | 'bad' | 'warn' | 'info' puts the icon on a tinted chip in that status colour (cv-03 §2 Icon colour). No status = plain line icon in the text colour.
function icon(name, status) { const sp = document.createElement('span'); sp.className = status ? `ico-in stchip st-${status}` : 'ico-in'; sp.innerHTML = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[name]}</svg>`; return sp; }
// Accent colour (DV-0.1): forest green, cobalt blue or burnt orange on a warm neutral base; B picks in Settings.
const ACCENTS = [['forest', 'Forest green', '#2f6a4f'], ['cobalt', 'Cobalt blue', '#2b55c9'], ['burnt', 'Burnt orange', '#b4521f']];
const applyAccent = () => { const a = localStorage.getItem('smg.accent') || 'forest'; document.documentElement.dataset.accent = ACCENTS.some(x => x[0] === a) ? a : 'forest'; };
applyAccent();

// ---------- small DOM helper (text only: never injects HTML from data) ----------
function h(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else if (k === 'value') n.value = v;
    else if (k === 'checked') n.checked = !!v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c !== null && c !== undefined && c !== false) n.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return n;
}
// kind: 'ok' (green, success) · 'warn' (amber, needs attention) · 'bad' (red, failed). Audit finding S3.
function toast(msg, ms = 1800, kind = 'ok') {
  document.querySelectorAll('.toast').forEach(x => x.remove());
  const t = h('div', { class: `toast ${kind}`, role: 'status' }, msg);
  document.body.append(t); setTimeout(() => t.remove(), kind === 'ok' ? ms : Math.max(ms, 3500));
}
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
// Numbered storage boxes (B, 24 Nov: models go into numbered see-through boxes). Stored on the
// physical copy as storage_location "Box 12"; B types only "12".
const boxLoc = (b) => (String(b || '').trim() ? canonBox(`Box ${String(b).trim()}`) : '');
const collectionEstimate = () => Number(localStorage.getItem('smg.collectionEstimate')) || 1000;

// ---------- thumbnails ----------
const urlCache = new Map();
async function photoUrl(photo, prefer = 'thumb') {
  if (!photo) return null;
  lookByPid.set(photo.photo_id, parseLook(photo.look));
  const order = photo.crop_corners ? (prefer === 'thumb' ? ['cropthumb', 'cropped'] : ['cropped', 'cropthumb']) : [];
  for (const v of [...order, prefer, 'thumb', 'display', 'original']) {
    const key = `${photo.photo_id}:${v}`;
    if (urlCache.has(key)) return urlCache.get(key);
    const b = await blobs.get(key);
    if (b) { const u = URL.createObjectURL(b); urlCache.set(key, u); urlPhoto.set(u, photo.photo_id); return u; }
  }
  return null;
}
// ---------- auto enhance (s1-0.71.0) ----------
// Every photo shown through photoUrl() is enhanced on screen when it loads: a correction worked out from a 64 px
// sample, applied as an SVG filter. Nothing is re-saved; "Show original" per photo and a switch in Settings.
const urlPhoto = new Map(); // object URL → photo_id
const lookByPid = new Map(); // photo_id → B's own look for that photo (s1-0.77.0), parsed
const lookFor = (pid) => { const l = lookByPid.get(pid); return l && !lookIsPlain(l) ? l : null; };
const enhanceOn = () => { try { return localStorage.getItem('smg.enhance') !== '0'; } catch { return true; } };
const enhanceTint = () => { try { return localStorage.getItem('smg.enhanceTint') !== '0'; } catch { return true; } };
const enhanceOffSet = () => { try { return new Set(JSON.parse(localStorage.getItem('smg.enhanceOff') || '[]')); } catch { return new Set(); } };
const setPhotoEnhance = (pid, on) => { const s = enhanceOffSet(); on ? s.delete(pid) : s.add(pid); try { localStorage.setItem('smg.enhanceOff', JSON.stringify([...s])); } catch {} };
const enhanceCache = new Map(); // url+tint → params | null
let enhDefs = null;
const enhFilters = new Set();
function enhanceSample(img) {
  const w = 64, h = Math.max(1, Math.round(64 * (img.naturalHeight || 1) / (img.naturalWidth || 1)));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, w, h);
  return g.getImageData(0, 0, w, h).data;
}
function applyEnhance(img) {
  if (!img || img.tagName !== 'IMG' || img.dataset.noenh) return;
  const pid = urlPhoto.get(img.currentSrc || img.src);
  if (!pid) return;
  const look = lookFor(pid); // B's own look applies even with auto-enhance off; "Show original" shows the photo as taken
  if ((!enhanceOn() && !look) || enhanceOffSet().has(pid) || !img.naturalWidth) { img.style.filter = ''; img.classList.remove('enh'); return; }
  const key = `${img.currentSrc || img.src}|${enhanceTint() ? 't' : ''}`;
  let pr = enhanceCache.get(key);
  if (pr === undefined) { try { pr = enhanceParams(enhanceSample(img), { tint: enhanceTint() }); } catch (e) { pr = null; } enhanceCache.set(key, pr); }
  if (look) pr = lookParams(look, pr);
  if (!pr || isIdentity(pr)) { img.style.filter = ''; img.classList.remove('enh'); return; }
  const { id, xml } = svgFilter(pr);
  if (!enhFilters.has(id)) {
    if (!enhDefs) { const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.setAttribute('aria-hidden', 'true'); svg.style.position = 'absolute'; enhDefs = document.createElementNS('http://www.w3.org/2000/svg', 'defs'); svg.append(enhDefs); document.body.append(svg); }
    enhDefs.insertAdjacentHTML('beforeend', xml); enhFilters.add(id);
  }
  img.style.filter = `url(#${id})`; img.classList.add('enh');
  img.dispatchEvent(new Event('smg-enh')); // s1-0.86.0: lets the before/after button appear when enhancing happens after load
}
const reEnhanceAll = () => document.querySelectorAll('img').forEach(applyEnhance);
document.addEventListener('load', (e) => applyEnhance(e.target), true);
// The photo files sent to Gemini get the same correction applied to their pixels, plus light sharpening.
const enhanceFor = (pid) => !enhanceOffSet().has(pid) && (enhanceOn() || !!lookFor(pid));
// Enhance one part of a canvas in place (the photo drawn at x, y, w, h), with settings worked out from that part.
// look: B's own look for that photo (s1-0.77.0), or null for the automatic correction.
function enhanceRegion(g, x, y, w, hh, look = null) {
  const sw = 64, sh = Math.max(1, Math.round(64 * hh / w));
  const sc = document.createElement('canvas'); sc.width = sw; sc.height = sh; sc.getContext('2d').drawImage(g.canvas, x, y, w, hh, 0, 0, sw, sh);
  const auto = enhanceParams(sc.getContext('2d').getImageData(0, 0, sw, sh).data, { tint: enhanceTint() });
  const pr = look ? lookParams(look, auto) : (auto || IDENTITY);
  g.putImageData(applyToImageData(g.getImageData(x, y, w, hh), pr), x, y);
}
async function enhancedFile(blob, pid, name) {
  if (!enhanceFor(pid) || typeof createImageBitmap !== 'function') return null;
  try {
    const bm = await createImageBitmap(blob);
    const c = document.createElement('canvas'); c.width = bm.width; c.height = bm.height;
    const g = c.getContext('2d'); g.drawImage(bm, 0, 0); bm.close?.();
    enhanceRegion(g, 0, 0, c.width, c.height, lookFor(pid));
    const out = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.9));
    return out ? new File([out], name, { type: 'image/jpeg' }) : null;
  } catch (e) { console.warn('enhance for Gemini', e); return null; }
}

// ---------- reference data ----------
async function refData() {
  const [brands, lines, scales, categories] = await Promise.all(['brands', 'product_lines', 'scales', 'categories'].map(e => store.list(e)));
  scales.sort((a, b) => Number(a.sort_order) - Number(b.sort_order));
  brands.sort((a, b) => a.name.localeCompare(b.name));
  return { brands, lines, scales, categories };
}
// R12 (cv-03): a row of quick choices always has a way out. Scales shown as buttons are the common ones; this lists every other scale.
function otherScaleSelect(scales, shownLabels, current, onPick, label = 'Other scale…') {
  return h('select', { 'aria-label': 'Other scale', style: 'flex:1;min-width:140px', onchange: (e) => { if (e.target.value) onPick(e.target.value); } },
    h('option', { value: '' }, label), scales.filter(x => !shownLabels.includes(x.label)).map(x => h('option', { value: x.scale_id, selected: x.scale_id === current ? true : undefined }, x.label)));
}
const recentBrands = () => JSON.parse(localStorage.getItem('smg.recentBrands') || '[]');
const pushRecentBrand = (id) => localStorage.setItem('smg.recentBrands', JSON.stringify([id, ...recentBrands().filter(x => x !== id)].slice(0, 5)));
const forgetRecentBrand = (id) => localStorage.setItem('smg.recentBrands', JSON.stringify(recentBrands().filter(x => x !== id)));
// Quick-pick brands for a car: recent first, then the brands B owns most, then common ones. Up to 8.
// ---------- brand lists everywhere (B, 24 Nov: many brands, some with one model) ----------
// Every brand <select>: your brands A-Z, then "More brands" (well-known ones, created when picked), then "Type a new brand".
function brandOptions(all, selected, placeholder) {
  const more = moreBrands(all);
  return [h('option', { value: '' }, placeholder),
    ...all.map(b => h('option', { value: b.brand_id, selected: b.brand_id === selected ? true : undefined }, b.name + (b.record_status === 'needs_review' ? ' (needs review)' : ''))),
    more.length ? h('optgroup', { label: 'More brands' }, more.map(n => h('option', { value: 'known:' + n }, n))) : null,
    h('option', { value: '__new' }, icon('plus'), 'Type a new brand…')].filter(Boolean);
}
// Turns a picked value into a brand_id, creating the brand when needed. A new brand is trusted at once (B's choice);
// a name that looks like one already stored asks "Did you mean …?" first, so one brand never gets two records.
async function pickedBrandId(value, all, sel = null) {
  if (!value) return '';
  if (!value.startsWith('known:') && value !== '__new') return value;
  const name = value === '__new' ? (prompt('New brand name, as printed on the box:') || '') : value.slice(6);
  // An old or merged brand name (kept as an alias on the Brands screen) means the brand it now points to
  const alias = (await store.list('aliases')).find(a => a.target_type === 'brand' && a.alias_cmp === normName(name) && all.some(x => x.brand_id === a.target_id));
  const r = alias ? { use: all.find(x => x.brand_id === alias.target_id) } : resolveName(name, all);
  let id = '', label = '';
  if (r.none) { if (sel) sel.value = ''; return ''; }
  if (r.use) { id = r.use.brand_id; label = r.use.name; }
  else if (r.ask && confirm(`Did you mean "${r.ask.name}"?\n\nOK = use ${r.ask.name}\nCancel = add "${r.name}" as a new brand`)) { id = r.ask.brand_id; label = r.ask.name; }
  else {
    label = r.create || r.name;
    id = (await store.create('brands', { name: label, brand_kind: 'miniature', is_code_namespace: 'yes', record_status: 'confirmed' })).brand_id;
    // History (B, 24 Nov): every new brand is logged, and goes to the front of the recent-brand shortcuts.
    await store.logChange('brands', id, 'name', '', label, value === '__new' ? 'brand added (typed)' : 'brand added (from More brands)');
    toast(`${label} added to your brands ✓`); autoSyncSoon();
  }
  pushRecentBrand(id);
  if (sel) { if (![...sel.options].some(o => o.value === id)) sel.append(h('option', { value: id }, label)); sel.value = id; }
  return id;
}
const COMMON_BRANDS = ['Hot Wheels', 'Mini GT', 'Tarmac Works', 'Bburago', 'Matchbox', 'Inno64', 'Pop Race', 'Kaido House'];
async function quickBrands(all) {
  const ms = await store.list('models');
  const used = tally(ms.filter(m => m.brand_id), m => m.brand_id).map(([id]) => id);
  const common = COMMON_BRANDS.map(n => all.find(b => b.name === n)?.brand_id).filter(Boolean);
  return [...new Set([...recentBrands(), ...used, ...common])].map(id => all.find(b => b.brand_id === id)).filter(Boolean).slice(0, 8);
}

// ---------- status bar ----------
// Header pill (audit S1, S2): counts boxes, and says plainly when a sign-in is needed. Tap = sync.
let statusTimer = null;
let statusAgain = false; // first write updates the pill at once; further writes in the next quarter second share one more update
function refreshStatusSoon() {
  if (statusTimer) { statusAgain = true; return; }
  refreshStatus().catch(() => {});
  statusTimer = setTimeout(() => { statusTimer = null; if (statusAgain) { statusAgain = false; refreshStatusSoon(); } }, 250);
}
async function refreshStatus() {
  if (helperInfo) return refreshHelperStatus();
  const [c, p, config] = await Promise.all([store.counts(), store.pendingSummary(), getConfig()]);
  const pill = $('#status');
  const what = p.boxes ? plural(p.boxes, 'car', 'cars') : (p.other ? 'changes' : '');
  let txt, cls;
  if (isSyncing()) { txt = 'Syncing…'; cls = 'info'; }
  else if (!navigator.onLine) { txt = what ? `Offline · ${what} waiting` : 'Offline'; cls = 'warn'; }
  else if (c.conflicts) { txt = `${c.conflicts} to review`; cls = 'bad'; }
  else if (what && !hasToken()) { txt = `Sign in to sync · ${what}`; cls = 'warn'; }
  else if (what) { txt = `${what} waiting`; cls = 'warn'; }
  else if (config) { txt = 'All synced'; cls = 'ok'; }
  else { txt = 'Nothing to sync'; cls = 'muted'; }
  pill.textContent = txt; pill.style.color = `var(--${cls})`;
  // Start lights (moments): fill while syncing, all green for a moment when done
  if (motionOn() && (isSyncing() || (cls === 'ok' && Date.now() - syncDoneAt < 1600))) {
    const lights = document.createElement('span'); lights.className = 'lights'; lights.setAttribute('aria-hidden', 'true');
    lights.innerHTML = lightsHtml(syncFrac, isSyncing() ? 'run' : 'done'); // fixed markup
    pill.prepend(lights);
  }
  pill.setAttribute('aria-label', `${txt}. Tap to sync.`);
  $('header.top').classList.toggle('compact', txt.length > 16); // e.g. "Sign in to sync · 3 boxes"
}

let lastSyncMsg = '', syncFrac = 0, syncDoneAt = 0;
let colourOpenFor = null; // car page: the model whose colour picker is open
let moveBoxFor = null; // car page: the model whose "Move box" panel is open
// Sync button state (B, 24 Nov): greyed out with "Syncing…" while a sync runs.
// Button look rule (B, 24 Nov 23:10): greyed = can't work now (syncing, offline); quiet = works but not needed
// (all synced: still pulls changes made on another device); bold = something for you to do (items waiting).
async function syncButtons() {
  const btns = document.querySelectorAll('.syncbtn');
  if (!btns.length) return;
  const busy = isSyncing() || syncBusy, offline = !navigator.onLine;
  let p = { boxes: 0, other: 0 };
  if (!busy && !offline) { try { p = await store.pendingSummary(); } catch {} }
  const waiting = p.boxes || p.other;
  btns.forEach(b => {
    b.disabled = busy || offline;
    b.setAttribute('aria-busy', busy ? 'true' : 'false');
    b.classList.toggle('quiet', !busy && !offline && !waiting);
    b.textContent = busy ? 'Syncing…' : offline ? 'Offline: sync later' : waiting ? `Sync now · ${p.boxes ? plural(p.boxes, 'car', 'cars') : 'changes'}` : 'Sync now';
  });
}
window.addEventListener('online', () => syncButtons());
window.addEventListener('offline', () => syncButtons());
let syncBusy = false;
async function runSync(interactive) {
  if (helperInfo) return; // Helper mode (D32): never signs in or syncs; boxes go to the owner as files
  if (isSyncing() || syncBusy) return;
  syncBusy = true; syncButtons();
  // Keep the screen on while syncing (B, 24 Nov: a sync stopped when the phone left the app). Chrome may refuse; that is fine.
  let lock = null;
  try { lock = await navigator.wakeLock?.request('screen'); } catch {}
  try { for (let attempt = 1; attempt <= 2; attempt++) { const again = await runSyncOnce(interactive, attempt); if (!again) break; await new Promise(r => setTimeout(r, 4000)); } }
  finally { try { await lock?.release(); } catch {} syncBusy = false; syncButtons(); }
  refreshStatus();
  // Re-draw lists after a sync, but never redraw a page the user is in the middle of editing (I1).
  if (location.hash.startsWith('#/item') ? !itemDirty() : (location.hash === '' || location.hash === '#/' || location.hash === '#/settings')) route(); // Settings too: its Sync card shows what is waiting
}
// Returns true when a dropped connection should be retried once (still online, app in front).
async function runSyncOnce(interactive, attempt) {
  // The status pill re-reads what's waiting; at most once a second during a sync (perf: once per photo grew with the backlog).
  let lastPill = 0;
  syncFrac = 0.05;
  const setMsg = (m) => { const ph = /photo (\d+) of (\d+)/.exec(m); syncFrac = ph ? 0.1 + 0.7 * (+ph[1] / +ph[2]) : /Reading your sheet/.test(m) ? 0.85 : /Synced:/.test(m) ? 1 : syncFrac;
    lastSyncMsg = m; const el = $('#syncMsg'); if (el) el.textContent = m; const t = Date.now(); if (t - lastPill > 1000) { lastPill = t; refreshStatus(); } };
  try {
    const s = await syncNow({ interactive, progress: setMsg });
    setMsg(`Synced: ${s.photosUploaded} photo(s), ${s.rowsAppended} new row(s), ${s.rowsUpdated} update(s), ${s.pulled} pulled${s.conflicts ? `, ${s.conflicts} clash(es) to review` : ''}${s.errors.length ? `, ${s.errors.length} error(s) — will retry` : ''} · ${(s.ms / 1000).toFixed(1)} s`);
    if (s.errors.length && attempt === 1 && navigator.onLine && !document.hidden) { setMsg(`${s.errors.length} item(s) didn't go through · trying again…`); return true; }
    if (!s.errors.length) { syncDoneAt = Date.now(); setTimeout(refreshStatus, 1700); }
    if (s.restoredElsewhere) toast(`Your collection was restored from a backup on another device. This one now shows it too${s.restoredElsewhere.kept ? ', with your unsynced changes added' : ''}.`, 7000);
    else if (interactive) toast(s.errors.length ? 'Synced with some errors — will retry' : 'Synced ✓', 1800, s.errors.length ? 'warn' : 'ok');
    refreshStatus();
    // Daily/monthly sheet backup (D25) once a sync has succeeded; a failure here never affects the sync.
    try { const cfg = await getConfig(); if (cfg && !s.errors.length) { const b = await backupIfDue(cfg); if (b.daily || b.monthly) setMsg(`${lastSyncMsg} · backup made`); } }
    catch (e) { console.warn('backup', e); setMsg(`${lastSyncMsg} · backup failed: ${e.message}`); }
  } catch (e) {
    if (e.retryable && e.status !== 401 && attempt === 1 && navigator.onLine && !document.hidden) { setMsg(`${e.message} · trying again…`); return true; }
    setMsg(document.hidden && e.retryable ? `${e.message} · it carries on when you come back to the app` : e.message);
    if (interactive) toast(e.message, 3500, (e.retryable || e.status === 401) ? 'warn' : 'bad');
  }
  return false;
}
// Coming back to the app with things still waiting: carry on syncing by itself (signed in, online).
document.addEventListener('visibilitychange', async () => {
  if (document.hidden || isSyncing() || syncBusy || !navigator.onLine || !hasToken()) return;
  const p = await store.pendingSummary(); if (p.boxes || p.other) autoSyncSoon();
});
// Gemini round (B, 29 Nov): after sharing, and every time you come back to the app from Gemini while its reply is
// still to paste, the page jumps to the paste box instead of leaving you where you were.
let pasteJump = false;
function showPasteBox() {
  const card = document.querySelector('.aicard:has(.pastehint)');
  if (!card || document.activeElement?.closest?.('.aicard')) return false;
  card.scrollIntoView({ block: 'start', behavior: motionOn() ? 'smooth' : 'auto' });
  return true;
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && location.hash.startsWith('#/name')) setTimeout(showPasteBox, 150); });
let autoTimer = null;
function autoSyncSoon() { if (helperInfo) return; clearTimeout(autoTimer); autoTimer = setTimeout(() => { if (navigator.onLine && hasToken()) runSync(false); }, 2500); }

// ---------- router ----------
let routeSeq = 0;
// Pages with editable fields register a "save what's typed" hook; it runs before any navigation or
// redraw, so typed edits are never thrown away (audit finding I1).
let leaveHooks = [];
let itemDirty = () => false;
// Scroll (audit I3): a new page opens at the top; coming back to the Garage restores where you were.
let lastHash = null, garageScroll = 0;
const isGarage = (hh) => hh === '#/' || hh === '' || hh === '#';
let dupKindShown = ''; // which Quick capture banner is on screen (see updateDup)
let runDupFaded = false; // the Photo run's "you may already own this" question has already faded in
async function route() {
  syncMotionAttr();
  const prevHash = lastHash;
  const hooks = leaveHooks; leaveHooks = []; itemDirty = () => false;
  for (const fn of hooks) {
    try { await fn(); } catch (e) { console.error(e); toast(`Could not save your changes: ${e.message}`, 4000, 'bad'); }
  }
  const hash = location.hash || '#/';
  if (!hash.startsWith('#/add')) dupKindShown = ''; // the next visit fades its banner in again
  if (prevHash !== null && prevHash !== hash && isGarage(prevHash)) garageScroll = window.scrollY;
  lastHash = hash;
  document.querySelectorAll('nav.bottom a').forEach(a => a.classList.toggle('on', hash.startsWith(a.getAttribute('href')) && (a.getAttribute('href') !== '#/' || hash === '#/')));
  // Render into a fresh container and swap it in only if no newer navigation started meanwhile
  // (prevents two overlapping renders from mixing their content).
  const token = ++routeSeq;
  // view-<page> lets tablet and desktop layouts (s1-0.40.0) arrange each page; phones are unchanged
  const page = hash.slice(2).split('/')[0] || 'garage';
  const v = h('div', { class: `view view-${page}` });
  document.body.dataset.page = page;
  try {
    if (hash.startsWith('#/add')) await renderAdd(v);
    else if (hash.startsWith('#/run')) await renderRun(v);
    else if (hash.startsWith('#/name')) await renderName(v);
    else if (hash.startsWith('#/dash')) await renderDash(v);
    else if (hash.startsWith('#/insights')) await renderInsights(v);
    else if (hash.startsWith('#/mrp')) await renderMrp(v);
    else if (hash.startsWith('#/value')) await renderValue(v);
    else if (hash.startsWith('#/typical')) await renderTypical(v);
    else if (hash.startsWith('#/words')) await renderWords(v);
    else if (hash.startsWith('#/item/') && helperInfo && (await store.getRecord('models', decodeURIComponent(hash.slice(7))))?.lookup) await renderLookupItem(v, decodeURIComponent(hash.slice(7)));
    else if (hash.startsWith('#/item/')) await renderItem(v, decodeURIComponent(hash.slice(7)));
    else if (hash.startsWith('#/crop/')) await renderCrop(v, decodeURIComponent(hash.slice(7)));
    else if (hash.startsWith('#/look/')) await renderLook(v, decodeURIComponent(hash.slice(7)));
    else if (hash.startsWith('#/rotate/')) await renderFineRotate(v, decodeURIComponent(hash.slice(9)));
    else if (hash.startsWith('#/settings') && helperInfo) await renderHelperHome(v);
    else if (hash.startsWith('#/settings')) await renderSettings(v);
    else if (hash.startsWith('#/helper')) await renderHelperStart(v);
    else if (hash.startsWith('#/inbox')) await renderInbox(v);
    else if (hash.startsWith('#/brands')) await renderBrands(v);
    else if (hash.startsWith('#/wish')) await renderWish(v);
    else if (hash.startsWith('#/review')) await renderReview(v);
    else if (hash.startsWith('#/todo')) await renderTodo(v);
    else if (hash.startsWith('#/order')) await renderOrder(v);
    else if (hash.startsWith('#/share')) await renderShare(v);
    else if (hash.startsWith('#/have')) await renderHave(v);
    else if (hash.startsWith('#/import')) await renderImport(v);
    else if (hash.startsWith('#/showroom/')) await renderShowroom(v, decodeURIComponent(hash.slice(11)));
    else if (hash.startsWith('#/boxsheet/')) await renderBoxSheet(v, decodeURIComponent(hash.slice(11)));
    else if (hash.startsWith('#/box/')) { garageFilter = 'all'; garageSearch = `Box ${decodeURIComponent(hash.slice(6)).replace(/^box\s*/i, '').toUpperCase()}`; location.replace('#/'); return; }
    else await renderGarage(v);
    if (helperInfo && page === 'garage') v.prepend(helperBanner());
  } catch (e) {
    // R9 (cv-03): a screen that cannot open says so in plain words and offers a way out (s1-0.99.5)
    const pe = plainError(e);
    v.append(h('div', { class: 'banner bad', id: 'screenFailed' }, h('b', {}, "This screen couldn't open."),
      h('p', { class: 'small', style: 'margin:var(--sp-4) 0 var(--sp-12)' }, pe.text === String(e?.message || '') ? 'Your cars are safe. Try again, or go back to the Garage.' : `${pe.text} Your cars are safe.`),
      h('div', { class: 'row', style: 'gap:var(--sp-8);flex-wrap:wrap' }, h('button', { type: 'button', onclick: () => route() }, 'Try again'), h('a', { href: '#/', class: 'btn quiet' }, 'Go to Garage')),
      h('p', { class: 'small muted', style: 'margin:var(--sp-12) 0 0' }, `Detail: ${pe.detail || e?.message || e}`)));
    console.error(e);
  }
  updateNameBadge();
  if (token === routeSeq) {
    if (prevHash !== null && prevHash !== hash && motionOn()) v.classList.add('motion-enter');
    view().replaceChildren(v); syncButtons(); // style Sync buttons once the page is on screen
    if (flashRole) { // shutter flash (motion v1): once, only for a photo taken in the last 5 seconds
      const r = flashRole; flashRole = null;
      if (motionOn() && Date.now() - flashAt < 5000) v.querySelector(`.shot.done[data-role="${r}"]`)?.classList.add('flash');
    }
    // Photos that finished loading while the page was still being built missed the document 'load' listener: enhance them now
    v.querySelectorAll('img').forEach(i => { if (i.complete && i.naturalWidth) applyEnhance(i); });
    if (prevHash !== hash) window.scrollTo(0, isGarage(hash) && prevHash?.startsWith('#/item/') ? garageScroll : 0);
  }
  refreshStatus();
}

// =====================================================================
// Garage list
// =====================================================================
let garageFilter = 'all', garageSearch = '';
// List view + sorting (s1-0.44.0): remembered on this device
const lsGet = (k, d) => { try { return localStorage.getItem(k) || d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
let garageView = lsGet('smg.garageView', 'grid'), garageSort = lsGet('smg.garageSort', 'newest');
let selectedPhoto = { model: null, id: null };

// Nameless boxes waiting, shown as a badge on the Name tab.
async function updateNameBadge() {
  try {
    const n = (await store.listRecords('models')).filter(r => !r.data.deleted_at && !String(r.data.display_name || '').trim()).length;
    const b = document.querySelector('#navname .badge');
    if (b) { b.hidden = !n; b.textContent = n > 99 ? '99+' : String(n); }
  } catch { /* badge is a convenience only */ }
}

// Storage-box names (B, 24 Nov: "I should be able to name the box"). Keyed by lower-case label, e.g. "box 3".
async function boxNames() {
  const m = new Map();
  for (const r of await store.list('storage_boxes')) if (!r.deleted_at && r.box_label && !m.has(boxKey(r.box_label))) m.set(boxKey(r.box_label), r);
  return m;
}
async function saveBox(label, patch) {
  const names = await boxNames();
  const rec = names.get(boxKey(label));
  const clean = {};
  if ('box_name' in patch) clean.box_name = String(patch.box_name || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 60);
  if ('box_size' in patch) clean.box_size = BOX_SIZES.includes(patch.box_size) ? patch.box_size : '';
  if ('box_brand' in patch) clean.box_brand = /^[A-Za-z0-9_-]{1,40}$/.test(patch.box_brand || '') ? patch.box_brand : '';
  if ('box_scale' in patch) clean.box_scale = /^[A-Za-z0-9_-]{1,40}$/.test(patch.box_scale || '') ? patch.box_scale : '';
  if ('box_packed_at' in patch) clean.box_packed_at = /^\d{4}-\d{2}-\d{2}T/.test(patch.box_packed_at || '') ? patch.box_packed_at : '';
  if ('box_label_at' in patch) clean.box_label_at = /^\d{4}-\d{2}-\d{2}T/.test(patch.box_label_at || '') ? patch.box_label_at : '';
  if (rec) {
    const changed = Object.keys(clean).filter(k => String(rec[k] || '') !== clean[k]);
    if (!changed.length) return;
    await store.update('storage_boxes', rec.storage_box_id, clean);
    for (const k of changed) await store.logChange('storage_boxes', rec.storage_box_id, k, rec[k], clean[k], 'edited in app');
  } else if (Object.values(clean).some(Boolean)) {
    const nr = await store.create('storage_boxes', { box_label: canonBox(label), ...clean });
    for (const [k, val] of Object.entries(clean)) if (val) await store.logChange('storage_boxes', nr.storage_box_id, k, '', val, 'edited in app');
  }
}
const BOX_SIZES = ['S', 'M', 'L', 'XL'];
// Packing (D30): a box is "packed" once its label is done and it is closed. Only a date; cars are never locked.
const packedDate = (r) => (r?.box_packed_at ? new Date(r.box_packed_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : '');
async function setPacked(label, on) {
  await saveBox(label, { box_packed_at: on ? store.nowIso() : '' });
  if (on) packedMoment(label, (await carsInBox(label)).length);
  toast(on ? `${label} marked as packed ✓` : `${label} is open again`); autoSyncSoon();
}
function packButton(label, rec) {
  return rec?.box_packed_at
    ? h('div', { class: 'row packedrow', style: 'align-items:center;margin-top:var(--sp-8)' }, h('span', { style: 'flex:1' }, icon('checkcircle'), '', h('b', {}, 'Packed'), ` · ${packedDate(rec)}`),
        h('button', { type: 'button', class: 'ghost small', onclick: async () => { await setPacked(label, false); route(); } }, 'Open again'))
    : h('button', { type: 'button', class: 'quiet wide', style: 'margin-top:var(--sp-8)', onclick: async () => { await setPacked(label, true); route(); } }, icon('box'), 'Mark as packed');
}
// A storage box drawn like the real see-through box (B's sketch, 24 Nov): count big inside; size, number and name below.
// Style 3 "Colour + peek" (s1-0.62.0): coloured lid with the box number (and size), cars inside as dots in their
// saved colours, filling up to how full the box is for its size. Used on every shelf.
const BOX_CAP = { S: 6, M: 12, L: 20, XL: 30 };
function boxLook(label, colours = [], size = '', { plus = false, packed = false } = {}) {
  const c = plus ? '' : boxColour(label);
  const cap = BOX_CAP[size] || 12, fill = Math.max(colours.length ? 1 : 0, Math.min(16, Math.round(colours.length / cap * 16)));
  const dots = shelfDots(colours.slice(0, 200), (f) => familySwatch(f) || 'var(--line)', fill || 1).slice(0, fill);
  return h('span', { class: `boxlook${plus ? ' plus' : ''}`, style: c ? `--bx:${c}` : '' },
    h('span', { class: 'lid' }, h('b', {}, plus ? '＋' : lidText(label)), size && !plus ? h('em', {}, size) : null),
    h('span', { class: 'tub' }, dots.map((d, i) => h('span', { class: motionOn() ? 'dot pop' : 'dot', style: `background:${d};animation-delay:${i * 25}ms` })),
      // Packed (s1-0.74.0, B 29 Nov: "there has to be some kind of icon to show it has been packed"): packing tape across the box
      packed ? h('span', { class: 'tape', 'aria-hidden': 'true' }, 'PACKED') : null));
}
// Saved colour families of the owned cars in each storage box, for the box drawings.
async function boxCarColours() {
  const [models, inventory] = await Promise.all([store.list('models'), store.list('inventory')]);
  const col = new Map(models.filter(m => !m.deleted_at).map(m => [m.model_id, m.colour_family || '']));
  const out = new Map();
  for (const i of inventory) { if (i.ownership_status !== 'Owned' || !i.storage_location || !col.has(i.model_id)) continue; const k = canonBox(i.storage_location); (out.get(k) || out.set(k, []).get(k)).push(col.get(i.model_id)); }
  return out;
}

// Storage boxes in use (from owned copies of models not archived), in number order.
const boxNum = (k) => { const n = String(k).match(/\d+/); return n ? Number(n[0]) : Infinity; };
async function boxesInUse() {
  const [models, inventory] = await Promise.all([store.listRecords('models'), store.list('inventory')]);
  const live = new Set(models.filter(r => !r.data.deleted_at).map(r => r.id));
  const counts = new Map();
  for (const i of inventory) if (i.ownership_status === 'Owned' && live.has(i.model_id) && i.storage_location) { const k = canonBox(i.storage_location); counts.set(k, (counts.get(k) || 0) + 1); }
  for (const r of await store.list('storage_boxes')) if (!r.deleted_at && r.box_label && !counts.has(canonBox(r.box_label))) counts.set(canonBox(r.box_label), 0); // new, still empty
  return [...counts.entries()].sort((a, b) => boxNum(a[0]) - boxNum(b[0]) || a[0].localeCompare(b[0]));
}
// Box labels written more than one way (s1-0.105.0): "Box 3" and "box 3" are one box. Only imports, Helper files and
// hand-edits of the Sheet can produce this (the app always writes "Box N"), so it is shown as a Data health row with a one-tap tidy.
async function boxLabelGroups() {
  const [models, inventory, boxes] = await Promise.all([store.list('models'), store.list('inventory'), store.list('storage_boxes')]);
  const live = new Set(models.filter(m => !m.deleted_at).map(m => m.model_id));
  const labels = inventory.filter(i => !i.deleted_at && i.ownership_status === 'Owned' && live.has(i.model_id) && i.storage_location).map(i => i.storage_location);
  boxes.forEach(r => { if (!r.deleted_at && r.box_label) labels.push(r.box_label); });
  return twoWayBoxes(labels);
}
async function tidyBoxLabels(groups) {
  const canon = new Map(groups.map(g => [g.key, g.canon]));
  let cars = 0, records = 0;
  for (const i of await store.list('inventory')) {
    const want = i.storage_location && canon.get(boxKey(i.storage_location));
    if (!want || want === i.storage_location) continue;
    await store.update('inventory', i.inventory_id, { storage_location: want });
    await store.logChange('inventory', i.inventory_id, 'storage_location', i.storage_location, want, 'box label tidied');
    cars++;
  }
  for (const r of await store.list('storage_boxes')) {
    const want = r.box_label && canon.get(boxKey(r.box_label));
    if (!want || want === r.box_label) continue;
    await store.update('storage_boxes', r.storage_box_id, { box_label: want });
    await store.logChange('storage_boxes', r.storage_box_id, 'box_label', r.box_label, want, 'box label tidied');
    records++;
  }
  return { cars, records };
}
async function tidyBoxesAsk() {
  const groups = await boxLabelGroups();
  if (!groups.length) { toast('Every box is written one way already ✓'); return false; }
  const lines = groups.slice(0, 4).map(g => `• ${g.canon}: ${g.spellings.map(sp => `"${sp.label}" × ${sp.n}`).join(', ')}`).join('\n');
  if (!confirm(`${plural(groups.length, 'box is', 'boxes are')} written more than one way:\n\n${lines}${groups.length > 4 ? `\n• and ${groups.length - 4} more` : ''}\n\nWrite each one a single way? No car moves, only the label's spelling changes.`)) return false;
  const r = await tidyBoxLabels(groups);
  toast(`Tidied ${plural(groups.length, 'box', 'boxes')} · ${plural(r.cars, 'car', 'cars')} updated ✓`); autoSyncSoon();
  return true;
}
// "＋ New box": the next number after the highest box in use, created empty, then opened.
async function newBox() {
  const used = await boxesInUse();
  const next = Math.max(0, ...used.map(([k]) => boxNum(k)).filter(Number.isFinite)) + 1;
  const label = `Box ${next}`;
  await store.create('storage_boxes', { box_label: label, box_name: '', box_size: '' });
  autoSyncSoon();
  return label;
}
// Empty boxes (B, 7 Dec: keep "New box" and let him fill an empty box instead). Empty = in use, with no owned cars.
async function emptyBoxLabels() { return (await boxesInUse()).filter(([, n]) => n === 0).map(([k]) => k); }
async function nextBoxLabel() { const used = await boxesInUse(); return `Box ${Math.max(0, ...used.map(([k]) => boxNum(k)).filter(Number.isFinite)) + 1}`; }
// "New box" on the Garage home: when empty boxes exist, offer them first (B: fill an empty box, or start the next number).
let newBoxChoice = false;
async function addNewBox() { const label = await newBox(); newBoxChoice = false; garageFilter = 'all'; garageSearch = label; toast(`${label} added`); route(); }
function newBoxChooser(empties, nextLabel, onFill, onNew) {
  return h('div', { class: 'card newboxpick' },
    h('div', { class: 'small muted' }, 'Fill an empty box, or start the next one:'),
    h('div', { class: 'chips scroll', style: 'margin-top:var(--sp-8)' },
      empties.map(label => h('button', { type: 'button', class: 'chip', onclick: () => onFill(label) }, `Fill ${label}`)),
      h('button', { type: 'button', class: 'chip on', onclick: onNew }, icon('plus'), `New ${nextLabel}`)));
}
// Start (or continue) a photo run straight into this box.
// The box decides the brand (B, 24 Nov): a brand box presets the brand; a mixed box asks per car.
async function applyBoxBrand(label) {
  const rec = (await boxNames()).get(label.toLowerCase());
  const bb = rec?.box_brand || '';
  if (bb === 'mixed') { localStorage.setItem('smg.brandPerCar', '1'); if (cap && !Object.keys(cap.photos || {}).length) cap.brandId = ''; }
  else if (bb) { localStorage.setItem('smg.brandPerCar', '0'); if (cap) cap.brandId = bb; pushRecentBrand(bb); }
  const bs = rec?.box_scale || '';
  if (bs === 'mixed') { localStorage.setItem('smg.scalePerCar', '1'); if (cap && !Object.keys(cap.photos || {}).length) cap.scaleId = ''; }
  else if (bs) { localStorage.setItem('smg.scalePerCar', '0'); if (cap) cap.scaleId = bs; localStorage.setItem('smg.lastScale', bs); }
}
// Import from the gallery straight into this box: the box's brand and scale are the starting choice.
async function warnIfPacked(label) {
  const rec = (await boxNames()).get(label.toLowerCase());
  if (rec?.box_packed_at) toast(`${label} is marked packed (${packedDate(rec)}). New cars still go in; tap "Open again" if you're repacking it.`, 5000, 'warn');
}
async function importBox(label) {
  await warnIfPacked(label);
  const id = label.replace(/^Box\s*/i, '');
  localStorage.setItem('smg.lastBox', id);
  if (!cap) cap = freshCapture({ count: 0 });
  cap.box = id;
  try { localStorage.removeItem('smg.import'); } catch {}
  importFiles = null;
  location.hash = '#/import';
}
async function fillBox(label) {
  await warnIfPacked(label);
  const id = label.replace(/^Box\s*/i, '');
  localStorage.setItem('smg.lastBox', id);
  if (!cap) cap = await loadDraft();
  if (!cap) cap = freshCapture({ scaleId: localStorage.getItem('smg.lastScale') || '', brandId: recentBrands()[0] || '' });
  cap.box = id;
  await applyBoxBrand(`Box ${id}`);
  saveDraftSoon();
  const perCar = localStorage.getItem('smg.brandPerCar') === '1';
  const scalePer = localStorage.getItem('smg.scalePerCar') === '1';
  runSetOpen = !((cap.brandId || perCar) && (cap.scaleId || scalePer));
  location.hash = '#/run';
}
// One tap to put the next car in any box already in use (B: moving on shouldn't need "box full").
function boxPicker(current, used, names, pick) {
  if (!used.length) return null;
  return h('div', { class: 'chips scroll', style: 'margin-top:var(--sp-8)' }, used.map(([k]) => {
    const id = k.replace(/^Box\s*/i, ''); const nm = names.get(k.toLowerCase())?.box_name;
    const on = String(current).toLowerCase() === id.toLowerCase();
    return h('button', { type: 'button', class: `chip ${on ? 'on' : ''}`, 'aria-pressed': on ? 'true' : 'false', onclick: () => pick(id) }, nm ? `${id} · ${nm}` : `Box ${id}`);
  }));
}
// The shelf: each storage box as a SAMLA side view, count inside; size, number, name below.
let brandNameCache = {}, scaleLabelCache = {};
// Box settings stay as B left them (open while he's setting a box up), instead of folding mid-way.
const boxSettingsOpen = new Map();
function shelfEl(boxes, names, onTap, { selected = '', scroll = false, onNew = null, colours = new Map() } = {}) {
  return h('div', { class: `shelf${scroll ? ' scrollrow' : ''}${selected && boxes.some(([k]) => k.toLowerCase() === selected.toLowerCase()) ? ' hassel' : ''}` }, ...boxes.map(([k, n]) => {
    const r = names.get(k.toLowerCase()) || {};
    const sel = selected && selected.toLowerCase() === k.toLowerCase();
    return h('button', { type: 'button', class: `boxtile${sel ? ' sel' : ''}${r.box_packed_at ? ' packed' : ''}`, style: `--bxsel:${boxColour(k)}`, 'aria-pressed': sel ? 'true' : 'false', onclick: () => onTap(k, sel), 'aria-label': `${k}${r.box_name ? ', ' + r.box_name : ''}${r.box_size ? ', size ' + r.box_size : ''}: ${n ? plural(n, 'car', 'cars') : 'empty'}${r.box_packed_at ? `, packed ${packedDate(r)}` : ''}` },
      boxLook(k, colours.get(k) || [], r.box_size || '', { packed: !!r.box_packed_at }), sel ? h('span', { class: 'selck', 'aria-hidden': 'true' }, '✓') : null,
      /^box\s*\d+$/i.test(k.trim()) ? null : h('span', { class: 'bxname' }, k),
      h('span', { class: 'bxl' }, n ? plural(n, 'car', 'cars') : 'Empty'),
      r.box_packed_at ? h('span', { class: 'packedmark', title: `Packed ${packedDate(r)}` }, icon('box'), 'Packed') : null,
      (() => { const t = r.box_name || [r.box_brand === 'mixed' ? 'Mixed' : brandNameCache[r.box_brand], r.box_scale === 'mixed' ? '' : scaleLabelCache[r.box_scale]].filter(Boolean).join(' · '); return t ? h('i', {}, t) : null; })());
  }), onNew ? h('button', { type: 'button', class: 'boxtile newbox', onclick: onNew, 'aria-label': 'Add a new storage box' }, boxLook('', [], '', { plus: true }), h('span', { class: 'bxl' }, 'New box')) : null);
}

// Long Dashboard lists show the first few, then 'Show all N' (usability review UR-0.1 S2, B 27 Nov: "123").
function foldRows(nodes, keep, what) {
  if (nodes.length <= keep + 1) return nodes;
  const rest = nodes.slice(keep);
  const more = h('div', { class: 'foldrest', hidden: true }, ...rest);
  const btn = h('button', { type: 'button', class: 'small quiet foldbtn', 'aria-expanded': 'false', onclick: () => {
    const open = more.hidden; more.hidden = !open; btn.setAttribute('aria-expanded', String(open));
    btn.textContent = open ? 'Show fewer' : `Show all ${nodes.length} ${what}`;
  } }, `Show all ${nodes.length} ${what}`);
  return [...nodes.slice(0, keep), more, btn];
}

// Removing a box never deletes cars: they move to "No box yet". The box is soft-deleted and every car it held is
// logged in CHANGE_LOG with a tag, so "Restore" can put the box and its cars back (B, 24 Nov).
// ---------- Box journey (B, 25 Nov): Photos → Names → Gaps fixed → Label → Packed, per storage box ----------
async function journeyData() {
  const [models, inventory, ids, photos] = await Promise.all([store.list('models'), store.list('inventory'), store.list('product_identifiers'), store.list('photos')]);
  const live = new Map(models.filter(m => !m.deleted_at).map(m => [m.model_id, m]));
  const withBc = new Set(ids.filter(i => i.identifier_type === 'barcode' && !i.deleted_at && String(i.value_raw || '').trim()).map(i => i.model_id));
  const withFront = new Set(photos.filter(p => !p.deleted_at && p.shot_role === 'box_front').map(p => p.model_id));
  return { live, inventory, withBc, withFront };
}
function boxJourneyFrom(d, label, rec) {
  const ids = [...new Set(d.inventory.filter(i => !i.deleted_at && i.ownership_status === 'Owned' && d.live.has(i.model_id) && sameBox(i.storage_location, label)).map(i => i.model_id))];
  const cars = ids.map(x => d.live.get(x)); const n = cars.length;
  const noPhoto = cars.filter(m => !d.withFront.has(m.model_id)).length;
  const noName = cars.filter(m => !String(m.display_name || '').trim()).length;
  const noBrand = cars.filter(m => !m.brand_id).length, noScale = cars.filter(m => !m.scale_id).length;
  const noBc = cars.filter(m => !d.withBc.has(m.model_id) && m.barcode_absent !== 'yes').length;
  const gaps = [noBrand && plural(noBrand, 'needs a brand', 'need a brand'), noScale && plural(noScale, 'needs a scale', 'need a scale'), noBc && plural(noBc, 'needs a barcode', 'need a barcode')].filter(Boolean);
  const steps = [
    { key: 'photos', label: 'Photos', done: n > 0 && !noPhoto, todo: n ? (noPhoto ? `${plural(noPhoto, 'car has', 'cars have')} no front photo` : '') : 'No cars yet: import or fill this box' },
    { key: 'names', label: 'Names', done: n > 0 && !noName, todo: noName ? `Name ${plural(noName, 'car', 'cars')} with Gemini` : '' },
    { key: 'gaps', label: 'Gaps', done: n > 0 && !gaps.length, todo: gaps.length ? gaps.join(' · ') : '' },
    { key: 'label', label: 'Label', done: n > 0 && !!rec?.box_label_at, todo: 'Print or copy the contents sheet & label' },
    { key: 'packed', label: 'Packed', done: n > 0 && !!rec?.box_packed_at, todo: 'Tape the label on and mark it packed' },
  ];
  const next = steps.find(s => !s.done);
  return { n, steps, next, done: steps.filter(s => s.done).length };
}
function journeyTrack(j, { mini = false } = {}) {
  return h('ol', { class: `journey${mini ? ' mini' : ''}`, 'aria-label': `Box journey: ${j.done} of 5 steps done` },
    ...j.steps.map(s => h('li', { class: s.done ? 'done' : s === j.next ? 'next' : '' }, h('i', { 'aria-hidden': 'true' }, s.done ? '✓' : ''), mini ? null : h('span', {}, s.label))));
}
function journeyNext(j, label) {
  if (!j.next) return h('div', { class: 'jnext alldone' }, icon('flag'), 'This box is done: photographed, named, labelled and packed.');
  const id = encodeURIComponent(label.replace(/^Box\s*/i, ''));
  const go = { photos: () => importBox(label), names: () => { location.hash = '#/name'; }, gaps: () => { location.hash = '#/dash'; },
    label: () => { location.hash = `#/boxsheet/${id}`; }, packed: async () => { await setPacked(label, true); route(); } }[j.next.key];
  const verb = { photos: 'Import photos', names: 'Name them', gaps: 'Open To check', label: 'Open the label', packed: 'Mark as packed' }[j.next.key];
  return h('div', { class: 'jnext' }, h('div', {}, h('b', {}, `Next: ${j.next.label}`), j.next.todo ? h('div', { class: 'muted small' }, j.next.todo) : null),
    h('button', { type: 'button', class: 'small', onclick: go }, `${verb} ›`));
}

async function carsInBox(label) {
  const [models, inventory] = await Promise.all([store.listRecords('models'), store.list('inventory')]);
  const live = new Set(models.filter(r => !r.data.deleted_at).map(r => r.id));
  return inventory.filter(i => i.ownership_status === 'Owned' && live.has(i.model_id) && sameBox(i.storage_location, label));
}
async function removeBox(label) {
  if (helperInfo) { const own = (await store.listRecords('storage_boxes')).find(r => String(r.data.box_label).trim().toLowerCase() === label.replace(/^box\s*/i, '').trim().toLowerCase()); if (!own || own.lookup) { toast(`${label} is in the owner's garage: it can't be removed here.`, 3500, 'warn'); return false; } }
  const cars = await carsInBox(label);
  if (cars.length && !confirm(`${label} has ${plural(cars.length, 'car', 'cars')}. Remove the box?\n\nThe cars stay in your collection and move to "No box yet". You can restore the box later from Dashboard → Removed boxes.`)) return false;
  let rec = (await boxNames()).get(label.toLowerCase());
  if (!rec) rec = await store.create('storage_boxes', { box_label: label, box_name: '', box_size: '' });
  const stamp = store.nowIso();
  const tag = `box removed ${rec.storage_box_id} ${stamp}`;
  for (const i of cars) {
    await store.update('inventory', i.inventory_id, { storage_location: '' });
    await store.logChange('inventory', i.inventory_id, 'storage_location', label, '', tag);
  }
  await store.update('storage_boxes', rec.storage_box_id, { deleted_at: stamp });
  await store.logChange('storage_boxes', rec.storage_box_id, 'deleted_at', '', stamp, `removed in app (${plural(cars.length, 'car', 'cars')} moved to No box yet)`);
  autoSyncSoon();
  return true;
}
async function removedBoxes() {
  const [boxRecs, log] = await Promise.all([store.listRecords('storage_boxes'), store.list('change_log')]);
  const boxes = boxRecs.map(r => r.data); // includes removed boxes (store.list leaves them out)
  return boxes.filter(b => b.deleted_at && b.notes !== 'restored into an active box').map(b => {
    const tag = `box removed ${b.storage_box_id} ${b.deleted_at}`;
    return { box: b, cars: log.filter(c => c.reason === tag).map(c => c.record_id) };
  }).sort((a, b) => String(b.box.deleted_at).localeCompare(String(a.box.deleted_at)));
}
async function restoreBox(entry) {
  const { box, cars } = entry;
  const label = canonBox(box.box_label);
  const active = (await boxNames()).get(label.toLowerCase());
  if (active && !confirm(`${label} is in use again. Put the restored cars into it as well?`)) return false;
  const inv = await store.list('inventory');
  let back = 0;
  for (const id of cars) {
    const i = inv.find(x => x.inventory_id === id);
    if (!i || i.storage_location) continue; // moved somewhere else since: leave it there
    await store.update('inventory', id, { storage_location: label });
    await store.logChange('inventory', id, 'storage_location', '', label, `box restored ${box.storage_box_id}`);
    back++;
  }
  if (active) await store.update('storage_boxes', box.storage_box_id, { notes: 'restored into an active box' });
  else await store.update('storage_boxes', box.storage_box_id, { deleted_at: '' });
  await store.logChange('storage_boxes', box.storage_box_id, 'deleted_at', box.deleted_at, '', `restored in app (${plural(back, 'car', 'cars')} back in the box)`);
  autoSyncSoon();
  return back;
}

// Dashboard (B, 24 Nov: "get this dashboard up"). Counts are physical boxes (owned copies of
// models that aren't archived). Single-series bars: one hue, numbers in text colour, no legend.
function barList(rows, { onTap } = {}) {
  const max = Math.max(1, ...rows.map(r => r[1]));
  return h('div', { class: 'bars' }, rows.map(([label, n, key, swatch]) => h(onTap ? 'button' : 'div', { class: 'barrow', type: onTap ? 'button' : undefined, onclick: onTap ? () => onTap(key ?? label) : undefined, title: `${label}: ${n}` },
    h('span', { class: 'bl' }, swatch ? h('span', { class: 'cdot', style: `background:${swatch}` }) : null, label),
    h('span', { class: 'bt' }, h('span', { style: `width:${Math.max(2, Math.round((n / max) * 100))}%` })),
    h('span', { class: 'bn' }, n.toLocaleString('en-IN')))));
}
const tally = (items, keyOf) => { const m = new Map(); for (const it of items) { const k = keyOf(it); m.set(k, (m.get(k) || 0) + 1); } return [...m.entries()].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]))); };
const topN = (entries, n) => entries.length <= n + 1 ? entries : [...entries.slice(0, n), ['Other', entries.slice(n).reduce((t, e) => t + e[1], 0), '__other']];

// --- Dashboard delight (direction A, s1-0.61.0) ---
function countUp(el, to) {
  const t0 = performance.now(), dur = 900;
  const step = (t) => { const k = Math.max(0, Math.min(1, (t - t0) / dur)), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(to * e).toLocaleString('en-IN'); if (k < 1) requestAnimationFrame(step); }; // always ends on the real number (the view is built off-screen first)
  requestAnimationFrame(step); // the real number shows until the first frame
}
function fillRing(ring, to) {
  const t0 = performance.now(), dur = 1100;
  const step = (t) => { const k = Math.max(0, Math.min(1, (t - t0) / dur)), e = 1 - Math.pow(1 - k, 3); ring.style.setProperty('--p', String(Math.round(to * e))); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
// Storage boxes as a shelf: each box fills with dots in its cars' colours; tap = lift + details + Open
async function heroShelf(copies, byId, goGarage, animate) {
  const names = await boxNames();
  const byBox = new Map();
  for (const i of copies) { const k = canonBox(i.storage_location); if (!k) continue; (byBox.get(k) || byBox.set(k, []).get(k)).push(byId.get(i.model_id)?.colour_family || ''); }
  for (const r of await store.list('storage_boxes')) if (!r.deleted_at && r.box_label && !byBox.has(canonBox(r.box_label))) byBox.set(canonBox(r.box_label), []);
  const keys = [...byBox.keys()].sort((a, b) => (parseInt(a.replace(/\D/g, ''), 10) || 0) - (parseInt(b.replace(/\D/g, ''), 10) || 0));
  if (!keys.length) return null;
  const sw = (c) => familySwatch(c) || 'var(--line)';
  const info = h('div', { class: 'shelfinfo', hidden: true, 'aria-live': 'polite' });
  const tiles = keys.map((k, idx) => {
    const cols = byBox.get(k), rec = names.get(k.toLowerCase());
    const state = rec?.box_packed_at ? `packed ${packedDate(rec)}` : cols.length ? 'still filling' : 'empty, ready to fill';
    const tile = h('button', { type: 'button', class: 'shelfbox', style: `--bxsel:${boxColour(k)}`, 'aria-label': `${k}, ${plural(cols.length, 'car', 'cars')}, ${state}`, onclick: () => {
      const was = tile.classList.contains('sel');
      tiles.forEach(t => t.classList.remove('sel'));
      if (was) { info.hidden = true; return; }
      tile.classList.add('sel');
      info.replaceChildren(h('div', {}, h('b', {}, `${k}${rec?.box_name ? ` · ${rec.box_name}` : ''}`), h('div', { class: 'muted small' }, `${plural(cols.length, 'car', 'cars')} · ${state}`)),
        h('button', { type: 'button', class: 'small', onclick: () => goGarage('all', k) }, 'Open ›'));
      info.hidden = false;
    } },
      boxLook(k, cols, rec?.box_size || '', { packed: !!rec?.box_packed_at }),
      /^box\s*\d+$/i.test(k.trim()) ? null : h('span', { class: 'bxname' }, k),
      h('span', { class: 'lab' }, plural(cols.length, 'car', 'cars')),
      rec?.box_packed_at ? h('span', { class: 'packedmark' }, icon('box'), 'Packed') : null);
    return tile;
  });
  return h('div', { class: 'shelfwrap' }, h('div', { class: 'muted small' }, keys.length > 4 ? 'Your shelf · tap a box · swipe for more' : 'Your shelf · tap a box'), h('div', { class: 'shelfgrid onerow' }, tiles), info); // s1-0.83.0: one swipeable row, so Next up stays on the first screen
}
// Today's quests (real counts; a quest is done only when its count is 0) + the next milestone
async function questsAndMilestone(v, { active, copies, goGarage, named }) {
  const ids = await store.list('product_identifiers');
  const withBc = new Set(ids.filter(i => !i.deleted_at && i.identifier_type === 'barcode' && String(i.value_raw || '').trim()).map(i => i.model_id));
  const noBarcode = active.filter(r => !withBc.has(r.id) && r.data.barcode_absent !== 'yes').length;
  const noColour = active.filter(r => !r.data.colour_family).length;
  const names = await boxNames();
  const perBox = new Map(); copies.forEach(i => { const k = canonBox(i.storage_location); if (k) perBox.set(k, (perBox.get(k) || 0) + 1); });
  const open = [...perBox.entries()].filter(([k]) => !names.get(k.toLowerCase())?.box_packed_at).sort((a, b) => b[1] - a[1]);
  const quests = questList({ unnamed: active.length - named, noBarcode, noColour, nextBox: open[0] ? { label: open[0][0], cars: open[0][1] } : null });
  const go = { name: () => { location.hash = '#/name'; }, barcode: () => goGarage('nobarcode'), colour: () => goGarage('nocolour'), pack: () => (open[0] ? goGarage('all', open[0][0]) : goGarage('all')) };
  const done = quests.filter(q => q.done).length;
  v.append(h('div', { class: 'card quests' },
    h('div', { class: 'row', style: 'align-items:baseline' }, h('h3', { style: 'flex:1;margin:0' }, "Today's quests"), h('span', { class: 'muted small' }, `${done} of ${quests.length} done`)),
    quests.map(q => h('button', { type: 'button', class: `quest${q.done ? ' done' : ''}`, onclick: go[q.key] },
      h('span', { class: 'qcheck', 'aria-hidden': 'true' }, q.done ? '✓' : ''),
      h('span', { class: 'qtx' }, h('b', {}, q.title), h('span', { class: 'muted small' }, q.sub)),
      q.done ? null : h('span', { class: 'chev', 'aria-hidden': 'true' }, '›')))));
  const ms = nextMilestone(copies.length, MILESTONES, copies.map(i => i.created_at));
  v.append(h('div', { class: 'card milestone' },
    h('span', { class: 'msic', 'aria-hidden': 'true' }, icon('flag')),
    h('div', {}, h('b', {}, `Next milestone: ${ms.target.toLocaleString('en-IN')} cars`),
      h('div', { class: 'small' }, `${ms.toGo.toLocaleString('en-IN')} to go${ms.weeks ? ` · about ${plural(ms.weeks, 'week', 'weeks')} at your recent pace` : ''}`))));
}

// Folded Dashboard sections (s1-0.83.0): closed by default; the ones B opens stay open on this phone.
function dashSection(v) {
  let open; try { open = new Set(JSON.parse(localStorage.getItem('smg.dashOpen') || '[]')); } catch { open = new Set(); }
  return (key, title, ...els) => {
    const d = h('details', { class: 'card dsec', 'data-sec': key, open: open.has(key) || undefined,
      ontoggle: (e) => { if (e.target.open) open.add(key); else open.delete(key); lsSet('smg.dashOpen', JSON.stringify([...open])); } },
      h('summary', {}, title), ...els);
    v.append(d); return d;
  };
}
// Collection insights page (s1-0.83.0): the insight cards that used to sit in the middle of the Dashboard
async function renderInsights(v) {
  const [models, inventory, photos, ref] = await Promise.all([store.listRecords('models'), store.list('inventory'), store.list('photos'), refData()]);
  const brandName = Object.fromEntries(ref.brands.map(b => [b.brand_id, b.name]));
  const active = models.filter(r => !r.data.deleted_at);
  const byId = new Map(active.map(r => [r.id, r.data]));
  const copies = inventory.filter(i => i.ownership_status === 'Owned' && byId.has(i.model_id));
  const goGarage = (filter, search = '') => { garageFilter = filter; garageSearch = search; location.hash = '#/'; };
  v.append(h('a', { href: '#/dash', class: 'back' }, '← Dashboard'));
  if (!copies.length) { v.append(h('h2', {}, 'Collection insights'), h('div', { class: 'card' }, h('p', {}, 'Nothing catalogued yet.'), h('a', { href: '#/run', class: 'btn wide' }, icon('camera'), 'Start a photo run'))); return; }
  await insightCards(v, { active, copies, byId, photos, brandName, goGarage });
}

// ---------- Market value: price evidence (s1-0.85.0, Stage 9 part 1; brief §9B, D3) ----------
// Assisted research: the app opens searches; B records what he finds (type, price, source, date, condition) and
// confirms it is the exact same product. Asking prices are never treated as sales. No estimate is shown until B sets
// the rule for "enough evidence" (C18), so the status stays "Insufficient Market Data" with what is recorded so far.
let evidenceFormFor = null;
// Append children, skipping empty spots (null/false). Element.append prints null as the text "null" (s1-0.90.0)
// Send a text list to Gemini (s1-0.90.0, B: "Shouldn't this directly take me to Gemini?"). A web app can't open the
// Gemini app with text filled in, so it opens the phone's share sheet with the list; B picks Gemini. Copied as backup.
async function sendToGemini(text, title) {
  const copied = await copyText(text);
  if (navigator.share) {
    try { await navigator.share({ text, title }); return 'shared'; }
    catch (e) { if (e.name === 'AbortError') return copied ? 'cancelled-copied' : 'cancelled'; }
  }
  return copied ? 'copied' : 'failed';
}
function put(parent, ...kids) { parent.append(...kids.flat().filter(k => k != null && k !== false)); }

async function valueCard(m, ref, inv) {
  const all = (await store.list('price_evidence')).filter(e => e.model_id === m.model_id);
  const sum = ev.evidenceSummary(all);
  const brand = ref.brands.find(b => b.brand_id === m.brand_id)?.name || m.printed_brand_text || '';
  const scale = ref.scales.find(x => x.scale_id === m.scale_id)?.label || '';
  const mrp = inv.map(c => normaliseMrp(c.mrp_reference_amount)).find(x => x != null);
  const card = h('details', { class: 'card more valuecard', open: evidenceFormFor === m.model_id || undefined },
    h('summary', {}, 'Market value', h('span', { class: 'muted', style: 'font-weight:400' }, sum.n ? ` · ${plural(sum.n, 'price', 'prices')} recorded` : ' · not researched yet')));
  const est = estimateFor(all);
  const kinds = [sum.by.completed_sale ? plural(sum.by.completed_sale, 'sold price', 'sold prices') : '', sum.by.asking ? plural(sum.by.asking, 'asking price', 'asking prices') : '', sum.by.retail ? `${sum.by.retail} shop` : '', sum.by.msrp ? `${sum.by.msrp} list` : '', sum.by.unverified ? `${sum.by.unverified} not sure` : ''].filter(Boolean).join(' · ');
  if (est.status === 'valued') put(card, h('div', { class: 'banner ok valstatus' }, h('b', {}, `Estimated value: ${rupees(est.value)}`),
    h('div', { class: 'small' }, `Middle of ${est.n} sold prices for this exact product from the last ${VALUE_RULE.months} months (${rupees(est.range[0])}–${rupees(est.range[1])}) · ${est.confidence} confidence. Same estimate for each copy; condition differences are not adjusted. Asking prices are not used.`)));
  else put(card, h('div', { class: 'banner info valstatus' }, h('b', {}, 'Insufficient Market Data'),
    h('div', { class: 'small' }, `${sum.n ? `${kinds}. ` : 'No prices recorded yet. '}An estimate needs ${est.need === VALUE_RULE.minSold ? VALUE_RULE.minSold : `${est.need} more`} sold price${est.need === 1 ? '' : 's'} for the exact same product from the last ${VALUE_RULE.months} months.`)));
  if (mrp != null) put(card, h('p', { class: 'muted small' }, `MRP on your copy's sticker: ${rupees(mrp)} (a retail reference, not a market price).`));
  put(card, h('div', { class: 'chips', style: 'margin:var(--sp-8) 0' }, ev.searchLinks({ brand, name: m.display_name, code: m.product_code, scale }).map(l =>
    h('a', { class: 'chip', href: l.url, target: '_blank', rel: 'noopener noreferrer' }, icon('search'), `${l.label}`))));
  // Recorded prices, newest first
  const live = all.filter(e => !e.deleted_at).sort((a, b) => String(b.observed_date || '').localeCompare(String(a.observed_date || '')));
  for (const e of live) {
    const inr = ev.inrValue(e), url = ev.safeUrl(e.url);
    put(card, h('div', { class: 'evrow', 'data-ev': e.evidence_id },
      h('div', { class: 'evtx' }, h('b', {}, `${ev.typeLabel(e.evidence_type)}: ${String(e.currency || 'INR').toUpperCase() === 'INR' ? rupees(ev.priceNum(e.price)) : `${e.currency} ${e.price}`}`),
        h('span', { class: 'muted small' }, [inr == null ? 'in ₹: not computable (no exchange rate)' : String(e.currency || 'INR').toUpperCase() !== 'INR' ? `≈ ${rupees(inr)} at ${e.fx_rate}` : '', e.source_name, e.observed_date, e.condition_text, e.match_confirmed === 'yes' ? 'exact same product ✓' : 'match not confirmed'].filter(Boolean).join(' · ')),
        url ? h('a', { href: url, target: '_blank', rel: 'noopener noreferrer', class: 'small' }, 'Open the listing') : null),
      h('button', { type: 'button', class: 'ghost small', 'aria-label': `Remove this price (${ev.typeLabel(e.evidence_type)})`, onclick: async () => {
        if (!confirm('Remove this price? It is kept in the history (CHANGE_LOG) and can be added again.')) return;
        await store.archive('price_evidence', e.evidence_id); await store.logChange('price_evidence', e.evidence_id, 'deleted_at', '', 'removed', 'price evidence removed');
        evidenceFormFor = m.model_id; toast('Price removed'); autoSyncSoon(); route();
      } }, 'Remove')));
  }
  // Add a price
  const f = { type: h('select', { 'aria-label': 'Kind of price' }, ev.EVIDENCE_TYPES.map(([k, l]) => h('option', { value: k }, l))),
    price: h('input', { inputmode: 'decimal', placeholder: 'Price, e.g. 1499', 'aria-label': 'Price' }),
    cur: h('select', { 'aria-label': 'Currency' }, ['INR', 'USD', 'EUR', 'GBP', 'JPY', 'AED', 'SGD'].map(c => h('option', { value: c }, c))),
    fx: h('input', { inputmode: 'decimal', placeholder: 'Rate to ₹ (e.g. 84.5), if not INR', 'aria-label': 'Exchange rate to rupees' }),
    src: h('input', { placeholder: 'Where (e.g. eBay, a WhatsApp group, a shop)', 'aria-label': 'Source' }),
    url: h('input', { type: 'url', placeholder: 'Link (optional)', 'aria-label': 'Link' }),
    date: h('input', { type: 'date', value: todayIso(), 'aria-label': 'Date seen' }),
    cond: h('input', { placeholder: 'Condition as listed (e.g. sealed, box worn)', 'aria-label': 'Condition as listed' }),
    exact: h('input', { type: 'checkbox', 'aria-label': 'Exact same product' }) };
  put(card, h('div', { class: 'evform' }, h('h3', { style: 'margin:var(--sp-12) 0 var(--sp-4)' }, 'Add a price you found'),
    f.type, h('div', { class: 'row' }, f.price, f.cur), f.fx, f.src, f.url, f.date, f.cond,
    h('label', { class: 'row', style: 'gap:var(--sp-8);justify-content:flex-start;margin:var(--sp-8) 0' }, f.exact, 'Exact same product (same code, same version)'),
    h('button', { type: 'button', class: 'evadd', onclick: async () => {
      const price = ev.priceNum(f.price.value);
      if (price == null) { toast('Type the price as a number, e.g. 1499', 3000, 'warn'); return; }
      const url = f.url.value.trim(); if (url && !ev.safeUrl(url)) { toast('The link must start with https:// or http://', 3000, 'warn'); return; }
      const fx = f.cur.value === 'INR' ? '' : (Number(f.fx.value) > 0 ? String(Number(f.fx.value)) : '');
      const rec = await store.create('price_evidence', { model_id: m.model_id, evidence_type: f.type.value, source_name: f.src.value.trim().slice(0, 80), url: ev.safeUrl(url), observed_date: f.date.value,
        price: String(price), currency: f.cur.value, region: f.cur.value === 'INR' ? 'IN' : '', condition_text: f.cond.value.trim().slice(0, 80), condition_mapped: 'unknown',
        listing_type: { completed_sale: 'auction', asking: 'fixed_price', retail: 'retail', msrp: 'retail' }[f.type.value] || 'other', match_confirmed: f.exact.checked ? 'yes' : 'no',
        fx_rate: fx, fx_source: fx ? 'typed by B' : '', fx_date: fx ? todayIso() : '' });
      await store.logChange('price_evidence', rec.evidence_id, 'created', '', `${f.type.value} ${f.cur.value} ${price}`, 'price evidence added by B');
      evidenceFormFor = m.model_id; toast(fx || f.cur.value === 'INR' ? 'Price added ✓' : 'Price added ✓ (no rate, so it isn\'t counted in ₹)', 3000, fx || f.cur.value === 'INR' ? 'ok' : 'warn'); autoSyncSoon(); route();
    } }, 'Add this price')));
  return card;
}

// ---------- Collection value (s1-0.86.0, Stage 9 part 2; rule C18 by B, 8 Dec) ----------
async function estimateMap() {
  const all = await store.list('price_evidence', { includeDeleted: true });
  const by = new Map(); for (const e of all) (by.get(e.model_id) || by.set(e.model_id, []).get(e.model_id)).push(e);
  return new Map([...by.entries()].map(([k, list]) => [k, estimateFor(list)]));
}
async function renderValue(v) {
  const [models, inventory, ref, runs] = await Promise.all([store.list('models'), store.list('inventory'), refData(), store.list('valuation_runs')]);
  const live = new Map(models.filter(m => !m.deleted_at).map(m => [m.model_id, m]));
  const copies = inventory.filter(i => i.ownership_status === 'Owned' && !i.deleted_at && live.has(i.model_id)); // sold, gifted, traded, missing left out
  const est = await estimateMap();
  const T = valueTotals(copies, est), G = paperGain(copies, est);
  const brandName = Object.fromEntries(ref.brands.map(b => [b.brand_id, b.name]));
  v.append(h('a', { href: '#/dash', class: 'back' }, '← Dashboard'), h('h2', {}, icon('gem'), 'Collection value'));
  v.append(h('div', { class: 'card valtotal' },
    h('div', { class: 'big' }, T.valued ? rupees(T.sum) : '—'),
    h('div', {}, `Estimated for ${T.valued} of ${plural(T.total, 'car', 'cars')} · ${T.unvalued} without enough market data (not counted, never ₹0)`),
    G.n ? h('div', { class: 'small', style: 'margin-top:var(--sp-8)' }, h('b', {}, `${G.gain >= 0 ? '▲' : '▼'} ${rupees(Math.abs(G.gain))} on paper`), h('span', { class: 'muted' }, ` vs price paid, on ${plural(G.n, 'car', 'cars')} where both are known. Not a realised gain.`)) : null,
    await (async () => { const rs = await replacementState(); const rt = replacementTotals(rs.copies, rs.modelById, rs.map, rs.shop);
      return h('a', { href: '#/typical', class: 'small repline', style: 'display:block;margin-top:var(--sp-8)' }, rt.covered ? `Replacement value (your typical prices): ${rupees(rt.sum)} for ${rt.covered} of ${plural(rt.total, 'car', 'cars')} ›` : 'Set typical shop prices for a replacement value ›'); })(),
    h('p', { class: 'muted small', style: 'margin:var(--sp-8) 0 0' }, `Rule: a car is valued only with at least ${VALUE_RULE.minSold} sold prices for the exact same product from the last ${VALUE_RULE.months} months, recorded on its page. Asking prices never count. Condition differences are not adjusted.`)));
  v.append(await priceRoundCard(live, est, ref));
  // Per storage box
  const byBox = new Map(); copies.forEach(c => { const k = canonBox(c.storage_location); if (k) (byBox.get(k) || byBox.set(k, []).get(k)).push(c); });
  const boxRows = [...byBox.entries()].sort((a, b) => (parseInt(a[0].replace(/\D/g, ''), 10) || 0) - (parseInt(b[0].replace(/\D/g, ''), 10) || 0));
  if (boxRows.length) v.append(h('div', { class: 'card' }, h('h3', {}, 'By storage box'), h('div', { class: 'checklist' }, boxRows.map(([k, cs]) => { const t = valueTotals(cs, est);
    return h('a', { href: '#/', class: 'checkrow valbox', onclick: (e) => { e.preventDefault(); garageFilter = 'all'; garageSearch = k; location.hash = '#/'; } }, h('span', {}, k), h('b', {}, t.valued ? rupees(t.sum) : '—'), h('span', { class: 'muted small' }, `${t.valued} of ${cs.length}`)); }))));
  // Highest-value cars
  const top = [...live.values()].map(m => ({ m, e: est.get(m.model_id) })).filter(x => x.e?.status === 'valued').sort((a, b) => b.e.value - a.e.value).slice(0, 10);
  if (top.length) v.append(h('div', { class: 'card' }, h('h3', {}, 'Highest-value cars'), ...top.map(({ m, e }) => h('a', { class: 'haverow valtop', href: `#/item/${encodeURIComponent(m.model_id)}` },
    h('span', { class: 'havetxt' }, h('b', {}, m.display_name || m.product_code || 'Car with no name yet'), h('span', { class: 'small muted' }, `${brandName[m.brand_id] || ''} · ${plural(e.n, 'sold price', 'sold prices')} · ${e.confidence} confidence`)),
    h('b', {}, rupees(e.value)), h('span', { class: 'chev' }, '›')))));
  else v.append(h('div', { class: 'card' }, h('p', { class: 'muted', style: 'margin:0' }, 'No car has enough sold prices yet. Open a car, then Market value → search → add the sold prices you find.')));
  // Snapshots: "Update collection value" saves today's figures; past runs stay as history
  const done = runs.filter(r => r.status === 'complete').sort((a, b) => String(b.finished_at).localeCompare(String(a.finished_at)));
  v.append(h('div', { class: 'card valhist' }, h('h3', {}, 'Value history'),
    h('button', { type: 'button', class: 'wide valupdate', onclick: async (e) => {
      e.currentTarget.disabled = true;
      const run = await store.create('valuation_runs', { scope: 'collection', status: 'running', started_at: store.nowIso(), items_total: String(copies.length), items_done: '0', currency: 'INR' });
      const rows = [];
      for (const c of copies) { const x = est.get(c.model_id); if (x?.status === 'valued') rows.push({ run_id: run.run_id, inventory_id: c.inventory_id, model_id: c.model_id, status: 'valued', estimated_value: String(x.value), currency: 'INR', evidence_ids: JSON.stringify(x.evidenceIds), evidence_count: String(x.n), confidence: x.confidence, method_note: `median of exact-match sold prices, last ${VALUE_RULE.months} months (rule C18)`, valued_at: store.nowIso() }); }
      for (const r of rows) await store.create('value_history', r);
      await store.update('valuation_runs', run.run_id, { status: 'complete', finished_at: store.nowIso(), items_done: String(copies.length), owned_copies: String(copies.length), valued_copies: String(T.valued), coverage_pct: String(copies.length ? Math.round(100 * T.valued / copies.length) : 0), total_estimated_value: String(T.sum) });
      toast(`Collection value saved: ${T.valued ? rupees(T.sum) : 'no car valued yet'} · ${T.valued} of ${plural(copies.length, 'car', 'cars')}`, 3500); autoSyncSoon(); route();
    } }, 'Update collection value'),
    h('p', { class: 'muted small' }, 'Saves today\'s estimate for every valued car as a snapshot, so you can see how the value changes over time.'),
    done.length ? h('div', { class: 'checklist' }, done.slice(0, 12).map(r => h('div', { class: 'checkrow valrun' }, h('span', {}, fmtDay(r.finished_at)), h('b', {}, Number(r.valued_copies) ? rupees(Number(r.total_estimated_value)) : '—'), h('span', { class: 'muted small' }, `${r.valued_copies} of ${r.owned_copies} (${r.coverage_pct}%)`)))) : h('p', { class: 'muted small' }, 'No snapshots yet.')));
}

// Gemini price rounds: text only, no photos. Every price needs a link; only the ones B opens and ticks as the exact
// same product are saved. 'sold' (s1-0.87.0): sold prices that count under rule C18. 'shop' (s1-0.89.0): the price new
// in a shop today, found by product code + barcode, saved as a retail reference (never counted as market value).
const ROUNDS = {
  sold: { title: 'Find sold prices with Gemini', key: 'price', word: ['sold price', 'sold prices'], open: 'Open the sale ›', type: 'completed_sale', listing: 'auction',
    intro: 'Open each sale. Tick it only if it is the exact same product (same maker, code and version) and it really sold. Unticked prices are not saved.',
    none: 'Gemini found no sold price with a link.', reason: 'sold price from Gemini, confirmed by B', version: () => PRICE_PROMPT_VERSION,
    line: (r) => ` · sold ${r.date}${r.condition ? ` · ${r.condition}` : ''} · ${sourceOf(r.url)}`, tickLabel: (r) => `Exact same product, sold: ${r.currency} ${r.price} on ${r.date}`,
    waitingText: (n) => `${plural(n, 'named car has', 'named cars have')} no estimate yet. Send the list to Gemini (pick Gemini in your share list; it searches the web), copy its reply, then paste it here. You check every sale before it counts.`,
    emptyText: 'No named car waiting: every car is valued or was already asked.', againText: (n) => `Ask again for ${plural(n, 'car', 'cars')} still without an estimate`,
    prompt: (cars) => buildPricePrompt(cars), example: '| 1 | 1499 | INR | 2026-10-12 | sealed | https://… |' },
  shop: { title: 'Find shop prices with Gemini', key: 'shop', word: ['shop price', 'shop prices'], open: 'Open the shop page ›', type: 'retail', listing: 'retail',
    intro: 'Open each shop page. Tick it only if it is the exact same product (same maker, code or barcode, same version), sold new. Unticked prices are not saved.',
    none: 'Gemini found no shop selling it, with a link.', reason: 'shop price from Gemini, confirmed by B', version: () => SHOP_PROMPT_VERSION,
    line: (r) => ` · new · seen ${r.date}${r.condition ? ` · ${r.condition}` : ''} · ${sourceOf(r.url)}`, tickLabel: (r) => `Exact same product, new in a shop: ${r.currency} ${r.price}`,
    waitingText: (n) => `${plural(n, 'named car has', 'named cars have')} no shop price yet. Send the list (with product codes and barcodes) to Gemini (pick Gemini in your share list), copy its reply, then paste it here. You check every shop page before it counts.`,
    emptyText: 'No named car waiting: every car has a shop price or was already asked.', againText: (n) => `Ask again for ${plural(n, 'car', 'cars')} still without a shop price`,
    prompt: (cars) => buildShopPrompt(cars), example: '| 1 | 1099 | INR | 2026-12-08 | Shop name | https://… |' },
};
async function priceRoundCard(live, est, ref) { return roundCard('sold', live, (m) => est.get(m.model_id)?.status !== 'valued', ref); }
async function roundCard(kind, live, stillNeeded, ref) {
  const R = ROUNDS[kind], K = R.key;
  const card = h('div', { class: `card aicard priceround ${kind}round` }, h('h3', {}, R.title));
  const batch = await meta.get(`${K}Batch`, null), sugg = await meta.get(`${K}Suggest`, {}), asked = await meta.get(`${K}Asked`, {});
  const brandName = Object.fromEntries(ref.brands.map(b => [b.brand_id, b.name])), scaleLabel = Object.fromEntries(ref.scales.map(x => [x.scale_id, x.label]));
  const waiting = Object.keys(sugg).filter(id => live.has(id));
  if (waiting.length) {
    const rows = [];
    put(card, h('p', { class: 'muted small' }, R.intro));
    for (const id of waiting) {
      const m = live.get(id), list = sugg[id].rows || [];
      put(card, h('div', { class: 'prcar' }, h('b', {}, m.display_name || m.product_code || 'Car'), h('span', { class: 'muted small' }, ` ${[brandName[m.brand_id], m.product_code].filter(Boolean).join(' · ')}`)));
      if (!list.length) put(card, h('p', { class: 'muted small', style: 'margin:var(--sp-4) 0 var(--sp-8)' }, R.none));
      for (const r of list) {
        const tick = h('input', { type: 'checkbox', 'aria-label': R.tickLabel(r) });
        const fx = r.currency === 'INR' ? null : h('input', { inputmode: 'decimal', class: 'prfx', placeholder: `Rate ${r.currency} → ₹ (optional)`, 'aria-label': `Rate ${r.currency} to rupees` });
        rows.push({ id, r, tick, fx });
        put(card, h('div', { class: 'prrow' },
          h('label', { class: 'prtick' }, tick, h('span', {}, h('b', {}, r.currency === 'INR' ? rupees(r.price) : `${r.currency} ${r.price}`), h('span', { class: 'muted small' }, R.line(r)))),
          h('a', { href: r.url, target: '_blank', rel: 'noopener noreferrer', class: 'small' }, R.open), fx));
      }
    }
    put(card, h('button', { type: 'button', class: 'wide prsave', onclick: async () => {
      let n = 0;
      for (const x of rows) {
        if (!x.tick.checked) continue;
        const rate = x.fx && Number(x.fx.value) > 0 ? String(Number(x.fx.value)) : '';
        const src = kind === 'shop' && x.r.condition ? `${x.r.condition} (found by Gemini)` : `${sourceOf(x.r.url)} (found by Gemini)`;
        const rec = await store.create('price_evidence', { model_id: x.id, evidence_type: R.type, source_name: src.slice(0, 80), url: x.r.url, observed_date: x.r.date,
          price: String(x.r.price), currency: x.r.currency, region: x.r.currency === 'INR' ? 'IN' : '', condition_text: kind === 'shop' ? 'new' : x.r.condition, condition_mapped: kind === 'shop' ? 'new' : 'unknown', listing_type: R.listing, match_confirmed: 'yes',
          fx_rate: rate, fx_source: rate ? 'typed by B' : '', fx_date: rate ? todayIso() : '', notes: 'opened and confirmed by B' });
        await store.logChange('price_evidence', rec.evidence_id, 'created', '', `${R.type} ${x.r.currency} ${x.r.price}`, R.reason);
        n++;
      }
      const log = await store.get('ai_log', sugg[waiting[0]]?.logId);
      if (log) await store.update('ai_log', log.ai_log_id, { confirmed_values: JSON.stringify(rows.filter(x => x.tick.checked).map(x => ({ model_id: x.id, ...x.r }))) });
      await meta.set(`${K}Suggest`, {});
      toast(n ? `${plural(n, R.word[0], R.word[1])} saved ✓` : 'Nothing ticked, nothing saved', 3000); autoSyncSoon(); route();
    } }, 'Save ticked prices'),
    h('button', { type: 'button', class: 'ghost small', style: 'margin-top:var(--sp-8)', onclick: async () => { await meta.set(`${K}Suggest`, {}); route(); } }, 'Discard all'));
    return card;
  }
  if (batch) {
    const ta = h('textarea', { placeholder: 'Paste Gemini\'s whole reply here', 'aria-label': 'Prices answer' });
    const use = async () => {
      const got = parsePriceAnswer(ta.value, batch.ids.length);
      if (!got.size) { toast(`No rows found. They look like: ${R.example}`, 5000, 'warn'); return; }
      const next = {}, a = { ...(await meta.get(`${K}Asked`, {})) };
      batch.ids.forEach((id, i) => { a[id] = store.nowIso(); if (got.has(i + 1)) next[id] = { rows: got.get(i + 1), logId: batch.logId }; });
      await meta.set(`${K}Suggest`, next); await meta.set(`${K}Asked`, a); await meta.set(`${K}Batch`, null);
      await store.update('ai_log', batch.logId, { ai_response_raw: ta.value.slice(0, 5000), suggested_values: JSON.stringify([...got].map(([n, rs]) => ({ model_id: batch.ids[n - 1], rows: rs }))), processed_at: store.nowIso() });
      const found = [...got.values()].reduce((x, rs) => x + rs.length, 0);
      toast(`${plural(found, R.word[0], R.word[1])} with a link: open and check them`, 3500); route(); autoSyncSoon();
    };
    put(card, h('p', { class: 'muted' }, `Paste Gemini's reply for ${plural(batch.ids.length, 'car', 'cars')} here.`), ta,
      h('div', { class: 'row', style: 'margin-top:var(--sp-8)' },
        h('button', { type: 'button', onclick: async () => { try { ta.value = await navigator.clipboard.readText(); } catch { toast('Long-press the box above and choose Paste', 3500, 'warn'); return; } if (ta.value.trim()) use(); else toast('Nothing copied yet', 2500, 'warn'); } }, 'Paste & use'),
        h('button', { type: 'button', class: 'quiet pruse', onclick: use }, 'Use this answer')),
      h('div', { class: 'row', style: 'margin-top:var(--sp-8)' },
        h('button', { type: 'button', class: 'ghost small', onclick: async () => { const how = await sendToGemini(batch.prompt, R.title.replace(/^\S+\s/, '')); if (how !== 'shared') toast(how.includes('copied') ? 'List copied ✓ Paste it in Gemini' : 'Could not send or copy', 2500, how.includes('copied') ? 'ok' : 'bad'); } }, 'Send to Gemini again'),
        h('button', { type: 'button', class: 'ghost small', onclick: async () => { await meta.set(`${K}Batch`, null); route(); } }, 'Cancel')));
    return card;
  }
  const need = [...live.values()].filter(m => String(m.display_name || '').trim() && stillNeeded(m) && !asked[m.model_id])
    .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  const askedLeft = [...live.values()].filter(m => asked[m.model_id] && stillNeeded(m));
  put(card, h('p', { class: 'muted small' }, need.length ? R.waitingText(need.length) : R.emptyText),
    need.length ? h('button', { type: 'button', class: 'wide prgo', onclick: async () => {
      const go = need.slice(0, PRICE_BATCH);
      const bc = new Map();
      if (kind === 'shop') for (const i of await store.list('product_identifiers')) if (i.identifier_type === 'barcode' && String(i.value_raw || '').trim() && !bc.has(i.model_id)) bc.set(i.model_id, String(i.value_raw).trim());
      const prompt = R.prompt(go.map(m => ({ brand: brandName[m.brand_id] || m.printed_brand_text || '', name: m.display_name, code: m.product_code || '', barcode: bc.get(m.model_id) || '', scale: scaleLabel[m.scale_id] || '' })));
      const log = await store.create('ai_log', { ai_tool: 'gemini_or_claude_app (copy-paste)', prompt_version: R.version(), input_photo_ids: '', processed_at: store.nowIso() });
      await meta.set(`${K}Batch`, { logId: log.ai_log_id, ids: go.map(m => m.model_id), prompt });
      const how = await sendToGemini(prompt, R.title.replace(/^\S+\s/, ''));
      toast({ shared: 'Sent ✓ When Gemini answers, copy its reply and come back here', 'cancelled-copied': 'Not sent. The list is copied: paste it in Gemini', cancelled: 'Not sent: tap "Send to Gemini again"', copied: 'List copied ✓ Open Gemini, paste it, then copy its reply back here', failed: 'Could not send or copy: tap "Send to Gemini again"' }[how], 4500, { shared: 'ok', copied: 'ok', 'cancelled-copied': 'warn', cancelled: 'warn', failed: 'bad' }[how] || 'ok'); route();
    } }, `Send the list to Gemini (${plural(Math.min(PRICE_BATCH, need.length), 'car', 'cars')})`) : null,
    askedLeft.length ? h('button', { type: 'button', class: 'ghost small', style: 'margin-top:var(--sp-8)', onclick: async () => { const a = { ...(await meta.get(`${K}Asked`, {})) }; for (const m of askedLeft) delete a[m.model_id]; await meta.set(`${K}Asked`, a); toast(`${plural(askedLeft.length, 'car', 'cars')} can be asked again`); route(); } }, R.againText(askedLeft.length)) : null);
  return card;
}

// ---------- Replacement value (s1-0.88.0, B 8 Dec, option B) ----------
// B types a typical shop price per brand + scale; the app adds it up over owned copies. Labelled as B's own estimate.
async function replacementState() {
  const [models, inventory, rows, ref, evs] = await Promise.all([store.list('models'), store.list('inventory'), store.list('typical_prices', { includeDeleted: true }), refData(), store.list('price_evidence')]);
  const modelById = new Map(models.filter(m => !m.deleted_at).map(m => [m.model_id, m]));
  const copies = inventory.filter(i => i.ownership_status === 'Owned' && !i.deleted_at && modelById.has(i.model_id));
  return { modelById, copies, rows, map: typicalMap(rows), ref, shop: shopPriceMap(evs) };
}
async function renderTypical(v) {
  const st = await replacementState();
  const brandName = Object.fromEntries(st.ref.brands.map(b => [b.brand_id, b.name])), scaleLabel = Object.fromEntries(st.ref.scales.map(x => [x.scale_id, x.label]));
  const T = replacementTotals(st.copies, st.modelById, st.map, st.shop);
  v.append(h('a', { href: '#/dash', class: 'back' }, '← Dashboard'), h('h2', {}, icon('tag'), 'Replacement value'));
  v.append(h('div', { class: 'card reptotal' },
    h('div', { class: 'big' }, T.covered ? rupees(T.sum) : '—'),
    h('div', {}, `Covers ${T.covered} of ${plural(T.total, 'car', 'cars')}`),
    T.fromShop ? h('div', { class: 'small', style: 'margin-top:var(--sp-4)' }, `${plural(T.fromShop, 'car uses', 'cars use')} a shop price found online; the rest use your typical prices.`) : null,
    h('p', { class: 'muted small', style: 'margin:var(--sp-8) 0 0' }, 'What it would roughly cost to buy these cars again at your typical shop prices. Your own estimate: not what you paid, not MRP, not market value. Groups without a price are left out, never counted as ₹0.')));
  v.append(await roundCard('shop', st.modelById, (m) => !st.shop.has(m.model_id), st.ref));
  const groups = ownedGroups(st.copies, st.modelById);
  const inputs = groups.map(g => {
    const cur = st.map.get(g.key);
    const inp = h('input', { inputmode: 'decimal', class: 'typin', value: cur ?? '', placeholder: '₹ each', 'aria-label': `Typical price for ${brandName[g.brand_id] || 'brand not set'} ${scaleLabel[g.scale_id] || 'scale not set'}` });
    return { g, inp, cur };
  });
  v.append(h('div', { class: 'card typlist' }, h('h3', {}, 'Typical shop price, per brand and scale'),
    h('p', { class: 'muted small', style: 'margin:0 0 var(--sp-8)' }, 'Type what one new car of each kind usually costs you. Leave empty to skip a group.'),
    ...inputs.map(({ g, inp }) => {
      const sub = st.map.has(g.key) ? `${g.n} × ${rupees(st.map.get(g.key))} = ${rupees(g.n * st.map.get(g.key))}` : plural(g.n, 'car', 'cars');
      return h('div', { class: 'typrow' }, h('div', { class: 'typtx' }, h('b', {}, `${brandName[g.brand_id] || 'Brand not set'} · ${scaleLabel[g.scale_id] || 'scale not set'}`), h('span', { class: 'muted small' }, sub)), h('span', { class: 'typcur' }, '₹'), inp);
    }),
    h('button', { type: 'button', class: 'wide typsave', onclick: async () => {
      let n = 0;
      for (const { g, inp, cur } of inputs) {
        const t = inp.value.trim(), val = t ? typicalNum(t) : null;
        if (t && val == null) { toast(`"${t}" is not an amount like 1100 — that row was skipped`, 4000, 'warn'); continue; }
        if ((val ?? null) === (cur ?? null)) continue;
        const row = st.rows.find(r => !r.deleted_at && typicalKey(r.brand_id, r.scale_id) === g.key);
        if (row && val == null) { await store.archive('typical_prices', row.typical_price_id); await store.logChange('typical_prices', row.typical_price_id, 'price', row.price, '', 'typical price cleared'); }
        else if (row) { await store.update('typical_prices', row.typical_price_id, { price: String(val) }); await store.logChange('typical_prices', row.typical_price_id, 'price', row.price, String(val), 'typical price changed'); }
        else if (val != null) { const r = await store.create('typical_prices', { brand_id: g.brand_id, scale_id: g.scale_id, price: String(val), currency: 'INR' }); await store.logChange('typical_prices', r.typical_price_id, 'price', '', String(val), 'typical price set'); }
        n++;
      }
      toast(n ? `${plural(n, 'price', 'prices')} saved ✓` : 'Nothing changed', 2500); autoSyncSoon(); route();
    } }, 'Save prices')));
  // Per storage box
  const byBox = new Map(); st.copies.forEach(c => { const k = canonBox(c.storage_location); if (k) (byBox.get(k) || byBox.set(k, []).get(k)).push(c); });
  const boxRows = [...byBox.entries()].sort((a, b) => (parseInt(a[0].replace(/\D/g, ''), 10) || 0) - (parseInt(b[0].replace(/\D/g, ''), 10) || 0));
  if (boxRows.length && T.covered) v.append(h('div', { class: 'card' }, h('h3', {}, 'By storage box'), h('div', { class: 'checklist' }, boxRows.map(([k, cs]) => { const t = replacementTotals(cs, st.modelById, st.map, st.shop);
    return h('div', { class: 'checkrow repbox' }, h('span', {}, k), h('b', {}, t.covered ? rupees(t.sum) : '—'), h('span', { class: 'muted small' }, `${t.covered} of ${cs.length}`)); }))));
}

// ---------- MRP round (s1-0.84.0, B 8 Dec) ----------
// Gemini reads the India import sticker (MRP, month of manufacture, month of import) from photos already taken: every
// side except the front, combined into one picture per car (display copies, no location). Nothing is saved until B
// checks it. The MRP goes on the car's first owned copy (the box that was photographed); +1 copies have no photo.
let mrpPrep = null;
async function combineMany(files, name) {
  const bms = await Promise.all(files.map(f => createImageBitmap(f)));
  const two = bms.length > 2, H = two ? 1000 : 1600, gap = 16;
  const rows = two ? [bms.slice(0, 2), bms.slice(2, 4)] : [bms];
  const widths = rows.map(r => r.reduce((a, b) => a + Math.round(b.width * H / b.height), 0) + gap * (r.length - 1));
  const c = document.createElement('canvas'); c.width = Math.max(...widths); c.height = H * rows.length + gap * (rows.length - 1);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  rows.forEach((r, ri) => { let x = 0; for (const b of r) { const w = Math.round(b.width * H / b.height); g.drawImage(b, x, ri * (H + gap), w, H); x += w + gap; } });
  bms.forEach(b => b.close?.());
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.9));
  return new File([blob], name, { type: 'image/jpeg' });
}
async function mrpState() {
  const [models, inventory, photos] = await Promise.all([store.list('models'), store.list('inventory'), store.list('photos')]);
  const live = new Map(models.filter(m => !m.deleted_at).map(m => [m.model_id, m]));
  const copies = inventory.filter(i => i.ownership_status === 'Owned' && !i.deleted_at && live.has(i.model_id));
  const firstCopy = new Map(); for (const c of [...copies].sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))) if (!firstCopy.has(c.model_id)) firstCopy.set(c.model_id, c);
  const sides = new Map(); for (const p of photos) if (!p.deleted_at && STICKER_ROLES.includes(p.shot_role) && live.has(p.model_id)) (sides.get(p.model_id) || sides.set(p.model_id, []).get(p.model_id)).push(p);
  return { live, copies, firstCopy, sides, photos, batch: await meta.get('mrpBatch', null), sugg: await meta.get('mrpSuggest', {}), asked: await meta.get('mrpAsked', {}) };
}
async function prepareMrpBatch(cars, st) {
  const files = [], ids = [], photoIds = [];
  for (const m of cars) {
    if (files.length >= MRP_BATCH) break;
    const ps = (st.sides.get(m.model_id) || []).sort((a, b) => STICKER_ROLES.indexOf(a.shot_role) - STICKER_ROLES.indexOf(b.shot_role)).slice(0, 4);
    const fs = [];
    for (const p of ps) { const b = await photoBlobFor(p); if (b) { fs.push(new File([b], `${p.photo_id}.jpg`, { type: 'image/jpeg' })); photoIds.push(p.photo_id); } }
    if (!fs.length) continue;
    files.push(fs.length === 1 ? new File([fs[0]], `car${files.length + 1}.jpg`, { type: 'image/jpeg' }) : await combineMany(fs, `car${files.length + 1}.jpg`));
    ids.push(m.model_id);
  }
  return { ids, files, photoIds, prompt: buildMrpPrompt(ids.length) };
}
async function renderMrp(v) {
  const st = await mrpState();
  const ref = await refData();
  const brandName = Object.fromEntries(ref.brands.map(b => [b.brand_id, b.name]));
  v.append(h('a', { href: '#/dash', class: 'back' }, '← Dashboard'), h('h2', {}, icon('tag'), 'MRP (retail reference)'));
  // Totals: collection and per storage box, with coverage
  const mt = mrpTotals(st.copies);
  const byBox = new Map(); st.copies.forEach(c => { const k = canonBox(c.storage_location); (byBox.get(k) || byBox.set(k, []).get(k)).push(c); });
  const boxRows = [...byBox.entries()].filter(([k]) => k).sort((a, b) => (parseInt(a[0].replace(/\D/g, ''), 10) || 0) - (parseInt(b[0].replace(/\D/g, ''), 10) || 0));
  v.append(h('div', { class: 'card mrptotal' },
    h('div', { class: 'big' }, mt.known ? rupees(mt.sum) : '—'),
    h('div', {}, `MRP known for ${mt.known} of ${plural(mt.total, 'car', 'cars')}`),
    h('p', { class: 'muted small', style: 'margin:var(--sp-8) 0 0' }, 'The price printed on the India import sticker. It is not what you paid and not what a car is worth today. Cars without a sticker are left out, never counted as ₹0.'),
    boxRows.length ? h('div', { class: 'checklist', style: 'margin-top:var(--sp-12)' }, boxRows.map(([k, cs]) => { const t = mrpTotals(cs); return h('div', { class: 'checkrow mrpbox' }, h('span', {}, k), h('b', {}, t.known ? rupees(t.sum) : '—'), h('span', { class: 'muted small' }, `${t.known} of ${cs.length}`)); })) : null));

  const card = h('div', { class: 'card aicard mrpround' }, h('h3', {}, 'Read the stickers with Gemini'));
  v.append(card);
  const waiting = Object.keys(st.sugg).filter(id => st.live.has(id));
  if (waiting.length) {
    // Check page: one row per car, Gemini's reading pre-filled, saved only on Save
    const rows = waiting.map(id => {
      const m = st.live.get(id), sg = st.sugg[id];
      const img = h('img', { class: 'havethumb', alt: '' });
      const ph = (st.sides.get(id) || [])[0]; if (ph) photoUrl(ph, 'thumb').then(u => { if (u) img.src = u; });
      const tick = h('input', { type: 'checkbox', checked: sg.mrp != null, 'aria-label': `Use the MRP for ${m.display_name || 'this car'}` });
      const amt = h('input', { inputmode: 'decimal', class: 'mrpamt', value: sg.mrp ?? '', placeholder: 'No sticker read', 'aria-label': 'MRP', oninput: () => { tick.checked = !!amt.value.trim(); } });
      const el = h('div', { class: 'mrprow' }, img, h('div', { class: 'mrptx' }, h('b', {}, m.display_name || m.product_code || 'Car with no name yet'), h('span', { class: 'muted small' }, [brandName[m.brand_id], st.firstCopy.get(id)?.storage_location, sg.mfg ? `made ${sg.mfg}` : '', sg.imp ? `imported ${sg.imp}` : ''].filter(Boolean).join(' · '))),
        h('label', { class: 'mrpuse' }, tick, ' ₹', amt));
      return { id, m, sg, tick, amt, el };
    });
    const save = h('button', { type: 'button', class: 'wide mrpsave', onclick: async () => {
      let n = 0; const rest = { ...(await meta.get('mrpSuggest', {})) };
      for (const r of rows) {
        const c = st.firstCopy.get(r.id);
        if (r.tick.checked && c) {
          const val = normaliseMrp(r.amt.value);
          if (val == null) { toast(`"${r.amt.value}" is not an amount like 799 — that car was skipped`, 4000, 'warn'); continue; }
          await store.update('inventory', c.inventory_id, { mrp_reference_amount: String(val), mrp_reference_currency: 'INR', mfg_month_text: r.sg.mfg || c.mfg_month_text || '', import_month_text: r.sg.imp || c.import_month_text || '' });
          await store.logChange('inventory', c.inventory_id, 'mrp_reference_amount', c.mrp_reference_amount || '', String(val), val === r.sg.mrp ? 'MRP from Gemini, checked by B' : 'MRP from Gemini, edited by B');
          const log = await store.get('ai_log', r.sg.logId);
          if (log) { let cv = {}; try { cv = JSON.parse(log.confirmed_values || '{}'); } catch { cv = {}; } cv[r.id] = { mrp: val, edited: val !== r.sg.mrp }; await store.update('ai_log', log.ai_log_id, { confirmed_values: JSON.stringify(cv) }); }
          n++;
        }
        delete rest[r.id];
      }
      await meta.set('mrpSuggest', rest);
      toast(n ? `MRP saved for ${plural(n, 'car', 'cars')} ✓` : 'Nothing saved', 2500); autoSyncSoon(); route();
    } }, 'Save ticked MRPs');
    put(card, h('p', { class: 'muted small' }, 'Compare each amount with the sticker (tap a car on its page to see the photos). Fix or untick anything unsure. Unticked cars are not saved and are not asked again unless you choose "Ask again".'),
      ...rows.map(r => r.el), save,
      h('button', { type: 'button', class: 'ghost small', style: 'margin-top:var(--sp-8)', onclick: async () => { await meta.set('mrpSuggest', {}); route(); } }, 'Discard all'));
    return;
  }
  if (st.batch) {
    const ta = h('textarea', { placeholder: 'Paste Gemini\'s whole reply here', 'aria-label': 'MRP answer' });
    const use = async () => {
      const got = parseMrpAnswer(ta.value, st.batch.ids.length);
      if (!got.size) { toast('No rows found. They look like: | 1 | 799 | 04/2026 | 05/2026 |', 4500, 'warn'); return; }
      const next = { ...(await meta.get('mrpSuggest', {})) }, asked = { ...(await meta.get('mrpAsked', {})) };
      st.batch.ids.forEach((id, i) => { asked[id] = store.nowIso(); const g = got.get(i + 1); if (g) next[id] = { ...g, logId: st.batch.logId }; });
      await meta.set('mrpSuggest', next); await meta.set('mrpAsked', asked); await meta.set('mrpBatch', null);
      await store.update('ai_log', st.batch.logId, { ai_response_raw: ta.value.slice(0, 5000), suggested_values: JSON.stringify([...got].map(([n, g]) => ({ model_id: st.batch.ids[n - 1], ...g }))), processed_at: store.nowIso() });
      const read = [...got.values()].filter(g => g.mrp != null).length;
      toast(`MRP read for ${read} of ${plural(st.batch.ids.length, 'car', 'cars')}: check them`, 3500); route(); autoSyncSoon();
    };
    put(card, h('p', { class: 'muted' }, `Paste Gemini's reply for ${plural(st.batch.ids.length, 'car', 'cars')} here.`), ta,
      h('div', { class: 'row', style: 'margin-top:var(--sp-8)' },
        h('button', { type: 'button', onclick: async () => { try { ta.value = await navigator.clipboard.readText(); } catch { toast('Long-press the box above and choose Paste', 3500, 'warn'); return; } if (ta.value.trim()) use(); else toast('Nothing copied yet', 2500, 'warn'); } }, 'Paste & use'),
        h('button', { type: 'button', class: 'quiet mrpuseans', onclick: use }, 'Use this answer')),
      h('div', { class: 'row', style: 'margin-top:var(--sp-8)' },
        h('button', { type: 'button', class: 'ghost small', onclick: async () => { { const ok = await copyText(st.batch.prompt); toast(ok ? 'Instructions copied ✓' : 'Could not copy', 2500, ok ? 'ok' : 'bad'); } } }, 'Copy the instructions again'),
        h('button', { type: 'button', class: 'ghost small', onclick: async () => { await meta.set('mrpBatch', null); route(); } }, 'Cancel')));
    return;
  }
  const need = [...st.live.values()].filter(m => st.firstCopy.has(m.model_id) && normaliseMrp(st.firstCopy.get(m.model_id).mrp_reference_amount) == null && !st.asked[m.model_id] && st.sides.has(m.model_id))
    .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  const askedNone = [...st.live.values()].filter(m => st.asked[m.model_id] && st.firstCopy.has(m.model_id) && normaliseMrp(st.firstCopy.get(m.model_id).mrp_reference_amount) == null);
  if (mrpPrep) {
    const canFiles = !!(navigator.canShare && navigator.canShare({ files: mrpPrep.files }));
    put(card, h('p', { class: 'muted' }, `${plural(mrpPrep.ids.length, 'car', 'cars')} ready: one picture per car of its back, bottom and sides (copies without location data).`),
      h('button', { type: 'button', class: 'wide mrpshare', onclick: async () => {
        const copied = await copyText(mrpPrep.prompt);
        try { if (canFiles) await navigator.share({ files: mrpPrep.files, text: mrpPrep.prompt, title: 'MRP stickers' }); else throw new Error('no-file-share'); }
        catch (e) {
          if (e.name === 'AbortError') { toast('Share cancelled', 1800, 'warn'); return; }
          toast(copied ? 'This phone can\'t share photos from here. Instructions copied; download the pictures below.' : 'Sharing isn\'t available here.', 5000, 'warn');
          put(card, h('div', { class: 'row', style: 'margin-top:var(--sp-8);flex-wrap:wrap' }, mrpPrep.files.map(f => h('a', { class: 'btn quiet small', href: URL.createObjectURL(f), download: f.name }, f.name))));
          return;
        }
        const log = await store.create('ai_log', { ai_tool: 'gemini_or_claude_app (copy-paste)', prompt_version: MRP_PROMPT_VERSION, input_photo_ids: JSON.stringify(mrpPrep.photoIds), processed_at: store.nowIso() });
        await meta.set('mrpBatch', { logId: log.ai_log_id, ids: mrpPrep.ids, prompt: mrpPrep.prompt });
        mrpPrep = null; toast(copied ? 'Shared ✓ If the instructions are missing in Gemini, paste them (already copied).' : 'Shared', 4000); route();
      } }, canFiles ? 'Share to Gemini or Claude' : 'Copy instructions and get the pictures'),
      h('button', { type: 'button', class: 'ghost small', style: 'margin-top:var(--sp-8)', onclick: () => { mrpPrep = null; route(); } }, 'Cancel'));
    return;
  }
  put(card, h('p', { class: 'muted small' }, need.length
    ? `${plural(need.length, 'car has', 'cars have')} side photos and no MRP yet. Gemini looks for the import sticker on the back, bottom and sides; you check every amount before it is saved.`
    : 'No cars waiting: every car with side photos has an MRP or was already asked.'),
    need.length ? h('button', { type: 'button', class: 'wide mrpgo', onclick: async (e) => {
      e.currentTarget.disabled = true; e.currentTarget.textContent = 'Preparing pictures…';
      mrpPrep = await prepareMrpBatch(need, st);
      if (!mrpPrep.ids.length) { mrpPrep = null; toast('No photos found on this phone or in Drive for these cars', 3500, 'warn'); }
      route();
    } }, `Prepare the next ${Math.min(MRP_BATCH, need.length)} cars`) : null,
    askedNone.length ? h('button', { type: 'button', class: 'ghost small', style: 'margin-top:var(--sp-8)', onclick: async () => { const a = { ...(await meta.get('mrpAsked', {})) }; for (const m of askedNone) delete a[m.model_id]; await meta.set('mrpAsked', a); toast(`${plural(askedNone.length, 'car', 'cars')} can be asked again`); route(); } }, `Ask again for ${plural(askedNone.length, 'car', 'cars')} with no MRP read`) : null,
    h('p', { class: 'muted small', style: 'margin:var(--sp-12) 0 0' }, 'Tip when shooting: keep the sticker sharp and free of glare. If you take a Code close-up, keep the sticker inside its frame too.'));
}

async function renderDash(v) {
  const [models, inventory, photos, ref, ids] = await Promise.all([store.listRecords('models'), store.list('inventory'), store.list('photos'), refData(), store.list('product_identifiers')]);
  const brandName = Object.fromEntries(ref.brands.map(b => [b.brand_id, b.name]));
  brandNameCache = brandName; scaleLabelCache = Object.fromEntries(ref.scales.map(x => [x.scale_id, x.label]));
  const scaleLabel = Object.fromEntries(ref.scales.map(s => [s.scale_id, s.label]));
  const active = models.filter(r => !r.data.deleted_at);
  const byId = new Map(active.map(r => [r.id, r.data]));
  const copies = inventory.filter(i => i.ownership_status === 'Owned' && byId.has(i.model_id));
  const est = collectionEstimate();
  const pct = Math.min(100, Math.round((copies.length / est) * 100));
  const goGarage = (filter, search = '') => { garageFilter = filter; garageSearch = search; location.hash = '#/'; };

  v.append(h('div', { class: 'row' }, h('h2', {}, 'Dashboard'), h('div', { class: 'muted' }, 'on this phone')));
  if (!copies.length) {
    v.append(h('div', { class: 'card' }, h('p', {}, 'Nothing catalogued yet.'), h('a', { href: '#/run', class: 'btn wide' }, icon('camera'), 'Start a photo run')));
    return;
  }
  // Headline: direction A "Living shelf" (s1-0.61.0, B 29 Nov): count-up, this week, storage boxes as a shelf
  const storage = copies.map(i => canonBox(i.storage_location)).filter(Boolean);
  const animate = motionOn() && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (!animate) v.classList.add('still'); // Moments off or reduced motion: no count-up, fills or bar growth
  const wk = weekStats(copies.map(i => i.created_at));
  const bigNum = h('div', { class: 'big' }, copies.length.toLocaleString('en-IN'));
  if (animate) countUp(bigNum, copies.length);
  v.append(h('div', { class: 'card hero' },
    bigNum,
    h('div', {}, plural(copies.length, 'car', 'cars').replace(/^[\d,]+ /, '') + ' catalogued'),
    wk.thisWeek ? h('div', { class: 'wkline' }, `+${wk.thisWeek.toLocaleString('en-IN')} this week${wk.best ? ' · best week yet' : ''}`) : null,
    await heroShelf(copies, byId, goGarage, animate),
    h('div', { class: 'bar', role: 'progressbar', 'aria-valuenow': String(pct), 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-label': 'rough progress' }, h('span', { style: `width:${Math.max(pct, 1)}%` })),
    h('div', { class: 'muted small' }, 'Bar = rough progress, based on your guess in Settings'),
    h('div', { class: 'muted' }, `${plural(active.length, 'different model', 'different models')} · ${plural(new Set(storage).size, 'storage box', 'storage boxes')} in use`)));

  // ---- Dashboard hierarchy (s1-0.83.0, audit 7 Dec P1 #2 + #3) ----
  // One job: status and what to do next. Hero, then "Next up" (at most three actions), then one "To do" list with one
  // row per kind of problem (Data health is its score). Everything else is folded below and opens with one tap;
  // insights have their own page. Nothing was removed, only moved.
  const named = active.filter(r => String(r.data.display_name || '').trim()).length;
  const unsentPhoto = new Set(photos.filter(p => !p.deleted_at && !p.original_file_id).map(p => p.model_id));
  const pending = active.filter(r => r.dirty || unsentPhoto.has(r.id)).length;
  const ctx = checkContext(active.map(r => r.data), inventory, ids, photos);
  const { items: reviewList } = await reviewItems();
  const pb = await photoBackupState();
  const boxNm = await boxNames();
  const twoWay = await boxLabelGroups();
  const perBox = new Map(); copies.forEach(i => { const k = canonBox(i.storage_location); if (k) perBox.set(k, (perBox.get(k) || 0) + 1); });
  const openBox = [...perBox.entries()].filter(([k]) => !boxNm.get(k.toLowerCase())?.box_packed_at).sort((x, y) => y[1] - x[1])[0];
  const gaps = CHECKS.map(([k, label, test]) => ({ key: k, label, n: active.filter(r => test(r.data, ctx)).length }));
  const ms = nextMilestone(copies.length, MILESTONES, copies.map(i => i.created_at));
  // Milestone sits in the hero now (was its own card)
  v.querySelector('.card.hero')?.append(h('div', { class: 'heroms small' }, icon('flag'), ` Next milestone: ${ms.target.toLocaleString('en-IN')} cars · ${ms.toGo.toLocaleString('en-IN')} to go${ms.weeks ? ` · about ${plural(ms.weeks, 'week', 'weeks')} at your pace` : ''}`));

  // Next up
  const acts = nextActions({ backupDue: pb.due, unnamed: active.length - named, review: reviewList.length, nextBox: openBox ? { label: openBox[0], cars: openBox[1] } : null, gaps, pending });
  const goAct = (key) => {
    if (key === 'backup') location.hash = '#/settings';
    else if (key === 'name') location.hash = '#/name';
    else if (key === 'review') location.hash = '#/review';
    else if (key === 'pack') goGarage('all', openBox[0]);
    else if (key === 'sync') goGarage('pending');
    else if (key.startsWith('gap:')) goGarage(key.slice(4));
  };
  v.append(h('div', { class: 'card quests nextup' }, h('h3', { style: 'margin:0 0 var(--sp-4)' }, 'Next up'),
    acts.length ? acts.map(q => h('button', { type: 'button', class: 'quest', 'data-act': q.key, onclick: () => goAct(q.key) },
      h('span', { class: 'qcheck', 'aria-hidden': 'true' }, ''), h('span', { class: 'qtx' }, h('b', {}, q.title), h('span', { class: 'muted small' }, q.sub)),
      h('span', { class: 'chev', 'aria-hidden': 'true' }, '›')))
      : h('p', { class: 'muted', style: 'margin:var(--sp-4) 0 0' }, 'All caught up ✓')));

  // To do: one list, one row per kind of problem; Data health is the score at the top
  {
    const live = active.map(r => ({ ...r.data, _dirty: r.dirty || unsentPhoto.has(r.id) }));
    const parts = [
      ['photos', 'Front + barcode photo', (m) => ctx.bothPhotos.has(m.model_id)],
      ['name', 'Name', (m) => !!String(m.display_name || '').trim()],
      ['brand', 'Brand', (m) => !!m.brand_id],
      ['scale', 'Scale', (m) => !!m.scale_id],
      ['code', 'Product code (or marked none)', (m) => !!String(m.product_code || '').trim() || m.code_absent === 'yes'],
      ['barcode', 'Barcode (or marked none)', (m) => ctx.withBarcode.has(m.model_id) || m.barcode_absent === 'yes'],
      ['box', 'In a storage box', (m) => !ctx.ownedNoBox.has(m.model_id)],
      ['colour', 'Colour', (m) => !!m.colour_family],
      ['synced', 'Synced to Google', (m) => !m._dirty],
    ];
    const hs = healthScore(live, parts);
    // one row per kind of problem, biggest first; labels are the Garage filter names, so a row and its list match
    const rows = [
      ['noname', 'No name', active.length - named, () => { location.hash = '#/name'; }],
      ...gaps.map(x => [x.key, x.label, x.n]),
      ['pending', 'Waiting to sync', pending],
      ['boxtwoways', 'Box labelled two ways', twoWay.length, async () => { if (await tidyBoxesAsk()) route(); }],
    ].filter(r => r[2] > 0).sort((x, y) => y[2] - x[2]);
    const ring = h('div', { class: 'hl-ring', style: `--p:${hs.score}`, role: 'img', 'aria-label': `Data health ${hs.score}%` }, h('b', {}, `${hs.score}%`));
    if (animate) fillRing(ring, hs.score);
    v.append(h('div', { class: 'card tocheck health todo' },
      h('div', { class: 'hl-top' }, ring,
        h('div', { class: 'hl-tx' }, h('h3', {}, 'To do'), h('b', {}, `Data health: ${healthWord(hs.score)}`),
          h('span', { class: 'muted small' }, `${hs.complete} of ${plural(hs.total, 'car has', 'cars have')} everything · ${parts.length} things checked per car`))),
      rows.length ? h('div', { class: 'checklist' }, rows.map(([k, label, n, go]) => h('button', { type: 'button', class: 'checkrow', 'data-todo': k, onclick: go || (() => goGarage(k)) },
        h('span', {}, label), h('b', {}, n.toLocaleString('en-IN')), h('span', { class: 'chev', 'aria-hidden': 'true' }, '›'))))
        : h('p', { class: 'muted', style: 'margin:var(--sp-8) 0 0' }, 'Nothing to do ✓ Every car has everything.'),
      h('a', { href: '#/review', class: `navlink reviewlink${reviewList.length ? ' has' : ''}` }, h('span', { class: 'wl-ic', 'aria-hidden': 'true' }, reviewList.length ? icon('search', 'warn') : icon('checkcircle', 'ok')),
        h('span', { class: 'wl-tx' }, h('b', {}, 'Needs review'), h('span', { class: 'muted small' }, reviewList.length ? `${plural(reviewList.length, 'decision', 'decisions')} only you can make` : 'No decisions waiting for you')),
        reviewList.length ? h('span', { class: 'g-count' }, String(reviewList.length)) : null, h('span', { class: 'chev', 'aria-hidden': 'true' }, '›')),
      h('a', { href: '#/todo', class: 'navlink', 'data-act': 'todo-all' }, h('span', { class: 'wl-tx' }, h('b', {}, 'All To do lists')), h('span', { class: 'chev', 'aria-hidden': 'true' }, '›'))));
  }
  if (pb.due) v.append(h('a', { href: '#/settings', class: 'card navlink photodue has' }, h('span', { class: 'wl-ic', 'aria-hidden': 'true' }, icon('camera')),
    h('span', { class: 'wl-tx' }, h('b', {}, 'Photo backup due'), h('span', { class: 'muted small' }, pb.lastAt ? `Last downloaded ${fmtDay(pb.lastAt)} · Settings → Backups` : 'Download your photos to a computer · Settings → Backups')),
    h('span', { class: 'chev', 'aria-hidden': 'true' }, '›')));

  // Wishlist (s1-0.42.0). Hidden until after the shop check (B, 26 Nov): set WISHLIST_ON to true to bring the card back.
  if (WISHLIST_ON) {
    const wl = (await store.list('wishlist')).filter(w => (w.status || 'wanted') === 'wanted');
    v.append(h('a', { href: '#/wish', class: 'card wishlink' }, h('span', { class: 'wl-ic', 'aria-hidden': 'true' }, icon('star')),
      h('span', { class: 'wl-tx' }, h('b', {}, 'Wishlist'), h('span', { class: 'muted small' }, wl.length ? `${plural(wl.length, 'car', 'cars')} you want${wl.some(w => w.priority === 'high') ? ` · ${wl.filter(w => w.priority === 'high').length} high priority` : ''}` : 'Cars you want to find')),
      h('span', { class: 'chev', 'aria-hidden': 'true' }, '›')));
  }
  // Insights on their own page (one tap)
  v.append(h('a', { href: '#/insights', class: 'card navlink insightslink' }, h('span', { class: 'wl-ic', 'aria-hidden': 'true' }, icon('sparkle')),
    h('span', { class: 'wl-tx' }, h('b', {}, 'Collection insights'), h('span', { class: 'muted small' }, 'Top brand, duplicates, colours, notes, years, cars added over time')),
    h('span', { class: 'chev', 'aria-hidden': 'true' }, '›')));
  v.append(h('h3', { class: 'secthead' }, 'More'));
  const sec = dashSection(v);

  // Purchases (D12.1: unknown prices are never ₹0; the coverage is always shown)
  const month = todayIso().slice(0, 7);
  const money = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;
  const priced = copies.filter(i => String(i.purchase_price || '').trim() !== '' && !isNaN(Number(i.purchase_price)));
  const thisMonth = copies.filter(i => String(i.purchase_date || '').startsWith(month));
  const tmPriced = thisMonth.filter(i => priced.includes(i));
  const txAll = await store.list('transactions'); const byInv = new Map(); txAll.forEach(t => (byInv.get(t.inventory_id) || byInv.set(t.inventory_id, []).get(t.inventory_id)).push(t));
  const T = moneyTotals(inventory.filter(i => byId.has(i.model_id)).map(i => ({ inv: i, money: copyMoney(i, byInv.get(i.inventory_id) || []) })));
  // Nothing money-related recorded yet → one line instead of six blanks (UR-0.1 S3, B 27 Nov: "123")
  if (!priced.length && !T.costKnown && !T.soldN && !T.repairs && !T.gifted) sec('money', 'Purchases', h('div', { class: 'card purchases' },
    h('div', { class: 'row', style: 'align-items:baseline' }, h('h3', { style: 'margin:0' }, 'Purchases'), h('span', { class: 'muted small' }, `no prices yet · ${plural(copies.length, 'car', 'cars')}`)),
    h('p', { class: 'muted small', style: 'margin:var(--sp-8) 0 0' }, 'Tap "Just bought?" when you photograph a new car, or add a price on a car page under its copy. Unknown prices are never counted as ₹0.'),
    h('div', { class: 'row', style: 'gap:var(--sp-8);justify-content:flex-start;margin-top:var(--sp-8)' }, h('a', { href: '#/order', class: 'btnlink small' }, icon('box'), 'Split an order\'s shipping'))));
  else sec('money', 'Purchases', h('div', { class: 'card purchases' }, h('h3', {}, 'Purchases'),
    h('div', { class: 'pgrid' },
      h('div', {}, h('div', { class: 'muted small' }, 'This month'), h('b', {}, thisMonth.length ? money(tmPriced.reduce((a, i) => a + Number(i.purchase_price), 0)) : '—'),
        h('div', { class: 'muted small' }, thisMonth.length ? `${plural(thisMonth.length, 'car', 'cars')}${tmPriced.length < thisMonth.length ? ` · ${tmPriced.length} with a price` : ''}` : 'nothing yet')),
      h('div', {}, h('div', { class: 'muted small' }, 'All prices known'), h('b', {}, priced.length ? money(priced.reduce((a, i) => a + Number(i.purchase_price), 0)) : '—'),
        h('div', { class: 'muted small' }, `price known for ${priced.length} of ${plural(copies.length, 'car', 'cars')}`))),
    (() => { // s1-0.48.0: cost incl. shipping − refunds, repairs, sold — each with coverage
      return h('div', { class: 'pgrid', style: 'margin-top:var(--sp-12)' },
        h('div', {}, h('div', { class: 'muted small' }, 'Cost incl. shipping, less refunds'), h('b', {}, T.costKnown ? rupees(T.cost) : '—'), h('div', { class: 'muted small' }, `known for ${T.costKnown} of ${plural(T.ownedN, 'car', 'cars')} owned`)),
        h('div', {}, h('div', { class: 'muted small' }, 'Sold'), h('b', {}, T.soldN ? rupees(T.proceeds) : '—'), h('div', { class: 'muted small' }, T.soldN ? `${plural(T.soldN, 'car', 'cars')} · ${T.gainKnown ? `${T.gain >= 0 ? 'gain' : 'loss'} ${rupees(Math.abs(T.gain))} on ${T.gainKnown}` : 'gain not computable'}` : 'nothing sold')),
        T.repairs ? h('div', {}, h('div', { class: 'muted small' }, 'Repairs / extras'), h('b', {}, rupees(T.repairs)), h('div', { class: 'muted small' }, 'shown apart')) : null,
        T.gifted ? h('div', {}, h('div', { class: 'muted small' }, 'Given away'), h('b', {}, String(T.gifted)), h('div', { class: 'muted small' }, 'no proceeds')) : null);
    })(),
    h('div', { class: 'row', style: 'gap:var(--sp-8);justify-content:flex-start;flex-wrap:wrap;margin-top:var(--sp-12)' }, h('a', { href: '#/order', class: 'btnlink small' }, icon('box'), 'Split an order\'s shipping')),
    h('p', { class: 'muted small', style: 'margin:var(--sp-8) 0 0' }, 'Add a purchase: tap "Just bought?" when you photograph a new car. Sold, gifts, refunds and repairs: on the car page, under each copy. Unknown prices are left out, never counted as ₹0.')));

  // Replacement value (s1-0.88.0): B's typical shop prices per brand + scale
  { const rs = await replacementState(); const rt = replacementTotals(rs.copies, rs.modelById, rs.map, rs.shop);
    v.querySelector('details.dsec[data-sec="money"]')?.append(h('a', { href: '#/typical', class: 'card navlink replink' }, h('span', { class: 'wl-ic', 'aria-hidden': 'true' }, icon('cart')),
      h('span', { class: 'wl-tx' }, h('b', {}, rt.covered ? `Replacement value: ${rupees(rt.sum)}` : 'Replacement value'), h('span', { class: 'muted small' }, rt.covered ? `covers ${rt.covered} of ${plural(rt.total, 'car', 'cars')} · your typical shop prices` : 'Set a typical shop price per brand and scale')),
      h('span', { class: 'chev', 'aria-hidden': 'true' }, '›'))); }
  // MRP (retail reference) and the MRP round (s1-0.84.0)
  { const mt = mrpTotals(copies);
    v.querySelector('details.dsec[data-sec="money"]')?.append(h('a', { href: '#/mrp', class: 'card navlink mrplink' }, h('span', { class: 'wl-ic', 'aria-hidden': 'true' }, icon('tag')),
      h('span', { class: 'wl-tx' }, h('b', {}, mt.known ? `MRP (retail): ${rupees(mt.sum)}` : 'MRP (retail)'), h('span', { class: 'muted small' }, mt.known ? `known for ${mt.known} of ${plural(mt.total, 'car', 'cars')} · not what you paid, not market value` : 'Read the India import stickers with Gemini')),
      h('span', { class: 'chev', 'aria-hidden': 'true' }, '›'))); }
  { const est = await estimateMap(); const vt = valueTotals(copies, est);
    v.querySelector('details.dsec[data-sec="money"]')?.append(h('a', { href: '#/value', class: 'card navlink valuelink' }, h('span', { class: 'wl-ic', 'aria-hidden': 'true' }, icon('gem')),
      h('span', { class: 'wl-tx' }, h('b', {}, vt.valued ? `Estimated value: ${rupees(vt.sum)}` : 'Collection value'), h('span', { class: 'muted small' }, vt.valued ? `for ${vt.valued} of ${plural(vt.total, 'car', 'cars')} · from sold prices you recorded` : 'No car has enough sold prices yet')),
      h('span', { class: 'chev', 'aria-hidden': 'true' }, '›'))); }
  // By brand, by scale
  sec('dist', 'By brand and scale', h('div', { class: 'card' }, h('div', { class: 'row', style: 'align-items:baseline' }, h('h3', {}, 'By brand'), h('a', { href: '#/brands', class: 'small' }, 'Manage brands ›')),
    barList(topN(tally(copies, i => brandName[byId.get(i.model_id).brand_id] || 'Brand not set'), 8), { onTap: (k) => { if (k !== '__other') goGarage('all', k); } })),
    h('div', { class: 'card' }, h('h3', {}, 'By scale'),
    barList(tally(copies, i => scaleLabel[byId.get(i.model_id).scale_id] || 'Scale not set'), { onTap: (k) => goGarage('all', k) })));

  // Collection insights (s1-0.41.0) moved to their own page, #/insights (s1-0.83.0)

  // Storage boxes: one tile per numbered box, in number order
  const boxes0 = tally(copies, i => canonBox(i.storage_location)).filter(([k]) => k);
  for (const r of await store.list('storage_boxes')) if (!r.deleted_at && r.box_label && !boxes0.some(([k]) => k === canonBox(r.box_label))) boxes0.push([canonBox(r.box_label), 0]);
  const boxes = boxes0.sort((a, b) => (parseInt(a[0].replace(/\D/g, ''), 10) || 0) - (parseInt(b[0].replace(/\D/g, ''), 10) || 0));
  const names = await boxNames();
  const noBox = copies.filter(i => !i.storage_location).length;
  sec('boxes', 'Storage boxes, packing and box journey', h('div', { class: 'card' }, h('h3', {}, 'Storage boxes · tap to open'), boxes.length > 3 ? h('p', { class: 'muted small', style: 'margin:-4px 0 var(--sp-8)' }, `${plural(boxes.length, 'box', 'boxes')} · swipe for more`) : null,
    shelfEl(boxes, names, (k) => goGarage('all', k), { scroll: true, colours: await boxCarColours(), onNew: async () => { if (!(await emptyBoxLabels()).length) return goGarage('all', await newBox()); newBoxChoice = true; goGarage('all', ''); } }),
    (() => { // packing progress (D30)
      const used = boxes.filter(([, n]) => n > 0);
      if (!used.length) return null;
      const packed = used.filter(([k]) => names.get(k.toLowerCase())?.box_packed_at);
      const carsPacked = packed.reduce((a, [, n]) => a + n, 0);
      const loose = copies.length - carsPacked;
      const pct = copies.length ? Math.round(100 * carsPacked / copies.length) : 0;
      return h('div', { class: 'packing' },
        h('div', { class: 'row', style: 'align-items:baseline' }, h('b', { style: 'flex:1' }, icon('box'), `Packed: ${packed.length} of ${plural(used.length, 'box', 'boxes')}`), h('span', { class: 'muted' }, `${pct}% of cars`)),
        h('div', { class: 'packsegs', role: 'img', 'aria-label': `${packed.length} of ${used.length} boxes packed` }, used.map(([k]) => h('span', { class: names.get(k.toLowerCase())?.box_packed_at ? 'on' : '' }))),
        h('div', { class: 'packbar', role: 'img', 'aria-label': `${carsPacked} of ${copies.length} cars packed` }, h('span', { style: `width:${pct}%` })),
        h('div', { class: 'muted small' }, `${plural(carsPacked, 'car', 'cars')} packed · ${loose} still to pack${noBox ? ` (${noBox} of them not in a storage box yet)` : ''}`));
    })(),
    await (async () => { // Box journey per box (B, 25 Nov)
      const used = boxes.filter(([, n]) => n > 0);
      if (!used.length) return null;
      const jd = await journeyData();
      const rows = used.map(([k]) => ({ k, rec: names.get(k.toLowerCase()), j: boxJourneyFrom(jd, k, names.get(k.toLowerCase())) }));
      const full = rows.filter(r => !r.j.next).length;
      rows.sort((x, y) => (x.j.next ? 0 : 1) - (y.j.next ? 0 : 1)); // boxes still in progress first
      return h('details', { class: 'more jlist', open: true }, h('summary', {}, `Box journey · ${full} of ${plural(rows.length, 'box', 'boxes')} done`),
        ...foldRows(rows.map(r => h('a', { href: '#/', class: 'jrow', onclick: (e) => { e.preventDefault(); goGarage('all', r.k); } },
          h('span', { class: 'jlab' }, h('b', {}, r.k), r.rec?.box_name ? h('span', { class: 'muted small' }, ` ${r.rec.box_name}`) : null),
          journeyTrack(r.j, { mini: true }), h('span', { class: 'muted small jnum' }, r.j.next ? r.j.next.label : 'Done'))), 5, 'boxes'));
    })(),
    noBox && !boxes.some(([, n]) => n > 0) ? h('p', { class: 'muted' }, `${plural(noBox, 'car is', 'cars are')} not in a storage box yet.`) : null));

  // Shooting pace (Stage 1 check 5): from photo times; the last session first
  const pc = await shootingPace();
  if (pc.medianSec != null) {
    const last = pc.sessions[pc.sessions.length - 1];
    sec('pace', '⏱ Shooting pace', h('div', { class: 'card pacecard' }, h('h3', {}, '⏱ Shooting pace'),
      h('p', {}, h('b', {}, `${pc.medianSec} s per car`), h('span', { class: 'muted' }, ` typical (median) · ${pc.avgSec} s on average incl. short pauses · ${plural(pc.measured + pc.sessions.length, 'car', 'cars')} timed`)),
      h('p', { class: 'muted small' }, `Last session: ${plural(last.boxes, 'car', 'cars')} in ${last.minutes} min · typical ${last.medianSec} s, average ${last.avgSec} s · ${new Date(last.start).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`),
      h('p', { class: 'muted small' }, 'Measured from when each car\'s front photo was taken. Pauses over 10 minutes start a new session.')));
  }

  // Removed boxes: history with Restore
  const gone = await removedBoxes();
  if (gone.length) sec('removed', 'Removed boxes', h('div', { class: 'card' }, h('h3', {}, 'Removed boxes'),
    ...foldRows(gone.slice(0, 20).map(e => h('div', { class: 'row removed' },
      h('div', {}, h('b', {}, e.box.box_label), e.box.box_name ? ` · ${e.box.box_name}` : '', h('div', { class: 'muted small' }, `removed ${new Date(e.box.deleted_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} · ${plural(e.cars.length, 'car was', 'cars were')} inside`)),
      h('button', { type: 'button', class: 'small quiet', onclick: async () => { const n = await restoreBox(e); if (n !== false) { toast(`${e.box.box_label} restored · ${plural(n, 'car', 'cars')} back inside`); route(); } } }, 'Restore'))), 3, 'removed boxes')));

  // Box state (sealed / opened / loose), when recorded
  const states = tally(copies.filter(i => i.packaging_state && i.packaging_state !== 'unknown'), i => ({ sealed: 'Sealed', opened: 'Opened', loose: 'Loose' }[i.packaging_state] || i.packaging_state));
  if (states.length) sec('state', 'Box state', h('div', { class: 'card' }, h('h3', {}, 'Box state'), barList(states)));
}

// Collection insights (s1-0.41.0). Built from saved values only: AI suggestions not yet tapped are not counted.
function columnChart(points) {
  const max = Math.max(1, ...points.map(p => p.n));
  const top = points.reduce((b, p) => (p.n > b.n ? p : b), points[0]);
  const every = Math.ceil(points.length / 6); // about six date labels under the columns
  return h('div', { class: 'cols', role: 'img', 'aria-label': points.map(p => `${p.label}: ${p.n}`).join(', ') },
    points.map((p, i) => h('div', { class: 'col', title: `${p.label}: ${plural(p.n, 'car', 'cars')}` },
      h('span', { class: 'cn' }, p === top && p.n ? String(p.n) : ''),
      h('span', { class: 'cb' }, h('span', { style: `height:${p.n ? Math.max(4, Math.round((p.n / max) * 100)) : 0}%` })),
      h('span', { class: 'cl' }, i % every === 0 || i === points.length - 1 ? p.label : ''))));
}
async function insightCards(v, { active, copies, byId, photos, brandName, goGarage }) {
  v.append(h('h3', { class: 'secthead' }, icon('sparkle'), 'Collection insights'));
  const N = copies.length;
  const modelOf = (i) => byId.get(i.model_id);
  // At a glance: three facts
  const brands = tallyBy(copies, i => brandName[modelOf(i).brand_id] || '');
  const boxesT = tallyBy(copies, i => canonBox(i.storage_location));
  const perModel = tallyBy(copies, i => i.model_id);
  const twins = perModel.filter(([, n]) => n > 1);
  const fact = (big, label, sub, onclick) => h(onclick ? 'button' : 'div', { type: onclick ? 'button' : undefined, class: 'fact', onclick }, h('b', {}, big), h('span', {}, label), sub ? h('span', { class: 'muted small' }, sub) : null);
  v.append(h('div', { class: 'facts' },
    brands.length ? fact(`${share(brands[0][1], N)}%`, brands[0][0], `${plural(brands[0][1], 'car', 'cars')} · top brand`, () => goGarage('all', brands[0][0])) : fact('—', 'Top brand', 'no brands set yet'),
    boxesT.length ? fact(String(boxesT[0][1]), boxesT[0][0], 'fullest storage box', () => goGarage('all', boxesT[0][0])) : fact('—', 'Fullest box', 'no boxes yet'),
    fact(String(twins.length), 'Duplicates', twins.length ? `${plural(twins.length, 'car', 'cars')} owned 2+ times · ${twins.reduce((a, [, n]) => a + n - 1, 0)} extra` : 'none yet')));

  // Cars added over time: the first photo of each car
  const firstShot = new Map();
  for (const p of photos) if (!p.deleted_at && p.captured_at && byId.has(p.model_id)) { const prev = firstShot.get(p.model_id); if (!prev || p.captured_at < prev) firstShot.set(p.model_id, p.captured_at); }
  const g = growthSeries([...firstShot.values()]);
  if (g.points.length) {
    const best = g.points.reduce((b, p) => (p.n > b.n ? p : b), g.points[0]);
    const missing = active.length - g.total;
    v.append(h('div', { class: 'card' }, h('h3', {}, g.unit === 'day' ? 'Cars added per day' : 'Cars added per month'),
      columnChart(g.points),
      h('p', { class: 'muted small', style: 'margin:var(--sp-8) 0 0' }, `Busiest ${g.unit}: ${best.label}, ${plural(best.n, 'car', 'cars')}. From when each car was first photographed${missing > 0 ? ` · ${plural(missing, 'car has', 'cars have')} no photo time` : ''}.`)));
  }

  // By colour (saved colours only)
  const colours = tallyBy(copies, i => modelOf(i).colour_family || '');
  const withColour = colours.reduce((a, [, n]) => a + n, 0);
  if (withColour) v.append(h('div', { class: 'card' }, h('h3', {}, 'By colour'),
    barList(topN(colours.map(([k, n]) => [familyLabel(k) || k, n, k, familySwatch(k)]), 8), { onTap: () => goGarage('colour') }),
    h('p', { class: 'muted small', style: 'margin:var(--sp-8) 0 0' }, `Colour saved for ${withColour} of ${plural(N, 'car', 'cars')}.`)));

  // Car notes: what kind, and who checked them
  const noted = active.filter(r => r.data.car_note && r.data.car_note_source !== 'hidden').map(r => r.data);
  if (noted.length) {
    const kinds = tallyBy(noted, m => noteParts(m.car_note).label);
    const mine = noted.filter(m => m.car_note_source === 'you').length;
    v.append(h('div', { class: 'card' }, h('h3', {}, 'Car notes'), barList(kinds),
      h('p', { class: 'muted small', style: 'margin:var(--sp-8) 0 0' }, `${plural(noted.length, 'car has', 'cars have')} a note, of ${active.length} · ${mine} written or edited by you, ${noted.length - mine} from Gemini.`)));
  }

  // By product line (s1-0.47.0; only when lines are set)
  const lineName = Object.fromEntries((await refData()).lines.map(l => [l.line_id, l.name]));
  const byLine = tallyBy(copies, i => { const m = modelOf(i); return lineName[m.line_id] ? `${brandName[m.brand_id] || ''} · ${lineName[m.line_id]}` : ''; });
  const withLine = byLine.reduce((a, [, n]) => a + n, 0);
  if (withLine) v.append(h('div', { class: 'card' }, h('h3', {}, 'By product line'),
    barList(topN(byLine, 8), { onTap: () => goGarage('line') }),
    h('p', { class: 'muted small', style: 'margin:var(--sp-8) 0 0' }, `Line set for ${withLine} of ${plural(N, 'car', 'cars')}.`)));

  // By model year (only when some years are saved)
  const decades = tallyBy(copies, i => decadeOf(modelOf(i).release_year));
  const withYear = decades.reduce((a, [, n]) => a + n, 0);
  if (withYear) v.append(h('div', { class: 'card' }, h('h3', {}, 'By model year'),
    barList(decades.sort((a, b) => a[0].localeCompare(b[0]))),
    h('p', { class: 'muted small', style: 'margin:var(--sp-8) 0 0' }, `Year saved for ${withYear} of ${plural(N, 'car', 'cars')}.`)));
}

// =====================================================================
// Wishlist (s1-0.42.0): cars B wants, with priority, target price and a link.
// "You may already have this" is a hint from code or name; nothing is changed or merged.
// =====================================================================
const WISHLIST_ON = false; // B, 26 Nov: Wishlist parked until after the shop check (Stage 2)
let wishEdit = null; // wishlist_id being edited, 'new' for the add form, null when closed
async function renderWish(v) {
  const [all, models, inventory, ref] = await Promise.all([store.list('wishlist'), store.list('models'), store.list('inventory'), refData()]);
  const brandName = Object.fromEntries(ref.brands.map(b => [b.brand_id, b.name]));
  const scaleLabel = Object.fromEntries(ref.scales.map(x => [x.scale_id, x.label]));
  const ownedIds = new Set(inventory.filter(i => i.ownership_status === 'Owned').map(i => i.model_id));
  const owned = models.filter(m => !m.deleted_at && ownedIds.has(m.model_id));
  const status = (w) => w.status || 'wanted';
  const wanted = all.filter(w => status(w) === 'wanted').sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority) || String(b.created_at || '').localeCompare(String(a.created_at || '')));
  const done = all.filter(w => status(w) !== 'wanted').sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')));
  const money = (n) => `₹${Math.round(n).toLocaleString('en-IN')}`;

  v.append(h('div', { class: 'row' }, h('h2', {}, 'Wishlist'), h('div', { class: 'muted' }, plural(wanted.length, 'car wanted', 'cars wanted'))));
  const priced = wanted.filter(w => priceNum(w.target_price) != null);
  if (wanted.length) v.append(h('p', { class: 'muted small', style: 'margin:0 var(--sp-4) var(--sp-12)' }, priced.length ? `Target prices add up to ${money(priced.reduce((a, w) => a + priceNum(w.target_price), 0))} · price set for ${priced.length} of ${wanted.length}` : 'No target prices set yet.'));

  const form = (w) => {
    const f = { name: h('input', { type: 'text', placeholder: 'e.g. Nissan Skyline GT-R R34 V-Spec', value: w?.object_name || '', 'aria-label': 'Car name' }),
      brand: h('select', { 'aria-label': 'Brand', onchange: async (e) => { await pickedBrandId(e.target.value, ref.brands, e.target); } }, brandOptions(ref.brands, w?.brand_id || '', 'Brand (optional)')),
      scale: h('select', { 'aria-label': 'Scale' }, h('option', { value: '' }, 'Scale (optional)'), ref.scales.map(x => h('option', { value: x.scale_id, selected: x.scale_id === w?.scale_id ? true : undefined }, x.label))),
      code: h('input', { type: 'text', placeholder: 'Product code (optional)', value: w?.product_code || '', 'aria-label': 'Product code' }),
      price: h('input', { type: 'text', inputmode: 'numeric', placeholder: 'Target price ₹ (optional)', value: w?.target_price || '', 'aria-label': 'Target price in rupees' }),
      url: h('input', { type: 'url', placeholder: 'Link to a listing (optional)', value: w?.purchase_url || '', 'aria-label': 'Link' }),
      notes: h('textarea', { rows: 2, placeholder: 'Notes (optional): colour, shop, who has it…', 'aria-label': 'Notes' }, w?.notes || '') };
    let prio = w?.priority || 'medium';
    const prioRow = h('div', { class: 'chips', role: 'radiogroup', 'aria-label': 'Priority' });
    const drawPrio = () => prioRow.replaceChildren(h('span', { class: 'muted small', style: 'align-self:center;margin-right:var(--sp-4)' }, 'Priority'),
      ...PRIORITIES.map(([k, label]) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(prio === k), class: `chip ${prio === k ? 'on' : ''}`, onclick: () => { prio = k; drawPrio(); } }, label)));
    drawPrio();
    const save = async () => {
      const name = f.name.value.trim();
      if (!name) { toast('Give the car a name first', 2200, 'bad'); f.name.focus(); return; }
      if (f.price.value.trim() && priceNum(f.price.value) == null) { toast('Target price should be a number', 2200, 'bad'); f.price.focus(); return; }
      if (f.url.value.trim() && !safeUrl(f.url.value)) { toast('That link doesn\'t look like a web address', 2400, 'bad'); f.url.focus(); return; }
      const brandId = f.brand.value.startsWith('known:') || f.brand.value === '__new' ? '' : f.brand.value;
      const fields = { object_name: name, brand_id: brandId, scale_id: f.scale.value, product_code: f.code.value.trim(), target_price: f.price.value.trim() ? String(priceNum(f.price.value)) : '', target_currency: 'INR',
        priority: prio, purchase_url: f.url.value.trim() ? safeUrl(f.url.value) : '', notes: f.notes.value.trim() };
      if (w) await store.update('wishlist', w.wishlist_id, fields);
      else await store.create('wishlist', { ...fields, status: 'wanted' });
      wishEdit = null; toast(w ? 'Saved ✓' : `${name} added to your wishlist`); autoSyncSoon(); route();
    };
    return h('div', { class: 'card wishform' }, h('h3', {}, w ? 'Edit' : 'Add a car you want'), f.name,
      h('div', { class: 'grid2' }, f.brand, f.scale), h('div', { class: 'grid2' }, f.code, f.price), prioRow, f.url, f.notes,
      h('div', { class: 'row', style: 'gap:var(--sp-8);justify-content:flex-end' }, h('button', { type: 'button', class: 'quiet', onclick: () => { wishEdit = null; route(); } }, 'Cancel'), h('button', { type: 'button', class: 'primary', onclick: save }, w ? 'Save' : 'Add to wishlist')));
  };

  if (wishEdit === 'new') v.append(form(null));
  else v.append(h('button', { type: 'button', class: 'wide', onclick: () => { wishEdit = 'new'; route(); } }, icon('plus'), 'Add a car you want'));

  const setStatus = async (w, st, msg) => { await store.update('wishlist', w.wishlist_id, { status: st }); toast(msg); autoSyncSoon(); route(); };
  const card = (w) => {
    if (wishEdit === w.wishlist_id) return form(w);
    const st = status(w);
    const facts = [brandName[w.brand_id], scaleLabel[w.scale_id], w.product_code].filter(Boolean).join(' · ');
    const url = safeUrl(w.purchase_url);
    const matches = st === 'wanted' ? ownedMatches(w, owned) : [];
    const pr = PRIORITIES.find(p => p[0] === w.priority);
    return h('div', { class: `card wish ${st}` },
      h('div', { class: 'row', style: 'align-items:flex-start;gap:var(--sp-8)' },
        h('div', { style: 'flex:1;min-width:0' }, h('b', { class: 'wname' }, w.object_name || '(no name)'), facts ? h('div', { class: 'muted small' }, facts) : null),
        st === 'wanted' && pr ? h('span', { class: `prio p-${pr[0]}` }, pr[1]) : h('span', { class: 'prio' }, st === 'got' ? 'Got it ✓' : 'Dropped')),
      priceNum(w.target_price) != null || url ? h('div', { class: 'row small', style: 'gap:var(--sp-12);justify-content:flex-start;margin-top:var(--sp-8)' },
        priceNum(w.target_price) != null ? h('span', {}, 'Target ', h('b', {}, money(priceNum(w.target_price)))) : null,
        url ? h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, `Open link ↗`) : null) : null,
      w.notes ? h('p', { class: 'small', style: 'margin:var(--sp-8) 0 0;white-space:pre-wrap' }, w.notes) : null,
      matches.length ? h('div', { class: 'banner warn wmatch' }, h('b', {}, matches[0].reason === 'code' ? 'You already have this code' : 'You may already have this'), ' · ',
        ...matches.slice(0, 3).flatMap((x, i) => [i ? ', ' : '', h('a', { href: `#/item/${encodeURIComponent(x.model.model_id)}` }, x.model.display_name || x.model.product_code || 'a car')]),
        matches.length > 3 ? ` and ${matches.length - 3} more` : '') : null,
      h('div', { class: 'row wacts' },
        st === 'wanted' ? h('button', { type: 'button', class: 'small', onclick: () => setStatus(w, 'got', `${w.object_name}: got it ✓ Add it in Quick capture when it arrives.`) }, '✓ Got it') : h('button', { type: 'button', class: 'small quiet', onclick: () => setStatus(w, 'wanted', 'Back on your wishlist') }, 'Want again'),
        h('button', { type: 'button', class: 'small quiet', onclick: () => { wishEdit = w.wishlist_id; route(); } }, 'Edit'),
        st === 'wanted' ? h('button', { type: 'button', class: 'small quiet', onclick: () => setStatus(w, 'dropped', 'Moved to Got / dropped') }, 'Not any more') :
          h('button', { type: 'button', class: 'small quiet', onclick: async () => { if (!confirm(`Remove "${w.object_name}" from the wishlist?\n\nYou can restore it from Removed at the bottom of this page.`)) return; await store.archive('wishlist', w.wishlist_id); toast('Removed'); autoSyncSoon(); route(); } }, 'Remove')));
  };
  if (!all.length && wishEdit !== 'new') v.append(h('p', { class: 'muted', style: 'margin-top:var(--sp-16)' }, 'Nothing here yet. Add a car you\'re hunting for: if you already own one like it, the app tells you.'));
  for (const g of [['high', 'High priority'], ['medium', 'Medium'], ['low', 'Low']]) {
    const items = wanted.filter(w => (w.priority || 'medium') === g[0]);
    if (items.length) v.append(h('div', { class: 'ghead' }, h('span', { class: 'g-name' }, g[1]), h('span', { class: 'g-count' }, String(items.length))), ...items.map(card));
  }
  if (done.length) v.append(h('details', { class: 'more', style: 'margin-top:var(--sp-16)' }, h('summary', {}, `Got / dropped · ${done.length}`), ...done.map(card)));
  // Removed (s1-0.104.0): wishlist items removed by mistake come back
  const goneWish = (await store.list('wishlist', { includeDeleted: true })).filter(w => w.deleted_at).sort((a, b) => String(b.deleted_at).localeCompare(String(a.deleted_at)));
  if (goneWish.length) v.append(h('details', { class: 'more removedwish', style: 'margin-top:var(--sp-16)' }, h('summary', {}, `Removed · ${goneWish.length}`),
    ...goneWish.map(w => h('div', { class: 'row', style: 'margin-top:var(--sp-8)' },
      h('span', { class: 'small', style: 'flex:1' }, w.object_name || '(no name)'),
      h('button', { type: 'button', class: 'small quiet', onclick: async () => {
        await store.update('wishlist', w.wishlist_id, { deleted_at: '' });
        await store.logChange('wishlist', w.wishlist_id, 'deleted_at', w.deleted_at, '', 'wishlist item restored');
        toast(`${w.object_name || 'Item'} restored ✓`); autoSyncSoon(); route();
      } }, 'Restore')))));
  if (wishEdit && wishEdit !== 'new') setTimeout(() => v.querySelector('.wishform')?.scrollIntoView({ block: 'center' }), 0);
}

// Product lines (s1-0.47.0): a new line under a brand, logged; lines group and count only (no duplicate-check change)
async function newLine(brandId, name) {
  const t = cleanLineName(name); if (!t || !brandId) return null;
  const lines = (await store.list('product_lines')).filter(l => l.brand_id === brandId);
  const same = lines.find(l => l.name.toLowerCase() === t.toLowerCase()); if (same) return same;
  const l = await store.create('product_lines', { brand_id: brandId, name: t, is_code_namespace: 'no', code_prefix_hint: '', record_status: 'confirmed' });
  await store.logChange('product_lines', l.line_id, 'name', '', t, 'line added in app'); autoSyncSoon(); return l;
}

// Confirm a brand (D10.1 rule 4): its cars get their code namespace and become checkable for duplicates.
async function confirmBrand(b, models, why) {
  await store.update('brands', b.brand_id, { record_status: 'confirmed' });
  for (const m of models.filter(x => x.brand_id === b.brand_id && !x.deleted_at)) { const ns = assignNamespace({ ...b, record_status: 'confirmed' }, null); const patch = { code_namespace_type: ns.type, code_namespace_id: ns.id, namespace_status: ns.status }; patch.duplicate_check_status = duplicateCheckStatus({ ...m, ...patch }); await store.update('models', m.model_id, patch); }
  await store.logChange('brands', b.brand_id, 'record_status', 'needs_review', 'confirmed', why); autoSyncSoon();
}

// =====================================================================
// Needs review (s1-0.46.0): everything the app isn't sure about, in one list, each with a one-tap fix.
// "Not a problem" is remembered on this device and comes back if the value changes.
// =====================================================================
async function reviewItems() {
  const [models, ref, ids, sugg, dismissed] = await Promise.all([store.list('models'), refData(), store.list('product_identifiers'), meta.get('aiSuggest', {}), meta.get('reviewDismissed', {})]);
  const live = models.filter(m => !m.deleted_at);
  return { items: buildReview({ models: live, brands: ref.brands, ids, sugg, dismissed }), live, ref, dismissed };
}
// ---------- To do page (audit 7 Dec P1 #2; s1-0.107.0): one list per kind of problem ----------
// Same checks as the Garage filters, so each count is the length of the list under it. Needs review stays its own
// page (only decisions for you). Box labels written two ways are boxes, not cars: a separate row with the one-tap tidy.
async function renderTodo(v) {
  const [models, inventory, photos, ref, ids] = await Promise.all([store.listRecords('models'), store.list('inventory'), store.list('photos'), refData(), store.list('product_identifiers')]);
  const active = models.filter(r => !r.data.deleted_at);
  const ctx = checkContext(active.map(r => r.data), inventory, ids, photos);
  const photosByModel = new Map(); for (const p of photos) if (!p.deleted_at && p.model_id) (photosByModel.get(p.model_id) || photosByModel.set(p.model_id, []).get(p.model_id)).push(p);
  const tests = Object.fromEntries(CHECKS.map(([k, , t]) => [k, (r) => t(r.data, ctx)]));
  tests.noname = (r) => !String(r.data.display_name || '').trim();
  tests.pending = (r) => r.dirty || (photosByModel.get(r.data.model_id) || []).some(p => !p.original_file_id);
  const lists = todoLists(active, tests);
  const twoWay = await boxLabelGroups();
  const { items: reviewList } = await reviewItems();
  const total = lists.reduce((n, l) => n + l.items.length, 0);

  v.append(h('a', { href: '#/dash', class: 'back' }, '← Dashboard'));
  v.append(h('div', { class: 'row' }, h('h2', {}, 'To do'), h('div', { class: 'muted' }, total ? plural(total, 'problem', 'problems') : 'Nothing to do')));
  v.append(h('p', { class: 'muted small', style: 'margin:0 var(--sp-4) var(--sp-12)' }, 'One list per kind of problem. Open a car to fix it there.'));
  for (const L of lists) {
    const body = L.items.length
      ? L.items.map(r => h('a', { href: `#/item/${encodeURIComponent(r.id)}`, class: 'haverow' },
          h('span', { class: 'havetxt' }, h('b', {}, r.data.display_name || r.data.product_code || 'Car with no name yet'))))
      : h('p', { class: 'muted small', style: 'margin:var(--sp-8) 0 0' }, 'Nothing here ✓');
    const extra = L.key === 'storage' && twoWay.length
      ? h('div', { class: 'row', style: 'margin-top:var(--sp-8)' }, h('span', { class: 'small' }, `${plural(twoWay.length, 'box label', 'box labels')} written two ways`),
          h('button', { type: 'button', class: 'small', onclick: async () => { if (await tidyBoxesAsk()) route(); } }, 'Tidy')) : null;
    v.append(h('div', { class: 'card' }, h('details', { class: 'more todolist' },
      h('summary', { 'data-todo': L.key }, `${L.label} · ${L.items.length.toLocaleString('en-IN')}`), body, extra)));
  }
  v.append(h('a', { href: '#/review', class: `card navlink reviewlink${reviewList.length ? ' has' : ''}` },
    h('span', { class: 'wl-tx' }, h('b', {}, 'Needs review'), h('span', { class: 'muted small' }, reviewList.length ? `${plural(reviewList.length, 'decision', 'decisions')} only you can make` : 'No decisions waiting for you')),
    h('span', { class: 'chev', 'aria-hidden': 'true' }, '›')));
}

async function renderReview(v) {
  const { items, live, ref, dismissed } = await reviewItems();
  v.append(h('a', { href: '#/dash', class: 'back' }, '← Dashboard'));
  v.append(h('div', { class: 'row' }, h('h2', {}, 'Needs review'), h('div', { class: 'muted' }, items.length ? plural(items.length, 'thing', 'things') : '')));
  v.append(h('p', { class: 'muted small', style: 'margin:0 var(--sp-4) var(--sp-12)' }, 'Things the app isn\'t sure about, so it won\'t guess. Nothing changes until you tap.'));
  if (!items.length) { v.append(h('div', { class: 'card' }, h('p', { style: 'margin:0' }, 'Nothing needs review ✓'), Object.keys(dismissed).length ? h('p', { class: 'muted small', style: 'margin:var(--sp-8) 0 0' }, `${plural(Object.keys(dismissed).length, 'item', 'items')} marked "Not a problem".`) : null)); return; }
  const dismiss = async (key) => { const d = { ...(await meta.get('reviewDismissed', {})) }; d[key] = new Date().toISOString(); await meta.set('reviewDismissed', d); toast('Marked "Not a problem"'); route(); };
  const openCar = (mid) => { location.hash = `#/item/${encodeURIComponent(mid)}`; };
  const ICON = { brand: '', dupe: '⧉', alike: '≈', unsure: '?', shape: '⚠' };
  const HEAD = { brand: 'Brands to confirm', dupe: 'Same car twice?', alike: 'Look-alike brands', unsure: 'Codes Gemini wasn\'t sure of', shape: 'Unusual codes' };
  let last = null;
  for (const it of items) {
    if (it.kind !== last) { last = it.kind; v.append(h('div', { class: 'ghead' }, h('span', { class: 'g-name' }, HEAD[it.kind]), h('span', { class: 'g-count' }, String(items.filter(x => x.kind === it.kind).length)))); }
    const acts = [];
    if (it.kind === 'brand') {
      const b = ref.brands.find(x => x.brand_id === it.brand_id);
      acts.push(h('button', { type: 'button', class: 'small', onclick: async () => { await confirmBrand(b, live, 'confirmed in Needs review'); toast(`${b.name} confirmed ✓ ${plural(it.n, 'car', 'cars')} can now be checked`, 3000); route(); } }, `✓ ${b.name} is right`),
        h('button', { type: 'button', class: 'small quiet', onclick: () => { brandOpen = it.brand_id; location.hash = '#/brands'; } }, 'Rename or merge'));
    } else if (it.kind === 'alike') {
      acts.push(h('button', { type: 'button', class: 'small', onclick: () => { brandOpen = it.brand_ids[1]; location.hash = '#/brands'; } }, 'Merge on Brands'),
        h('button', { type: 'button', class: 'small quiet', onclick: () => dismiss(it.key) }, 'Different brands'));
    } else if (it.kind === 'dupe') {
      acts.push(h('button', { type: 'button', class: 'small', onclick: () => { mergeFor = it.model_ids[0]; openCar(it.model_ids[0]); } }, 'Compare & merge'),
        h('button', { type: 'button', class: 'small quiet', onclick: () => dismiss(it.key) }, 'Not the same car'));
    } else {
      acts.push(h('button', { type: 'button', class: 'small', onclick: () => openCar(it.model_id) }, 'Open car'),
        h('button', { type: 'button', class: 'small quiet', onclick: () => dismiss(it.key) }, it.kind === 'shape' ? 'The code is right' : 'Not a problem'));
    }
    v.append(h('div', { class: `card review r-${it.kind}` },
      h('div', { class: 'row', style: 'align-items:flex-start;gap:var(--sp-12);justify-content:flex-start' }, h('span', { class: 'rv-ic', 'aria-hidden': 'true' }, it.kind === 'brand' ? icon('tag') : ICON[it.kind]),
        h('div', { style: 'flex:1;min-width:0' }, h('b', {}, it.title), h('div', { class: 'muted small' }, it.detail))),
      h('div', { class: 'row', style: 'gap:var(--sp-8);justify-content:flex-start;flex-wrap:wrap;margin-top:var(--sp-12)' }, acts)));
  }
}

// =====================================================================
// Orders and money (s1-0.48.0, D12.1): events per copy, order shipping split, totals with coverage.
// =====================================================================
const rupees = (n) => (n == null ? 'not computable' : `${n < 0 ? '−' : ''}₹${Math.abs(Math.round(n)).toLocaleString('en-IN')}`);
function moneyBlock(c, txs) {
  const m = copyMoney(c, txs);
  const box = h('div', { class: 'moneyblk' }, h('div', { class: 'muted small', style: 'font-weight:600;margin:var(--sp-16) 0 var(--sp-4)' }, 'Money and history'));
  const parts = [m.price == null ? 'Price unknown' : `Paid ${rupees(m.price)}`, m.extra ? `+ ${rupees(m.extra)} shipping/fees` : '', m.refunds ? `− ${rupees(m.refunds)} refund` : ''].filter(Boolean).join(' ');
  box.append(h('p', { class: 'small', style: 'margin:0' }, parts, m.price != null && (m.extra || m.refunds) ? h('b', {}, ` = ${rupees(m.tac)} cost`) : null));
  if (m.expenses) box.append(h('p', { class: 'small', style: 'margin:var(--sp-4) 0 0' }, `Repairs / extras: ${rupees(m.expenses)} (shown apart; not part of the cost)`));
  if (m.disposal && m.disposal.transaction_type !== 'GIFT_OUT') box.append(h('p', { class: 'small', style: 'margin:var(--sp-4) 0 0' }, `${eventLabel(m.disposal.transaction_type)}: ${rupees(m.proceeds)} after fees`, h('b', {}, m.gain == null ? ' · gain not computable' : ` · ${m.gain >= 0 ? 'gain' : 'loss'} ${rupees(Math.abs(m.gain))}`), m.gain == null ? null : h('span', { class: 'muted' }, ` (vs ${m.base})`)));
  const list = txs.filter(t => !t.deleted_at).sort((a, b) => String(b.transaction_date).localeCompare(String(a.transaction_date)));
  for (const t of list) box.append(h('div', { class: 'txrow' }, h('span', {}, h('b', {}, eventLabel(t.transaction_type)), ` · ${t.transaction_date || 'date unknown'}`, moneyNum(t.amount) != null ? ` · ${rupees(moneyNum(t.amount))}` : '', t.counterparty ? ` · ${t.counterparty}` : '', t.notes ? h('span', { class: 'muted' }, ` · ${t.notes}`) : null),
    h('button', { type: 'button', class: 'quiet small', onclick: async () => {
      if (!confirm(`Undo "${eventLabel(t.transaction_type)}"?`)) return;
      await store.archive('transactions', t.transaction_id);
      const st = (EVENT_TYPES.find(e => e[0] === t.transaction_type) || [])[2];
      if (st && c.ownership_status === st) { await store.update('inventory', c.inventory_id, { ownership_status: 'Owned' }); await store.logChange('inventory', c.inventory_id, 'ownership_status', st, 'Owned', 'event undone'); }
      autoSyncSoon(); toast('Undone'); route(); } }, 'Undo')));
  const form = h('div', { class: 'txform', hidden: true });
  const type = h('select', { 'aria-label': 'What happened' }, EVENT_TYPES.map(([k, label]) => h('option', { value: k }, label)));
  const date = h('input', { type: 'date', value: todayIso(), 'aria-label': 'Date' });
  const amt = h('input', { inputmode: 'decimal', placeholder: 'Amount ₹', 'aria-label': 'Amount' });
  const fees = h('input', { inputmode: 'decimal', placeholder: 'Selling fees + postage you paid ₹ (optional)', 'aria-label': 'Fees' });
  const who = h('input', { placeholder: 'Who / where (optional)', 'aria-label': 'Who' });
  const note = h('input', { placeholder: 'Note (optional)', 'aria-label': 'Note' });
  const hint = h('div', { class: 'muted small' });
  const sync = () => { const e = EVENT_TYPES.find(x => x[0] === type.value); amt.hidden = !e[3]; amt.placeholder = e[3]; fees.hidden = type.value !== 'SALE';
    hint.textContent = e[2] ? `This copy will show as ${e[2]} and drop out of your owned counts. You can undo it.` : ''; };
  type.addEventListener('change', sync); sync();
  form.append(type, date, amt, fees, who, note, hint, h('div', { class: 'row', style: 'gap:var(--sp-8);justify-content:flex-end' },
    h('button', { type: 'button', class: 'quiet', onclick: () => { form.hidden = true; addBtn.hidden = false; } }, 'Cancel'),
    h('button', { type: 'button', onclick: async () => {
      const e = EVENT_TYPES.find(x => x[0] === type.value);
      const a = amt.value.trim(); if (e[3] && a && moneyNum(a) == null) { toast('Amount should be a number', 2200, 'bad'); return; }
      if (['SALE', 'REFUND', 'EXPENSE', 'TRADE_OUT'].includes(e[0]) && !a) { toast('Add the amount (₹)', 2200, 'bad'); amt.focus(); return; }
      if (fees.value.trim() && moneyNum(fees.value) == null) { toast('Fees should be a number', 2200, 'bad'); return; }
      await store.create('transactions', { inventory_id: c.inventory_id, transaction_type: e[0], transaction_date: date.value, amount: a ? String(moneyNum(a)) : '', currency: 'INR', fees: fees.value.trim() ? String(moneyNum(fees.value)) : '', counterparty: who.value.trim(), notes: note.value.trim() });
      if (e[2] && c.ownership_status !== e[2]) { await store.update('inventory', c.inventory_id, { ownership_status: e[2] }); await store.logChange('inventory', c.inventory_id, 'ownership_status', c.ownership_status, e[2], `event: ${e[1]}`); }
      autoSyncSoon(); toast(`${e[1]} saved ✓`); route(); } }, 'Save event')));
  const addBtn = h('button', { type: 'button', class: 'ghost small', style: 'margin-top:var(--sp-8)', onclick: () => { form.hidden = false; addBtn.hidden = true; } }, icon('plus'), 'Sold, gift, refund, repair…');
  box.append(addBtn, form);
  return box;
}

// Split an order's shipping/fees over several copies (by price; equal if a price is missing). Shares editable.
async function renderOrder(v) {
  const [inventory, models, orders] = await Promise.all([store.list('inventory'), store.list('models'), store.list('orders')]);
  const name = new Map(models.filter(m => !m.deleted_at).map(m => [m.model_id, m.display_name || m.product_code || 'Car with no name yet']));
  const cand = inventory.filter(i => i.ownership_status === 'Owned' && name.has(i.model_id)).sort((a, b) => String(b.purchase_date || '').localeCompare(String(a.purchase_date || '')) || String(b.created_at).localeCompare(String(a.created_at)));
  v.append(h('a', { href: '#/dash', class: 'back' }, '← Dashboard'), h('h2', {}, 'Split an order\'s shipping'),
    h('p', { class: 'muted small', style: 'margin:0 var(--sp-4) var(--sp-12)' }, 'One parcel, several cars: type the shipping and fees once, tick the cars, and each car gets its share (by price; equal if a price is missing). Prices are never changed.'));
  const vendor = h('input', { placeholder: 'Shop / seller (optional)', 'aria-label': 'Vendor' });
  const odate = h('input', { type: 'date', value: todayIso(), 'aria-label': 'Order date' });
  const ship = h('input', { inputmode: 'decimal', placeholder: 'Shipping + fees for the whole order ₹', 'aria-label': 'Order shipping total' });
  const picked = new Set(); const manual = new Map();
  const preview = h('div');
  const listEl = h('div', { class: 'card orderlist' });
  const draw = () => {
    const sel = cand.filter(i => picked.has(i.inventory_id));
    const total = moneyNum(ship.value);
    const shares = total != null && sel.length ? splitByPrice(total, sel.map(i => i.purchase_price)) : [];
    const used = sel.map((i, k) => manual.has(i.inventory_id) ? moneyNum(manual.get(i.inventory_id)) ?? 0 : shares[k] ?? 0);
    const sum = Math.round(used.reduce((a, b) => a + b, 0) * 100) / 100;
    preview.replaceChildren(sel.length && total != null ? h('div', { class: 'card' }, h('h3', {}, `${plural(sel.length, 'car', 'cars')} · ${rupees(total)}`),
      ...sel.map((i, k) => h('div', { class: 'txrow' }, h('span', {}, name.get(i.model_id), h('span', { class: 'muted small' }, ` · ${moneyNum(i.purchase_price) != null ? rupees(moneyNum(i.purchase_price)) : 'price unknown'}`)),
        h('input', { class: 'share', inputmode: 'decimal', value: String(used[k]), 'aria-label': `Share for ${name.get(i.model_id)}`, onchange: (e) => { manual.set(i.inventory_id, e.target.value); draw(); } }))),
      Math.abs(sum - total) > 0.009 ? h('div', { class: 'banner warn', style: 'margin-top:var(--sp-8)' }, `Shares add up to ${rupees(sum)}, not ${rupees(total)}.`) : null,
      sel.some(i => moneyNum(i.purchase_price) == null) ? h('p', { class: 'muted small' }, 'A price is missing, so the split is equal.') : null,
      sel.some(i => i.order_id) ? h('p', { class: 'muted small' }, 'Some cars are already in an order: saving replaces their shipping share.') : null,
      h('button', { type: 'button', class: 'wide', style: 'margin-top:var(--sp-12)', onclick: async () => {
        const o = await store.create('orders', { vendor: vendor.value.trim(), order_date: odate.value, currency: 'INR', shipping_total: String(total), fees_total: '', notes: '' });
        for (const [k, i] of sel.entries()) { await store.update('inventory', i.inventory_id, { order_id: o.order_id, acquisition_costs: String(used[k]) }); await store.logChange('inventory', i.inventory_id, 'acquisition_costs', i.acquisition_costs || '', String(used[k]), `order ${o.order_id}`); }
        autoSyncSoon(); toast(`Order saved ✓ shipping split over ${plural(sel.length, 'car', 'cars')}`, 3000); location.hash = '#/dash'; } }, 'Save order')) : '');
  };
  ship.addEventListener('input', () => { manual.clear(); draw(); });
  listEl.append(h('h3', {}, 'Which cars came in it?'), ...cand.slice(0, 80).map(i => h('label', { class: 'pickrow' }, h('input', { type: 'checkbox', onchange: (e) => { e.target.checked ? picked.add(i.inventory_id) : picked.delete(i.inventory_id); manual.clear(); draw(); } }),
    h('span', {}, name.get(i.model_id), h('span', { class: 'muted small' }, ` · ${[i.purchase_date, moneyNum(i.purchase_price) != null ? rupees(moneyNum(i.purchase_price)) : 'price unknown', i.storage_location].filter(Boolean).join(' · ')}`)))));
  v.append(h('div', { class: 'card', style: 'display:grid;gap:var(--sp-8)' }, vendor, odate, ship), listEl, preview);
  if (orders.length) v.append(h('p', { class: 'muted small' }, `${plural(orders.filter(o => !o.deleted_at).length, 'order', 'orders')} saved so far.`));
}

// =====================================================================
// Share into the app (s1-0.49.0, D16): photos/text shared from WhatsApp or the gallery.
// "Do I own this?" reads barcodes from the photos and codes from the text; "Add to garage" hands the photos to Import.
// Shared items stay on this phone (cache 'smg-share') and are cleared after use.
// =====================================================================
async function sharedItems() {
  if (!('caches' in window)) return { files: [], meta: null };
  const c = await caches.open('smg-share');
  const sharedUrl = (k) => new URL(`shared/${k}`, location.href.split('#')[0]).href;
  const metaRes = await c.match(sharedUrl('meta')); if (!metaRes) return { files: [], meta: null };
  const meta = await metaRes.json(); const files = [];
  for (let i = 0; i < (meta.n || 0); i++) { const r = await c.match(sharedUrl(i)); if (!r) continue; const b = await r.blob();
    files.push(new File([b], decodeURIComponent(r.headers.get('X-Name') || `photo-${i}.jpg`), { type: b.type || 'image/jpeg', lastModified: Number(r.headers.get('X-Modified')) || Date.now() + i })); }
  return { files: imagesOnly(files), meta };
}
const clearShared = async () => { try { await caches.delete('smg-share'); } catch { /* nothing to clear */ } };
let shareResult = null; // { lines: [...] } after "Do I own this?"
async function renderShare(v) {
  const { files, meta } = await sharedItems();
  v.append(h('a', { href: '#/', class: 'back' }, '← Garage'), h('h2', {}, 'Shared with Garage'));
  if (!meta || (!files.length && !meta.text && !meta.title)) {
    v.append(h('div', { class: 'card' }, h('p', { style: 'margin:0' }, 'Nothing shared right now.'), h('p', { class: 'muted small', style: 'margin:var(--sp-8) 0 0' }, 'From WhatsApp or your gallery: tap Share → Garage. Photos of a box (front, then back) work best.')));
    return;
  }
  const text = [meta.title, meta.text, meta.url].filter(Boolean).join(' ');
  const urls = files.map(f => URL.createObjectURL(f));
  v.append(h('div', { class: 'card' },
    files.length ? h('div', { class: 'sharegrid' }, urls.map(u => h('img', { src: u, alt: 'Shared photo' }))) : null,
    text ? h('p', { class: 'small', style: 'margin:var(--sp-8) 0 0;white-space:pre-wrap;word-break:break-word' }, text.slice(0, 400)) : null,
    h('p', { class: 'muted small', style: 'margin:var(--sp-8) 0 0' }, `${plural(files.length, 'photo', 'photos')}${text ? ' + text' : ''} · kept on this phone only`)));
  const res = h('div');
  v.append(h('div', { class: 'row sharebtns' },
    h('button', { type: 'button', onclick: async () => {
      res.replaceChildren(h('p', { class: 'muted' }, 'Checking…'));
      const [models, ids, inventory] = await Promise.all([store.list('models'), store.list('product_identifiers'), store.list('inventory')]);
      const live = models.filter(m => !m.deleted_at);
      const owned = new Map(); inventory.filter(i => i.ownership_status === 'Owned').forEach(i => (owned.get(i.model_id) || owned.set(i.model_id, []).get(i.model_id)).push(i));
      const found = new Map(); const read = [];
      for (const f of files) { try { const r = await scanPhoto(f); if (r) read.push(barcodeCmp(String(r.value).trim())); } catch { /* not readable */ } }
      const { codes, barcodes } = extractCodes(text);
      const bcs = [...new Set([...read, ...barcodes.map(barcodeCmp)])].filter(Boolean);
      const shared = sharedBarcodes(models, ids);
      for (const i of ids) if (!i.deleted_at && i.identifier_type === 'barcode' && bcs.includes(i.value_cmp)) found.set(i.model_id, shared.has(i.value_cmp) ? 'same shared barcode: may be a different car in the series' : 'same barcode');
      for (const m of live) if (m.product_code && codes.some(c => codeCmp(c) === codeCmp(m.product_code))) found.set(m.model_id, found.has(m.model_id) ? 'same barcode and code' : 'same code');
      const hits = [...found].map(([id, why]) => ({ m: live.find(x => x.model_id === id), why })).filter(x => x.m);
      res.replaceChildren(h('div', { class: `card ${hits.length ? 'own-yes' : 'own-no'}` },
        h('h3', {}, hits.length ? `You have ${hits.length === 1 ? 'this' : `${hits.length} matches`}` : 'Not found by barcode or code'),
        ...hits.map(({ m, why }) => { const cs = owned.get(m.model_id) || []; return h('a', { class: 'txrow', href: `#/item/${encodeURIComponent(m.model_id)}` },
          h('span', {}, h('b', {}, m.display_name || m.product_code || 'Car with no name yet'), h('span', { class: 'muted small' }, ` · ${why} · ${cs.length ? `${plural(cs.length, 'copy', 'copies')} owned${cs[0].storage_location ? ` · ${cs[0].storage_location}` : ''}` : 'not owned now'}`)), h('span', { class: 'chev' }, '›')); }),
        h('p', { class: 'muted small', style: 'margin:var(--sp-8) 0 0' }, [
          `Read: ${bcs.length ? plural(bcs.length, 'barcode', 'barcodes') : 'no barcode'}${codes.length ? `, code ${codes.slice(0, 3).join(', ')}` : ''}.`,
          hits.length ? '' : ' This only checks barcodes and codes: a car you saved without either can\'t be ruled out. Try a search by name.'].join('')),
        h('button', { type: 'button', class: 'quiet small', onclick: () => { garageFilter = 'all'; garageSearch = codes[0] || (meta.title || meta.text || '').split(/\s+/).slice(0, 3).join(' '); location.hash = '#/'; } }, 'Search my garage')));
    } }, icon('search'), 'Do I own this?'),
    files.length ? h('button', { type: 'button', class: 'ghost', onclick: async () => {
      importFiles?.forEach(f => URL.revokeObjectURL(f.url));
      importFiles = files.slice().sort((a, b) => (a.lastModified - b.lastModified) || a.name.localeCompare(b.name)).map(file => ({ file, url: URL.createObjectURL(file) }));
      importSwap = false; await clearShared(); location.hash = '#/import'; } }, icon('plus'), 'Add to garage') : null,
    files.length ? h('button', { type: 'button', class: 'quiet', onclick: () => { haveFile = files[0]; haveAsk = null; haveMsg = ''; location.hash = '#/have'; } }, icon('sparkle'), 'Ask Gemini what car this is') : null,
    h('button', { type: 'button', class: 'quiet', onclick: async () => { await clearShared(); toast('Cleared'); location.hash = '#/'; } }, 'Clear')));
  v.append(res);
}

// =====================================================================
// "Do I have it?" (s1-0.75.0, B 30 Nov: "a search / quick scan for what I find online or at a shop, or a name, to see
// if I already have it", and "a Gemini function to give the image a proper name to search"). Checks the cars on this
// phone, so it works offline. Matching rules in js/lookup.js: only an exact barcode or code says "You have it".
// Gemini (copy-paste, ₹0, D2) only fills the search box; its answer is untrusted and kept in AI_LOG. The photo sent is
// a resized copy without location data (D13.1), never the original.
// =====================================================================
let haveQuery = '', haveFile = null, haveAsk = null, haveMsg = '', haveSays = null;
async function noLocationCopy(file) {
  const bm = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(bm.width, bm.height));
  const c = document.createElement('canvas'); c.width = Math.round(bm.width * k); c.height = Math.round(bm.height * k);
  c.getContext('2d').drawImage(bm, 0, 0, c.width, c.height); bm.close?.();
  const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.88));
  return new File([b], 'car.jpg', { type: 'image/jpeg' });
}
async function renderHave(v) {
  const [models, ids, inventory, photos, ref] = await Promise.all([store.list('models'), store.list('product_identifiers'), store.list('inventory'), store.list('photos'), refData()]);
  const live = models.filter(m => !m.deleted_at);
  const ownedBy = new Map(); inventory.filter(i => i.ownership_status === 'Owned').forEach(i => (ownedBy.get(i.model_id) || ownedBy.set(i.model_id, []).get(i.model_id)).push(i));
  const names = { brand: Object.fromEntries(ref.brands.map(b => [b.brand_id, b.name])), line: Object.fromEntries(ref.lines.map(l => [l.line_id, l.name])) };
  const scaleLabel = Object.fromEntries(ref.scales.map(x => [x.scale_id, x.label]));
  const ctx = { models: live, ids, ownedBy, names, shared: sharedBarcodes(models, ids) };
  const photoOf = new Map(live.map(m => [m.model_id, frontPhoto(m, photos)]).filter(([, p]) => p)); // the cover B chose first, as on every other screen (s1-0.99.2)
  const unfindable = live.filter(m => !String(m.display_name || '').trim() && !String(m.product_code || '').trim()).length;

  v.append(h('a', { href: '#/', class: 'back' }, '← Garage'), h('h2', {}, 'Do I have it?'),
    h('p', { class: 'muted', style: 'margin-top:0' }, 'Type a name or code, scan the barcode, or use a photo or screenshot. Checks the cars on this phone, so it works offline.'));
  const input = h('input', { type: 'search', class: 'haveq', placeholder: 'Car name, code or barcode', 'aria-label': 'Car name, code or barcode', value: haveQuery, onchange: (e) => pushRecentSearch(e.target.value), oninput: (e) => { haveQuery = e.target.value; haveSays = null; show(); } });
  const video = h('video', { class: 'scan hide', playsinline: true, muted: true });
  const msg = h('p', { class: 'muted small havemsg', style: 'margin:var(--sp-8) 0 0' }, haveMsg);
  const say = (t, tone = 'muted') => { haveMsg = t; msg.textContent = t; msg.style.color = `var(--${tone === 'muted' ? 'muted' : tone})`; };
  const res = h('div', { class: 'haveres' });
  const gem = h('div');
  const scanBtn = h('button', { type: 'button', class: 'quiet', onclick: async () => {
    scanBtn.disabled = true; video.classList.remove('hide');
    try {
      const r = await liveScan(video, { timeoutMs: 8000, onTick: (ms) => say(`Point at the barcode… ${Math.ceil((8000 - ms) / 1000)} s`) });
      if (r) { haveQuery = String(r.value).trim(); input.value = haveQuery; haveSays = null; say(`✓ Barcode read: ${haveQuery}`, 'ok'); pushRecentSearch(haveQuery); show(); }
      else say('Not read. Tilt to avoid glare and try again, or use a photo.', 'warn');
    } catch (e) { console.warn('camera', e); say(plainError(e).text, 'bad'); }
    video.classList.add('hide'); scanBtn.disabled = false;
  } }, icon('grid'), 'Scan barcode');
  const photoBtn = h('button', { type: 'button', class: 'quiet', onclick: async () => {
    const [f] = await pickPhoto({ camera: false }); if (!f) return;
    haveFile = f; haveAsk = null; haveSays = null; say('Reading the photo…');
    let r = null; try { r = await scanPhoto(f); } catch { /* not readable */ }
    if (r) { haveQuery = String(r.value).trim(); input.value = haveQuery; say(`✓ Barcode read from the photo: ${haveQuery}`, 'ok'); }
    else say('No barcode in this photo. Ask Gemini what car it is, or type the name.', 'warn');
    drawGemini(); show();
  } }, icon('image'), 'Photo or screenshot');
  v.append(h('div', { class: 'card' }, input, h('div', { class: 'row', style: 'margin-top:var(--sp-8);flex-wrap:wrap' }, scanBtn, photoBtn), video, msg), res, gem);
  setTimeout(() => { if (!haveQuery && !haveFile) input.focus(); }, 0);

  const rowOf = ({ model: m, why, exact, found }) => {
    const cs = ownedBy.get(m.model_id) || [];
    const boxes = [...new Set(cs.map(c => canonBox(c.storage_location)).filter(Boolean))];
    const img = h('img', { class: 'havethumb', alt: '' });
    const p = photoOf.get(m.model_id); if (p) photoUrl(p, 'thumb').then(u => { if (u) img.src = u; });
    return h('a', { class: `haverow${exact ? ' exact' : ''}`, href: `#/item/${encodeURIComponent(m.model_id)}` }, img,
      h('span', { class: 'havetxt' }, h('b', {}, m.display_name || m.product_code || 'Car with no name yet'),
        h('span', { class: 'small muted' }, [names.brand[m.brand_id], scaleLabel[m.scale_id], m.product_code].filter(Boolean).join(' · ')),
        h('span', { class: 'small' }, cs.length ? `${plural(cs.length, 'copy', 'copies')} owned${boxes.length ? ` · ${boxes.join(', ')}` : ' · no storage box yet'}` : 'Not owned now (sold, given away or removed copy)'),
        h('span', { class: 'small muted' }, why),
        found?.length ? h('span', { class: 'small muted' }, `Found in ${found.join(' · ')}`) : null), h('span', { class: 'chev' }, '›'));
  };
  // R11 (cv-03): the screen never opens blank. Before anything is typed: the last searches, then the cars added most recently.
  const recentSearches = () => { try { return JSON.parse(localStorage.getItem('smg.recentSearches') || '[]'); } catch { return []; } };
  const pushRecentSearch = (q) => { q = String(q || '').trim(); if (q.length < 2) return; localStorage.setItem('smg.recentSearches', JSON.stringify([q, ...recentSearches().filter(x => x.toLowerCase() !== q.toLowerCase())].slice(0, 5))); };
  const startBlock = () => {
    const out = [];
    const rs = recentSearches();
    if (rs.length) out.push(h('div', { class: 'havestart' }, h('div', { class: 'small muted' }, 'Recent searches'),
      h('div', { class: 'chips', style: 'margin-top:var(--sp-8)' }, rs.map(q => h('button', { type: 'button', class: 'chip', onclick: () => { haveQuery = q; haveSays = null; input.value = q; show(); } }, q)))));
    const recent = [...live].sort((x, y) => String(y.created_at).localeCompare(String(x.created_at))).slice(0, 5);
    if (recent.length) out.push(h('div', { class: 'havestart' }, h('div', { class: 'small muted', style: 'margin-bottom:var(--sp-4)' }, 'Recently added'), ...recent.map(m => rowOf({ model: m, why: '', exact: false }))));
    return out.length ? out : [h('p', { class: 'muted small' }, 'Cars you add will show up here.')];
  };
  function show() {
    const r = haveLookup(haveQuery, ctx);
    if (r.verdict === 'empty') { res.replaceChildren(...(haveFile ? [] : startBlock())); return; }
    const head = r.verdict === 'yes' ? 'You have it' : r.verdict === 'maybe' ? `Maybe: ${plural(r.hits.length, 'car', 'cars')} to check` : 'Not in your garage';
    const rows = r.hits.map(rowOf);
    // Nothing matched: the closest cars, to look through (s1-0.75.1, B: "the closest options")
    if (!r.hits.length && r.closest?.length) rows.push(h('p', { class: 'small', style: 'margin:var(--sp-12) 0 var(--sp-4)' }, h('b', {}, 'Closest in your garage'), h('span', { class: 'muted' }, ' · not the same name, just similar')), ...r.closest.map(c => rowOf({ ...c, exact: false })));
    const notes = [];
    if (r.verdict !== 'yes' && r.kind === 'barcode') notes.push('Barcodes and codes only match what you saved: try the car\'s name too.');
    if (r.verdict !== 'yes' && unfindable) notes.push(`${plural(unfindable, 'car has', 'cars have')} no name or code yet, so ${unfindable === 1 ? 'it' : 'they'} can't be ruled out.`);
    if (r.verdict === 'maybe' && r.kind === 'words') notes.push('Names can be close without being the same car: compare the photo, colour and code.');
    res.replaceChildren(h('div', { class: `card have-${r.verdict}` }, h('h3', { class: 'haveverdict' }, head), ...rows,
      notes.length ? h('p', { class: 'muted small', style: 'margin:var(--sp-8) 0 0' }, notes.join(' ')) : null));
  }

  function drawGemini() {
    if (!haveFile) { gem.replaceChildren(); return; }
    const url = URL.createObjectURL(haveFile);
    const box = h('div', { class: 'card havegem' }, h('div', { class: 'row', style: 'gap:var(--sp-12);align-items:flex-start' },
      h('img', { src: url, alt: 'Your photo', class: 'havephoto' }),
      h('div', { style: 'flex:1' }, h('b', {}, icon('sparkle'), 'Ask Gemini what car this is'),
        h('p', { class: 'muted small', style: 'margin:var(--sp-4) 0 0' }, 'Shares a copy of this photo without location data, with a one-line question. Paste the answer here and the app searches your garage with it.'))));
    if (!haveAsk) {
      box.append(h('div', { class: 'row', style: 'margin-top:var(--sp-8);flex-wrap:wrap' },
        h('button', { type: 'button', class: 'askgem', onclick: async () => {
          let copy; try { copy = await noLocationCopy(haveFile); } catch (e) { toast(`Could not prepare the photo: ${e.message}`, 4000, 'bad'); return; }
          const copied = await copyText(HAVE_PROMPT);
          try {
            if (navigator.canShare?.({ files: [copy] })) await navigator.share({ files: [copy], text: HAVE_PROMPT, title: 'Which car is this?' });
            else throw new Error('no-file-share');
          } catch (e) {
            if (e.name === 'AbortError') { toast('Share cancelled', 1800, 'warn'); return; }
            toast(copied ? 'This phone can\'t share the photo from here. Question copied: open Gemini, add the photo and paste.' : 'Sharing isn\'t available here.', 5000, 'warn');
          }
          const log = await store.create('ai_log', { ai_tool: 'gemini_or_claude_app (copy-paste)', prompt_version: 'have-v1', input_photo_ids: '', processed_at: store.nowIso() });
          haveAsk = { logId: log.ai_log_id }; drawGemini();
          if (copied) toast('Shared ✓ If the question is missing in Gemini, paste it (already copied).', 4000);
        } }, icon('sparkle'), 'Share to Gemini'),
        h('button', { type: 'button', class: 'ghost small', onclick: () => { haveFile = null; haveAsk = null; drawGemini(); } }, 'Remove photo')));
    } else {
      const ta = h('textarea', { rows: 3, placeholder: 'Paste Gemini\'s answer here', 'aria-label': 'Gemini\'s answer' });
      const use = async () => {
        const raw = ta.value.trim(); if (!raw) { toast('Nothing pasted yet. In Gemini, tap Copy under the answer.', 3500, 'warn'); return; }
        const a = parseHaveAnswer(raw);
        await store.update('ai_log', haveAsk.logId, { ai_response_raw: raw.slice(0, 2000), suggested_values: JSON.stringify(a) }).catch(() => {});
        haveSays = a; haveQuery = a.code || a.name; input.value = haveQuery; haveAsk = null; drawGemini(); show();
        say(a.code || a.name ? 'Searched with Gemini\'s answer. Check it against the photo.' : 'Gemini didn\'t name a car. Type what you see instead.', a.code || a.name ? 'muted' : 'warn');
      };
      box.append(ta, h('div', { class: 'row', style: 'margin-top:var(--sp-8);flex-wrap:wrap' },
        h('button', { type: 'button', onclick: async () => { try { ta.value = await navigator.clipboard.readText(); } catch { toast('Long-press the box above and choose Paste', 3500, 'warn'); return; } use(); } }, icon('clipboard'), 'Paste & search'),
        h('button', { type: 'button', class: 'quiet', onclick: use }, 'Search'),
        h('button', { type: 'button', class: 'ghost small', onclick: () => { haveAsk = null; drawGemini(); } }, 'Cancel')));
    }
    if (haveSays && (haveSays.name || haveSays.code)) {
      box.append(h('div', { class: 'havesays' }, h('p', { class: 'small', style: 'margin:var(--sp-8) 0 var(--sp-4)' }, h('b', {}, 'Gemini says: '), [haveSays.brand, haveSays.name, haveSays.code].filter(Boolean).join(' · '), h('span', { class: 'muted' }, ' (not checked)')),
        h('div', { class: 'row', style: 'flex-wrap:wrap;gap:var(--sp-8)' },
          haveSays.code ? h('button', { type: 'button', class: 'chip', onclick: () => { haveQuery = haveSays.code; input.value = haveQuery; show(); } }, `Search code ${haveSays.code}`) : null,
          haveSays.name ? h('button', { type: 'button', class: 'chip', onclick: () => { haveQuery = haveSays.name; input.value = haveQuery; show(); } }, 'Search the name') : null)));
    }
    gem.replaceChildren(box);
  }
  drawGemini(); show();
}

async function renderGarage(v) {
  const config = await getConfig();
  if (!helperInfo && (!getClientId() || !config)) {
    v.append(h('div', { class: 'banner info' }, 'Welcome! Start in ', h('a', { href: '#/settings' }, 'Settings'), ': sign in with Google once, and the app sets up your SCALE GARAGE folder and sheet. You can also start capturing offline right away.'));
  }
  const [models, inventory, photos, ids, ref] = await Promise.all([store.listRecords('models'), store.list('inventory'), store.list('photos'), store.list('product_identifiers'), refData()]);
  const names = await boxNames();
  const brandName = Object.fromEntries(ref.brands.map(b => [b.brand_id, b.name]));
  brandNameCache = brandName; scaleLabelCache = Object.fromEntries(ref.scales.map(x => [x.scale_id, x.label]));
  const lineName = Object.fromEntries(ref.lines.filter(l => !l.deleted_at).map(l => [l.line_id, l.name]));
  const scaleLabel = Object.fromEntries(ref.scales.map(s => [s.scale_id, s.label]));
  const active = models.filter(r => !r.data.deleted_at);
  const archived = models.filter(r => r.data.deleted_at);
  const activeIds = new Set(active.map(r => r.id));
  const copies = inventory.filter(i => i.ownership_status === 'Owned' && activeIds.has(i.model_id)); // archived models don't count
  v.append(h('div', { class: 'row' }, h('h2', {}, 'My Garage'), h('div', { class: 'muted', style: 'text-align:right' }, `${plural(active.length, 'model', 'models')} · ${plural(copies.length, 'copy', 'copies')}`)));
  // Overview (B, 24 Nov): how far the backlog has got, and how many storage boxes are in use.
  const est = collectionEstimate();
  const boxesUsed = new Set(copies.map(i => canonBox(i.storage_location)).filter(Boolean)).size;
  const emptyN = (await emptyBoxLabels()).length;
  const pct = Math.min(100, Math.round((copies.length / est) * 100));
  v.append(h('div', { class: 'overview' },
    h('div', { class: 'ovtext' }, h('b', {}, plural(copies.length, 'car', 'cars')), ' catalogued', boxesUsed ? ` · ${plural(boxesUsed, 'storage box', 'storage boxes')} in use` : '', emptyN ? ` · ${emptyN} empty` : ''),
    h('div', { class: 'bar', role: 'progressbar', 'aria-valuenow': String(pct), 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-label': 'rough progress' }, h('span', { style: `width:${Math.max(pct, copies.length ? 1 : 0)}%` }))));
  const nameless = active.filter(r => !String(r.data.display_name || '').trim()).length;
  // Quick matches right under the search box (B, 30 Nov: typing on the home screen showed nothing — the list sat
  // below the shelf, hidden by the keyboard). Same smart search as "Do I have it?" (short forms, typos, keywords).
  const quick = h('div', { class: 'quickres' });
  const quickCtx = (() => {
    const live = active.map(r => r.data), ownedBy = new Map(), photoOf = new Map();
    copies.forEach(i => (ownedBy.get(i.model_id) || ownedBy.set(i.model_id, []).get(i.model_id)).push(i));
    live.forEach(m => { const p = frontPhoto(m, photos); if (p) photoOf.set(m.model_id, p); }); // the cover B chose first (s1-0.99.2)
    return { look: { models: live, ids, ownedBy, names: { brand: brandName, line: lineName }, shared: sharedBarcodes(live, ids) }, ownedBy, photoOf };
  })();
  const drawQuick = () => {
    const q = garageSearch.trim();
    if (!q || /^box\s*[a-z0-9-]+$/i.test(q)) { quick.replaceChildren(); return; }
    const r = haveLookup(q, quickCtx.look);
    const list = r.hits.length ? r.hits : (r.closest || []);
    const row = ({ model: m, exact, found }) => {
      const cs = quickCtx.ownedBy.get(m.model_id) || [];
      const boxes = [...new Set(cs.map(c => canonBox(c.storage_location)).filter(Boolean))];
      const img = h('img', { class: 'havethumb', alt: '' });
      const ph = quickCtx.photoOf.get(m.model_id); if (ph) photoUrl(ph, 'thumb').then(u => { if (u) img.src = u; });
      return h('a', { class: `haverow${exact ? ' exact' : ''}`, href: `#/item/${encodeURIComponent(m.model_id)}` }, img,
        h('span', { class: 'havetxt' }, h('b', {}, m.display_name || m.product_code || 'Car with no name yet'),
          h('span', { class: 'small muted' }, [brandName[m.brand_id], scaleLabel[m.scale_id], boxes.join(', ')].filter(Boolean).join(' · ')),
          found?.length ? h('span', { class: 'small muted' }, `Found in ${found.join(' · ')}`) : null), h('span', { class: 'chev' }, '›'));
    };
    const head = r.hits.length ? (r.verdict === 'yes' ? 'You have it' : plural(r.hits.length, 'match', 'matches')) : list.length ? 'No match · closest in your garage' : 'No match';
    quick.replaceChildren(h('div', { class: 'card quickcard' }, h('div', { class: 'quickhead small' }, h('b', {}, head)), ...list.slice(0, 5).map(row),
      list.length > 5 ? h('p', { class: 'muted small', style: 'margin:var(--sp-8) 0 0' }, `${list.length - 5} more: open Do I have it? to see them all`) : null));
  };
  const search = h('input', { type: 'search', placeholder: 'Search cars, codes, brands, boxes', value: garageSearch, oninput: (e) => { garageSearch = e.target.value; drawQuick(); draw(); } });
  v.append(search, quick);
  drawQuick();
  // "Do I have it?" (s1-0.75.0): type, scan or use a photo at a shop or from a listing. Takes what's typed with it (B, 30 Nov).
  v.append(h('a', { href: '#/have', class: 'btn wide havebtn', onclick: () => { const q = garageSearch.trim(); if (q && !/^box\s*[a-z0-9-]+$/i.test(q)) { haveQuery = q; haveSays = null; } } }, icon('search'), 'Do I have it? Scan, photo or name'));
  // The shelf on the home screen (B, 24 Nov): tap a box to see what's inside; tap it again for everything.
  {
    const used = await boxesInUse();
    const sel = (garageSearch.trim().match(/^box\s*[a-z0-9-]+$/i) || [''])[0];
    v.append(h('div', { class: 'shelfhome' }, h('div', { class: 'row' }, h('h3', {}, 'Storage boxes'), sel ? h('button', { type: 'button', class: 'quiet small', onclick: () => { garageSearch = ''; route(); } }, 'Show all') : null),
      shelfEl(used, names, (k, isSel) => { garageFilter = 'all'; garageSearch = isSel ? '' : k; route(); },
        { selected: sel, scroll: true, colours: await boxCarColours(), onNew: async () => { if (!(await emptyBoxLabels()).length) return addNewBox(); newBoxChoice = !newBoxChoice; route(); } })));
    if (newBoxChoice) v.append(newBoxChooser(await emptyBoxLabels(), await nextBoxLabel(),
      (label) => { newBoxChoice = false; garageFilter = 'all'; garageSearch = label; route(); }, addNewBox));
    if (sel) setTimeout(() => document.querySelector('.shelfhome .boxtile.sel')?.scrollIntoView({ inline: 'center', block: 'nearest' }), 0);
  }
  if (!garageSearch.trim() && garageFilter === 'all') { const cd = await carOfTheDay(active.map(r => r.data), photos, names); if (cd) v.append(cd); }
  if (nameless) v.append(h('a', { href: '#/name', class: 'namelink' }, icon('edit'), ` ${plural(nameless, 'car needs', 'cars need')} a name: name them`, h('span', { 'aria-hidden': 'true' }, ' ›')));
  const photosByModel = new Map();
  photos.forEach(p => { if (p.model_id) (photosByModel.get(p.model_id) || photosByModel.set(p.model_id, []).get(p.model_id)).push(p); });
  const isPending = (r) => r.dirty || (photosByModel.get(r.data.model_id) || []).some(p => !p.original_file_id);
  // One scrolling row of filters (audit G5); a filter only appears when it has something in it.
  const checkCtx = checkContext(active.map(r => r.data), inventory, ids, photos);
  const n = { noname: active.filter(r => !String(r.data.display_name || '').trim()).length, review: active.filter(r => r.data.namespace_status === 'needs_review').length, pending: active.filter(isPending).length, clash: active.filter(r => r.conflict).length, archived: archived.length };
  if (n[garageFilter] === 0) garageFilter = 'all'; // e.g. after restoring the last archived model, don't leave an empty list
  const filters = [['all', 'All'], ['box', 'By box'], ['brand', 'By brand'], ['scale', 'By scale'], ['colour', 'By colour'], ...(active.some(r => r.data.line_id) ? [['line', 'By line']] : []), ['quick', 'Quick'], ['noname', `Needs a name (${n.noname})`, n.noname], ['review', `Brand not checked (${n.review})`, n.review], ['pending', `Waiting to sync (${n.pending})`, n.pending], ['clash', `Clashes (${n.clash})`, n.clash], ['archived', `Removed (${n.archived})`, n.archived],
    ...CHECKS.filter(c => c[0] === garageFilter).map(c => [c[0], `${c[1]} ✕`, 1])]
    .filter(([k, , c]) => c === undefined || c > 0 || garageFilter === k);
  const chips = h('div', { class: 'chips scroll', style: 'margin:var(--sp-12) 0' }, filters.map(([k, label]) => h('button', { class: `chip ${garageFilter === k ? 'on' : ''}`, onclick: () => { garageFilter = garageFilter === k && CHECKS.some(c => c[0] === k) ? 'all' : k; route(); } }, label)));
  v.append(chips);
  if (garageFilter === 'nobarcode') v.append(recheckCard(draw)); // s1-0.54.0: re-read saved rear photos
  // View + sort bar (s1-0.44.0)
  const sortSel = h('select', { class: 'sortsel', 'aria-label': 'Sort cars', onchange: (e) => { garageSort = e.target.value; lsSet('smg.garageSort', garageSort); draw(); } },
    SORTS.map(([k, label]) => h('option', { value: k, selected: k === garageSort ? true : undefined }, label)));
  const viewBtn = (k, label, ico) => h('button', { type: 'button', class: `seg ${garageView === k ? 'on' : ''}`, 'aria-pressed': String(garageView === k), 'aria-label': label, title: label,
    onclick: (e) => { garageView = k; lsSet('smg.garageView', k); grid.classList.toggle('list', k === 'list'); viewBar.querySelectorAll('.seg').forEach(b => { const on = b === e.currentTarget; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }); } }, ico, h('span', {}, label));
  const viewBar = h('div', { class: 'viewbar' }, h('div', { class: 'segs', role: 'group', 'aria-label': 'Show as' }, viewBtn('grid', 'Photos', icon('grid')), viewBtn('list', 'List', icon('list'))), sortSel);
  v.append(viewBar);
  const boxHead = h('div');
  const grid = h('div', { class: `grid${garageView === 'list' ? ' list' : ''}` });
  v.append(boxHead, grid);
  const storageByModel = new Map();
  inventory.forEach(i => { if (i.storage_location) storageByModel.set(i.model_id, `${storageByModel.get(i.model_id) || ''} ${canonBox(i.storage_location)}`); });
  const barcodesByModel = new Map();
  ids.forEach(i => { if (!i.deleted_at && (i.identifier_type === 'barcode' || i.identifier_type === 'second_code')) (barcodesByModel.get(i.model_id) || barcodesByModel.set(i.model_id, []).get(i.model_id)).push(i.value_raw, i.value_cmp); });
  // Owned copies per model, built once (perf: the list used to scan every copy for every car).
  const ownedByModel = new Map();
  inventory.forEach(i => { if (i.ownership_status === 'Owned') (ownedByModel.get(i.model_id) || ownedByModel.set(i.model_id, []).get(i.model_id)).push(i); });
  const modelById = new Map(models.map(r => [r.id, r.data]));
  const PAGE = 120;
  let shown = PAGE, lastQuery = null;

  async function draw() {
    grid.replaceChildren();
    const q = garageSearch.trim().toLowerCase();
    if (q !== lastQuery) { shown = PAGE; lastQuery = q; } // a new search starts at the top again
    const boxesMemo = new Map();
    const boxesOf = (mid) => { let b = boxesMemo.get(mid); if (!b) { b = [...new Set((ownedByModel.get(mid) || []).map(i => canonBox(i.storage_location)).filter(Boolean))].sort(new Intl.Collator(undefined, { numeric: true }).compare); boxesMemo.set(mid, b); } return b; };
    const cmp = sortCompare(garageSort, { brandOf: (m) => brandName[m.brand_id] || m.printed_brand_text || '', boxOf: (m) => boxesOf(m.model_id)[0] || '' });
    let list = (garageFilter === 'archived' ? archived : active).slice().sort((a, b) => cmp(a.data, b.data));
    // One matcher (s1-0.81.0, audit 7 Dec P1 #4): every car the quick results and "Do I have it?" find (short forms like
    // VW/Volkswagen, one typo, keywords, codes with another ending) is in this list too. The plain word search below still
    // adds cars found by brand, scale, storage box, notes or barcode.
    const lookHits = q && !/^box\s*[a-z0-9-]+$/i.test(q) && garageFilter !== 'archived' ? new Set(haveLookup(q, quickCtx.look).hits.map(x => x.model.model_id)) : null;
    list = list.filter(r => {
      const m = r.data;
      if (garageFilter === 'quick' && m.completeness_status !== 'quick') return false;
      if (garageFilter === 'noname' && String(m.display_name || '').trim()) return false;
      if (garageFilter === 'review' && m.namespace_status !== 'needs_review') return false;
      if (garageFilter === 'pending' && !isPending(r)) return false;
      if (garageFilter === 'clash' && !r.conflict) return false;
      const chk = CHECKS.find(c => c[0] === garageFilter); if (chk && !chk[2](m, checkCtx)) return false;
      if (!q) return true;
      // "box 3" (typed, or a tap on the Dashboard) means exactly storage Box 3, not Box 30 or scale 1:43
      const boxQ = q.match(/^box\s*([a-z0-9-]+)$/i);
      if (boxQ) return String(storageByModel.get(m.model_id) || '').toLowerCase().split(/\s+(?=box)/).some(loc => loc.trim().replace(/^box\s*/, '') === boxQ[1]);
      const hay = [m.display_name, m.product_code, brandName[m.brand_id], lineName[m.line_id], m.printed_brand_text, scaleLabel[m.scale_id], m.variant, m.series, m.keywords, m.notes, storageByModel.get(m.model_id), ...(barcodesByModel.get(m.model_id) || [])].filter(Boolean).join(' ');
      return searchMatch(q, hay) || !!lookHits?.has(m.model_id);
    });
    // Looking inside one storage box: a header card to name it, with what's in it at a glance.
    boxHead.replaceChildren();
    const oneBox = q.match(/^box\s*([a-z0-9-]+)$/i);
    const jdata = oneBox ? await journeyData() : null;
    if (oneBox && garageFilter !== 'archived') {
      const label = `Box ${oneBox[1].toUpperCase()}`;
      const rec = names.get(label.toLowerCase());
      const inBox = inventory.filter(i => i.ownership_status === 'Owned' && activeIds.has(i.model_id) && sameBox(i.storage_location, label));
      const byBrand = tally(inBox, i => brandName[modelById.get(i.model_id)?.brand_id] || 'Brand not set').map(([k, c]) => `${k} ${c}`).join(' · ');
      const boxEst = inBox.length ? valueTotals(inBox, await estimateMap()) : null;
      const nameIn = h('input', { value: rec?.box_name || '', placeholder: 'e.g. Mixed, HW Box, Le Mans racers', 'aria-label': 'Box name', maxlength: '60' });
      const save = async () => { await saveBox(label, { box_name: nameIn.value }); toast('Box name saved ✓'); autoSyncSoon(); route(); };
      nameIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });
      boxHead.append(h('div', { class: 'card boxcard' },
        h('div', { class: 'row' }, h('h2', {}, icon('box'), `${label}${rec?.box_size ? ' · ' + rec.box_size : ''}`), h('button', { type: 'button', class: 'quiet small', onclick: () => { garageSearch = ''; route(); } }, 'Close')),
        h('div', { class: 'muted' }, inBox.length ? `${plural(inBox.length, 'car', 'cars')} inside${byBrand ? ' · ' + byBrand : ''}` : 'Empty so far.'),
        // What this box holds in money (s1-0.84.0): price paid and MRP, each with coverage; unknown is never ₹0
        inBox.length ? (() => { const pd = paidTotals(inBox), mr = mrpTotals(inBox);
          return h('div', { class: 'small boxmoney' }, h('b', {}, `Paid ${pd.known ? rupees(pd.sum) : '—'}`), h('span', { class: 'muted' }, ` (${pd.known} of ${inBox.length} known)`),
            ' · ', h('b', {}, `MRP ${mr.known ? rupees(mr.sum) : '—'}`), h('span', { class: 'muted' }, ` (${mr.known} of ${inBox.length})`),
            boxEst ? [' · ', h('b', {}, `Value ${boxEst.valued ? rupees(boxEst.sum) : '—'}`), h('span', { class: 'muted' }, ` (${boxEst.valued} of ${inBox.length})`)] : null); })() : null,
        ...(inBox.length ? (() => { const j = boxJourneyFrom(jdata, label, rec); return [journeyTrack(j), journeyNext(j, label)]; })() : []),
        h('button', { type: 'button', class: 'wide', style: 'margin-top:var(--sp-12)', onclick: () => fillBox(label) }, icon('camera'), `Fill ${label}`),
        h('button', { type: 'button', class: 'ghost wide', style: 'margin-top:var(--sp-8)', onclick: () => importBox(label) }, icon('download'), `Import photos into ${label}`),
        inBox.length ? h('a', { href: `#/boxsheet/${encodeURIComponent(oneBox[1].toUpperCase())}`, class: 'btn ghost wide', style: 'margin-top:var(--sp-8)' }, icon('receipt'), `Contents sheet & label`) : null,
        inBox.length > 1 ? h('a', { href: `#/showroom/${encodeURIComponent(oneBox[1].toUpperCase())}`, class: 'btn ghost wide', style: 'margin-top:var(--sp-8)' }, icon('play'), `Showroom: swipe through ${label}`) : null,
        inBox.length ? packButton(label, rec) : null,
        // Progressive disclosure (DV-0.1): settings stay open until the box knows its brands and scale, then fold away.
        h('details', { class: 'more', open: (boxSettingsOpen.has(label) ? boxSettingsOpen.get(label) : !(rec?.box_brand && rec?.box_scale)) ? true : undefined, ontoggle: (e) => boxSettingsOpen.set(label, e.target.open) },
        h('summary', {}, 'Box settings', h('span', { class: 'muted', style: 'font-weight:400' }, [rec?.box_brand === 'mixed' ? 'Mixed brands' : brandName[rec?.box_brand], rec?.box_scale === 'mixed' ? 'Mixed scales' : ref.scales.find(x => x.scale_id === rec?.box_scale)?.label, rec?.box_size].filter(Boolean).join(' · '))),
        h('label', { class: 'f' }, 'Which brands?'),
        (() => {
          const cur = rec?.box_brand || '';
          const setB = async (b) => { await saveBox(label, { box_brand: cur === b ? '' : b }); autoSyncSoon(); route(); };
          const quick = [...new Set([...recentBrands(), ...(cur && cur !== 'mixed' ? [cur] : [])])].map(id => ref.brands.find(b => b.brand_id === id)).filter(Boolean).slice(0, 6);
          return h('div', {},
            h('div', { class: 'chips' },
              h('button', { type: 'button', class: `chip ${cur === 'mixed' ? 'on' : ''}`, 'aria-pressed': cur === 'mixed' ? 'true' : 'false', onclick: () => setB('mixed') }, 'Mixed brands'),
              quick.map(b => h('button', { type: 'button', class: `chip ${cur === b.brand_id ? 'on' : ''}`, 'aria-pressed': cur === b.brand_id ? 'true' : 'false', onclick: () => setB(b.brand_id) }, `Only ${b.name}`))),
            h('select', { 'aria-label': 'Brand for this box', style: 'margin-top:var(--sp-8)', onchange: async (e) => { const id = await pickedBrandId(e.target.value, ref.brands, e.target); if (id) setB(id); } },
              brandOptions(ref.brands, cur === 'mixed' ? '' : cur, 'Only one brand: choose…')));
        })(),
        h('label', { class: 'f' }, 'Which scale?'),
        (() => {
          const cur = rec?.box_scale || '';
          const setS = async (v2) => { await saveBox(label, { box_scale: cur === v2 ? '' : v2 }); autoSyncSoon(); route(); };
          return h('div', { class: 'chips' },
            h('button', { type: 'button', class: `chip ${cur === 'mixed' ? 'on' : ''}`, 'aria-pressed': cur === 'mixed' ? 'true' : 'false', onclick: () => setS('mixed') }, 'Mixed scales'),
            ref.scales.filter(x => ['1:64', '1:43', '1:24', '1:18', '1:12'].includes(x.label)).map(x => h('button', { type: 'button', class: `chip ${cur === x.scale_id ? 'on' : ''}`, 'aria-pressed': cur === x.scale_id ? 'true' : 'false', onclick: () => setS(x.scale_id) }, `Only ${x.label}`)),
            otherScaleSelect(ref.scales, ['1:64', '1:43', '1:24', '1:18', '1:12'], cur, setS, 'Only another scale…'));
        })(),
        h('label', { class: 'f' }, 'Box size'),
        h('div', { class: 'chips sizes' }, BOX_SIZES.map(sz => h('button', { type: 'button', class: `chip ${rec?.box_size === sz ? 'on' : ''}`, 'aria-pressed': rec?.box_size === sz ? 'true' : 'false', onclick: async () => { await saveBox(label, { box_size: rec?.box_size === sz ? '' : sz }); autoSyncSoon(); route(); } }, sz))),
        h('label', { class: 'f' }, rec?.box_name ? 'Box name' : 'Name this box? (optional)'), nameIn, h('button', { type: 'button', class: 'small', style: 'margin-top:var(--sp-8)', onclick: save }, 'Save name'),
        h('button', { type: 'button', class: 'ghost small removebox', onclick: async () => { if (await removeBox(label)) { toast(`${label} removed. Restore it from Dashboard → Removed boxes.`, 4000); garageSearch = ''; route(); } } }, `Remove ${label}`))));
    }
    if (!list.length) {
      // R10 (cv-03): an empty list ends in an action. A box's own header card already has "Fill Box N" just above.
      const none = !active.length && !archived.length;
      grid.append(h('p', { class: 'muted' }, oneBox ? 'No cars in this box yet.' : none ? 'No cars yet.' : 'Nothing matches.'),
        oneBox ? null : none ? h('a', { href: '#/run', class: 'btn wide' }, icon('camera'), 'Start a photo run')
          : h('button', { type: 'button', class: 'quiet', id: 'clearFilters', onclick: () => { garageSearch = ''; garageFilter = 'all'; route(); } }, 'Clear search and filters'));
      return;
    }
    // Grouped views: by storage box (number order, no box last), by brand (A–Z), by scale (smallest scale number first).
    const scaleOrder = Object.fromEntries(ref.scales.map(sc => [sc.scale_id, Number(sc.sort_order) || 0]));
    const grouping = { box: true, brand: true, scale: true, colour: true, line: true }[garageFilter] ? garageFilter : null;
    const gkey = (r) => grouping === 'box' ? (boxesOf(r.data.model_id)[0] || '') : grouping === 'brand' ? (brandName[r.data.brand_id] || '') : grouping === 'scale' ? (r.data.scale_id || '') : grouping === 'colour' ? (r.data.colour_family || '') : grouping === 'line' ? (lineName[r.data.line_id] ? `${brandName[r.data.brand_id] || ''} · ${lineName[r.data.line_id]}` : '') : '';
    const gnum = (k) => grouping === 'box' ? ((k.match(/\d+/) || [])[0] ? Number(k.match(/\d+/)[0]) : Infinity) : grouping === 'scale' ? (scaleOrder[k] ?? Infinity) : grouping === 'colour' ? (k ? COLOUR_FAMILIES.findIndex(f => f[0] === k) : Infinity) : 0;
    const glabel = (k) => grouping === 'box' ? (k ? [k, names.get(k.toLowerCase())?.box_size, names.get(k.toLowerCase())?.box_name].filter(Boolean).join(' · ') : 'No box yet') : grouping === 'brand' ? (k || 'Brand not set') : grouping === 'colour' ? (familyLabel(k) || 'No colour yet') : grouping === 'line' ? (k || 'No line set') : (scaleLabel[k] || 'Scale not set');
    const keyMemo = new Map(); const gk = (r) => { let k = keyMemo.get(r.id); if (k === undefined) { k = gkey(r); keyMemo.set(r.id, k); } return k; };
    if (grouping) list.sort((a, b) => { const ka = gk(a), kb = gk(b); if (!ka !== !kb) return ka ? -1 : 1; return gnum(ka) - gnum(kb) || ka.localeCompare(kb) || cmp(a.data, b.data); });
    // By colour: Gemini already named colours for some cars without one: one tap to use them all (B confirms).
    if (grouping === 'colour') {
      const ai = await aiColours(ref);
      const todo = list.filter(r => !r.data.colour_family && ai.get(r.data.model_id)?.family);
      if (todo.length) grid.append(h('div', { class: 'banner info colourall' },
        h('div', {}, `Gemini named the colour of ${plural(todo.length, 'car', 'cars')} with no colour yet.`),
        h('button', { type: 'button', class: 'small', style: 'margin-top:var(--sp-8)', onclick: async () => {
          if (!confirm(`Use Gemini's colour for ${plural(todo.length, 'car', 'cars')}? You can change any of them on its page.`)) return;
          for (const r of todo) { const c = ai.get(r.data.model_id); await setColour(r.data.model_id, c.family, c.name, 'colour from Gemini, confirmed (Use all)'); }
          toast(`Colours set for ${plural(todo.length, 'car', 'cars')} ✓`); route();
        } }, 'Use all')));
    }
    const gcount = new Map(); if (grouping) list.forEach(r => gcount.set(gk(r), (gcount.get(gk(r)) || 0) + 1));
    let lastGroup = null;
    for (const r of list.slice(0, shown)) {
      const m = r.data;
      if (grouping) {
        const g = gk(r);
        if (g !== lastGroup) {
          lastGroup = g;
          // Section header (B, 25 Nov: "should look like a heading, dividing two areas"): rule above, name, count pill
          const name = h('span', { class: 'g-name' }, glabel(g)), count = h('span', { class: 'g-count' }, plural(gcount.get(g), 'model', 'models'));
          grid.append(grouping === 'box' && g
            ? h('h3', { class: 'group' }, h('a', { href: '#/', onclick: (e) => { e.preventDefault(); garageFilter = 'all'; garageSearch = g; route(); } }, name, count, h('span', { class: 'g-go', 'aria-hidden': 'true' }, '›')))
            : h('h3', { class: 'group' }, name, count));
        }
      }
      const ph = (photosByModel.get(m.model_id) || []).find(p => p.photo_id === m.primary_photo_id) || (photosByModel.get(m.model_id) || [])[0];
      const img = h('div', { class: 'ph' }, icon('car'));
      // Straightened / rotated photos are just the box: shown whole on a light background (product-shot style),
      // so a wide box isn't cut off by the tall tile. Raw photos still fill the tile, hiding table clutter (B, 25 Nov).
      if (ph?.crop_corners) img.classList.add('fit');
      photoUrl(ph).then(u => { if (u) img.replaceChildren(h('img', { src: u, alt: '' })); });
      const nCopies = (ownedByModel.get(m.model_id) || []).length;
      const pendingPhotos = (photosByModel.get(m.model_id) || []).some(p => !p.original_file_id);
      grid.append(h('a', { class: 'tile', href: `#/item/${encodeURIComponent(m.model_id)}` }, img,
        h('div', { class: 'tx' },
          h('div', { class: 'nm' }, m.colour_family ? h('span', { class: 'cdot', title: familyLabel(m.colour_family), style: `background:${familySwatch(m.colour_family)}` }) : null, m.display_name || '(no name yet)'),
          h('div', { class: 'sub' }, [brandName[m.brand_id] || m.printed_brand_text || 'Brand?', lineName[m.line_id], scaleLabel[m.scale_id], m.product_code].filter(Boolean).join(' · ')),
          h('div', { class: 'badges' },
            ...boxesOf(m.model_id).slice(0, 2).map(bx => h('span', { class: 'b box' }, bx)),
            m.completeness_status === 'complete' ? h('span', { class: 'b ok' }, 'Complete') : null, // "Quick" is the normal case, so no badge (G6)
            m.deleted_at ? h('span', { class: 'b mute' }, 'Removed') : null,
            nCopies > 1 ? h('span', { class: 'b info' }, `${nCopies} copies`) : null,
            m.namespace_status === 'needs_review' ? h('span', { class: 'b warn' }, 'Needs review') : null,
            (r.dirty || pendingPhotos) ? h('span', { class: 'b warn' }, 'Waiting to sync') : null,
            r.lastError ? h('span', { class: 'b bad' }, 'Error') : null,
            r.conflict ? h('span', { class: 'b bad' }, 'Clash') : null))));
    }
    if (list.length > shown) {
      const rest = list.length - shown;
      grid.append(h('div', { class: 'more-row' },
        h('p', { class: 'muted' }, `Showing ${shown} of ${list.length}`),
        h('button', { type: 'button', class: 'ghost wide showmore', onclick: () => { const y = window.scrollY; shown += PAGE * 2; draw().then(() => window.scrollTo(0, y)); } }, `Show ${Math.min(rest, PAGE * 2)} more`)));
    }
  }
  draw();
}

// =====================================================================
// Quick capture (D17.1, D19, D20)
// =====================================================================
let cap = null;
let restoreList = null; // Settings → Restore from a backup: the list, once fetched
// In a photo run set to "Pick per car", each new car starts without a brand.
const nextBrandId = () => (location.hash.startsWith('#/run') && localStorage.getItem('smg.brandPerCar') === '1') ? '' : cap.brandId;
const nextScaleId = () => (location.hash.startsWith('#/run') && localStorage.getItem('smg.scalePerCar') === '1') ? '' : cap.scaleId;
let runWork = Promise.resolve(); // the photo run's save in progress, so "Done with Box N" waits for it
function freshCapture(keep = {}) {
  // "Sealed" is remembered like brand and scale (audit C1): most of the collection is sealed boxes.
  return { modelId: newId('models'), inventoryId: newId('inventory'), photos: {}, sealed: localStorage.getItem('smg.lastSealed') === 'yes', brandId: keep.brandId || '', scaleId: keep.scaleId || '', box: localStorage.getItem('smg.lastBox') || '', barcode: null, name: '', code: '', count: keep.count || 0, timer: newTimer() };
}
const capTouch = () => { if (cap) touch(cap.timer); };

// ---------- the box in progress survives a tab reload (audit finding C5) ----------
// Fields go to the phone's meta store, photo files to the blob store under "draft:" keys.
const DRAFT_KEY = 'captureDraft';
const DRAFT_VARIANTS = ['original', 'display', 'thumb'];
const PHOTO_INFO = ['md5', 'width', 'height', 'exif_orientation', 'original_has_location', 'original_bytes', 'original_filename'];
async function saveDraft() {
  if (!cap) return;
  const photos = {};
  for (const [role, p] of Object.entries(cap.photos)) {
    if (!p.prep) continue; // still being prepared: stored when ready
    if (!p.draftStored) { for (const v of DRAFT_VARIANTS) await blobs.put(`draft:${p.photoId}:${v}`, p.prep[v]); p.draftStored = true; }
    photos[role] = { photoId: p.photoId, capturedAt: p.capturedAt, info: Object.fromEntries(PHOTO_INFO.map(k => [k, p.prep[k]])) };
  }
  const { modelId, inventoryId, sealed, brandId, scaleId, box, barcode, name, code, count, timer, brandPicked, scalePicked, artSkipped } = cap;
  await meta.set(DRAFT_KEY, { modelId, inventoryId, sealed, brandId, scaleId, box, barcode, name, code, count, timer, brandPicked, scalePicked, artSkipped, photos });
}
let draftTimer = null;
function saveDraftSoon() { clearTimeout(draftTimer); draftTimer = setTimeout(() => saveDraft().catch(console.error), 400); }
async function dropDraftPhoto(photoId) { for (const v of DRAFT_VARIANTS) await blobs.remove(`draft:${photoId}:${v}`); }
async function clearDraft() {
  clearTimeout(draftTimer);
  const d = await meta.get(DRAFT_KEY, null);
  for (const p of Object.values(d?.photos || {})) await dropDraftPhoto(p.photoId);
  await meta.set(DRAFT_KEY, null);
}
async function loadDraft() {
  const d = await meta.get(DRAFT_KEY, null);
  if (!d || !(Object.keys(d.photos || {}).length || d.name || d.code || d.barcode)) return null;
  const c = { ...freshCapture(), ...d, timer: { ...newTimer(), ...(d.timer || {}), lastTouch: null }, photos: {}, restored: true };
  for (const [role, p] of Object.entries(d.photos || {})) {
    const [original, display, thumb] = await Promise.all(DRAFT_VARIANTS.map(v => blobs.get(`draft:${p.photoId}:${v}`)));
    if (!original || !display || !thumb) continue;
    c.photos[role] = { photoId: p.photoId, capturedAt: p.capturedAt, prep: { original, display, thumb, ...p.info }, url: URL.createObjectURL(thumb), draftStored: true };
  }
  return c;
}
// Photos actually saved for this box: a box-art photo only counts while "Sealed" is ticked (audit C6).
const photosToSave = () => Object.fromEntries(Object.entries(cap.photos).filter(([role]) => role !== 'box_art' || cap.sealed));

async function renderAdd(v) {
  if (!cap) cap = await loadDraft();
  if (!cap) cap = freshCapture({ scaleId: localStorage.getItem('smg.lastScale') || '', brandId: recentBrands()[0] || '' });
  if (cap.restored) { v.append(h('div', { class: 'banner info' }, 'Restored the car you were working on. Carry on, or tap Discard to start again.')); cap.restored = false; }
  const ref = await refData();
  const [models, ids] = await Promise.all([store.list('models'), store.list('product_identifiers')]);
  v.append(h('div', { class: 'row' }, h('h2', {}, 'Quick capture'), h('div', { class: 'muted', style: 'text-align:right' }, cap.count ? `${cap.count} saved this session` : 'Box by box')));
  v.append(h('a', { href: '#/run', class: 'btn quiet wide', style: 'margin:var(--sp-4) 0 var(--sp-8)' }, icon('bolt'), 'Photo run: photos now, names later'),
    h('a', { href: '#/import', class: 'btn ghost wide', style: 'margin:0 0 var(--sp-8)' }, icon('download'), 'Import many from the gallery'));

  // --- Photos ---
  v.append(h('h3', {}, 'Photos (phone camera)'));
  const shots = h('div', { class: 'shots' });
  const roles = ['box_front', 'box_rear', ...(cap.sealed ? ['box_art'] : [])];
  for (const role of roles) {
    const p = cap.photos[role];
    const tile = h('button', { 'data-role': role, class: `shot ${p ? 'done' : ''} ${role !== 'box_art' ? 'req' : ''} ${shotSel === role ? 'sel' : ''}`, type: 'button', 'aria-label': p ? `${SHOT_ROLES[role].label}: options` : undefined, onclick: () => { if (p) { shotSel = shotSel === role ? null : role; route(); } else takePhoto(role); } },
      p?.url ? h('img', { src: p.url, alt: '' }) : h('span', {}, icon('camera'), SHOT_ROLES[role].label),
      p ? h('span', { class: 'tag' }, `${SHOT_ROLES[role].label} ✓`) : null);
    shots.append(tile);
  }
  if (roles.length < 3) shots.append(h('div', {}));
  v.append(shots);
  { const row = shotActionsRow(null); if (row) v.append(row); }
  const setSealed = (yes) => { cap.sealed = yes; localStorage.setItem('smg.lastSealed', yes ? 'yes' : 'no'); capTouch(); saveDraftSoon(); route(); };
  v.append(h('div', { class: 'chips', style: 'margin-top:var(--sp-12)', role: 'group', 'aria-label': 'Box type' },
    h('button', { type: 'button', class: `chip ${cap.sealed ? 'on' : ''}`, 'aria-pressed': cap.sealed ? 'true' : 'false', onclick: () => setSealed(true) }, 'Sealed box'),
    h('button', { type: 'button', class: `chip ${cap.sealed ? '' : 'on'}`, 'aria-pressed': cap.sealed ? 'false' : 'true', onclick: () => setSealed(false) }, 'Car visible')));
  v.append(h('div', { class: 'muted', style: 'margin-top:var(--sp-4)' }, cap.sealed ? 'Sealed: add a box-art photo showing the car (optional).' : 'Car visible through the box: no box-art photo needed.'));
  const busy = h('p', { class: 'muted', id: 'capBusy' });
  v.append(busy);

  // --- Brand ---
  v.append(h('label', { class: 'f' }, 'Brand'));
  const recent = recentBrands().map(id => ref.brands.find(b => b.brand_id === id)).filter(Boolean);
  if (recent.length) v.append(h('div', { class: 'chips', style: 'margin-bottom:var(--sp-8)' }, recent.map(b => h('button', { type: 'button', class: `chip ${cap.brandId === b.brand_id ? 'on' : ''}`, onclick: () => { cap.brandId = b.brand_id; capTouch(); saveDraftSoon(); route(); } }, b.name))));
  const brandSel = h('select', { 'aria-label': 'Brand', onchange: async (e) => {
    const id = await pickedBrandId(e.target.value, ref.brands, e.target);
    if (!id && e.target.value) { route(); return; }
    cap.brandId = id; if (id) pushRecentBrand(id);
    capTouch(); saveDraftSoon();
    route();
  } }, brandOptions(ref.brands, cap.brandId, '— choose brand —'));
  v.append(brandSel);

  // --- Scale ---
  v.append(h('label', { class: 'f' }, 'Scale'));
  const main = ['1:64', '1:43', '1:18', '1:12'];
  const scaleChips = h('div', { class: 'chips' }, ref.scales.filter(s => main.includes(s.label)).map(s => h('button', { type: 'button', class: `chip ${cap.scaleId === s.scale_id ? 'on' : ''}`, onclick: () => { cap.scaleId = s.scale_id; localStorage.setItem('smg.lastScale', s.scale_id); capTouch(); saveDraftSoon(); route(); } }, s.label)));
  const more = h('select', { style: 'flex:1;min-width:140px', onchange: (e) => { if (e.target.value) { cap.scaleId = e.target.value; localStorage.setItem('smg.lastScale', e.target.value); capTouch(); saveDraftSoon(); route(); } } },
    h('option', { value: '' }, 'Other scale…'), ref.scales.filter(s => !main.includes(s.label)).map(s => h('option', { value: s.scale_id, selected: s.scale_id === cap.scaleId ? true : undefined }, s.label)));
  scaleChips.append(more);
  v.append(scaleChips);

  // --- Storage box (optional, remembered; "Next box" moves on by one; chips jump to any box in use) ---
  v.append(h('label', { class: 'f' }, 'Storage box (optional)'));
  const setBox = (b) => { cap.box = String(b).trim(); localStorage.setItem('smg.lastBox', cap.box); capTouch(); saveDraftSoon(); };
  const boxRow = h('div', { class: 'row' }, h('input', { class: 'boxin', inputmode: 'text', placeholder: 'Box number, e.g. 12', value: cap.box, 'aria-label': 'Storage box number', oninput: (e) => setBox(e.target.value) }));
  if (/^\d+$/.test(cap.box)) boxRow.append(h('button', { type: 'button', class: 'quiet', style: 'flex:0 0 auto', onclick: () => { setBox(Number(cap.box) + 1); toast(`Now filling Box ${cap.box}`); route(); } }, `Next box → ${Number(cap.box) + 1}`));
  v.append(boxRow);
  { const used = await boxesInUse(); const pk = boxPicker(cap.box, used, await boxNames(), (id) => { setBox(id); route(); }); if (pk) v.append(pk); }
  { const bc = boughtCard(); if (bc) v.append(bc); }

  // --- Barcode ---
  v.append(h('label', { class: 'f' }, 'Barcode (if the box has one)'));
  const bcInfo = h('div', { class: 'muted' });
  const bcInput = h('input', { inputmode: 'numeric', placeholder: 'Scan, or type the digits', value: cap.barcode?.raw || '', oninput: (e) => { setBarcode(e.target.value, 'typed', ''); updateBc(); updateDup(); } });
  const video = h('video', { class: 'scan hide', playsinline: true, muted: true });
  const scanBtn = h('button', { type: 'button', class: 'quiet', onclick: () => { capTouch(); doLiveScan(); } }, icon('grid'), 'Scan barcode');
  const photoBtn = h('button', { type: 'button', class: 'quiet hide', onclick: () => doPhotoScan() }, icon('camera'), 'Take photo instead');
  v.append(h('div', { class: 'row' }, scanBtn, photoBtn), video, bcInput, bcInfo);
  function setBarcode(raw, source, format) {
    raw = String(raw || '').trim();
    cap.barcode = raw ? { raw, cmp: barcodeCmp(raw), format, source, checkOk: gtinCheckOk(raw) } : null;
    capTouch(); saveDraftSoon();
  }
  function updateBc() {
    const b = cap.barcode;
    if (!b) { bcInfo.textContent = ''; return; }
    if (b.source === 'typed' && b.checkOk === false) { bcInfo.textContent = '⚠ These digits don\'t add up (check digit). Please re-check, or scan instead.'; bcInfo.style.color = 'var(--warn)'; }
    else { bcInfo.textContent = b.source === 'scan' ? `✓ Scanned ${b.format || ''}` : b.source === 'rear_photo' ? '✓ Read from the barcode photo. Check it matches the box.' : (b.checkOk ? '✓ Check digit OK' : ''); bcInfo.style.color = 'var(--ok)'; }
  }
  updateBc();
  async function doLiveScan() {
    video.classList.remove('hide'); scanBtn.disabled = true; photoBtn.classList.add('hide');
    try {
      const r = await liveScan(video, { timeoutMs: 5000, onTick: (ms) => { bcInfo.style.color = 'var(--muted)'; bcInfo.textContent = `Scanning… ${Math.ceil((5000 - ms) / 1000)} s`; } });
      if (r) { setBarcode(r.value, 'scan', r.format); bcInput.value = r.value; updateBc(); updateDup(); }
      else { bcInfo.style.color = 'var(--warn)'; bcInfo.textContent = 'Not read. Tilt to avoid glare and try again, or take a photo instead.'; photoBtn.classList.remove('hide'); }
    } catch (e) { bcInfo.style.color = 'var(--bad)'; console.warn('camera', e); bcInfo.textContent = plainError(e).text; photoBtn.classList.remove('hide'); }
    video.classList.add('hide'); scanBtn.disabled = false;
  }
  async function doPhotoScan() {
    const [f] = await pickPhoto({ camera: true });
    if (!f) return;
    bcInfo.textContent = 'Reading…';
    try {
      const r = await scanPhoto(f);
      if (r) { setBarcode(r.value, 'scan', r.format); bcInput.value = r.value; updateBc(); updateDup(); }
      else { bcInfo.style.color = 'var(--warn)'; bcInfo.textContent = 'No barcode found in the photo. You can type the digits.'; }
    } catch (e) { bcInfo.textContent = e.message; }
  }

  // --- Name ---
  v.append(h('label', { class: 'f' }, 'Name'));
  v.append(h('input', { placeholder: 'e.g. Range Rover 1981 Camel Trophy', value: cap.name, oninput: (e) => { cap.name = e.target.value; capTouch(); saveDraftSoon(); updateDup(); } }));

  // --- Product code (optional) ---
  const brand = ref.brands.find(b => b.brand_id === cap.brandId);
  v.append(h('label', { class: 'f' }, 'Product code (optional)'));
  v.append(h('input', { placeholder: brand?.code_example ? `e.g. ${brand.code_example}` : 'Exactly as printed', value: cap.code, autocapitalize: 'characters', oninput: (e) => { cap.code = e.target.value; capTouch(); saveDraftSoon(); codeWarn(); updateDup(); } }));
  const cw = h('div', { class: 'muted' });
  v.append(cw);
  function codeWarn() {
    const c = cap.code.trim();
    cw.textContent = /O/i.test(c) && /\d/.test(c) && brand?.code_example && !/O/i.test(brand.code_example) ? '⚠ Contains the letter O — did you mean the digit 0?' : (brand?.code_pattern_hint ? `Format: ${brand.code_pattern_hint}` : 'Without a code, duplicates can\'t be checked yet.');
    cw.style.color = cw.textContent.startsWith('⚠') ? 'var(--warn)' : 'var(--muted)';
  }
  codeWarn();

  // --- Duplicate check ---
  const dupBox = h('div', {});
  v.append(dupBox);
  async function updateDup() {
    const ns = assignNamespace(brand, null);
    const candidate = { model_id: cap.modelId, brand_id: cap.brandId, code_namespace_id: ns.id, namespace_status: ns.status, product_code: cap.code, display_name: cap.name };
    const r = checkDuplicate(candidate, models, ids, cap.barcode ? [cap.barcode.cmp] : []);
    dupBox.replaceChildren();
    if (r.status === 'duplicate') {
      const m = r.exact[0];
      const inv = await store.list('inventory');
      const n = inv.filter(i => i.model_id === m.model_id && i.ownership_status === 'Owned').length;
      const photos = (await store.list('photos')).filter(p => p.model_id === m.model_id);
      const img = h('img', { alt: '' });
      photoUrl(photos.find(p => p.photo_id === m.primary_photo_id) || photos[0]).then(u => { if (u) img.src = u; });
      dupBox.append(h('div', { class: 'banner have' }, h('div', { class: 'hd' }, icon('checkcircle'), `You already own this (${n} cop${n === 1 ? 'y' : 'ies'}).`),
        h('div', { class: 'dup' }, img, h('div', {}, h('div', {}, m.display_name || m.product_code), h('div', { class: 'muted' }, m.product_code))),
        h('div', { class: 'row', style: 'margin-top:var(--sp-8)' },
          h('button', { type: 'button', onclick: () => saveCopyOf(m) }, 'Add as another copy'),
          h('a', { class: 'btn ghost', href: `#/item/${encodeURIComponent(m.model_id)}` }, 'Open it'))));
    } else if (r.possible.length) {
      // Possible match (audit D1): show it, let B open it or attach this box as a copy by his own tap.
      // Never merged automatically (D10.1 rule 5).
      const [inv, allPhotos] = await Promise.all([store.list('inventory'), store.list('photos')]);
      const box = h('div', { class: 'banner warn' }, h('div', { class: 'hd' }, icon('dot'), `Possible match${r.possible.length > 1 ? 'es' : ''} (not confirmed). Is it the same model?`));
      for (const p of r.possible.slice(0, 3)) {
        const m = p.model;
        const label = m.display_name || m.product_code || '(no name yet)';
        const n = inv.filter(i => i.model_id === m.model_id && i.ownership_status === 'Owned').length;
        const ph = allPhotos.filter(x => x.model_id === m.model_id);
        const img = h('img', { alt: '' });
        photoUrl(ph.find(x => x.photo_id === m.primary_photo_id) || ph[0]).then(u => { if (u) img.src = u; });
        box.append(h('div', { class: 'match' },
          h('div', { class: 'dup' }, img, h('div', {}, h('div', { class: 'nm' }, label), h('div', { class: 'muted' }, `${p.reason} · ${n} cop${n === 1 ? 'y' : 'ies'} owned`))),
          h('div', { class: 'row', style: 'margin-top:var(--sp-8)' },
            h('button', { type: 'button', class: 'small', onclick: () => { if (confirm(`Add this box as another copy of "${label}"?`)) saveCopyOf(m); } }, 'Same model: add as copy'),
            h('a', { class: 'btn ghost small', href: `#/item/${encodeURIComponent(m.model_id)}` }, 'Open'))));
      }
      box.append(h('div', { class: 'muted', style: 'margin-top:var(--sp-8)' }, `Different model? Just carry on and save.${cap.code.trim() ? '' : ' Adding the product code lets the app confirm it.'}`));
      dupBox.append(box);
    } else if (r.status === 'no_match') {
      dupBox.append(h('div', { class: 'banner new' }, icon('xcircle'), 'Not in your garage yet.'));
    } else if (cap.code.trim() || cap.barcode) {
      dupBox.append(h('div', { class: 'muted', style: 'margin-top:var(--sp-8)' }, r.status === 'needs_review' ? 'Brand needs review, so this can\'t be confirmed as a duplicate.' : 'Not checkable yet (needs a brand and product code).'));
    }
    // Fade the banner in only when a different kind appears (none → match, match → not in garage), not on every
    // keystroke that redraws the same kind (motion v1: a warning that fades again on each redraw looks like flicker).
    const first = dupBox.firstElementChild;
    const kind = first?.classList.contains('banner') ? ['have', 'warn', 'new'].find(k => first.classList.contains(k)) || '' : '';
    if (kind && kind !== dupKindShown && motionOn()) first.classList.add('fadein');
    dupKindShown = kind;
  }
  updateDup();

  // --- Save ---
  // Always-visible Save bar (audit C3): no scrolling down to save each box.
  const missing = [!cap.photos.box_front && 'box front photo', !cap.photos.box_rear && 'barcode photo', !cap.brandId && 'brand', !cap.scaleId && 'scale'].filter(Boolean);
  v.append(h('div', { class: 'savebar' },
    h('div', { class: 'need' }, missing.length ? `Still needed: ${missing.join(', ')}` : 'Ready to save'),
    h('button', { class: 'save', disabled: missing.length ? true : undefined, onclick: () => saveCapture() }, 'Save & next box')));
  v.append(h('button', { class: 'wide ghost', style: 'margin-top:var(--sp-8)', onclick: async () => { if (confirm('Discard this car?')) { await clearDraft(); cap = freshCapture({ brandId: cap.brandId, scaleId: cap.scaleId, count: cap.count }); route(); } } }, 'Discard'));

  async function takePhoto(role) {
    if (await takeCapPhoto(role, (t) => { busy.textContent = t; })) route();
  }
}

// Tap a taken photo -> "Retake" (camera opens; the old photo stays until a new one is taken) or "Remove".
// Same on Quick capture and Photo run (B, 24 Nov: retake or discard each photo individually).
let shotSel = null;
async function retakeShot(role, after) {
  const old = cap.photos[role]?.photoId;
  shotSel = null;
  const ok = await takeCapPhoto(role, () => {});
  if (ok && old && cap.photos[role]?.photoId !== old) await dropDraftPhoto(old);
  if (ok && after) await after(); else route();
}
async function removeShot(role) {
  const p = cap.photos[role]; shotSel = null;
  if (!p) { route(); return; }
  await dropDraftPhoto(p.photoId); delete cap.photos[role];
  if (role === 'box_rear' && cap.barcode?.source === 'rear_photo') cap.barcode = null;
  if (role === 'box_art') cap.artSkipped = false;
  cap.runDecision = null; await saveDraft(); toast(`${SHOT_ROLES[role].label} photo removed`); route();
}
function shotActionsRow(after) {
  if (!shotSel || !cap.photos[shotSel]) return null;
  const role = shotSel;
  return h('div', { class: 'shotsel' }, h('b', {}, `${SHOT_ROLES[role].label} photo`),
    h('div', { class: 'row' },
      h('button', { type: 'button', class: 'small', onclick: () => retakeShot(role, after) }, icon('camera'), 'Retake'),
      h('button', { type: 'button', class: 'small quiet', onclick: () => removeShot(role) }, 'Remove'),
      h('button', { type: 'button', class: 'small ghost', onclick: () => { shotSel = null; route(); } }, 'Cancel')));
}
// One photo for the box in progress (shared by Quick capture and Photo run). Returns true when a photo was added.
let flashRole = null, flashAt = 0;
async function takeCapPhoto(role, say = () => {}, { deferDraft = false } = {}) {
  capTouch();
  const [f] = await pickPhoto({ camera: true });
  if (!f) return false;
  capTouch();
  // s1-0.57.0 (B, 28 Nov: "it freezes on the old screen before the photo appears"): the photo shows at once and the
  // next button is ready; the copies, the fingerprint (md5) and the barcode reading run in the background.
  // Saving the car waits for them (capReady), so nothing is skipped.
  const old = cap.photos[role];
  if (old?.url) URL.revokeObjectURL(old.url);
  if (old?.draftStored) await dropDraftPhoto(old.photoId);
  const entry = { photoId: newId('photos'), prep: null, url: URL.createObjectURL(f), capturedAt: new Date().toISOString() };
  const t0 = performance.now(), mine = cap;
  cap.photos[role] = entry;
  flashRole = role; flashAt = Date.now(); // the tile for this photo flashes once when the page redraws
  entry.ready = (async () => {
    try {
      // s1-0.72.1 (B, 29 Nov: "a slight delay after the barcode picture"): the barcode is read while the copies are
      // made, not after them. The barcode close-up usually carries the barcode (audit C2). A scanned or typed barcode is never overwritten.
      const scanning = role === 'box_rear' && (!cap.barcode || cap.barcode.source === 'rear_photo')
        ? scanPhoto(f).catch(e => { console.warn('barcode from rear photo:', e); return null; }) : null;
      entry.prep = await preparePhoto(f);
      const prepMs = performance.now() - t0;
      let found = false;
      if (scanning) {
        const r = await scanning;
        if (r && mine === cap && cap.photos[role] === entry && (!cap.barcode || cap.barcode.source === 'rear_photo')) { const raw = String(r.value).trim(); cap.barcode = { raw, cmp: barcodeCmp(raw), format: r.format, source: 'rear_photo', checkOk: gtinCheckOk(raw) }; found = true; }
      }
      // The photo that completes a Photo run car is saved with the car a moment later, so no draft copy is written
      // and then deleted (deferDraft). If the run stops to ask something, the draft is written then.
      if (mine === cap && cap.photos[role] === entry && !deferDraft) await saveDraft();
      logPhotoTiming(role, prepMs, performance.now() - t0);
      if (found && location.hash.startsWith('#/add')) route(); // Quick capture shows the barcode it read
    } catch (e) {
      if (cap.photos[role] === entry) { delete cap.photos[role]; URL.revokeObjectURL(entry.url); }
      toast(`Could not read that photo: ${e.message}. Please take it again.`, 4500, 'bad'); route();
      throw e;
    }
  })();
  entry.ready.catch(() => {});
  return true;
}
// Every photo of the box in progress is fully prepared (copies, md5, barcode). Throws if one couldn't be read.
async function capReady() {
  const pend = Object.values(cap?.photos || {}).filter(p => p.ready && !p.prep).map(p => p.ready);
  if (pend.length) await Promise.all(pend);
}
// Photo timing (s1-0.57.0): the last few photos, shown in Settings → This phone, so a slow phone can be measured.
function logPhotoTiming(role, prepMs, totalMs) {
  try {
    const list = JSON.parse(localStorage.getItem('smg.photoTiming') || '[]');
    list.unshift({ role, prep: Math.round(prepMs), total: Math.round(totalMs), at: Date.now() });
    localStorage.setItem('smg.photoTiming', JSON.stringify(list.slice(0, 10)));
  } catch {}
}

// =====================================================================
// Photo run (B, 24 Nov: "shoot now, fill in later"). Brand, scale, storage box and sealed are set once
// for the run; each box needs only its photos and saves itself (D17.1 minimum still met: photos,
// brand, scale; name later). A barcode or name that matches something already owned pauses the run.
// Uses the same box-in-progress (cap) as Quick capture, so drafts and timing work the same way.
// =====================================================================
let runLast = null; // last model saved in this run (for "Undo last box")
let runSetOpen = true; // run settings stay open until "Done: start shooting" or the first photo
async function renderRun(v) {
  if (!cap) cap = await loadDraft();
  if (!cap) cap = freshCapture({ scaleId: localStorage.getItem('smg.lastScale') || '', brandId: recentBrands()[0] || '' });
  // Mixed box: the brand (or scale) must be chosen for THIS car after its photos. A value carried over from an
  // earlier setting or restored after Chrome reloaded the page (e.g. while the camera was open) doesn't count.
  // Kept brand (B, 29 Nov): in a mixed box the brand picked for one car stays for the next cars until B changes it.
  // Shown on screen ("Brand kept: … · Change"), never silent.
  if (localStorage.getItem('smg.brandPerCar') === '1' && !cap.brandPicked) {
    const keep = localStorage.getItem('smg.keepBrand') || '';
    if (keep && (await store.list('brands')).some(b => b.brand_id === keep && !b.deleted_at)) { cap.brandId = keep; cap.brandPicked = true; cap.brandKept = true; }
    else cap.brandId = '';
  }
  if (localStorage.getItem('smg.scalePerCar') === '1' && !cap.scalePicked) cap.scaleId = '';
  const ref = await refData();
  const brand = ref.brands.find(b => b.brand_id === cap.brandId);
  const scale = ref.scales.find(x => x.scale_id === cap.scaleId);
  // Mixed boxes (B, 24 Nov): photos first, then pick the brand for each car with its photo in view.
  const perCar = localStorage.getItem('smg.brandPerCar') === '1';
  const setPerCar = (on) => { localStorage.setItem('smg.brandPerCar', on ? '1' : '0'); if (on) cap.brandId = ''; else if (!cap.brandId) cap.brandId = recentBrands()[0] || ''; saveDraftSoon(); route(); };
  const brandReady = perCar || !!brand;
  const scalePer = localStorage.getItem('smg.scalePerCar') === '1';
  const setScalePer = (on) => { localStorage.setItem('smg.scalePerCar', on ? '1' : '0'); if (on) cap.scaleId = ''; else if (!cap.scaleId) cap.scaleId = localStorage.getItem('smg.lastScale') || ''; saveDraftSoon(); route(); };
  const scaleReady = scalePer || !!scale;
  v.append(h('div', { class: 'row' }, h('h2', {}, 'Photo run'), h('a', { href: '#/add', class: 'btn ghost small', style: 'flex:0 0 auto' }, 'One car at a time')));
  { const t = await todaySummary(); if (t.cars) v.append(h('a', { href: '#/dash', class: 'todaystrip' }, h('b', {}, `${plural(t.cars, 'car', 'cars')} added today`), ` · ${plural(t.boxes, 'box', 'boxes')}`, t.toCheck ? ` · ${t.toCheck} to check` : null, h('span', { class: 'muted' }, ' · see what\'s next ›'))); }
  if (cap.box) {
    const bn = (await boxNames()).get(`box ${cap.box}`.toLowerCase())?.box_name;
    v.append(h('div', { class: 'banner fill' }, h('div', {}, h('b', {}, icon('box'), `Filling Box ${cap.box}`), bn ? ` · ${bn}` : ''),
      h('div', { class: 'row', style: 'gap:var(--sp-8);margin-top:var(--sp-8)' },
        h('button', { type: 'button', class: 'small quiet', onclick: () => { runSetOpen = true; route(); setTimeout(() => document.querySelector('input.boxin')?.scrollIntoView({ block: 'center' }), 50); } }, 'Switch box'),
        h('button', { type: 'button', class: 'small', onclick: async () => {
          await runWork.catch(() => {});
          const half = Object.keys(cap.photos || {}).length;
          if (half && !confirm(`A car for Box ${cap.box} is half done (${plural(half, 'photo', 'photos')}). Leave it for now? It stays here and you can finish it later.`)) return;
          garageFilter = 'all'; garageSearch = `Box ${cap.box}`; location.hash = '#/';
        } }, `Done with Box ${cap.box}`))));
  } else v.append(h('p', { class: 'muted' }, 'Photos now, names later. Set these once; each car saves itself after its photos.'));

  // --- run settings ---
  const set = h('div', { class: 'card runset' });
  const recent = recentBrands().map(id => ref.brands.find(b => b.brand_id === id)).filter(Boolean);
  set.append(h('label', { class: 'f' }, 'Brand'));
  set.append(h('div', { class: 'chips', style: 'margin-bottom:var(--sp-8)' },
    h('button', { type: 'button', class: `chip ${perCar ? '' : 'on'}`, 'aria-pressed': perCar ? 'false' : 'true', onclick: () => setPerCar(false) }, 'Same brand for all'),
    h('button', { type: 'button', class: `chip ${perCar ? 'on' : ''}`, 'aria-pressed': perCar ? 'true' : 'false', onclick: () => setPerCar(true) }, 'Pick per car (mixed box)')));
  if (perCar) set.append(h('p', { class: 'muted' }, 'Take the photos, then tap the brand for each car.'));
  if (!perCar && recent.length) set.append(h('div', { class: 'chips', style: 'margin-bottom:var(--sp-8)' }, recent.map(b => h('button', { type: 'button', class: `chip ${cap.brandId === b.brand_id ? 'on' : ''}`, onclick: () => { cap.brandId = b.brand_id; pushRecentBrand(b.brand_id); saveDraftSoon(); route(); } }, b.name))));
  if (!perCar) set.append(h('select', { 'aria-label': 'Brand', onchange: async (e) => { const id = await pickedBrandId(e.target.value, ref.brands, e.target); if (!id && e.target.value) { route(); return; } cap.brandId = id; if (cap.brandId) pushRecentBrand(cap.brandId); saveDraftSoon(); route(); } },
    brandOptions(ref.brands, cap.brandId, '— choose brand —')));
  set.append(h('label', { class: 'f' }, 'Scale'));
  set.append(h('div', { class: 'chips', style: 'margin-bottom:var(--sp-8)' },
    h('button', { type: 'button', class: `chip ${scalePer ? '' : 'on'}`, 'aria-pressed': scalePer ? 'false' : 'true', onclick: () => setScalePer(false) }, 'Same scale for all'),
    h('button', { type: 'button', class: `chip ${scalePer ? 'on' : ''}`, 'aria-pressed': scalePer ? 'true' : 'false', onclick: () => setScalePer(true) }, 'Pick per car (mixed)')));
  if (!scalePer) {
    const common = ['1:64', '1:43', '1:18', '1:12'], pickScaleId = (id) => { cap.scaleId = id; localStorage.setItem('smg.lastScale', id); saveDraftSoon(); route(); };
    set.append(h('div', { class: 'chips' }, ref.scales.filter(x => common.includes(x.label)).map(x => h('button', { type: 'button', class: `chip ${cap.scaleId === x.scale_id ? 'on' : ''}`, onclick: () => pickScaleId(x.scale_id) }, x.label)),
      otherScaleSelect(ref.scales, common, cap.scaleId, pickScaleId)));
  }
  set.append(h('label', { class: 'f' }, 'Storage box'));
  const setBox = (b) => { cap.box = String(b).trim(); localStorage.setItem('smg.lastBox', cap.box); saveDraftSoon(); };
  const boxRow = h('div', { class: 'row' }, h('input', { class: 'boxin', placeholder: 'Box number, e.g. 12', value: cap.box, 'aria-label': 'Storage box number', oninput: (e) => setBox(e.target.value) }));
  if (/^\d+$/.test(cap.box)) boxRow.append(h('button', { type: 'button', class: 'quiet', style: 'flex:0 0 auto', onclick: () => { setBox(Number(cap.box) + 1); toast(`Now filling Box ${cap.box}`); route(); } }, `Next box → ${Number(cap.box) + 1}`));
  set.append(boxRow);
  { const used = await boxesInUse(); const pk = boxPicker(cap.box, used, await boxNames(), async (id) => { setBox(id); await applyBoxBrand(`Box ${id}`); saveDraftSoon(); route(); }); if (pk) set.append(pk); }
  const setSealed = (yes) => { cap.sealed = yes; localStorage.setItem('smg.lastSealed', yes ? 'yes' : 'no'); saveDraftSoon(); route(); };
  set.append(h('div', { class: 'chips', style: 'margin-top:var(--sp-12)' },
    h('button', { type: 'button', class: `chip ${cap.sealed ? 'on' : ''}`, 'aria-pressed': cap.sealed ? 'true' : 'false', onclick: () => setSealed(true) }, 'Sealed box'),
    h('button', { type: 'button', class: `chip ${cap.sealed ? '' : 'on'}`, 'aria-pressed': cap.sealed ? 'false' : 'true', onclick: () => setSealed(false) }, 'Car visible')));
  // Once brand and scale are set, the settings fold into one line so the camera button stays at the top.
  if (brandReady && scaleReady && !runSetOpen) {
    v.append(h('div', { class: 'runsum' },
      h('div', {}, h('b', {}, `${perCar ? 'Mixed brands' : brand.name} · ${scalePer ? 'Mixed scales' : scale.label}`), ` · ${cap.box ? `Box ${cap.box}` : 'no storage box'} · ${cap.sealed ? 'Sealed' : 'Car visible'}`),
      !perCar && recent.length > 1 ? h('div', { class: 'chips scroll', style: 'margin:var(--sp-8) 0' }, recent.map(b => h('button', { type: 'button', class: `chip ${cap.brandId === b.brand_id ? 'on' : ''}`, 'aria-pressed': cap.brandId === b.brand_id ? 'true' : 'false', onclick: () => { cap.brandId = b.brand_id; pushRecentBrand(b.brand_id); saveDraftSoon(); route(); } }, b.name))) : null,
      h('button', { type: 'button', class: 'small ghost', onclick: () => { runSetOpen = true; route(); } }, 'Change')));
  } else {
    v.append(set);
    if (brandReady && scaleReady) v.append(h('button', { class: 'wide', style: 'margin-bottom:var(--sp-8)', onclick: () => { runSetOpen = false; route(); } }, 'Done: start shooting'));
  }
  if (!brandReady || !scaleReady) { v.append(h('div', { class: 'banner info' }, 'Choose a brand and a scale (or "Pick per car") for this run to start.')); return; }

  // --- the box in progress ---
  const steps = ['box_front', 'box_rear', ...(cap.sealed && !cap.artSkipped ? ['box_art'] : [])];
  const next = steps.find(r => !cap.photos[r]);
  const say = h('p', { class: 'muted', id: 'runSay' });
  v.append(h('div', { class: 'runhead' }, h('b', {}, `Car ${cap.count + 1} of this run`), ` · ${brand ? brand.name : 'brand after photos'} · ${scale ? scale.label : 'scale after photos'}${cap.box ? ` · Box ${cap.box}` : ''}`));
  // Extra sides (B, 28 Nov): optional photos of the car just saved, before the next car is started
  // The car just saved, as tiles (s1-0.72.0, B 29 Nov): every photo of it so far; tap one to retake or remove it.
  // Shown until the next car's first photo; then it shrinks to one line.
  const lastPhotos = runLast ? (await store.list('photos')).filter(p => p.model_id === runLast.id && !p.deleted_at)
    .sort((a, b) => (['box_front', 'box_rear'].indexOf(a.shot_role) + 1 || 9) - (['box_front', 'box_rear'].indexOf(b.shot_role) + 1 || 9) || String(a.captured_at || a.created_at || '').localeCompare(String(b.captured_at || b.created_at || ''))) : [];
  if (runLast && lastPhotos.length && Object.keys(cap.photos).length) v.append(h('p', { class: 'muted small lastline' }, `${runLast.label[0].toUpperCase()}${runLast.label.slice(1)} saved ✓ · ${plural(lastPhotos.length, 'photo', 'photos')}${sidePending ? ` · saving ${plural(sidePending, 'more photo', 'more photos')}…` : ''}`));
  if (runLast && lastPhotos.length && !Object.keys(cap.photos).length && !cap.runDecision) {
    // What and where (cv-03 R13): brand · scale · box, and how full the box is. The name comes later (Gemini), so it is shown only if already known.
    let lastWhat = '';
    { const lm = await store.get('models', runLast.id); if (lm) { const bn = ref.brands.find(b => b.brand_id === lm.brand_id)?.name || lm.printed_brand_text || ''; const sc = ref.scales.find(x => x.scale_id === lm.scale_id)?.label || '';
      const inv = (await store.list('inventory')).find(i => i.model_id === runLast.id && !i.deleted_at); const loc = inv?.storage_location || '';
      const nIn = loc ? await boxCarCount(loc.replace(/^Box\s*/i, '')) : 0;
      lastWhat = [lm.display_name, bn, sc, loc ? `${loc} (${plural(nIn, 'car', 'cars')})` : 'no storage box'].filter(Boolean).join(' · '); } }
    const strip = h('div', { class: 'shots lastset' });
    for (const p of lastPhotos) {
      const img = h('img', { alt: '' }); photoUrl(p).then(u => { if (u) img.src = u; });
      const label = EXTRA_LABEL[p.shot_role] || SHOT_ROLES[p.shot_role]?.label || p.shot_role;
      const short = { box_front: 'front', box_rear: 'barcode', box_art: 'box art', label: 'code close-up' }[p.shot_role] || label.toLowerCase();
      const tile = h('button', { type: 'button', class: 'shot done', 'aria-label': `Retake or remove: ${short}`, onclick: () => {
        const menu = h('div', { class: 'shotsel' },
          h('button', { type: 'button', class: 'small', onclick: async () => { try { await retakeSavedPhoto(runLast.id, p, label); } catch (e) { toast(`Not retaken: ${e.message}`, 4000, 'bad'); } route(); } }, 'Retake'),
          h('button', { type: 'button', class: 'small ghost', onclick: async () => { if (!confirm(`Remove the ${label} photo from ${runLast.label}?`)) return; await removeSavedPhoto(runLast.id, p); if (runLast.seqDone) runLast.seqDone = runLast.seqDone.filter(r => r !== p.shot_role); toast(`${label} removed`); route(); } }, 'Remove'),
          h('button', { type: 'button', class: 'small ghost', onclick: () => menu.remove() }, 'Cancel'));
        strip.querySelector('.shotsel')?.remove(); strip.after(menu);
      } }, img, h('span', { class: 'cap' }, `${label} ✓`));
      strip.append(tile);
    }
    v.append(h('div', { class: 'card lastcar' },
      h('div', { class: 'small', style: 'font-weight:700' }, `${runLast.label[0].toUpperCase()}${runLast.label.slice(1)} · saved ✓`),
      lastWhat ? h('div', { class: 'lastwhat' }, lastWhat) : null,
      h('div', { class: 'muted small', style: 'margin:var(--sp-4) 0 var(--sp-8)' }, 'Tap a photo to retake or remove it. Next car starts with its Box front.'), strip,
      sidePending ? h('div', { class: 'muted small sidesaving', style: 'margin-top:var(--sp-8)' }, `Saving ${plural(sidePending, 'photo', 'photos')}…`) : null));
  } else if (runLast && sidePending && !Object.keys(cap.photos).length && !cap.runDecision) {
    v.append(h('p', { class: 'muted small sidesaving' }, `${runLast.label[0].toUpperCase()}${runLast.label.slice(1)}: saving ${plural(sidePending, 'photo', 'photos')}…`));
  }
  if (runLast && !Object.keys(cap.photos).length && !cap.runDecision) v.append(h('div', { class: 'card extras' },
    h('div', { class: 'small', style: 'font-weight:700' }, icon('plus'), `Another side of ${runLast.label}? (optional)`),
    h('div', { class: 'muted small', style: 'margin:var(--sp-4) 0 var(--sp-8)' }, 'Only if it shows something new: a car name, a small code (Code close-up: the code filling about a quarter of the photo; Gemini reads it instead of the whole back), damage. Plain box with just a logo? Take "Car inside": it becomes the main photo. Any photo can supply a missing barcode.'),
    h('div', { class: 'chips' }, EXTRA_SIDES.map(([role, label]) => h('button', { type: 'button', class: 'chip', onclick: async (e) => {
      e.currentTarget.disabled = true; runFocusNext = true;
      try { const r = await addSidePhoto(runLast.id, role); if (r) { runLast.extras = (runLast.extras || 0) + 1;
        if ((runLast.seqFrom === 'teach' || !runSeq().length) && EXTRA_LABEL[role]) { runLast.taken = [...(runLast.taken || []), role]; setRunSeq(runLast.taken); runLast.seqFrom = 'teach'; }
        else if ((runSeq().includes(role))) runLast.seqDone = [...(runLast.seqDone || []), role]; toast(`${label} added to ${runLast.label}${role === 'car_inside' ? ' · now its main photo' : ''}`, 2500); } }
      catch (err) { toast(`Photo not added: ${err.message}`, 4000, 'bad'); }
      route();
    } }, icon('camera'), label))),
    runLast.extras ? h('div', { class: 'muted small', style: 'margin-top:var(--sp-8)' }, `${plural(runLast.extras, 'extra photo', 'extra photos')} added ✓`) : null));
  v.append(h('a', { href: '#/import', class: 'btn ghost small importlink' }, icon('download'), 'Shot them with the camera app? Import from gallery'));
  const runBought = boughtCard(); if (runBought) v.append(runBought);
  const strip = h('div', { class: 'shots' });
  for (const role of ['box_front', 'box_rear', ...(cap.sealed ? ['box_art'] : [])]) {
    const p = cap.photos[role];
    const retake = p && !runSaving ? () => { shotSel = shotSel === role ? null : role; route(); } : undefined;
    strip.append(h(p ? 'button' : 'div', { type: p ? 'button' : undefined, 'data-role': role, class: `shot ${p ? 'done' : ''} ${role === next ? 'nextshot' : ''} ${shotSel === role ? 'sel' : ''}`, onclick: retake, 'aria-label': p ? `${SHOT_ROLES[role].label}: options` : undefined }, p?.url ? h('img', { src: p.url, alt: '' }) : h('span', {}, SHOT_ROLES[role].label), p ? h('span', { class: 'tag' }, `${SHOT_ROLES[role].label} ✓`) : null));
  }
  // Input above output (B, 29 Nov): what to shoot, then the big shoot button, then the photos it fills in.
  if (!cap.photos.box_rear) v.append(h('p', { class: 'muted small', style: 'margin:var(--sp-4) 0 var(--sp-8)' }, 'Front = the side showing the car. Barcode close-up = the barcode filling about a quarter of the photo, wherever it is (back or bottom). No barcode? Photograph the back.'));
  // Kept brand line (mixed box)
  if (perCar && cap.brandKept && cap.brandId && !cap.runDecision) v.append(h('div', { class: 'row keptrow' },
    h('span', { class: 'small', style: 'flex:1' }, icon('lock'), 'Brand kept: ', h('b', {}, brand?.name || ''), h('span', { class: 'muted' }, ' (from the last car)')),
    h('button', { type: 'button', class: 'ghost small', onclick: () => { localStorage.removeItem('smg.keepBrand'); cap.brandId = ''; cap.brandPicked = false; cap.brandKept = false; saveDraftSoon(); route(); } }, 'Change')));
  // Remembered photo order (B, 29 Nov): the extra photos taken after the barcode on one car (e.g. Back, then Top)
  // become the order for the next cars until B changes or stops it. The big button walks through them.
  const seq = runSeq();
  const seqPending = runLast && !Object.keys(cap.photos).length && !cap.runDecision && !runLast.seqSkip && seq.length && runLast.seqFrom !== 'teach'
    ? seq.filter(r => !(runLast.seqDone || []).includes(r)) : [];
  if (seq.length && !cap.runDecision) v.append(h('div', { class: 'row seqrow' },
    h('span', { class: 'small', style: 'flex:1' }, icon('refresh'), 'After the barcode: ', h('b', {}, seq.map(r => EXTRA_LABEL[r] || r).join(' → '))),
    h('button', { type: 'button', class: 'ghost small', onclick: () => { setRunSeq([]); if (runLast) { runLast.taken = []; runLast.seqFrom = 'teach'; } toast('Order cleared. Extra photos you take on a car become the new order; take none and there is no order.', 4500); route(); } }, 'Clear')));
  // Fixed bottom bar (s1-0.80.0, audit 7 Dec P1 #1): the next photo button, Skip and Save sit just above the bottom
  // menu, always in view, so the page never has to scroll to them during a run.
  const bar = h('div', { class: 'savebar runbar' });
  if (seqPending.length) {
    const role = seqPending[0];
    bar.append(h('button', { class: 'wide runshot seqshot', onclick: async (e) => {
      e.currentTarget.disabled = true; runFocusNext = true;
      try { const r = await addSidePhoto(runLast.id, role); if (r) { runLast.seqDone = [...(runLast.seqDone || []), role]; runLast.extras = (runLast.extras || 0) + 1; toast(`${EXTRA_LABEL[role]} added to ${runLast.label}`, 2000); } }
      catch (err) { toast(`Photo not added: ${err.message}`, 4000, 'bad'); }
      route();
    } }, icon('camera'), `${EXTRA_LABEL[role]} of ${runLast.label}`),
      h('button', { type: 'button', class: 'ghost skip', 'aria-label': `Skip ${seqPending.map(r => EXTRA_LABEL[r]).join(' and ')} for this car`, onclick: () => { runLast.seqSkip = true; runFocusNext = true; route(); } }, 'Skip'));
  }
  if (next && !cap.runDecision && !seqPending.length) {
    const lastStep = next === steps[steps.length - 1];
    bar.append(h('button', { class: 'wide runshot', onclick: async () => { runSetOpen = false; runFocusNext = true; if (await takeCapPhoto(next, (t) => { say.textContent = t; }, { deferDraft: lastStep })) await afterRunPhoto(); } }, icon('camera'), SHOT_ROLES[next].label));
    if (next === 'box_art') bar.append(h('button', { class: 'ghost skip', 'aria-label': 'Skip box art', onclick: async () => { cap.artSkipped = true; await afterRunPhoto(); } }, 'Skip'));
  }
  // While a finished car is read and saved (s1-0.72.1), a line stands where the next button will appear.
  if (!next && !cap.runDecision && Object.keys(cap.photos).length && !((perCar && !cap.brandId) || (scalePer && !cap.scaleId))) bar.append(h('div', { class: 'banner info savingcar' },
    Object.values(cap.photos).some(p => !p.prep) ? `Reading the barcode and saving car ${cap.count + 1}…` : `Saving car ${cap.count + 1}…`));
  v.append(strip);
  // Layout (s1-0.72.0, B 29 Nov): the next button sits near the top; the car just done follows, then the photo tiles of
  // the car in progress, then the extra-photo buttons, import and "just bought" below.
  { const lc = v.querySelector('.card.lastcar'); if (lc) strip.before(lc);
    for (const el of [runBought, v.querySelector('a.importlink'), v.querySelector('.card.extras')]) if (el && v.contains(el)) strip.after(el); }
  { const row = shotActionsRow(afterRunPhoto); if (row) v.append(row); }
  const nPhotos = Object.keys(cap.photos).length;
  if (nPhotos && !runSaving) v.append(h('div', { class: 'row shotacts' },
    h('span', { class: 'muted small' }, 'Tap a photo to retake or remove it'),
    h('button', { type: 'button', class: 'small ghost', onclick: async () => {
      if (!confirm(`Discard this car (${plural(nPhotos, 'photo', 'photos')})? Nothing has been saved for it yet.`)) return;
      for (const r of Object.keys(cap.photos)) await dropDraftPhoto(cap.photos[r].photoId);
      cap.photos = {}; cap.barcode = null; cap.artSkipped = false; cap.runDecision = null; cap.brandPicked = false; cap.scalePicked = false;
      if (localStorage.getItem('smg.brandPerCar') === '1') cap.brandId = '';
      if (localStorage.getItem('smg.scalePerCar') === '1') cap.scaleId = '';
      await saveDraft(); toast('Car discarded'); route();
    } }, 'Discard this car')));
  if (cap.restored && !next && nPhotos) v.append(h('div', { class: 'banner info' }, 'This car was kept while the app reloaded. Check the photos, then save it or discard it.'));
  if (cap.barcode) v.append(h('p', { class: 'muted' }, `Barcode ${cap.barcode.raw} (read from the barcode photo)`));
  v.append(say);

  if (!cap.runDecision) runDupFaded = false; // the next question fades in again
  if (cap.runDecision) {
    // A barcode/name match with something already owned: B decides (never merged automatically, D10.1 rule 5).
    const allPhotos = await store.list('photos');
    const inv = await store.list('inventory');
    const box = h('div', { class: 'banner warn' }, h('div', { class: 'hd' }, icon('dot'), 'You may already own this. Same model?'));
    if (!runDupFaded && motionOn()) box.classList.add('fadein'); // fades in once, not on each redraw
    runDupFaded = true;
    for (const pm of cap.runDecision.slice(0, 3)) {
      const m = pm.model; const label = m.display_name || m.product_code || '(no name yet)';
      const ph = allPhotos.filter(x => x.model_id === m.model_id);
      const img = h('img', { alt: '' }); photoUrl(ph.find(x => x.photo_id === m.primary_photo_id) || ph[0]).then(u => { if (u) img.src = u; });
      const n = inv.filter(i => i.model_id === m.model_id && i.ownership_status === 'Owned').length;
      box.append(h('div', { class: 'match' }, h('div', { class: 'dup' }, img, h('div', {}, h('div', { class: 'nm' }, label), h('div', { class: 'muted' }, `${pm.reason} · ${n} cop${n === 1 ? 'y' : 'ies'} owned`))),
        h('button', { type: 'button', class: 'small', style: 'margin-top:var(--sp-8)', onclick: async () => { cap.runDecision = null; runLast = null; await saveCopyOf(m); } }, 'Same model: add as copy')));
    }
    box.append(h('div', { class: 'row', style: 'margin-top:var(--sp-12)' },
      h('button', { type: 'button', class: 'quiet', onclick: async () => { cap.runDecision = null; await saveRunBox(); } }, 'Different model: save new'),
      h('button', { type: 'button', class: 'ghost', onclick: async () => { cap.runDecision = null; for (const r of Object.keys(cap.photos)) await dropDraftPhoto(cap.photos[r].photoId); cap.photos = {}; cap.barcode = null; cap.artSkipped = false; await saveDraft(); route(); } }, 'Retake this car')));
    v.append(box);
  } else if (!next && ((perCar && !cap.brandId) || (scalePer && !cap.scaleId))) {
    // Photos done: ask only what this box doesn't already decide (brand and/or scale); saves when both are known.
    const all = ref.brands;
    const quick = await quickBrands(all), recent = new Set(recentBrands());
    const done = async () => { saveDraftSoon(); if (cap.brandId && cap.scaleId) await afterRunPhoto(); else route(); };
    const pickBrand = async (id) => { if (!id) return; cap.brandId = id; cap.brandPicked = true; localStorage.setItem('smg.keepBrand', id); pushRecentBrand(id); await done(); };
    const pickScale = async (id) => { if (!id) return; cap.scaleId = id; cap.scalePicked = true; localStorage.setItem('smg.lastScale', id); await done(); };
    const card = h('div', { class: 'card brandpick' });
    if (perCar) {
      card.append(h('div', { class: 'hd' }, cap.brandId ? `Brand: ${all.find(b => b.brand_id === cap.brandId)?.name}` : 'Which brand is this car? (photos above)'));
      if (!cap.brandId) card.append(
        h('p', { class: 'muted small', style: 'margin:var(--sp-8) 0 0' }, 'Tap the brand. Nothing is chosen until you tap.'),
        quick.length ? h('div', { class: 'chips', style: 'margin:var(--sp-12) 0' }, quick.map(b => recent.has(b.brand_id)
          ? h('span', { class: 'chipx' }, h('button', { type: 'button', class: 'chip big', onclick: () => pickBrand(b.brand_id) }, b.name),
              h('button', { type: 'button', class: 'x', 'aria-label': `Remove ${b.name} from recent brands`, onclick: () => { forgetRecentBrand(b.brand_id); route(); } }, '×'))
          : h('button', { type: 'button', class: 'chip big', onclick: () => pickBrand(b.brand_id) }, b.name))) : '',
        h('select', { 'aria-label': 'Brand for this car', onchange: async (e) => pickBrand(await pickedBrandId(e.target.value, all, e.target)) }, brandOptions(all, '', quick.length ? '— another brand, or a new one —' : '— choose brand —')));
    }
    if (scalePer) {
      card.append(h('div', { class: 'hd', style: perCar ? 'margin-top:var(--sp-16)' : '' }, cap.scaleId ? `Scale: ${ref.scales.find(x => x.scale_id === cap.scaleId)?.label}` : 'Which scale?'));
      if (!cap.scaleId) card.append(h('div', { class: 'chips', style: 'margin:var(--sp-12) 0' }, ref.scales.filter(x => ['1:64', '1:43', '1:24', '1:18', '1:12'].includes(x.label)).map(x => h('button', { type: 'button', class: 'chip big', onclick: () => pickScale(x.scale_id) }, x.label))),
        h('select', { 'aria-label': 'Scale for this car', onchange: (e) => pickScale(e.target.value) }, h('option', { value: '' }, '— another scale —'), ref.scales.map(x => h('option', { value: x.scale_id }, x.label))));
    }
    v.append(card);
  } else if (next) {
    // (the shoot button sits above the photo tiles, s1-0.64.0)
  } else {
    bar.append(runSaving ? h('button', { class: 'wide', disabled: true, 'aria-busy': 'true' }, 'Saving…') : Object.values(cap.photos).some(p => !p.prep) ? h('button', { class: 'wide', disabled: true, 'aria-busy': 'true' }, 'Reading the photo…') : h('button', { class: 'wide', onclick: () => afterRunPhoto() }, 'Save this car'));
  }
  if (runLast) v.append(h('button', { class: 'wide quiet plusone', style: 'margin-top:var(--sp-12)', onclick: async () => {
    const { n, box } = await addCopy(runLast.id); runLast.copies = n; // same box as the car just saved
    toast(`Another ${runLast.label} added · now ${n} copies${box ? ` in ${box}` : ''} ✓`, 3000); route();
  } }, runLast.copies ? `＋1 more of ${runLast.label} (now ${runLast.copies})` : `Got another of ${runLast.label}? ＋1`));
  if (runLast) v.append(h('button', { class: 'wide ghost', style: 'margin-top:var(--sp-12)', onclick: async () => {
    if (!confirm(`Undo the last car (${runLast.label})? It goes to Removed (Garage → Removed), where you can restore it.`)) return;
    await store.archive('models', runLast.id); toast('Last car undone · it is in Garage → Removed'); runLast = null; route(); autoSyncSoon();
  } }, `Undo last car (${runLast.label})`));
  v.append(h('p', { class: 'muted', style: 'margin-top:var(--sp-16)' }, h('a', { href: '#/name' }, 'Name the cars from this run →')));
  if (bar.childElementCount) v.append(bar); // last on the page, so it stays pinned at the bottom of the screen

  focusRunAction(v);

  async function afterRunPhoto() { runWork = afterRunPhotoInner(); await runWork; }
  async function afterRunPhotoInner() {
    const need = ['box_front', 'box_rear', ...(cap.sealed && !cap.artSkipped ? ['box_art'] : [])];
    if (need.some(r => !cap.photos[r])) { route(); return; }
    if (Object.values(cap.photos).some(p => !p.prep)) { route(); try { await capReady(); } catch { return; } } // shows the photo, then finishes reading it
    if ((perCar && !cap.brandId) || (scalePer && !cap.scaleId)) { saveDraftSoon(); route(); return; } // ask what the box doesn't decide
    const [models, ids] = await Promise.all([store.list('models'), store.list('product_identifiers')]);
    const ns = assignNamespace(ref.brands.find(b => b.brand_id === cap.brandId) || brand, null);
    const r = checkDuplicate({ model_id: cap.modelId, brand_id: cap.brandId, code_namespace_id: ns.id, namespace_status: ns.status, product_code: '', display_name: '' }, models, ids, cap.barcode ? [cap.barcode.cmp] : []);
    if (r.possible.length) { cap.runDecision = r.possible; saveDraftSoon(); route(); return; }
    await saveRunBox();
  }
}
// Extra sides (s1-0.56.0, B 28 Nov): beyond the two required photos, only when a side shows something new.
const EXTRA_SIDES = [['label', 'Code close-up'], ['car_inside', 'Car inside'], ['box_back', 'Back'], ['box_bottom', 'Bottom'], ['box_top', 'Top'], ['box_side', 'End'], ['detail', 'Damage']];
const EXTRA_LABEL = Object.fromEntries(EXTRA_SIDES);
const runSeq = () => { try { const v = JSON.parse(localStorage.getItem('smg.runSeq') || '[]'); return Array.isArray(v) ? v.filter(r => EXTRA_LABEL[r]) : []; } catch { return []; } };
const setRunSeq = (roles) => { if (roles.length) localStorage.setItem('smg.runSeq', JSON.stringify([...new Set(roles)])); else localStorage.removeItem('smg.runSeq'); };
// Retake a photo of a car already saved (s1-0.72.0, B 29 Nov): new photo in the same role, the old one removed
// (hidden; a copy already in Drive stays there), main photo moved over, a missing barcode read from it. Logged.
async function retakeSavedPhoto(modelId, old, label) {
  const [f] = await pickPhoto({ camera: true }); if (!f) return null;
  inBackground(() => saveRetake(modelId, old, f), (r) => toast(`${label} retaken${r?.barcode ? ` · barcode ${r.barcode} read ✓` : r?.dropped.length ? ' · no barcode read from the new photo (the old one was removed)' : ''}`, 3500));
  return { queued: true };
}
async function saveRetake(modelId, given, f) {
  const old = (await currentPhoto(modelId, given)) || given;
  const prep = await preparePhoto(f);
  const photoId = newId('photos');
  const items = await savePhotoRecords(modelId, { [old.shot_role]: { photoId, prep, capturedAt: new Date().toISOString() } });
  items[0].fields.is_primary = old.is_primary || 'no';
  await store.createMany(items);
  await store.archive('photos', old.photo_id);
  if (!old.original_file_id) for (const vv of ['original', 'display', 'thumb']) await blobs.remove(`${old.photo_id}:${vv}`);
  const m = await store.get('models', modelId);
  if (m?.primary_photo_id === old.photo_id) await store.update('models', modelId, { primary_photo_id: photoId });
  await store.logChange('photos', old.photo_id, 'deleted_at', '', `retaken as ${photoId}`, 'photo retaken in Photo run');
  // A barcode read from the photo being replaced goes with it (it may be another box's), then the new photo is read.
  // Typed or camera-scanned barcodes are never touched.
  const fromOld = (await store.list('product_identifiers')).filter(i => i.model_id === modelId && i.identifier_type === 'barcode' && !i.deleted_at
    && (i.evidence_photo_id === old.photo_id || (!i.evidence_photo_id && i.source === 'rear_photo' && old.shot_role === 'box_rear')));
  for (const i of fromOld) { await store.archive('product_identifiers', i.identifier_id); await store.logChange('models', modelId, 'barcode', i.value_raw, '', 'its photo was retaken'); }
  const barcode = await barcodeFromPhoto(modelId, f, photoId, old.shot_role);
  autoSyncSoon();
  return { photoId, barcode, dropped: fromOld.map(i => i.value_raw) };
}
// The tile may be a moment old (a retake finishing in the background): act on the car's current photo of that type.
async function currentPhoto(modelId, old) {
  const ps = (await store.list('photos')).filter(p => p.model_id === modelId && !p.deleted_at);
  return ps.find(p => p.photo_id === old.photo_id) || ps.filter(p => p.shot_role === old.shot_role).sort((a, b) => String(b.captured_at || b.created_at || '').localeCompare(String(a.captured_at || a.created_at || '')))[0] || null;
}
async function removeSavedPhoto(modelId, given) {
  const old = await currentPhoto(modelId, given); if (!old) return;
  await store.archive('photos', old.photo_id);
  if (!old.original_file_id) for (const vv of ['original', 'display', 'thumb']) await blobs.remove(`${old.photo_id}:${vv}`);
  const m = await store.get('models', modelId);
  if (m?.primary_photo_id === old.photo_id) {
    const rest = (await store.list('photos')).filter(p => p.model_id === modelId && !p.deleted_at);
    await store.update('models', modelId, { primary_photo_id: (rest.find(p => p.shot_role === 'box_front') || rest[0])?.photo_id || '' });
  }
  await store.logChange('photos', old.photo_id, 'deleted_at', '', 'removed', 'photo removed in Photo run');
  autoSyncSoon();
}
// Extra photos are saved in the background (s1-0.72.0, B 29 Nov: the button stayed grey while each photo was prepared
// and searched for a barcode). The camera returns and the next button is ready at once; photos are prepared, saved and
// read for a barcode one at a time behind, with "Saving N photos…" shown until done.
let sideChain = Promise.resolve(), sidePending = 0;
function inBackground(task, onDone) {
  sidePending++;
  sideChain = sideChain.then(task).then(r => { try { onDone?.(r); } catch {} }, e => toast(`Photo not saved: ${e.message}`, 4000, 'bad'))
    .finally(() => { sidePending--; if (location.hash.startsWith('#/run')) quietRoute(); });
  return sideChain;
}
// A background save redraws the page only when the screen hasn't been touched for a moment, so a redraw never
// swallows a tap (found by a test on 29 Nov).
let lastTouch = 0;
document.addEventListener('pointerdown', () => { lastTouch = Date.now(); }, true);
function quietRoute(page = '#/run') {
  const wait = 700 - (Date.now() - lastTouch);
  if (wait > 0) { setTimeout(() => quietRoute(page), wait + 50); return; }
  if (location.hash.startsWith(page)) route();
}
async function addSidePhoto(modelId, role) {
  const [f] = await pickPhoto({ camera: true }); if (!f) return null;
  const label = (EXTRA_LABEL[role] || SHOT_ROLES[role]?.label || 'extra').toLowerCase();
  inBackground(() => saveSidePhoto(modelId, role, f), (barcode) => { if (barcode) toast(`Barcode ${barcode} read from the ${label} photo ✓`); });
  return { queued: true };
}
async function saveSidePhoto(modelId, role, f) {
  const prep = await preparePhoto(f);
  const photoId = newId('photos');
  const items = await savePhotoRecords(modelId, { [role]: { photoId, prep, capturedAt: new Date().toISOString() } });
  items[0].fields.is_primary = 'no';
  await store.createMany(items);
  // A plain box (logo only, no picture of the car): the car itself becomes the main photo (B, 28 Nov)
  if (role === 'car_inside') { await store.update('models', modelId, { primary_photo_id: photoId }); await store.logChange('models', modelId, 'primary_photo_id', '', photoId, 'car inside the box made the main photo'); }
  autoSyncSoon();
  return barcodeFromPhoto(modelId, f, photoId, role);
}
// Any photo can supply a missing barcode (never replaces one, never on a box marked "no barcode").
async function barcodeFromPhoto(modelId, file, photoId, role) {
  const m = await store.get('models', modelId);
  if (!m || m.barcode_absent === 'yes') return null;
  if ((await store.list('product_identifiers')).some(i => i.model_id === modelId && i.identifier_type === 'barcode' && i.value_cmp)) return null;
  let r = null; try { r = await scanPhoto(file); } catch (e) { console.warn('barcode from extra photo', e); }
  if (!r) return null;
  const raw = String(r.value).trim(), ok = gtinCheckOk(raw);
  await store.create('product_identifiers', { model_id: modelId, identifier_type: 'barcode', value_raw: raw, value_cmp: barcodeCmp(raw), barcode_format: r.format || '', check_digit_ok: ok === null ? '' : (ok ? 'yes' : 'no'), source: 'extra_photo', evidence_photo_id: photoId });
  await store.logChange('models', modelId, 'barcode', '', raw, `read from the ${(SHOT_ROLES[role]?.label || 'extra').toLowerCase()} photo`);
  return raw;
}
// ＋1 copies (B, 24 Nov): each tap adds a real copy record (own box, state, price, date), never just a number.
// A new copy starts in the given box (or the last copy's box), state copied, price and date unknown; logged.
async function addCopy(modelId, box) {
  const owned = (await store.list('inventory')).filter(i => i.model_id === modelId && i.ownership_status === 'Owned' && !i.deleted_at);
  const like = owned[owned.length - 1] || {};
  const c = await store.create('inventory', { model_id: modelId, ownership_status: 'Owned', storage_location: box ?? like.storage_location ?? '',
    packaging_state: like.packaging_state || '', purchase_date_precision: 'unknown' });
  await store.logChange('inventory', c.inventory_id, 'created', '', 'copy added', '＋1 copy');
  autoSyncSoon();
  return { n: owned.length + 1, box: c.storage_location || '' };
}
// After a photo in the Photo run, the next button is scrolled into view (B, 29 Nov: no scrolling down to find it).
let runFocusNext = false;
function focusRunAction(v) {
  if (!runFocusNext) return; runFocusNext = false;
  // s1-0.80.0: the photo buttons live in the fixed bottom bar, so they never need scrolling to. Only a question that
  // stops the run (brand for this car, "you may already own this") is brought into view, and only if it is off screen.
  requestAnimationFrame(() => { const el = v.querySelector('.brandpick') || v.querySelector('.banner.warn');
    if (!el) return; const r = el.getBoundingClientRect(); if (r.top >= 0 && r.top < window.innerHeight * 0.6) return;
    el.scrollIntoView({ block: 'nearest', behavior: motionOn() ? 'smooth' : 'auto' }); });
}
let runSaving = false; // a car is being saved: no second "Save" tap can start another save of the same car
async function saveRunBox() {
  if (runSaving) return;
  runSaving = true;
  const label = `car ${cap.count + 1}`;
  const id = cap.modelId;
  try { if (await saveCapture()) { if (await store.get('models', id)) runLast = { id, label }; } else saveDraftSoon(); }
  finally { runSaving = false; }
  route();
}

// =====================================================================
// Name them: one nameless box at a time, big photo first (fills in after a Photo run).
// =====================================================================
const nameSkipped = new Set();

// ---------- names from Gemini or Claude (D2; security doc §2.3–2.4) ----------
// Only display copies (no location data) are shared; originals never leave Drive. The pasted answer is
// untrusted text: parsed and validated in ai.js, used only to pre-fill fields; B saves each one himself.
let aiPrep = null; // { batchId, ids, files, prompt } prepared in memory for the share tap
// s1-0.73.1 (B, 29 Nov: "Saving…" stayed for a long time after Save): the next boxes' photos are prepared in the
// background. The page comes back as soon as the names are saved; the share button appears when the photos are ready.
let aiPreparing = null, aiPrepGen = 0;
// A prepared batch that hasn't been shared yet is thrown away when the round should change (s1-0.73.2, B 29 Nov:
// after "Redo with Gemini" the share still held an older batch without that car). The next one is prepared afresh.
function dropPreparedBatch() {
  const had = !!aiPreparing || !!(aiPrep && aiPrep.mode === 'names');
  aiPrepGen++;
  if (aiPrep && aiPrep.mode === 'names') aiPrep = null;
  if (had) nameAutoNext = true; // only a batch that was thrown away is prepared again by itself
}
function prepareInBackground(list, ref) {
  if (aiPreparing) return aiPreparing;
  const gen = aiPrepGen;
  aiPreparing = prepareAiBatch(list, ref)
    .then(r => {
      if (gen !== aiPrepGen) { nameAutoNext = true; return; } // the round changed meanwhile (e.g. Redo): prepare again
      if (r.combined !== aiCombine()) { nameAutoNext = true; return; } // the photo mode was switched meanwhile: prepare again
      aiPrep = r.ids.length ? r : null; if (!r.ids.length) toast('No photos found to send', 3000, 'warn');
    },
      e => toast(`Photos not prepared: ${e.message}`, 4000, 'bad'))
    .finally(() => { aiPreparing = null; quietRoute('#/name'); });
  return aiPreparing;
}
// Suggestions read by an older version of the reader are read again from the raw answer kept in AI_LOG
// (B, 24 Nov: wrong suggestions from out-of-order Gemini replies would otherwise stay on those cars).
const READER_VERSION = 8; // 8: labelled answers keep keywords, colour, edition; a label's value may sit on the next line (B, 8 Dec 18:54) // 7: code copied with its printed suffix (JKY27-4B10 → code + second code), s1-0.69.0 // 6: packs (one row per car, same box) become one entry; series code dropped from "HBL96 / HKF58" (B, 29 Nov) // 5: "Item" = box column; same code on 2 boxes = assortment (B, 24 Nov 23:01) // 4: tables read by their headings (B's real Gemini reply, 24 Nov 22:47) // 3: "1995 Presentation" is not a code; barcode digits dropped (B, 24 Nov 22:38)
async function rereadSuggestions(ref) {
  const sugg = await meta.get('aiSuggest', {});
  const old = Object.entries(sugg).filter(([, sg]) => (sg.pv || 1) < READER_VERSION && sg.logId);
  if (!old.length) return 0;
  const photos = await store.list('photos');
  const modelOfPhoto = new Map(photos.map(p => [p.photo_id, p.model_id]));
  const names = [...ref.brands.map(x => x.name), ...ref.lines.map(x => x.name), ...KNOWN_BRANDS];
  let n = 0;
  for (const logId of new Set(old.map(([, sg]) => sg.logId))) {
    const log = await store.get('ai_log', logId);
    const order = String(log?.input_photo_ids || '').split(',').filter((_, i) => i % 2 === 0).map(id => modelOfPhoto.get(id)); // box k = its front photo
    if (!log?.ai_response_raw || !order.length) continue;
    const r = parseAnswer(log.ai_response_raw, order.length, names);
    for (const it of r.items) {
      const mid = order[it.n - 1];
      if (mid && sugg[mid] && (sugg[mid].pv || 1) < READER_VERSION) { sugg[mid] = { name: it.name, code: it.code, codeSuffix: it.codeSuffix || '', brand: it.brand, colour: it.colour || '', carNote: it.carNote || '', keywords: it.keywords || '', notes: it.notes, logId, pv: READER_VERSION }; n++; }
    }
  }
  for (const [mid, sg] of Object.entries(sugg)) if ((sg.pv || 1) < READER_VERSION) sugg[mid] = { ...sg, pv: READER_VERSION }; // could not re-read: leave as is, once
  await meta.set('aiSuggest', sugg);
  return n;
}
// "How Gemini did" (B, 25 Nov): every Gemini reply kept in AI_LOG is read again with today's reader and compared
// with what B saved, so old reader bugs don't count against Gemini. Cars named without AI are not counted.
const normTxt = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
async function geminiScore(ref) {
  const [logs, models, photos] = await Promise.all([store.list('ai_log'), store.list('models'), store.list('photos')]);
  const modelById = new Map(models.map(m => [m.model_id, m]));
  const modelOfPhoto = new Map(photos.map(p => [p.photo_id, p.model_id]));
  const names = [...ref.brands.map(x => x.name), ...ref.lines.map(x => x.name), ...KNOWN_BRANDS];
  const per = new Map(); // model_id -> outcome (latest reply wins)
  for (const log of logs.sort((a, b) => String(a.processed_at || '').localeCompare(String(b.processed_at || '')))) {
    let confirmed = {}; try { confirmed = JSON.parse(log.confirmed_values || '{}'); } catch {}
    if (!Object.keys(confirmed).length || !log.ai_response_raw || /^(have|keywords)-/.test(String(log.prompt_version || ''))) continue; // only naming rounds are scored
    const order = String(log.input_photo_ids || '').split(',').filter((_, i) => i % 2 === 0).map(id => modelOfPhoto.get(id));
    const parsed = parseAnswer(log.ai_response_raw, order.length || 10, names).items;
    for (const mid of Object.keys(confirmed)) {
      const m = modelById.get(mid); if (!m || !String(m.display_name || '').trim()) continue;
      const it = parsed.find(x => order[x.n - 1] === mid) || {};
      const sName = normTxt(it.name), mName = normTxt(m.display_name);
      const shared = sName && mName ? mName.split(' ').filter(w => sName.split(' ').includes(w)).length / mName.split(' ').length : 0;
      const savedCode = String(m.product_code || '').trim(), sCode = String(it.code || '').trim();
      const codeOk = savedCode ? normTxt(sCode) === normTxt(savedCode) : !sCode;
      const outcome = sName === mName && codeOk ? 'right' : shared >= 0.5 ? 'fix' : 'wrong';
      per.set(mid, { outcome, hasCode: !!savedCode, codeRight: !!savedCode && normTxt(sCode) === normTxt(savedCode), combined: String(log.prompt_version || '').endsWith(COMBINED_SUFFIX) });
    }
  }
  const all = [...per.values()];
  const part = (xs) => ({ n: xs.length, right: xs.filter(x => x.outcome === 'right').length, codes: xs.filter(x => x.hasCode).length, codesRight: xs.filter(x => x.codeRight).length });
  return { sep: part(all.filter(x => !x.combined)), comb: part(all.filter(x => x.combined)), n: all.length, right: all.filter(x => x.outcome === 'right').length, fix: all.filter(x => x.outcome === 'fix').length,
    wrong: all.filter(x => x.outcome === 'wrong').length, codes: all.filter(x => x.hasCode).length, codesRight: all.filter(x => x.codeRight).length };
}
// What Gemini said each car's colour is: latest AI_LOG reply read with today's reader, plus open suggestions.
async function aiColours(ref) {
  const [logs, photos, sugg] = await Promise.all([store.list('ai_log'), store.list('photos'), meta.get('aiSuggest', {})]);
  const modelOfPhoto = new Map(photos.map(p => [p.photo_id, p.model_id]));
  const names = [...ref.brands.map(x => x.name), ...ref.lines.map(x => x.name), ...KNOWN_BRANDS];
  const out = new Map();
  for (const log of logs.sort((a, b) => String(a.processed_at || '').localeCompare(String(b.processed_at || '')))) {
    if (!log.ai_response_raw || /^(have|keywords)-/.test(String(log.prompt_version || ''))) continue; // "Do I have it?" answers aren't car names for the garage
    const order = String(log.input_photo_ids || '').split(',').filter((_, i) => i % 2 === 0).map(id => modelOfPhoto.get(id));
    for (const it of parseAnswer(log.ai_response_raw, order.length || 10, names).items) {
      const mid = order[it.n - 1]; if (!mid) continue;
      const cur = out.get(mid) || {}; const fam = familyFrom(it.colour);
      out.set(mid, { ...cur, ...(fam ? { family: fam, name: it.colour } : {}), ...(it.carNote ? { note: it.carNote } : {}) });
    }
  }
  for (const [mid, sg] of Object.entries(sugg)) {
    const cur = out.get(mid) || {}; const fam = familyFrom(sg.colour);
    out.set(mid, { ...cur, ...(fam ? { family: fam, name: sg.colour } : {}), ...(sg.carNote ? { note: sg.carNote } : {}) });
  }
  return out; // model_id -> { family?, name?, note? } (what Gemini said; nothing saved)
}
async function setColour(modelId, family, name, reason) {
  const m = await store.get('models', modelId); if (!m) return;
  await store.update('models', modelId, { colour_family: family, colour_name: name || '' });
  await store.logChange('models', modelId, 'colour_family', m.colour_family || '', family, reason);
  autoSyncSoon();
}
function swatchRow(current, onPick) {
  return h('div', { class: 'swatches', role: 'radiogroup', 'aria-label': 'Colour' }, COLOUR_FAMILIES.map(([k, label, bg]) =>
    h('button', { type: 'button', class: `sw ${current === k ? 'on' : ''}`, role: 'radio', 'aria-checked': current === k ? 'true' : 'false', 'aria-label': label, title: label,
      style: `background:${bg}`, onclick: () => onPick(k) })));
}
async function geminiScoreCard(ref) {
  let sc; try { sc = await geminiScore(ref); } catch (e) { console.warn('score', e); return null; }
  if (!sc.n) return null;
  const pct = (k) => Math.round(100 * k / sc.n);
  return h('details', { class: 'card more gscore' }, h('summary', {}, `How Gemini did · ${sc.right} of ${sc.n} right as suggested`),
    h('div', { class: 'scorebar', role: 'img', 'aria-label': `${sc.right} right, ${sc.fix} small fixes, ${sc.wrong} rewritten` },
      h('span', { class: 'ok', style: `width:${pct(sc.right)}%` }), h('span', { class: 'fix', style: `width:${pct(sc.fix)}%` }), h('span', { class: 'bad', style: `width:${pct(sc.wrong)}%` })),
    h('div', { class: 'scorelegend' },
      h('div', {}, h('b', {}, icon('checkcircle', 'ok'), `${sc.right}`), ' right as suggested'),
      h('div', {}, h('b', {}, `${sc.fix}`), ' small fixes'),
      h('div', {}, h('b', {}, icon('xcircle', 'bad'), `${sc.wrong}`), ' rewritten')),
    h('p', {}, h('b', {}, `Codes right: ${sc.codesRight} of ${sc.codes}`), h('span', { class: 'muted' }, ' (cars where you saved a code)')),
    sc.comb.n ? h('div', { class: 'scoresplit' }, h('b', {}, 'Separate vs combined photos'),
      h('div', {}, `Separate: ${sc.sep.right} of ${sc.sep.n} right · codes ${sc.sep.codesRight} of ${sc.sep.codes}`),
      h('div', {}, `Combined: ${sc.comb.right} of ${sc.comb.n} right · codes ${sc.comb.codesRight} of ${sc.comb.codes}`)) : null,
    h('p', { class: 'muted small' }, `Counts the ${plural(sc.n, 'car', 'cars')} you named from a Gemini answer, comparing Gemini's reply (read with today's reader) with what you saved.`));
}
const aiState = async () => ({ batch: await meta.get('aiBatch', null), sugg: await meta.get('aiSuggest', {}) });
// The display copy of a photo: on the phone, or fetched from Drive (barcode-side copies are freed after a sync).
async function photoBlobFor(p) {
  let b = await blobs.get(`${p.photo_id}:display`);
  if (!b && p.display_file_id && navigator.onLine && hasToken()) { try { b = await drive.download(p.display_file_id); } catch (e) { console.warn('display download', e.message); } }
  if (!b) b = await blobs.get(`${p.photo_id}:thumb`);
  return b || null;
}
async function photoFileFor(p, name, blob) {
  const b = blob || await photoBlobFor(p);
  if (!b) return null;
  return (await enhancedFile(b, p.photo_id, name)) || new File([b], name, { type: 'image/jpeg' });
}
// Combined photos became the default in s1-0.57.0 (B, 28 Nov: combined 14/14 right, codes 7/7 vs separate 9/17, 14/17)
const aiCombine = () => localStorage.getItem('smg.aiCombine') !== '0';
// The switch; changing it while a batch is prepared prepares it again in the new mode.
function combineChips() {
  const setMode = (on) => { if (aiCombine() === on) return; localStorage.setItem('smg.aiCombine', on ? '1' : '0'); if (aiPrep && aiPrep.mode === 'names') { aiPrep = null; nameAutoNext = true; } route(); };
  return h('div', { class: 'chips', style: 'margin:var(--sp-8) 0' },
    h('button', { type: 'button', class: `chip ${!aiCombine() ? 'on' : ''}`, onclick: () => setMode(false) }, '2 photos per car · 5 cars'),
    h('button', { type: 'button', class: `chip ${aiCombine() ? 'on' : ''}`, onclick: () => setMode(true) }, 'Combine front + back · 10 cars'));
}
const batchSize = () => (aiCombine() ? MAX_BATCH_COMBINED : MAX_BATCH);
// Front on the left, back on the right, same height (up to the display copy's 1600 px), one JPEG. No location data
// (made from the display copies, which have none).
// s1-0.73.1 (B, 29 Nov: "it takes a while to prepare the photos"): each half is enhanced right on the combined
// picture, so every photo is decoded once and the result saved as a JPEG once (it was saved, reopened and saved again).
async function combinePair(frontFile, rearFile, name, enh = [false, false]) {
  const [a, b] = await Promise.all([createImageBitmap(frontFile), createImageBitmap(rearFile)]);
  const H = Math.min(1600, Math.max(a.height, b.height));
  const wa = Math.round(a.width * H / a.height), wb = Math.round(b.width * H / b.height), gap = 16;
  const c = document.createElement('canvas'); c.width = wa + gap + wb; c.height = H;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(a, 0, 0, wa, H); g.drawImage(b, wa + gap, 0, wb, H);
  a.close?.(); b.close?.();
  try { if (enh[0]) enhanceRegion(g, 0, 0, wa, H, lookFor(enh[0])); if (enh[1]) enhanceRegion(g, wa + gap, 0, wb, H, lookFor(enh[1])); } catch (e) { console.warn('enhance for Gemini', e); }
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.9));
  return new File([blob], name, { type: 'image/jpeg' });
}
async function prepareAiBatch(todo, ref, { extras = false } = {}) {
  const combined = aiCombine();
  const pick = todo.slice(0, batchSize());
  const photos = await store.list('photos');
  const redo = await meta.get('aiRedo', {}); // redo cars go without their saved name, for a fresh reading
  const files = [], boxes = [], ids = [], photoIds = [];
  const plan = pick.map(m => {
    const mine = photos.filter(p => p.model_id === m.model_id);
    const front = mine.find(p => p.photo_id === m.primary_photo_id) || mine.find(p => p.shot_role === 'box_front');
    // A Code close-up (s1-0.69.0) is sent instead of the whole back: one big, clear code reads far better
    const codeShot = mine.filter(p => p.shot_role === 'label' && !p.deleted_at).sort((a, b) => String(b.captured_at || b.created_at || '').localeCompare(String(a.captured_at || a.created_at || '')))[0];
    return { m, front, codeShot, rear: codeShot || mine.find(p => p.shot_role === 'box_rear') };
  });
  // s1-0.73.1: the photos of up to 4 boxes are fetched at the same time (barcode-side copies usually come from Drive,
  // which took one download after another); the boxes are then put together in their order.
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(4, plan.length) }, async () => {
    while (next < plan.length) { const x = plan[next++]; [x.fb, x.rb] = await Promise.all([x.front ? photoBlobFor(x.front) : null, x.rear ? photoBlobFor(x.rear) : null]); }
  }));
  for (const { m, front, codeShot, rear, fb, rb } of plan) {
    if (!fb) continue; // a box without a usable photo can't be read
    const k = ids.length + 1;
    if (combined) {
      const ff = new File([fb], `box${k}-front.jpg`, { type: 'image/jpeg' }), rf = rb ? new File([rb], `box${k}-back.jpg`, { type: 'image/jpeg' }) : ff;
      files.push(await combinePair(ff, rf, `box${k}.jpg`, [enhanceFor(front.photo_id) && front.photo_id, enhanceFor((rb ? rear : front).photo_id) && (rb ? rear : front).photo_id]));
    } else {
      const ff = await photoFileFor(front, `box${k}-front.jpg`, fb), rf = rb ? await photoFileFor(rear, `box${k}-back.jpg`, rb) : ff;
      files.push(ff, rf);
    }
    photoIds.push(front.photo_id, (rb ? rear : front).photo_id); ids.push(m.model_id); // pairs kept in AI_LOG either way
    boxes.push({ brand: ref.brands.find(b => b.brand_id === m.brand_id)?.name, scale: ref.scales.find(x => x.scale_id === m.scale_id)?.label, name: redo[m.model_id] ? '' : (m.display_name || ''), codeShot: !!codeShot });
  }
  return { batchId: newId('ai_log'), ids, files, photoIds, combined, mode: extras ? 'extras' : 'names', prompt: buildPrompt(boxes, { extras, combined }) };
}
async function copyText(t) { try { await navigator.clipboard.writeText(t); return true; } catch { return false; } }

// Notes & colours for cars already named (B, 24 Nov): same share → paste flow, nothing saved until B keeps it.
function extrasCard(models, ref, readings) {
  const need = models.filter(m => String(m.display_name || '').trim() && (
    (!m.car_note && m.car_note_source !== 'hidden' && !readings.get(m.model_id)?.note) || (!m.colour_family && !readings.get(m.model_id)?.family)));
  if (!need.length) return null;
  return h('div', { class: 'card extras' }, h('h3', {}, icon('sparkle'), 'Notes & colours'),
    h('p', { class: 'muted' }, `${plural(need.length, 'named car has', 'named cars have')} no note or colour yet. Gemini adds a fun fact, history, pop-culture or casting note, and the car's colour.`),
    h('button', { type: 'button', class: 'quiet wide', onclick: async (e) => {
      e.target.disabled = true; e.target.textContent = 'Preparing photos…';
      aiPrep = await prepareAiBatch(need, ref, { extras: true });
      if (!aiPrep.ids.length) { aiPrep = null; toast('No photos found to send', 3000, 'warn'); }
      route();
    } }, `Get notes & colours for the next ${Math.min(batchSize(), need.length)} cars`));
}
// Save a name (and code) for one car, with everything Gemini suggested that B accepts by saving:
// colour, note, brand for a brand-less car (single clear match only). Used by the one-at-a-time and the list view.
let nameView = 'list', nameAutoNext = false, nameFlipIn = false;
const nameDrafts = new Map(); // typed edits in the list view survive a redraw (e.g. after a discard)
async function nameList(cars, sugg, ref, models, inv, ids) {
  const wrap = h('div', { class: 'namelist' });
  const photos = await store.list('photos');
  const rows = [];
  wrap.append(h('div', { class: 'row', style: 'align-items:center;margin-bottom:var(--sp-8)' },
    h('h3', { style: 'flex:1;margin:0' }, `Check ${plural(cars.length, 'suggestion', 'suggestions')}`),
    h('button', { type: 'button', class: 'ghost small', onclick: () => { nameView = 'one'; route(); } }, 'One at a time')),
    h('p', { class: 'muted' }, 'Compare each name with its box photo (tap a photo to enlarge). Fix anything wrong, untick what you are unsure of, then save.'));
  // Faster naming check (25 Nov): what the app already knows, shown beside Gemini's answer. Learned only from
  // B's own cars: barcodes it scanned, codes already in the garage, and the usual shape of each brand's codes.
  const liveModels = models.filter(x => !x.deleted_at);
  const shapeOf = (c) => String(c || '').trim().toUpperCase().replace(/\s+/g, '').replace(/[A-Z]/g, 'A').replace(/[0-9]/g, '9');
  const brandCodes = new Map(); // brand_id → [{code, shape, model_id}]
  for (const x of liveModels) if (x.brand_id && String(x.product_code || '').trim()) { const arr = brandCodes.get(x.brand_id) || []; arr.push({ code: x.product_code.trim(), shape: shapeOf(x.product_code), model_id: x.model_id, name: x.display_name }); brandCodes.set(x.brand_id, arr); }
  const bcOf = new Map(); const bcOwners = new Map();
  for (const i of ids.filter(i => i.identifier_type === 'barcode' && !i.deleted_at && String(i.value_raw || '').trim())) {
    if (!bcOf.has(i.model_id)) bcOf.set(i.model_id, String(i.value_raw).trim());
    const k = barcodeCmp(i.value_raw); const arr = bcOwners.get(k) || []; arr.push(i.model_id); bcOwners.set(k, arr);
  }
  const nameOf = (id) => liveModels.find(x => x.model_id === id)?.display_name || 'a car with no name yet';
  const sharedBc = sharedBarcodes(models, ids);
  const checksFor = (m, code) => {
    const out = [];
    const bc = bcOf.get(m.model_id);
    if (bc) {
      const others = (bcOwners.get(barcodeCmp(bc)) || []).filter(x => x !== m.model_id && liveModels.some(y => y.model_id === x));
      // Shared barcode (s1-0.65.0): on cars with other codes, or other codes than the one being saved → not a clue
      const myCode = codeCmp(code || m.product_code);
      const clash = others.filter(x => { const oc = codeCmp(liveModels.find(y => y.model_id === x)?.product_code); return !(myCode && oc && oc !== myCode); });
      const sameCode = myCode ? clash.filter(x => codeCmp(liveModels.find(y => y.model_id === x)?.product_code) === myCode) : [];
      if (!others.length) out.push(['ok', `Barcode ${bc} (scanned)`]);
      else if (sameCode.length) out.push(['warn', `Barcode ${bc} and code are also on ${nameOf(sameCode[0])}: same car?`]);
      else if (sharedBc.has(barcodeCmp(bc)) || !clash.length) out.push(['info', `Barcode ${bc} is shared with ${plural(others.length, 'other car', 'other cars')} that ${others.length === 1 ? 'has' : 'have'} a different code: not a duplicate clue`]);
      else out.push(['warn', `Barcode ${bc} is also on ${nameOf(clash[0])}: same car?`]);
    } else if (m.barcode_absent === 'yes') out.push(['info', 'No barcode on this box']);
    else out.push(['info', 'No barcode read']);
    if (m.code_absent === 'yes' && !String(m.product_code || '').trim()) out.push(['info', 'No product code on this box']);
    const c = String(code || '').trim();
    if (c && m.brand_id) {
      const mine = (brandCodes.get(m.brand_id) || []).filter(x => x.model_id !== m.model_id);
      const same = mine.find(x => codeCmp(x.code) === codeCmp(c));
      if (same) out.push(['warn', `Code ${c} is already in your garage: ${same.name || 'a car with no name yet'}`]);
      else if (mine.length >= 2) {
        const sh = shapeOf(c); const like = mine.filter(x => x.shape === sh);
        if (like.length) out.push(['ok', `Code looks like your other ${ref.brands.find(b => b.brand_id === m.brand_id)?.name || ''} codes`]);
        else { const tally = new Map(); mine.forEach(x => tally.set(x.shape, (tally.get(x.shape) || 0) + 1)); const top = [...tally].sort((a, b) => b[1] - a[1])[0][0]; const eg = mine.find(x => x.shape === top).code;
          out.push(['warn', `Unusual for your ${ref.brands.find(b => b.brand_id === m.brand_id)?.name || ''} codes (they look like ${eg}): check the back`]); }
      }
    }
    return out;
  };
  const redoNow = await meta.get('aiRedo', {});
  for (const m of cars) {
    let sg = sugg[m.model_id];
    const brand = ref.brands.find(b => b.brand_id === m.brand_id);
    const ph = photos.filter(p => p.model_id === m.model_id && !p.deleted_at);
    const front = ph.find(p => p.photo_id === m.primary_photo_id) || ph.find(p => p.shot_role === 'box_front') || ph[0];
    const rear = ph.find(p => p.shot_role === 'box_rear');
    const img = h('img', { alt: 'Box front', class: 'nl-ph' });
    if (front) photoUrl(front, 'display').then(u => { if (u) img.src = u; });
    let showing = 'front';
    // Tap a photo: it opens full screen (s1-0.72.2, B 29 Nov: "the image opening is too small, we can't see the car")
    const pics = [front && { photo: front, label: 'Front' }, rear && { photo: rear, label: 'Barcode' }].filter(Boolean);
    img.addEventListener('click', () => openPhotoViewer(pics, showing === 'front' ? 0 : pics.length - 1));
    // the back (where the code is) beside the front, so it can be checked without a tap
    const back = rear ? h('img', { alt: 'Box back', class: 'nl-ph nl-back' }) : null;
    if (back) { photoUrl(rear, 'display').then(u => { if (u) back.src = u; }); back.addEventListener('click', () => openPhotoViewer(pics, pics.length - 1)); }
    const flip = rear ? h('button', { type: 'button', class: 'ghost small nl-flip', onclick: () => { showing = showing === 'front' ? 'rear' : 'front'; flip.textContent = showing === 'front' ? 'See barcode photo' : 'See front'; photoUrl(showing === 'front' ? front : rear, 'display').then(u => { if (u) img.src = u; }); } }, 'See back') : null;
    const dr = nameDrafts.get(m.model_id) || {};
    const isRedo = !!redoNow[m.model_id];
    // A Gemini code already saved on another car (B, 29 Nov: "HBL96", a series code, already on the Morris Mini pack)
    // isn't pre-filled: it may be a series code, or the same car (then +1 / merge). B decides.
    const takenBy = sg.code ? liveModels.find(x => x.model_id !== m.model_id && codeCmp(x.product_code) === codeCmp(sg.code)) : null;
    if (takenBy) sg = { ...sg, code: '', notes: [`Gemini read ${sg.code}, which is already on ${takenBy.display_name || 'another car'}. A series code? Type this box's own code. The same car? Use ＋1 or merge instead.`, ...(sg.notes || [])] };
    const nameIn = h('input', { value: dr.name ?? (isRedo ? (sg.name || m.display_name || '') : (m.display_name || sg.name || '')), 'aria-label': 'Name', autocapitalize: 'words' });
    const codeIn = h('input', { value: dr.code ?? (isRedo ? (sg.code || m.product_code || '') : (m.product_code || sg.code || '')), 'aria-label': 'Product code', autocapitalize: 'characters', placeholder: 'Code (optional)' });
    const tick = h('input', { type: 'checkbox', checked: dr.tick === false ? undefined : true, 'aria-label': 'Save this one' });
    // Keywords (s1-0.76.0): Gemini's search words, editable; a saved list is kept unless this is a redo
    const kwIn = h('input', { class: 'nl-kw', value: dr.kw ?? (isRedo ? (sg.keywords || m.keywords || '') : (m.keywords || sg.keywords || '')), 'aria-label': 'Keywords', placeholder: 'Keywords (optional): nicknames, era, team…' });
    const keep = () => nameDrafts.set(m.model_id, { name: nameIn.value, code: codeIn.value, kw: kwIn.value, tick: tick.checked });
    nameIn.addEventListener('input', keep); codeIn.addEventListener('input', keep); kwIn.addEventListener('input', keep); tick.addEventListener('change', keep);
    const codeNote = isRedo ? (m.product_code && m.product_code !== (sg.code || m.product_code) ? `Saved code: ${m.product_code}` : null)
      : m.product_code && sg.code && sg.code !== m.product_code ? `AI read "${sg.code}"; keeping the saved code.` : null;
    const chk = h('div', { class: 'nl-checks' });
    const drawChecks = () => chk.replaceChildren(...checksFor(m, codeIn.value).map(([k, t]) => h('div', { class: `nl-chip ${k}` }, k === 'ok' ? '✓ ' : k === 'warn' ? '⚠ ' : '', t)));
    drawChecks(); codeIn.addEventListener('input', drawChecks);
    const nameNote = isRedo ? (sg.name && normTxt(sg.name) !== normTxt(m.display_name) ? `Saved name: ${m.display_name}` : null)
      : m.display_name && sg.name && normTxt(sg.name) !== normTxt(m.display_name) ? `Gemini read the name as "${sg.name}"; keeping yours.` : null;
    // Hot Wheels codes (s1-0.69.0): copied with the printed suffix = Gemini really read it; a bare code is not confirmed
    const isHW = /hot\s*wheels/i.test(brand?.name || sg.brand || '');
    const confirmNote = !sg.code ? null : sg.codeSuffix ? `Code copied from the card as ${sg.code}-${sg.codeSuffix} ✓ (${sg.codeSuffix} is saved as the second code)`
      : isHW && !m.product_code ? `⚠ Code not confirmed: Gemini didn't copy the printed suffix (like JKY27-4B10). Check ${sg.code} on the card.` : null;
    const notes = [confirmNote, ...(sg.notes || []), brandNote(sg.brand, brand?.name), codeNote, nameNote].filter(Boolean);
    const fam = familyFrom(sg.colour);
    // Redo rows: replace colour / note only when ticked (ticked when Gemini gave one that differs from the saved one)
    const repColour = isRedo && fam ? h('input', { type: 'checkbox', 'aria-label': 'Use Gemini colour', checked: fam !== m.colour_family ? true : undefined }) : null;
    const repNote = isRedo && sg.carNote ? h('input', { type: 'checkbox', 'aria-label': 'Use Gemini note', checked: sg.carNote !== m.car_note ? true : undefined }) : null;
    const card = h('div', { class: 'nl-row' },
      h('div', { class: 'nl-top' }, h('div', { class: 'nl-left' }, h('div', { class: 'nl-pair' }, img, back), h('span', { class: 'muted small' }, back ? 'Front · Barcode' : 'Front')),
        h('div', { class: 'nl-f' },
          h('div', { class: 'muted small' }, [brand?.name || (sg.brand ? `${sg.brand}?` : 'Brand not set'), ref.scales.find(x => x.scale_id === m.scale_id)?.label, inv.find(i => i.model_id === m.model_id && i.storage_location)?.storage_location].filter(Boolean).join(' · ')),
          nameIn, codeIn, h('label', { class: 'nl-kwlab muted small' }, icon('key'), 'Keywords', kwIn), chk,
          isRedo ? h('div', { class: 'nl-redo' }, h('div', { class: 'nl-chip info' }, icon('sparkle'), 'Redo: you pick what replaces the saved values'), repColour ? h('label', { class: 'nl-tick small' }, repColour, ' Use colour ', h('span', { class: 'cdot', style: `background:${familySwatch(fam)}` }), ` ${sg.colour}`, m.colour_family ? h('span', { class: 'muted' }, ` (saved: ${familyLabel(m.colour_family)})`) : null) : null,
            repNote ? h('label', { class: 'nl-tick small' }, repNote, ` Use note: ${sg.carNote.length > 110 ? sg.carNote.slice(0, 108) + '…' : sg.carNote}`) : null) : null,
          !isRedo && fam ? h('div', { class: 'muted small' }, h('span', { class: 'cdot', style: `background:${familySwatch(fam)}` }), ` ${sg.colour}`) : null,
          !isRedo && sg.carNote && !m.car_note ? h('div', { class: 'muted small nl-carnote' }, `Note: ${sg.carNote.length > 110 ? sg.carNote.slice(0, 108) + '…' : sg.carNote}`) : null,
          ...notes.map(t => h('div', { class: 'muted small nl-note' }, t)))),
      h('div', { class: 'row', style: 'align-items:center;margin-top:var(--sp-8)' }, h('label', { class: 'nl-tick', style: 'flex:1;margin:0' }, tick, ' Save this one'),
        h('button', { type: 'button', class: 'ghost small', onclick: async () => { const rest = { ...(await meta.get('aiSuggest', {})) }; delete rest[m.model_id]; await meta.set('aiSuggest', rest); nameDrafts.delete(m.model_id); toast('Suggestion discarded. This car can go in the next Gemini batch.', 3000); route(); } }, 'Discard suggestion')));
    if (nameFlipIn && motionOn()) { card.classList.add('flipin'); card.style.animationDelay = `${rows.length * 120}ms`; }
    tick.addEventListener('change', () => card.classList.toggle('off', !tick.checked));
    if (!tick.checked) card.classList.add('off');
    rows.push({ m, sg, nameIn, codeIn, kwIn, tick, isRedo, repColour, repNote });
    wrap.append(card);
  }
  const btn = h('button', { class: 'save', id: 'nameSaveAll', onclick: async () => {
    const go = rows.filter(r => r.tick.checked);
    if (go.some(r => !r.nameIn.value.trim())) { toast('A ticked car has no name: type one or untick it', 3500, 'warn'); return; }
    if (!go.length) { toast('Nothing ticked', 2000, 'warn'); return; }
    btn.disabled = true; btn.textContent = 'Saving…';
    for (const r of go) { const kept = r.m.display_name && r.nameIn.value.trim() === r.m.display_name; await applyName(r.m, r.nameIn.value.trim(), r.codeIn.value.trim(), kept ? { ...r.sg, name: r.m.display_name } : r.sg, ref, models, ids, { ...(r.isRedo ? { redo: true, colour: !!r.repColour?.checked, note: !!r.repNote?.checked } : {}), keywords: r.kwIn.value }); nameDrafts.delete(r.m.model_id); }
    nameAutoNext = true;
    toast(`Named ${plural(go.length, 'car', 'cars')} ✓${go.length < rows.length ? ` · ${rows.length - go.length} left for later` : ''}`, 3000);
    route(); autoSyncSoon();
  } }, `Save ${rows.length}`);
  function sync() { const n = rows.filter(r => r.tick.checked).length; btn.textContent = n ? `Save ${n}` : 'Nothing ticked'; btn.classList.toggle('quiet', !n); }
  rows.forEach(r => r.tick.addEventListener('change', sync));
  sync();
  nameFlipIn = false;
  wrap.append(h('div', { class: 'savebar' }, h('div', { class: 'need' }, 'Unticked ones stay here for later'), btn));
  return wrap;
}

// Keywords for cars already named (B, 30 Nov: "retroactively add keywords too via Gemini"): a text-only round, no
// photos. Copy the list of names → paste in Gemini → paste the reply here → check the keywords → Save. Separate from
// the photo round, so that round stays as it is.
async function keywordCard(live, ref, onlyIfStarted = false) {
  const [kwBatch, kwSugg, kwAsked] = await Promise.all([meta.get('kwBatch', null), meta.get('kwSuggest', {}), meta.get('kwAsked', {})]);
  const named = live.filter(m => String(m.display_name || '').trim());
  const waiting = named.filter(m => kwSugg[m.model_id]);
  const need = named.filter(m => !String(m.keywords || '').trim() && !kwAsked[m.model_id] && !kwSugg[m.model_id]).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  const card = h('div', { class: 'card kwcard' }, h('h3', {}, icon('key'), 'Keywords from Gemini'));
  if (waiting.length) {
    const rows = waiting.map(m => {
      const kwIn = h('input', { class: 'nl-kw', value: kwSugg[m.model_id].kw, 'aria-label': `Keywords for ${m.display_name}` });
      const tick = h('input', { type: 'checkbox', checked: true, 'aria-label': 'Save this one' });
      return { m, kwIn, tick, el: h('div', { class: 'kwrow' }, h('label', { class: 'nl-tick' }, tick, ' ', h('b', {}, m.display_name)), kwIn) };
    });
    const save = h('button', { class: 'save kwsave', onclick: async () => {
      save.disabled = true; let n = 0;
      const rest = { ...(await meta.get('kwSuggest', {})) };
      for (const r of rows.filter(r => r.tick.checked)) {
        const kw = normaliseKeywords(r.kwIn.value), was = r.m.keywords || '';
        if (kw && kw !== was) { await store.update('models', r.m.model_id, { keywords: kw }); await store.logChange('models', r.m.model_id, 'keywords', was, kw, 'keywords from Gemini, checked by B'); n++; }
        const log = await store.get('ai_log', rest[r.m.model_id]?.logId);
        if (log) { let c = {}; try { c = JSON.parse(log.confirmed_values || '{}'); } catch { c = {}; } c[r.m.model_id] = { keywords: kw, edited: kw !== rest[r.m.model_id].kw }; await store.update('ai_log', log.ai_log_id, { confirmed_values: JSON.stringify(c) }); }
        delete rest[r.m.model_id];
      }
      await meta.set('kwSuggest', rest);
      toast(`Keywords saved for ${plural(n, 'car', 'cars')} ✓`, 2500); autoSyncSoon(); route();
    } }, `Save keywords`);
    card.append(h('p', { class: 'muted small' }, 'Check them, edit or untick any, then Save. Nothing is saved until you do.'), ...rows.map(r => r.el),
      h('div', { class: 'row', style: 'margin-top:var(--sp-8)' }, save,
        h('button', { type: 'button', class: 'ghost small', onclick: async () => { const rest = { ...(await meta.get('kwSuggest', {})) }; for (const m of waiting) delete rest[m.model_id]; await meta.set('kwSuggest', rest); route(); } }, 'Discard all')));
    return card;
  }
  if (kwBatch) {
    const ta = h('textarea', { placeholder: 'Paste Gemini\'s whole reply here', 'aria-label': 'Keywords answer' });
    const use = async () => {
      const got = parseKeywordAnswer(ta.value, kwBatch.ids.length);
      if (!got.size) { toast('No keyword lines found. They look like: | 1 | VW, Beetle, Bug |', 4500, 'warn'); return; }
      const next = { ...(await meta.get('kwSuggest', {})) }, asked = { ...(await meta.get('kwAsked', {})) };
      kwBatch.ids.forEach((id, i) => { asked[id] = store.nowIso(); if (got.has(i + 1)) next[id] = { kw: got.get(i + 1), logId: kwBatch.logId }; });
      await meta.set('kwSuggest', next); await meta.set('kwAsked', asked); await meta.set('kwBatch', null);
      await store.update('ai_log', kwBatch.logId, { ai_response_raw: ta.value.slice(0, 5000), suggested_values: JSON.stringify([...got].map(([n, kw]) => ({ model_id: kwBatch.ids[n - 1], keywords: kw }))), processed_at: store.nowIso() });
      toast(`Keywords for ${plural(got.size, 'car', 'cars')}: check them below`, 3000); route(); autoSyncSoon();
    };
    card.append(h('p', { class: 'muted' }, `Paste Gemini's reply for ${plural(kwBatch.ids.length, 'car', 'cars')} here.`), ta,
      h('div', { class: 'row', style: 'margin-top:var(--sp-8)' },
        h('button', { type: 'button', onclick: async () => { try { ta.value = await navigator.clipboard.readText(); } catch { toast('Long-press the box above and choose Paste', 3500, 'warn'); return; } if (ta.value.trim()) use(); else toast('Nothing copied yet. In Gemini, tap Copy under the reply.', 3500, 'warn'); } }, icon('clipboard'), 'Paste & use'),
        h('button', { type: 'button', class: 'quiet kwuse', onclick: use }, 'Use this answer')),
      h('div', { class: 'row', style: 'margin-top:var(--sp-8)' },
        h('button', { type: 'button', class: 'ghost small', onclick: async () => { { const ok = await copyText(kwBatch.prompt); toast(ok ? 'Copied ✓ Paste it in Gemini' : 'Could not copy', 2500, ok ? 'ok' : 'bad'); } } }, 'Copy the list again'),
        h('button', { type: 'button', class: 'ghost small', onclick: async () => { await meta.set('kwBatch', null); route(); } }, 'Cancel')));
    return card;
  }
  if (!need.length || onlyIfStarted) return null;
  const go = need.slice(0, KEYWORDS_BATCH);
  card.append(h('p', { class: 'muted small' }, `${plural(need.length, 'named car has', 'named cars have')} no keywords yet. One copy-paste, no photos: Gemini adds search words like nicknames, era, team or film, so "Do I have it?" and the Garage search find them.`),
    h('button', { type: 'button', class: 'wide kwgo', onclick: async () => {
      const prompt = buildKeywordPrompt(go.map(m => ({ brand: ref.brands.find(b => b.brand_id === m.brand_id)?.name || m.printed_brand_text || '', name: m.display_name, code: m.product_code || '' })));
      const copied = await copyText(prompt);
      const log = await store.create('ai_log', { ai_tool: 'gemini_or_claude_app (copy-paste)', prompt_version: KEYWORDS_PROMPT_VERSION, input_photo_ids: '', processed_at: store.nowIso() });
      await meta.set('kwBatch', { logId: log.ai_log_id, ids: go.map(m => m.model_id), prompt });
      toast(copied ? 'List copied ✓ Paste it in Gemini, then copy its reply back here' : 'Could not copy: tap "Copy the list again"', 4500, copied ? 'ok' : 'bad'); route();
    } }, `Copy the list for ${plural(go.length, 'car', 'cars')}`));
  return card;
}

async function applyName(m, name, code, sg, ref, models, ids, redo = {}) {
  const brand = ref.brands.find(b => b.brand_id === m.brand_id);
  const ns = assignNamespace(brand, null);
  const patch = { display_name: name, product_code: code, product_code_cmp: codeCmp(code), code_namespace_type: ns.type, code_namespace_id: ns.id, namespace_status: ns.status };
  patch.duplicate_check_status = duplicateCheckStatus(patch);
  if (code !== (m.product_code || '')) await store.logChange('models', m.model_id, 'product_code', m.product_code, code, 'named in app');
  if (code) {
    const r = checkDuplicate({ ...m, ...patch }, models, ids, []);
    if (r.status === 'duplicate') toast(`Same code as "${r.exact[0].display_name || r.exact[0].product_code}". Check both in the Garage.`, 5000, 'warn');
  }
  const fam = familyFrom(sg?.colour);
  if (sg?.codeSuffix && code && codeCmp(code) === codeCmp(sg.code) && !ids.some(i => i.model_id === m.model_id && i.identifier_type === 'second_code' && !i.deleted_at)) {
    await store.create('product_identifiers', { model_id: m.model_id, identifier_type: 'second_code', value_raw: sg.codeSuffix, value_cmp: codeCmp(sg.codeSuffix), source: 'gemini (checked by B)' });
    await store.logChange('models', m.model_id, 'second_code', '', sg.codeSuffix, 'printed with the code (from Gemini, saved by B)');
  }
  if (redo.redo) { // B picked on the check page; every replaced value is logged
    if (name !== (m.display_name || '')) await store.logChange('models', m.model_id, 'display_name', m.display_name, name, 'redo with Gemini');
    if (redo.colour && fam && fam !== m.colour_family) { await store.logChange('models', m.model_id, 'colour_family', m.colour_family, fam, 'redo with Gemini'); patch.colour_family = fam; patch.colour_name = sg.colour; }
    if (redo.note && sg?.carNote && sg.carNote !== m.car_note) { await store.logChange('models', m.model_id, 'car_note', m.car_note, sg.carNote, 'redo with Gemini'); patch.car_note = sg.carNote; patch.car_note_source = 'gemini'; }
    const rd = { ...(await meta.get('aiRedo', {})) }; delete rd[m.model_id]; await meta.set('aiRedo', rd);
  } else {
    if (fam && !m.colour_family) { patch.colour_family = fam; patch.colour_name = sg.colour; }
    if (sg?.carNote && !m.car_note && m.car_note_source !== 'hidden') { patch.car_note = sg.carNote; patch.car_note_source = 'gemini'; }
  }
  if (redo.keywords !== undefined) { // what B left in the Keywords box (Gemini's words, his edits, or his saved list)
    const kw = normaliseKeywords(redo.keywords);
    if (kw !== (m.keywords || '')) { await store.logChange('models', m.model_id, 'keywords', m.keywords || '', kw, sg?.keywords ? 'keywords from Gemini, checked by B' : 'keywords edited in app'); patch.keywords = kw; }
  }
  // Imported with "brands later": take the brand Gemini read, only when exactly one of B's brands is in it
  if (!m.brand_id && sg?.brand) {
    const hits = ref.brands.filter(b => normName(b.name).length >= 2 && normName(sg.brand).includes(normName(b.name)));
    if (hits.length === 1) { const nb = hits[0]; const ns2 = assignNamespace(nb, null); Object.assign(patch, { brand_id: nb.brand_id, printed_brand_text: m.printed_brand_text || nb.name, code_namespace_type: ns2.type, code_namespace_id: ns2.id, namespace_status: ns2.status }); patch.duplicate_check_status = duplicateCheckStatus({ ...m, ...patch }); }
  }
  if (sg) {
    // Record what B confirmed against what the AI suggested (AI_LOG, security doc §2.4).
    patch.identification_status = 'confirmed';
    const log = await store.get('ai_log', sg.logId);
    if (log) { let c = {}; try { c = JSON.parse(log.confirmed_values || '{}'); } catch { c = {}; } c[m.model_id] = { name, code, edited: name !== sg.name || code !== sg.code }; await store.update('ai_log', sg.logId, { confirmed_values: JSON.stringify(c) }); }
    const rest = { ...(await meta.get('aiSuggest', {})) }; delete rest[m.model_id]; await meta.set('aiSuggest', rest);
    const asked = { ...(await meta.get('aiAsked', {})) }; asked[m.model_id] = store.nowIso(); await meta.set('aiAsked', asked);
  }
  await store.update('models', m.model_id, patch);
}

async function renderName(v) {
  const ref = await refData();
  try { const n = await rereadSuggestions(ref); if (n) toast(`${plural(n, 'AI suggestion', 'AI suggestions')} read again with the improved reader`, 3500); } catch (e) { console.warn('re-read', e); }
  const [models, inv, ids] = await Promise.all([store.list('models'), store.list('inventory'), store.list('product_identifiers')]);
  // One Gemini round does everything (B, 25 Nov: "a single step… take care of all these aspects"): any car missing a
  // name, code, colour or note goes in the same round; nameless boxes first. A named car already asked about isn't
  // sent again (a box may truly have no code), unless B sends it from its car page.
  const { batch, sugg } = await aiState();
  const readings = await aiColours(ref);
  const asked = await meta.get('aiAsked', {});
  const live = models.filter(m => !m.deleted_at);
  const nameless = live.filter(m => !String(m.display_name || '').trim()).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  const incomplete = live.filter(m => String(m.display_name || '').trim() && !asked[m.model_id] && (
    (!String(m.product_code || '').trim() && m.code_absent !== 'yes') || (!m.colour_family && !readings.get(m.model_id)?.family) || (!m.car_note && m.car_note_source !== 'hidden' && !readings.get(m.model_id)?.note)))
    .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  const redoMap = await meta.get('aiRedo', {});
  const redoCars = live.filter(m => redoMap[m.model_id] && String(m.display_name || '').trim()).sort((a, b) => String(redoMap[a.model_id]).localeCompare(String(redoMap[b.model_id])));
  // Cars sent back with "Redo with Gemini" go first: B asked for them just now (s1-0.73.2)
  const todo = [...redoCars, ...nameless, ...incomplete.filter(m => !redoMap[m.model_id])];
  v.append(h('div', { class: 'row' }, h('h2', {}, 'Name them'), h('div', { class: 'muted', style: 'text-align:right' }, [nameless.length ? `${plural(nameless.length, 'car needs', 'cars need')} a name` : '', incomplete.length ? `${plural(incomplete.length, 'named car misses', 'named cars miss')} a code, colour or note` : ''].filter(Boolean).join(' · '))));
  const scoreCard = await geminiScoreCard(ref);
  // Cars Gemini already tried that still have no product code (B, 28 Nov): ask again, or type it from the box
  const noCodeAsked = live.filter(m => asked[m.model_id] && !String(m.product_code || '').trim() && m.code_absent !== 'yes');
  const askAgainCard = noCodeAsked.length ? h('div', { class: 'card askagain' },
    h('div', { style: 'font-weight:700' }, `${plural(noCodeAsked.length, 'car', 'cars')} still without a product code`),
    h('p', { class: 'muted small', style: 'margin:var(--sp-4) 0 var(--sp-8)' }, 'Gemini had a go but found none. Ask again (combined photos read codes better), or type it from the box: it is printed near the barcode. Some boxes have no code at all.'),
    h('div', { class: 'row' },
      h('button', { type: 'button', class: 'small', onclick: async () => {
        const a = { ...(await meta.get('aiAsked', {})) }; for (const m of noCodeAsked) delete a[m.model_id]; await meta.set('aiAsked', a);
        toast(`${plural(noCodeAsked.length, 'car goes', 'cars go')} back to Gemini`, 2500); route();
      } }, icon('sparkle'), `Ask Gemini again (${noCodeAsked.length})`),
      h('button', { type: 'button', class: 'small quiet', onclick: () => { garageFilter = 'nocode'; garageSearch = ''; location.hash = '#/'; } }, 'Type them in'))) : null;
  if (!todo.length && !batch && !aiPrep && !live.some(m => sugg[m.model_id])) { nameSkipped.clear(); v.append(h('div', { class: 'banner ok' }, 'Every car has its name, code, colour and note (or Gemini has had a go) ✓'), ...(askAgainCard ? [askAgainCard] : []), (await keywordCard(live, ref)) || '', scoreCard || '', h('p', {}, h('a', { href: '#/' }, '← Garage'))); return; }

  // --- AI panel: prepare → share → paste answer ---
  const aiCard = h('div', { class: 'card aicard' }, h('h3', {}, icon('sparkle'), 'Names, codes, colours and notes from Gemini'));
  const nSugg = todo.filter(x => sugg[x.model_id]).length;
  if (batch) {
    const ta = h('textarea', { placeholder: 'Paste the whole answer here', 'aria-label': 'AI answer' });
    // Gemini's app keeps the photos but drops the text shared with them (B, 24–25 Nov): without the instructions
    // it makes up its own table, with no Colour or Note. So the reminder is big and the instructions one tap away.
    aiCard.append(h('div', { class: 'banner warn pastehint' },
        h('div', { class: 'hd' }, 'In Gemini: paste the instructions with the photos'),
        h('div', {}, 'Gemini\'s app often drops them. Long-press the message box in Gemini → Paste → send.'),
        batch.prompt ? h('button', { type: 'button', class: 'small', style: 'margin-top:var(--sp-8)', onclick: async () => { { const ok = await copyText(batch.prompt); toast(ok ? 'Instructions copied ✓ Paste them in Gemini' : 'Could not copy', 2500, ok ? 'ok' : 'bad'); } } }, 'Copy the instructions again') : null),
      h('p', { class: 'muted' }, `Then copy Gemini's whole reply for ${plural(batch.ids.length, 'car', 'cars')} and paste it here.`), ta,
      h('div', { class: 'row', style: 'margin-top:var(--sp-8)' },
        h('button', { type: 'button', onclick: async () => { try { ta.value = await navigator.clipboard.readText(); } catch { toast('Long-press the box above and choose Paste', 3500, 'warn'); return; } if (ta.value.trim()) aiCard.querySelector('.useanswer').click(); else toast('Nothing copied yet. In Gemini, tap Copy under the reply.', 3500, 'warn'); } }, icon('clipboard'), 'Paste & use'),
        h('button', { type: 'button', class: 'quiet useanswer', onclick: async () => {
          const r = parseAnswer(ta.value, batch.ids.length, [...ref.brands.map(x => x.name), ...ref.lines.map(x => x.name), ...KNOWN_BRANDS]);
          if (!r.items.length) { toast('No answer lines found. It should look like: Box 1 | name | code | brand', 4500, 'warn'); return; }
          if (batch.mode === 'extras') { // named cars: keep the reply; notes and colours are read from it on each car page
            await store.update('ai_log', batch.logId, { ai_response_raw: ta.value.slice(0, 5000), suggested_values: JSON.stringify(r.items.map(it => ({ model_id: batch.ids[it.n - 1], colour: it.colour, note: it.carNote }))) });
            await meta.set('aiBatch', null);
            toast(`Notes and colours read for ${plural(r.items.length, 'car', 'cars')}: open a car to see its note; Garage → By colour → Use all`, 5000); route(); autoSyncSoon(); return;
          }
          const next = { ...(await meta.get('aiSuggest', {})) };
          for (const it of r.items) next[batch.ids[it.n - 1]] = { name: it.name, code: it.code, codeSuffix: it.codeSuffix || '', brand: it.brand, colour: it.colour || '', carNote: it.carNote || '', keywords: it.keywords || '', notes: it.notes, logId: batch.logId, pv: READER_VERSION };
          await meta.set('aiSuggest', next);
          await store.update('ai_log', batch.logId, { ai_response_raw: ta.value.slice(0, 5000), suggested_values: JSON.stringify(r.items.map(it => ({ model_id: batch.ids[it.n - 1], name: it.name, code: it.code, brand: it.brand }))), processed_at: store.nowIso() });
          await meta.set('aiBatch', null);
          nameFlipIn = true;
          toast(`Suggestions for ${r.items.length} of ${plural(batch.ids.length, 'car', 'cars')}: check each one`, 3500); route(); autoSyncSoon();
        } }, 'Use this answer')),
      h('button', { type: 'button', class: 'ghost small', style: 'margin-top:var(--sp-8)', onclick: async () => { await meta.set('aiBatch', null); route(); } }, 'Cancel'));
  } else if (aiPrep) {
    const canFiles = !!(navigator.canShare && navigator.canShare({ files: aiPrep.files }));
    aiCard.append(aiPrep.mode === 'names' ? combineChips() : '', h('p', { class: 'muted' }, `${plural(aiPrep.ids.length, 'car', 'cars')}, ${aiPrep.files.length} photos ready (copies without location data).`),
      h('button', { type: 'button', class: 'wide', onclick: async () => {
        const copied = await copyText(aiPrep.prompt);
        try {
          if (canFiles) await navigator.share({ files: aiPrep.files, text: aiPrep.prompt, title: 'Box names' });
          else throw new Error('no-file-share');
        } catch (e) {
          if (e.name === 'AbortError') { toast('Share cancelled', 1800, 'warn'); return; }
          toast(copied ? 'This phone can\'t share photos from here. Instructions copied; download the photos below.' : 'Sharing isn\'t available here.', 5000, 'warn');
          aiCard.append(h('div', { class: 'row', style: 'margin-top:var(--sp-8);flex-wrap:wrap' }, aiPrep.files.map(f => h('a', { class: 'btn quiet small', href: URL.createObjectURL(f), download: f.name }, f.name))));
          return;
        }
        const log = await store.create('ai_log', { ai_log_id: aiPrep.batchId, capture_session_id: aiPrep.batchId, ai_tool: 'gemini_or_claude_app (copy-paste)', prompt_version: PROMPT_VERSION + (aiPrep.combined ? COMBINED_SUFFIX : ''), input_photo_ids: aiPrep.photoIds.join(','), processed_at: store.nowIso() });
        await meta.set('aiBatch', { logId: log.ai_log_id, ids: aiPrep.ids, mode: aiPrep.mode, prompt: aiPrep.prompt });
        aiPrep = null; pasteJump = true; toast(copied ? 'Shared ✓ If the instructions are missing, paste them (already copied).' : 'Shared', 4000); route();
      } }, canFiles ? 'Share to Gemini or Claude' : 'Copy instructions and get the photos'),
      h('button', { type: 'button', class: 'ghost small', style: 'margin-top:var(--sp-8)', onclick: async () => { { const ok = await copyText(aiPrep.prompt); toast(ok ? 'Instructions copied' : 'Could not copy', 2000, ok ? 'ok' : 'bad'); } } }, 'Copy the instructions only'),
      h('button', { type: 'button', class: 'ghost small', style: 'margin-top:var(--sp-8)', onclick: () => { aiPrep = null; route(); } }, 'Cancel'));
  } else {
    const left = todo.filter(x => !sugg[x.model_id]);
    if (nameAutoNext && left.length) prepareInBackground(left, ref); // straight after "Save all": the next photos are got ready without a tap
    nameAutoNext = false;
    const nNext = Math.min(batchSize(), left.length) || 0;
    aiCard.append(h('p', { class: 'muted' }, nSugg ? `${plural(nSugg, 'car has', 'cars have')} an AI suggestion waiting below.` : 'One round: share the photos, paste Gemini\'s answer, check, save. Each car gets its name, code, colour and note together; nothing is saved until you check it.'),
      combineChips(),
      aiPreparing ? h('button', { type: 'button', class: 'wide aiprepping', disabled: true, 'aria-busy': 'true' }, `Getting the next ${plural(nNext, 'car', 'cars')} ready…`)
        : h('button', { type: 'button', class: nSugg ? 'quiet wide' : 'wide', onclick: () => { prepareInBackground(left, ref); route(); } }, `Do the next ${plural(nNext, 'car', 'cars')} with Gemini`));
  }
  if (batch?.mode === 'extras' || aiPrep?.mode === 'extras') aiCard.querySelector('h3').textContent = 'Notes & colours from Gemini';
  v.append(aiCard);
  if (batch && pasteJump) { pasteJump = false; setTimeout(showPasteBox, 120); }
  // The keyword round stays out of the way while photo-round suggestions wait to be checked
  if (!batch && !aiPrep) { const kc = await keywordCard(live, ref, live.some(x => sugg[x.model_id])); if (kc) v.append(kc); }
  if (!todo.length) { if (scoreCard) v.append(scoreCard); return; }

  // Check all suggestions on one page (faster rounds, 25 Nov): one look per car, one Save for the batch.
  const withSugg = live.filter(x => sugg[x.model_id]).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  if (withSugg.length >= 1 && (nameView === 'list' || withSugg.some(x => String(x.display_name || '').trim()))) {
    v.append(await nameList(withSugg, sugg, ref, models, inv, ids));
    if (scoreCard) v.append(scoreCard);
    return;
  }
  if (withSugg.length >= 2) v.append(h('button', { type: 'button', class: 'ghost small', style: 'margin:0 0 var(--sp-8)', onclick: () => { nameView = 'list'; route(); } }, `Check all ${withSugg.length} suggestions on one page`));
  if (!nameless.length) { if (scoreCard) v.append(scoreCard); return; }
  let m = nameless.find(x => !nameSkipped.has(x.model_id));
  if (!m) { nameSkipped.clear(); m = nameless[0]; }
  const brand = ref.brands.find(b => b.brand_id === m.brand_id);
  const scaleL = ref.scales.find(x => x.scale_id === m.scale_id)?.label;
  const box = inv.find(i => i.model_id === m.model_id && i.storage_location)?.storage_location;
  const photos = (await store.list('photos')).filter(p => p.model_id === m.model_id);
  const front = photos.find(p => p.photo_id === m.primary_photo_id) || photos.find(p => p.shot_role === 'box_front') || photos[0];
  const big = h('img', { class: 'namebig', alt: 'Box front' });
  photoUrl(front, 'display').then(u => { if (u) big.src = u; });
  v.append(big);
  const others = h('div', { class: 'gallery', style: 'margin-top:var(--sp-8)' });
  for (const p of photos.filter(p => p !== front)) {
    const im = h('img', { alt: SHOT_ROLES[p.shot_role]?.label || '' }); photoUrl(p, 'display').then(u => { if (u) im.src = u; });
    others.append(h('button', { type: 'button', class: 'fig', onclick: () => { const t = big.src; big.src = im.src; im.src = t; } }, im, h('span', { class: 'cap' }, `${SHOT_ROLES[p.shot_role]?.label || ''} · tap to swap`)));
  }
  v.append(others);
  const bc = ids.find(i => i.model_id === m.model_id && i.identifier_type === 'barcode');
  v.append(h('p', { class: 'muted' }, [brand?.name, scaleL, box, bc ? `barcode ${bc.value_raw}` : null].filter(Boolean).join(' · ')));
  const sg = sugg[m.model_id];
  if (sg) {
    const note = brandNote(sg.brand, brand?.name);
    // A code already saved is never replaced by an AI reading; a different reading is a note only.
    const codeNote = m.product_code && sg.code && sg.code !== m.product_code ? `AI read the code as "${sg.code}". Keeping the code already saved.` : null;
    v.append(h('div', { class: 'banner info' }, h('div', { class: 'hd' }, icon('sparkle'), 'Suggested by AI: check it against the box before saving'),
      ...[...(sg.notes || []), note, codeNote].filter(Boolean).map(t => h('div', { class: 'muted' }, t)),
      h('button', { type: 'button', class: 'ghost small', style: 'margin-top:var(--sp-8)', onclick: async () => {
        const rest = { ...(await meta.get('aiSuggest', {})) }; delete rest[m.model_id]; await meta.set('aiSuggest', rest);
        toast('Suggestion discarded. This car can go in the next Gemini batch.', 3000); route();
      } }, 'Discard suggestion')));
  }
  const nameIn = h('input', { placeholder: 'e.g. Nissan Skyline GT-R R34', 'aria-label': 'Name', autocapitalize: 'words', value: sg?.name || '' });
  const codeIn = h('input', { placeholder: brand?.code_example ? `e.g. ${brand.code_example}` : 'Exactly as printed', autocapitalize: 'characters', 'aria-label': 'Product code', value: m.product_code || sg?.code || '' });
  v.append(h('label', { class: 'f' }, 'Name'), nameIn, h('label', { class: 'f' }, 'Product code (optional)'), codeIn);
  const save = async () => {
    const name = nameIn.value.trim(), code = codeIn.value.trim();
    if (!name) { toast('Type a name, or tap Skip', 2500, 'warn'); return; }
    await applyName(m, name, code, sg, ref, models, ids, sg?.keywords && !m.keywords ? { keywords: sg.keywords } : {});
    toast('Named ✓'); route(); autoSyncSoon();
  };
  nameIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); codeIn.focus(); } });
  codeIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); save(); } });
  v.append(h('div', { class: 'savebar' },
    h('button', { type: 'button', class: 'ghost', onclick: () => { nameSkipped.add(m.model_id); route(); } }, 'Skip'),
    h('div', { class: 'need' }, h('a', { href: `#/item/${encodeURIComponent(m.model_id)}` }, 'Open full page')),
    h('button', { class: `save ${nameIn.value.trim() ? '' : 'quiet'}`, id: 'nameSave', onclick: save }, 'Save & next')));
  nameIn.addEventListener('input', () => $('#nameSave')?.classList.toggle('quiet', !nameIn.value.trim()));
  // (Notes & colours now come in the same Gemini round as names and codes, s1-0.39.0)
  if (scoreCard) v.append(scoreCard);
  // While a Gemini round is on (photos ready to share, or a reply waiting to paste) the name box doesn't grab focus:
  // focusing it scrolled the page down past the paste box (B, 29 Nov screenshot).
  if (!batch && !aiPrep) setTimeout(() => nameIn.focus(), 50);
}

async function savePhotoRecords(modelId, photos) {
  const items = [];
  for (const [role, p] of Object.entries(photos)) {
    await blobs.put(`${p.photoId}:original`, p.prep.original);
    await blobs.put(`${p.photoId}:display`, p.prep.display);
    await blobs.put(`${p.photoId}:thumb`, p.prep.thumb);
    items.push({ entity: 'photos', fields: { photo_id: p.photoId, model_id: modelId, shot_role: role, photo_type: SHOT_ROLES[role].type,
      original_bytes: String(p.prep.original_bytes), original_md5: p.prep.md5, width: String(p.prep.width), height: String(p.prep.height),
      exif_orientation: String(p.prep.exif_orientation), original_has_location: p.prep.original_has_location, is_primary: role === 'box_front' ? 'yes' : 'no',
      source: 'camera', original_filename: p.prep.original_filename, captured_at: p.capturedAt, ai_processed: 'no' } });
  }
  return items;
}

// End-of-session summary (cv-03 R14): what was added today, from the phone's own records. Counts only; no guesses.
async function todaySummary() {
  const [models, inv, ids] = await Promise.all([store.list('models'), store.list('inventory'), store.list('product_identifiers')]);
  const live = new Set(models.filter(m => !m.deleted_at).map(m => m.model_id));
  const t = new Date(); const same = (iso) => { const d = new Date(iso); return !isNaN(d) && d.getFullYear() === t.getFullYear() && d.getMonth() === t.getMonth() && d.getDate() === t.getDate(); };
  const mine = inv.filter(i => !i.deleted_at && i.ownership_status === 'Owned' && live.has(i.model_id) && same(i.created_at));
  const withBc = new Set(ids.filter(i => !i.deleted_at && i.identifier_type === 'barcode' && String(i.value_raw || '').trim()).map(i => i.model_id));
  const todayModels = new Set(mine.map(i => i.model_id));
  const toCheck = models.filter(m => todayModels.has(m.model_id) && needsCheck(m, withBc.has(m.model_id))).length; // R14, "Medium" rule
  return { cars: mine.length, boxes: new Set(mine.map(i => canonBox(i.storage_location)).filter(Boolean)).size, toCheck };
}

// Cars owned and not removed in a storage box (for the "saved" confirmation, cv-03 R13).
async function boxCarCount(box) {
  const [models, inv] = await Promise.all([store.list('models'), store.list('inventory')]);
  const live = new Set(models.filter(m => !m.deleted_at).map(m => m.model_id)); const label = boxLoc(box);
  return inv.filter(i => !i.deleted_at && i.ownership_status === 'Owned' && live.has(i.model_id) && sameBox(i.storage_location, label)).length;
}

// Moments after cars are added: drive into the box (with its new count), then any milestone flag.
async function celebrateSave(box) {
  try {
    const [models, inv] = await Promise.all([store.list('models'), store.list('inventory')]);
    const live = new Set(models.filter(m => !m.deleted_at).map(m => m.model_id));
    const label = boxLoc(box);
    if (label) driveIn(inv.filter(i => !i.deleted_at && i.ownership_status === 'Owned' && live.has(i.model_id) && sameBox(i.storage_location, label)).length);
    setTimeout(() => checkMilestone(live.size), label ? 1500 : 0);
  } catch (e) { console.warn('moment', e); }
}

// ---------- Car of the day + Showroom (B's picks from the Garage delight kit, 25 Nov) ----------
const noteIcon = (k) => icon({ fun: 'sparkle', history: 'building', pop: 'film', casting: 'puzzle' }[k] || 'sparkle');
const noteOf = (m, readings) => (m.car_note_source === 'hidden' ? '' : (m.car_note || readings?.get(m.model_id)?.note || ''));
// Photos grouped by car once per photo list (s1-0.50.0: was a full scan of every photo for every car).
const photosByCar = new WeakMap();
const photosOf = (m, photos) => {
  let map = photosByCar.get(photos);
  if (!map) { map = new Map(); for (const p of photos) { if (p.deleted_at) continue; const a = map.get(p.model_id); if (a) a.push(p); else map.set(p.model_id, [p]); } photosByCar.set(photos, map); }
  return map.get(m.model_id) || [];
};
const frontPhoto = (m, photos) => { const mine = photosOf(m, photos); return mine.find(p => p.photo_id === m.primary_photo_id) || mine.find(p => p.shot_role === 'box_front') || mine[0]; };
// Same car all day, a different one tomorrow: a stable pick from today's date among named cars with a photo.
function dayPick(n, dateStr) { let x = 0; for (const ch of dateStr) x = (x * 31 + ch.charCodeAt(0)) >>> 0; return n ? x % n : -1; }
async function carOfTheDay(models, photos, names) {
  const today = new Date().toISOString().slice(0, 10);
  try { if (localStorage.getItem('smg.cotdHide') === today) return null; } catch {}
  const pool = models.filter(m => !m.deleted_at && String(m.display_name || '').trim() && frontPhoto(m, photos)).sort((a, b) => a.model_id.localeCompare(b.model_id));
  if (pool.length < 3) return null;
  const m = pool[dayPick(pool.length, today)];
  const ref = await refData();
  const readings = await aiColours(ref).catch(() => new Map());
  const brand = ref.brands.find(b => b.brand_id === m.brand_id)?.name || m.printed_brand_text || '';
  const scale = ref.scales.find(x => x.scale_id === m.scale_id)?.label || '';
  const inv = (await store.list('inventory')).find(i => i.model_id === m.model_id && i.storage_location && !i.deleted_at);
  const note = noteOf(m, readings); const np = note ? noteParts(note) : null;
  const img = h('img', { alt: '', class: 'cd-img' });
  photoUrl(frontPhoto(m, photos), 'display').then(u => { if (u) img.src = u; }).catch(() => {});
  const card = h('div', { class: 'cotd', role: 'button', tabindex: '0', 'aria-label': `Car of the day: ${m.display_name}. Tap to flip.` });
  const flip = () => card.classList.toggle('on');
  card.addEventListener('click', (e) => { if (!e.target.closest('a,.cd-x')) flip(); });
  card.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } });
  card.append(h('div', { class: 'cd-in' },
    h('div', { class: 'cd-fr' }, img, h('div', { class: 'cd-txt' }, h('span', { class: 'cd-k' }, 'Car of the day'),
      h('b', {}, m.display_name), h('span', { class: 'cd-sub' }, [brand, scale, inv?.storage_location].filter(Boolean).join(' · ')), h('span', { class: 'cd-tap' }, note ? 'Tap for the story ↻' : 'Tap to flip ↻'))),
    h('div', { class: 'cd-bk' },
      np ? h('div', { class: 'cd-tag' }, noteIcon(np.kind), ' ', np.label) : h('div', { class: 'cd-tag' }, 'No note yet'),
      h('p', {}, np ? np.body : 'Name tab → Notes & colours asks Gemini for a fun fact, history or casting note.'),
      h('div', { class: 'row', style: 'margin-top:auto' }, np && m.car_note_source !== 'you' && !m.car_note ? h('span', { class: 'muted small' }, 'from Gemini, not checked') : null,
        h('a', { href: `#/item/${encodeURIComponent(m.model_id)}`, class: 'btn ghost small' }, 'Open car')))),
    h('button', { type: 'button', class: 'cd-x', 'aria-label': 'Hide car of the day until tomorrow', onclick: () => { try { localStorage.setItem('smg.cotdHide', today); } catch {} route(); } }, '×'));
  return card;
}

let showroomTimer = null;
async function renderShowroom(v, id) {
  clearTimeout(showroomTimer);
  const label = `Box ${String(id).replace(/^box\s*/i, '').toUpperCase()}`;
  const ref = await refData();
  const [models, inv, photos] = await Promise.all([store.list('models'), store.list('inventory'), store.list('photos')]);
  const live = new Map(models.filter(m => !m.deleted_at).map(m => [m.model_id, m]));
  const ids = [...new Set(inv.filter(i => !i.deleted_at && i.ownership_status === 'Owned' && live.has(i.model_id) && sameBox(i.storage_location, label)).map(i => i.model_id))];
  const brandName = (m) => ref.brands.find(b => b.brand_id === m.brand_id)?.name || m.printed_brand_text || '';
  const cars = ids.map(x => live.get(x)).sort((a, b) => brandName(a).localeCompare(brandName(b)) || String(a.display_name || '~').localeCompare(String(b.display_name || '~')));
  const back = `#/box/${encodeURIComponent(label.replace(/^Box\s*/i, ''))}`;
  if (!cars.length) { v.append(h('p', {}, `${label} is empty. `, h('a', { href: back }, 'Back'))); return; }
  const readings = await aiColours(ref).catch(() => new Map());
  let i = 0;
  const stage = h('div', { class: 'showroom', role: 'dialog', 'aria-label': `Showroom: ${label}` });
  const ticks = h('div', { class: 'sr-ticks' }), img = h('img', { class: 'sr-img', alt: '' }), info = h('div', { class: 'sr-info' });
  const close = () => { clearTimeout(showroomTimer); location.hash = back; };
  stage.append(h('div', { class: 'sr-top' }, ticks, h('div', { class: 'row', style: 'align-items:center' }, h('b', { class: 'sr-box', style: 'flex:1' }, label),
      h('button', { type: 'button', class: 'sr-x', 'aria-label': 'Close showroom', onclick: close }, '×'))),
    h('div', { class: 'sr-photo' }, img), info,
    h('button', { type: 'button', class: 'sr-prev', 'aria-label': 'Previous car', onclick: () => show(i - 1) }), h('button', { type: 'button', class: 'sr-next', 'aria-label': 'Next car', onclick: () => show(i + 1) }));
  const show = (k) => {
    clearTimeout(showroomTimer);
    if (k >= cars.length) { close(); return; }
    i = Math.max(0, k); const m = cars[i];
    ticks.replaceChildren(...cars.map((_, j) => h('i', { class: j < i ? 'd' : j === i ? (motionOn() ? 'c' : 'd') : '' })));
    img.classList.remove('in'); img.removeAttribute('src');
    const ph = frontPhoto(m, photos); if (ph) photoUrl(ph, 'display').then(u => { if (u && cars[i] === m) { img.src = u; void img.offsetWidth; img.classList.add('in'); } }).catch(() => {});
    const fam = m.colour_family; const note = noteOf(m, readings); const np = note ? noteParts(note) : null;
    const n = inv.filter(x => x.model_id === m.model_id && !x.deleted_at && x.ownership_status === 'Owned').length;
    info.replaceChildren(
      h('div', { class: 'sr-k' }, [brandName(m), ref.scales.find(x => x.scale_id === m.scale_id)?.label, m.product_code].filter(Boolean).join(' · ')),
      h('h2', { class: 'sr-name' }, fam ? h('span', { class: 'cdot', style: `background:${familySwatch(fam)}` }) : null, m.display_name || 'Name not set', n > 1 ? h('span', { class: 'sr-n' }, ` ×${n}`) : null),
      np ? h('p', { class: 'sr-note' }, h('b', {}, noteIcon(np.kind), ` ${np.label} · `), np.body) : '', // '' not null: replaceChildren prints null as text
      h('div', { class: 'row', style: 'justify-content:space-between;align-items:center' }, h('span', { class: 'muted small' }, `${i + 1} of ${cars.length}`),
        h('a', { href: `#/item/${encodeURIComponent(m.model_id)}`, class: 'btn ghost small', onclick: () => clearTimeout(showroomTimer) }, 'Open car')));
    if (motionOn()) showroomTimer = setTimeout(() => { if (location.hash.startsWith('#/showroom/')) show(i + 1); }, 5000);
  };
  // swipe left / right
  let x0 = null;
  stage.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  stage.addEventListener('touchend', (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 50) show(i + (dx < 0 ? 1 : -1)); });
  stage.tabIndex = -1;
  stage.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') show(i + 1); else if (e.key === 'ArrowLeft') show(i - 1); else if (e.key === 'Escape') close(); });
  v.append(stage); show(0); setTimeout(() => stage.focus(), 0);
}

// ---------- Box contents sheet & label (D30: pack the boxes) ----------
// One page per storage box: a big label to tape on the box, then every car inside (photo, brand, name, code, scale,
// colour, copies). Print or save as PDF from the phone's print menu, or copy as text for WhatsApp/notes.
async function renderBoxSheet(v, id) {
  const label = `Box ${String(id).replace(/^box\s*/i, '').toUpperCase()}`;
  const ref = await refData();
  const rec = (await boxNames()).get(label.toLowerCase());
  const models = (await store.list('models')).filter(m => !m.deleted_at);
  const modelById = new Map(models.map(m => [m.model_id, m]));
  const inv = (await store.list('inventory')).filter(i => !i.deleted_at && i.ownership_status === 'Owned' && modelById.has(i.model_id) && sameBox(i.storage_location, label));
  const photos = (await store.list('photos')).filter(p => !p.deleted_at);
  const brandName = Object.fromEntries(ref.brands.map(b => [b.brand_id, b.name]));
  const scaleLabel = Object.fromEntries(ref.scales.map(sc => [sc.scale_id, sc.label]));
  const copies = new Map(); for (const i of inv) copies.set(i.model_id, (copies.get(i.model_id) || 0) + 1);
  const rows = [...copies.keys()].map(id2 => modelById.get(id2)).map(m => ({ m, brand: brandName[m.brand_id] || m.printed_brand_text || '', n: copies.get(m.model_id) }))
    .sort((a, b) => (!a.brand - !b.brand) || a.brand.localeCompare(b.brand) || (!a.m.display_name - !b.m.display_name) || String(a.m.display_name || '').localeCompare(String(b.m.display_name || '')));
  const total = inv.length;
  const brandsLine = rec?.box_brand === 'mixed' || !rec?.box_brand ? [...new Set(rows.map(r => r.brand).filter(Boolean))].slice(0, 4).join(' · ') + (new Set(rows.map(r => r.brand)).size > 4 ? ' · …' : '') : brandName[rec.box_brand];
  const scalesLine = [...new Set(rows.map(r => scaleLabel[r.m.scale_id]).filter(Boolean))].join(' · ');
  const today = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  // Box journey: printing or copying the sheet counts as the Label step (once; the date of the first time)
  const markLabelled = async () => { if (!rec?.box_label_at) { await saveBox(label, { box_label_at: store.nowIso() }); autoSyncSoon(); } };
  const asText = () => [`${label}${rec?.box_name ? ' · ' + rec.box_name : ''} — ${plural(total, 'car', 'cars')} (${today})`,
    ...rows.map((r, k) => `${k + 1}. ${[r.brand, r.m.display_name || 'Name not set', r.m.product_code, scaleLabel[r.m.scale_id], r.m.colour_name || (r.m.colour_family ? familyLabel(r.m.colour_family) : '')].filter(Boolean).join(' · ')}${r.n > 1 ? ` ×${r.n}` : ''}`)].join('\n');
  v.append(h('div', { class: 'noprint' }, h('a', { href: '#/', class: 'back', onclick: () => { garageFilter = 'all'; garageSearch = label; } }, `← ${label}`)),
    h('div', { class: 'row noprint', style: 'gap:var(--sp-8);margin:var(--sp-8) 0 var(--sp-16)' },
      h('button', { type: 'button', style: 'flex:1', onclick: async () => { await markLabelled(); window.print(); } }, icon('print'), 'Print or save as PDF'),
      h('button', { type: 'button', class: 'quiet', style: 'flex:1', onclick: async () => { const ok = await copyText(asText()); if (ok) await markLabelled(); toast(ok ? 'List copied ✓' : 'Could not copy', 2000, ok ? 'ok' : 'bad'); } }, 'Copy as text')));
  const sheet = h('div', { class: 'boxsheet' });
  // QR to this box's car list (scan with the phone camera once the box is packed). Loaded only here, so the app
  // itself never depends on the library to open.
  const qrBox = h('div', { class: 'bl-qr' });
  const boxUrl = `${location.origin}${location.pathname}#/box/${encodeURIComponent(label.replace(/^Box\s*/i, ''))}`;
  import('./qr.js').then(({ qrSvg }) => { qrBox.innerHTML = qrSvg(boxUrl, { label: `QR code: open ${label} in Scale Model Garage` }); qrBox.dataset.url = boxUrl; })
    .catch((e) => { console.warn('qr', e); qrBox.remove(); });
  sheet.append(h('div', { class: 'boxlabel', style: `--bx:${boxColour(label)}` }, qrBox,
    h('div', { class: 'bl-num' }, label.toUpperCase()),
    rec?.box_name ? h('div', { class: 'bl-name' }, rec.box_name) : null,
    h('div', { class: 'bl-meta' }, [plural(total, 'car', 'cars'), brandsLine, scalesLine].filter(Boolean).join(' · ')),
    h('div', { class: 'bl-date' }, `Packed list · ${today}`), h('div', { class: 'bl-scan' }, 'Scan the code to see what\'s inside')));
  const missing = rows.filter(r => !r.m.display_name).length;
  if (missing) sheet.append(h('div', { class: 'banner warn noprint' }, `${plural(missing, 'car has', 'cars have')} no name yet. Name them first for a complete list, or print as is.`));
  const list = h('ol', { class: 'bs-list' });
  for (const r of rows) {
    const ph = frontPhoto(r.m, photos); // the cover B chose (s1-0.99.2)
    const img = h('img', { alt: '', class: ph?.crop_corners ? 'fit' : '' });
    if (ph) photoUrl(ph).then(u => { if (u) img.src = u; }).catch(() => {});
    list.append(h('li', {},
      h('div', { class: 'bs-ph' }, ph ? img : null),
      h('div', { class: 'bs-tx' },
        h('div', { class: 'bs-nm' }, r.m.colour_family ? h('span', { class: 'cdot', style: `background:${familySwatch(r.m.colour_family)}` }) : null, r.m.display_name || h('span', { class: 'muted' }, 'Name not set'), r.n > 1 ? h('b', { class: 'bs-n' }, ` ×${r.n}`) : null),
        h('div', { class: 'bs-sub' }, [r.brand || 'Brand not set', scaleLabel[r.m.scale_id], r.m.product_code].filter(Boolean).join(' · ')))));
  }
  sheet.append(rows.length ? list : h('p', { class: 'muted' }, 'This box is empty.'));
  v.append(sheet);
  if (rows.length) v.append(h('div', { class: 'noprint', style: 'margin-top:var(--sp-16)' }, packButton(label, rec)));
}

// ---------- Import from the gallery (D30, 25 Nov: backlog speed) ----------
// B shoots many boxes with the phone's camera app (front, back, front, back…), then imports them all into one
// storage box. Photos are paired in the order they were taken; each car is saved exactly like a Photo run car
// (same photo copies, barcode from the rear photo, same records). Nothing is merged automatically.
let importFiles = null, importSwap = false, importBusy = false;
const importSet = () => { try { return JSON.parse(localStorage.getItem('smg.import') || '{}'); } catch { return {}; } };
const importSave = (o) => { try { localStorage.setItem('smg.import', JSON.stringify({ ...importSet(), ...o })); } catch {} };
async function renderImport(v) {
  const ref = await refData();
  if (!cap) cap = freshCapture({ count: 0 });
  const st = importSet();
  const box = cap.box || localStorage.getItem('smg.lastBox') || '';
  const rec = box ? (await boxNames()).get(`box ${box}`.toLowerCase()) || (await boxNames()).get(String(box).toLowerCase()) : null;
  const brandId = st.brandId !== undefined ? st.brandId : (rec && rec.box_brand && rec.box_brand !== 'mixed' ? rec.box_brand : cap.brandId || '');
  const scaleId = st.scaleId !== undefined ? st.scaleId : (rec && rec.box_scale && rec.box_scale !== 'mixed' ? rec.box_scale : cap.scaleId || '');
  const sealed = !!st.sealed;
  const per = sealed ? 3 : 2;
  v.append(h('a', { href: '#/run', class: 'back' }, '← Photo run'), h('h2', {}, icon('download'), 'Import from gallery'),
    h('div', { class: 'banner info' }, h('div', { class: 'hd' }, 'How it works'),
      h('div', {}, `1. With your phone's camera app, photograph each box: front, then a close-up of the barcode (wherever it is: back or bottom)${sealed ? ', then the box art' : ''}. Keep that order.`),
      h('div', {}, '2. Pick all those photos here. The app pairs them in the order they were taken.'),
      h('div', {}, '3. Check the pairs, then import. Name them with Gemini afterwards.')));
  if (importBusy) { v.append(h('p', { id: 'importMsg' }, 'Importing…')); return; }
  // settings
  const set = h('div', { class: 'card' },
    h('div', {}, h('b', {}, box ? `Into Box ${String(box).replace(/^box\s*/i, '')}` : 'No storage box chosen'), ' · ', h('a', { href: '#/run', class: 'tap' }, 'change')),
    h('label', { class: 'f' }, 'Brand'),
    h('select', { 'aria-label': 'Brand for imported cars', onchange: async (e) => { const v2 = e.target.value; const id = v2 === 'later' ? '' : await pickedBrandId(v2, ref.brands, e.target); importSave({ brandId: v2 === 'later' ? '' : id }); route(); } },
      h('option', { value: 'later', selected: !brandId ? true : undefined }, 'Different brands: set them later'), ...brandOptions(ref.brands, brandId, 'Pick one brand…').slice(1)),
    h('label', { class: 'f' }, 'Scale'),
    h('div', { class: 'chips' }, ref.scales.slice(0, 8).map(sc => h('button', { type: 'button', class: `chip ${scaleId === sc.scale_id ? 'on' : ''}`, onclick: () => { importSave({ scaleId: sc.scale_id }); route(); } }, sc.label)),
      h('button', { type: 'button', class: `chip ${!scaleId ? 'on' : ''}`, onclick: () => { importSave({ scaleId: '' }); route(); } }, 'Mixed: later'),
      otherScaleSelect(ref.scales, ref.scales.slice(0, 8).map(x => x.label), scaleId, (id) => { importSave({ scaleId: id }); route(); })),
    h('div', { class: 'chips', style: 'margin-top:var(--sp-12)' },
      h('button', { type: 'button', class: `chip ${!sealed ? 'on' : ''}`, onclick: () => { importSave({ sealed: false }); route(); } }, '2 photos per car (front, barcode close-up)'),
      h('button', { type: 'button', class: `chip ${sealed ? 'on' : ''}`, onclick: () => { importSave({ sealed: true }); route(); } }, '3 photos (+ box art)')));
  v.append(set);
  v.append(h('button', { type: 'button', class: importFiles ? 'quiet wide' : 'wide', onclick: async () => {
    const files = await pickPhoto({ camera: false, multiple: true });
    if (!files.length) return;
    importFiles?.forEach(f => URL.revokeObjectURL(f.url));
    importFiles = files.sort((a, b) => (a.lastModified - b.lastModified) || a.name.localeCompare(b.name)).map(file => ({ file, url: URL.createObjectURL(file) }));
    importSwap = false; route();
  } }, importFiles ? 'Pick different photos' : 'Pick photos from the gallery'));
  if (!importFiles) return;
  const groups = []; for (let i = 0; i + per <= importFiles.length; i += per) groups.push(importFiles.slice(i, i + per));
  const left = importFiles.length % per;
  v.append(h('div', { class: 'row', style: 'align-items:center;margin:var(--sp-12) 0 var(--sp-8)' },
    h('b', { style: 'flex:1' }, `${importFiles.length} photos → ${plural(groups.length, 'car', 'cars')}`),
    h('button', { type: 'button', class: 'quiet small', onclick: () => { importSwap = !importSwap; route(); } }, importSwap ? '↺ Undo swap' : '⇄ Swap front and barcode')));
  if (left) v.append(h('div', { class: 'banner warn' }, `${plural(left, 'photo is', 'photos are')} left over at the end and won't be imported. Check the order, or pick again.`));
  const grid = h('div', { class: 'importgrid' });
  groups.forEach((g, k) => {
    const order = importSwap ? [g[1], g[0], ...g.slice(2)] : g;
    grid.append(h('div', { class: 'importcar' }, h('div', { class: 'muted small' }, `Car ${k + 1}`),
      h('div', { class: 'importpair' }, order.map((f, j) => h('figure', {}, h('img', { src: f.url, alt: '', loading: 'lazy' }), h('figcaption', {}, ['Front', 'Back', 'Art'][j]))))));
  });
  v.append(grid);
  if (!groups.length) return;
  v.append(h('button', { type: 'button', class: 'wide', style: 'margin-top:var(--sp-12)', onclick: async () => {
    if (!confirm(`Import ${plural(groups.length, 'car', 'cars')}${box ? ` into Box ${String(box).replace(/^box\s*/i, '')}` : ''}?`)) return;
    importBusy = true; route();
    const say = (t) => { const el = $('#importMsg'); if (el) el.textContent = t; };
    let done = 0, withBc = 0;
    try {
      for (const [k, g] of groups.entries()) {
        say(`Importing car ${k + 1} of ${groups.length}…`);
        const order = importSwap ? [g[1], g[0], ...g.slice(2)] : g;
        cap = freshCapture({ brandId, scaleId, count: cap.count });
        cap.box = box; cap.sealed = sealed;
        const roles = ['box_front', 'box_rear', ...(sealed ? ['box_art'] : [])];
        for (const [j, f] of order.entries()) {
          const prep = await preparePhoto(f.file);
          cap.photos[roles[j]] = { photoId: newId('photos'), prep, url: '', capturedAt: new Date(f.file.lastModified || Date.now()).toISOString() };
          if (roles[j] === 'box_rear') { try { const r = await scanPhoto(f.file); if (r) { const raw = String(r.value).trim(); cap.barcode = { raw, cmp: barcodeCmp(raw), format: r.format, source: 'rear_photo', checkOk: gtinCheckOk(raw) }; } } catch (e) { console.warn('import barcode', e); } }
        }
        const hadBc = !!cap.barcode;
        if (await saveCapture({ quiet: true })) { done++; if (hadBc) withBc++; }
      }
    } finally { importBusy = false; }
    importFiles?.forEach(f => URL.revokeObjectURL(f.url)); importFiles = null;
    celebrateSave(box);
    toast(`Imported ${plural(done, 'car', 'cars')} ✓ · barcode read on ${withBc} of ${done}${withBc < done ? ' (see To check → No barcode)' : ''}`, 5000);
    location.hash = '#/name';
  } }, `Import ${plural(groups.length, 'car', 'cars')}`));
}

// ---------- Just bought (B, 25 Nov: ~20 new cars a month; record price, date and shop when buying) ----------
// Shop and date are set once and kept for the session (several cars from one shop); the price is per car.
// It switches itself off on another day, so older cars are never recorded as bought today by mistake.
const todayIso = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
function boughtGet() { try { const b = JSON.parse(localStorage.getItem('smg.bought') || '{}'); return b.on && b.day === todayIso() ? b : { ...b, on: false }; } catch { return { on: false }; } }
function boughtSet(o) { try { localStorage.setItem('smg.bought', JSON.stringify(o)); } catch {} }
function recentShops() { try { return JSON.parse(localStorage.getItem('smg.shops') || '[]'); } catch { return []; } }
function rememberShop(name) { const t = String(name || '').trim(); if (!t) return; try { localStorage.setItem('smg.shops', JSON.stringify([t, ...recentShops().filter(x => x.toLowerCase() !== t.toLowerCase())].slice(0, 6))); } catch {} }
function boughtFields() {
  const b = boughtGet(); if (!b.on || helperInfo) return {};
  const price = String(cap.price || '').replace(/[^\d.]/g, '');
  return { acquisition_type: 'Purchase', purchase_price: price, purchase_date: b.date || todayIso(), purchase_date_precision: 'day', purchase_source: b.source || '' };
}
function boughtCard() {
  if (helperInfo) return null; // Helper mode: prices are the owner's business
  const b = boughtGet();
  if (!b.on) return h('button', { type: 'button', class: 'quiet small boughtbtn', onclick: () => { boughtSet({ on: true, day: todayIso(), date: todayIso(), source: b.source || '' }); route(); } }, icon('bag'), 'Just bought? Add price and shop');
  const shopIn = h('input', { value: b.source || '', placeholder: 'Shop or seller', 'aria-label': 'Bought from', oninput: (e) => boughtSet({ ...boughtGet(), source: e.target.value }) });
  return h('div', { class: 'card bought' },
    h('div', { class: 'row', style: 'align-items:center' }, h('h3', { style: 'margin:0' }, icon('bag'), 'Just bought'),
      h('button', { type: 'button', class: 'ghost small', onclick: () => { boughtSet({ ...boughtGet(), on: false }); route(); } }, 'Not a purchase')),
    h('label', { class: 'f' }, 'Price for this car (₹)'),
    h('input', { inputmode: 'decimal', value: cap.price || '', placeholder: 'Leave empty if you don\'t know', 'aria-label': 'Price paid', oninput: (e) => { cap.price = e.target.value; saveDraftSoon(); } }),
    h('label', { class: 'f' }, 'Bought from'), shopIn,
    recentShops().length ? h('div', { class: 'chips', style: 'margin-top:var(--sp-8)' }, recentShops().map(t => h('button', { type: 'button', class: `chip ${t === b.source ? 'on' : ''}`, onclick: () => { boughtSet({ ...boughtGet(), source: t }); route(); } }, t))) : null,
    h('label', { class: 'f' }, 'Date'),
    h('input', { type: 'date', value: b.date || todayIso(), max: todayIso(), 'aria-label': 'Date bought', oninput: (e) => boughtSet({ ...boughtGet(), date: e.target.value }) }),
    h('p', { class: 'muted small', style: 'margin:var(--sp-8) 0 0' }, 'Shop and date stay for the next cars today; the price is per car.'));
}

async function saveCapture({ quiet = false } = {}) {
  try { await capReady(); } catch { return false; }
  const ref = await refData();
  const brand = ref.brands.find(b => b.brand_id === cap.brandId);
  const ns = assignNamespace(brand, null);
  const model = { model_id: cap.modelId, brand_id: cap.brandId, printed_brand_text: brand?.name || '', code_namespace_type: ns.type, code_namespace_id: ns.id, namespace_status: ns.status,
    product_code: cap.code.trim(), product_code_cmp: codeCmp(cap.code), display_name: cap.name.trim(), scale_id: cap.scaleId,
    category_id: ref.categories.find(c => c.name === 'Cars')?.category_id || '', identification_status: 'unidentified', completeness_status: 'quick',
    primary_photo_id: cap.photos.box_front?.photoId || '' };
  model.duplicate_check_status = duplicateCheckStatus(model);
  const items = [{ entity: 'models', fields: model },
    { entity: 'inventory', fields: { inventory_id: cap.inventoryId, model_id: cap.modelId, ownership_status: 'Owned', packaging_state: cap.sealed ? 'sealed' : 'unknown', storage_location: boxLoc(cap.box), acquisition_type: 'Unknown', purchase_date_precision: 'unknown', currency: 'INR', ...boughtFields() } },
    ...(await savePhotoRecords(cap.modelId, photosToSave()))];
  if (cap.barcode) items.push({ entity: 'product_identifiers', fields: { model_id: cap.modelId, identifier_type: 'barcode', value_raw: cap.barcode.raw, value_cmp: cap.barcode.cmp, barcode_format: cap.barcode.format || '', check_digit_ok: cap.barcode.checkOk === null ? '' : (cap.barcode.checkOk ? 'yes' : 'no'), source: cap.barcode.source } });
  try { await store.createMany(items); }
  catch (e) { toast(`Not saved: ${e.message}. Your box is kept here; try again.`, 5000, 'bad'); return false; }
  pushRecentBrand(cap.brandId);
  const secs = seconds(touch(cap.timer));
  if (!quiet) await logTiming(secs); // gallery imports aren't timed per box here: their pace comes from photo times
  await clearDraft();
  if (boughtGet().on) rememberShop(boughtGet().source);
  const savedBox = cap.box;
  cap = freshCapture({ brandId: nextBrandId(), scaleId: nextScaleId(), count: cap.count + 1 });
  if (!quiet) { toast(`Saved ✓ car ${cap.count}${savedBox ? ` · ${boxLoc(savedBox)} now has ${plural(await boxCarCount(savedBox), 'car', 'cars')}` : ''} (${secs} s) — next car`, 2600); if (location.hash.startsWith('#/run')) runFocusNext = true; else window.scrollTo(0, 0); route(); celebrateSave(savedBox); }
  autoSyncSoon();
  return true;
}

async function saveCopyOf(m) {
  try { await capReady(); } catch { return; }
  // This box's photos are attached to the new physical copy (never made the product's main photo).
  const items = [{ entity: 'inventory', fields: { inventory_id: cap.inventoryId, model_id: m.model_id, ownership_status: 'Owned', packaging_state: cap.sealed ? 'sealed' : 'unknown', storage_location: boxLoc(cap.box), acquisition_type: 'Unknown', purchase_date_precision: 'unknown', currency: 'INR', ...boughtFields() } },
    ...(await savePhotoRecords(m.model_id, photosToSave())).map(it => ({ ...it, fields: { ...it.fields, inventory_id: cap.inventoryId, is_primary: 'no' } }))];
  try { await store.createMany(items); }
  catch (e) { toast(`Not saved: ${e.message}. Your box is kept here; try again.`, 5000, 'bad'); return; }
  const secs = seconds(touch(cap.timer));
  await logTiming(secs);
  await clearDraft();
  if (boughtGet().on) rememberShop(boughtGet().source);
  cap = freshCapture({ brandId: nextBrandId(), scaleId: nextScaleId(), count: cap.count + 1 });
  toast(`Added as another copy ✓ (${secs} s)`);
  if (location.hash.startsWith('#/run')) runFocusNext = true; else window.scrollTo(0, 0);
  route(); autoSyncSoon();
}

// Capture times are kept under a new key: times recorded by s1-0.1.x counted idle time (audit C4).
const TIMES_KEY = 'captureTimesV2';
// Shooting pace from the time each box's front photo was taken (Photo run: in the app; camera app: the photo file's time).
async function shootingPace() {
  const [models, photos] = await Promise.all([store.list('models'), store.list('photos')]);
  const live = new Set(models.filter(m => !m.deleted_at).map(m => m.model_id));
  const firstFront = new Map();
  for (const p of photos) if (!p.deleted_at && p.shot_role === 'box_front' && live.has(p.model_id) && p.captured_at) {
    const prev = firstFront.get(p.model_id); if (!prev || p.captured_at < prev) firstFront.set(p.model_id, p.captured_at);
  }
  return paceFromTimes([...firstFront.values()]);
}
const paceText = (pc) => (pc.medianSec == null ? null : `median ${pc.medianSec} s per car (${plural(pc.measured + pc.sessions.length, 'car', 'cars')} in ${plural(pc.sessions.length, 'session', 'sessions')}, from photo times)`);
async function logTiming(secs) {
  const t = await meta.get(TIMES_KEY, []);
  t.push(secs); await meta.set(TIMES_KEY, t.slice(-500));
}

// =====================================================================
// Item details (add details later, D17)
// =====================================================================
// Wide layout = tablet and up. Crossing the line (rotating a tablet, resizing a window) redraws the page.
const WIDE_Q = window.matchMedia ? matchMedia('(min-width: 760px)') : null;
const wideLayout = () => !!WIDE_Q?.matches;
WIDE_Q?.addEventListener?.('change', () => route());
async function renderItem(v, modelId) {
  const rec = await store.getRecord('models', modelId);
  if (!rec) { v.append(h('p', {}, 'Not found.'), h('a', { href: '#/' }, '← Garage')); return; }
  const m = rec.data;
  const ref = await refData();
  const inv = (await store.list('inventory')).filter(i => i.model_id === modelId);
  const photos = (await store.list('photos')).filter(p => p.model_id === modelId);
  const idfs = (await store.list('product_identifiers')).filter(i => i.model_id === modelId);
  v.append(h('a', { href: '#/', class: 'back' }, '← Garage'));
  // Product page (DV-0.1, Apple Store / Discogs): name and identity first, one big photo, facts, details on demand.
  const brandN = ref.brands.find(b => b.brand_id === m.brand_id)?.name || m.printed_brand_text || '';
  const scaleN = ref.scales.find(x => x.scale_id === m.scale_id)?.label || '';
  v.append(h('div', { class: 'pdp-head' },
    h('div', { class: 'pdp-kicker' }, [brandN, scaleN].filter(Boolean).join(' · ') || 'Brand and scale not set'),
    h('h2', {}, m.display_name || '(no name yet)',
      // Colour swatch next to the name (B, 25 Nov); tap to change it
      !m.deleted_at ? h('button', { type: 'button', class: `namesw ${m.colour_family ? '' : 'empty'}`, 'aria-label': m.colour_family ? `Colour: ${familyLabel(m.colour_family)}. Tap to change` : 'Set colour',
        title: m.colour_family ? familyLabel(m.colour_family) : 'Set colour', style: m.colour_family ? `background:${familySwatch(m.colour_family)}` : '',
        onclick: () => { colourOpenFor = colourOpenFor === modelId ? null : modelId; route(); } }, m.colour_family ? '' : '+') : null),
    m.product_code || idfs.some(i => i.identifier_type === 'second_code' && !i.deleted_at) ? h('div', { class: 'pdp-code' }, m.product_code || '', (() => { const sc = idfs.find(i => i.identifier_type === 'second_code' && !i.deleted_at); return sc ? h('span', { class: 'pdp-code2', title: 'Second code on the box' }, sc.value_raw) : null; })()) : null));
  const colourSlot = h('div'); v.append(colourSlot); // the colour picker opens here, right under the name
  if (!m.deleted_at && mergeFor !== modelId) {
    const top = (await mergeCandidates(m))[0];
    if (top && top.score >= 2) v.append(h('div', { class: 'banner info samecar' },
      h('div', {}, `Looks like the same car as `, h('a', { href: `#/item/${encodeURIComponent(top.m.model_id)}` }, top.m.display_name || '(no name)'), ` (${top.why.join(', ')}).`),
      h('button', { type: 'button', class: 'small', style: 'margin-top:var(--sp-8)', onclick: () => { mergeFor = modelId; route(); setTimeout(() => $('#mergePanel')?.scrollIntoView({ behavior: 'smooth' }), 300); } }, 'Compare & merge')));
  }
  // Car note (B, 24 Nov): fun fact / history / pop culture / casting, a sub-note under the name.
  // Gemini's note is shown labelled "from Gemini, not checked" until B keeps, edits or hides it.
  const aiAll = m.deleted_at ? {} : ((await aiColours(ref)).get(modelId) || {});
  if (!m.deleted_at) {
    const kept = m.car_note && m.car_note_source !== 'hidden' ? m.car_note : '';
    const shown = kept || (m.car_note_source !== 'hidden' ? aiAll.note || '' : '');
    const fromAi = !kept || m.car_note_source === 'gemini';
    const saveNote = async (text, source, reason) => {
      await store.update('models', modelId, { car_note: text, car_note_source: source });
      await store.logChange('models', modelId, 'car_note', m.car_note || '', text, reason); autoSyncSoon(); route();
    };
    const editNote = () => { const t = prompt('Note about this car (fun fact, history, pop culture, casting):', shown); if (t !== null) saveNote(t.trim(), t.trim() ? 'you' : 'hidden', 'note edited in app'); };
    if (shown) {
      const np = noteParts(shown);
      v.append(h('div', { class: `carnote ${np.kind}` },
        h('div', { class: 'cn-tag' }, noteIcon(np.kind), ' ', np.label),
        h('div', { class: 'cn-body' }, np.body),
        h('div', { class: 'cn-foot' }, fromAi ? h('span', { class: 'muted small' }, 'from Gemini, not checked') : null,
          !kept ? h('button', { type: 'button', class: 'ghost small', onclick: () => saveNote(shown, 'gemini', 'note from Gemini, kept') }, 'Keep') : null,
          h('button', { type: 'button', class: 'ghost small', onclick: editNote }, 'Edit'),
          h('button', { type: 'button', class: 'ghost small', onclick: () => saveNote('', 'hidden', 'note hidden') }, 'Hide'))));
    } else v.append(h('button', { type: 'button', class: 'ghost small addnote', onclick: editNote }, icon('plus'), 'Add a note'));
    // Keywords (s1-0.76.0): search words, from Gemini (checked on Save) or typed; edited here any time
    const editKw = async () => {
      const t = prompt('Keywords for this car, separated by commas (nicknames, era, team, film…). They help search and "Do I have it?".', m.keywords || '');
      if (t === null) return; const kw = normaliseKeywords(t);
      if (kw === (m.keywords || '')) return;
      await store.update('models', modelId, { keywords: kw }); await store.logChange('models', modelId, 'keywords', m.keywords || '', kw, 'keywords edited in app'); autoSyncSoon(); route();
    };
    v.append(m.keywords
      ? h('div', { class: 'kwline' }, h('span', { class: 'kwtag' }, icon('key')), ...m.keywords.split(', ').map(w => h('span', { class: 'kwchip' }, w)), h('button', { type: 'button', class: 'ghost small', onclick: editKw }, 'Edit'))
      : h('button', { type: 'button', class: 'ghost small addkw', onclick: editKw }, icon('plus'), 'Add keywords'));
  }
  // Edit and Remove at the top (B, 24 Nov: "no options to delete or modify this entry" - they were below the fold).
  const owned = inv.filter(i => i.ownership_status === 'Owned');
  const archiveModel = async () => { if (confirm('Remove this car from your garage?\n\nIt goes to Removed: you can bring it back any time from Garage → Removed.')) { await store.archive('models', modelId); toast('Removed. Bring it back from Garage → Removed.', 3500); location.hash = '#/'; autoSyncSoon(); } };
  if (!m.deleted_at) v.append(h('div', { class: 'pdp-actions' },
    h('button', { type: 'button', class: 'quiet small', onclick: () => { const d = $('#pdpDetails'); if (d) { d.scrollIntoView({ behavior: 'smooth', block: 'start' }); setTimeout(() => d.querySelector('input')?.focus({ preventScroll: true }), 450); } } }, icon('edit'), 'Edit details'),
    owned.length ? h('button', { type: 'button', class: `quiet small ${moveBoxFor === modelId ? 'on' : ''}`, 'aria-expanded': moveBoxFor === modelId ? 'true' : 'false', onclick: () => { moveBoxFor = moveBoxFor === modelId ? null : modelId; route(); } }, icon('box'), 'Move box') : null,
    h('button', { type: 'button', class: 'ghost small', onclick: archiveModel }, icon('trash'), 'Remove')));
  // Redo with Gemini (B, 29 Nov): a saved car goes back into the next Gemini round; the check page shows Gemini's new
  // name, code, colour and note next to the saved ones, and B picks what replaces what. Nothing changes until Save.
  if (!m.deleted_at) {
    const redo = await meta.get('aiRedo', {});
    v.append(redo[modelId]
      ? h('div', { class: 'row redorow', style: 'align-items:center;margin-top:var(--sp-8)' }, h('span', { class: 'muted small', style: 'flex:1' }, icon('sparkle'), 'In your next Gemini round'),
          h('button', { type: 'button', class: 'small', onclick: () => { location.hash = '#/name'; } }, 'Go to Name'),
          h('button', { type: 'button', class: 'ghost small', onclick: async () => { const r = { ...(await meta.get('aiRedo', {})) }; delete r[modelId]; await meta.set('aiRedo', r); const sg = { ...(await meta.get('aiSuggest', {})) }; delete sg[modelId]; await meta.set('aiSuggest', sg); dropPreparedBatch(); toast('Taken out of the Gemini round'); route(); } }, 'Cancel'))
      : h('button', { type: 'button', class: 'quiet small redobtn', style: 'margin-top:var(--sp-8)', onclick: async () => {
          const r = { ...(await meta.get('aiRedo', {})) }; r[modelId] = store.nowIso(); await meta.set('aiRedo', r);
          const a = { ...(await meta.get('aiAsked', {})) }; delete a[modelId]; await meta.set('aiAsked', a);
          const sg = { ...(await meta.get('aiSuggest', {})) }; delete sg[modelId]; await meta.set('aiSuggest', sg);
          dropPreparedBatch();
          toast('Goes first in your next Gemini round. Nothing changes until you save.', 3500); location.hash = '#/name';
        } }, icon('sparkle'), 'Redo with Gemini'));
  }
  // Move to another storage box (B, 24 Nov): pick an existing box, a new one, or none. One row per copy when there are several.
  if (!m.deleted_at && moveBoxFor === modelId && owned.length) {
    const [used, names] = await Promise.all([boxesInUse(), boxNames()]);
    const moveCard = h('div', { class: 'card movebox' }, h('div', { class: 'hd' }, owned.length > 1 ? 'Move which copy, to which box?' : 'Move to which box?'));
    const moveCopy = async (c, label) => {
      const old = c.storage_location || '';
      if (label === old) { moveBoxFor = null; route(); return; }
      const rec = label ? names.get(label.toLowerCase()) : null;
      const brandName = (id) => ref.brands.find(b => b.brand_id === id)?.name;
      const scaleName = (id) => ref.scales.find(x => x.scale_id === id)?.label;
      const clash = [rec?.box_brand && rec.box_brand !== 'mixed' && m.brand_id && rec.box_brand !== m.brand_id ? `only ${brandName(rec.box_brand)}` : '',
        rec?.box_scale && rec.box_scale !== 'mixed' && m.scale_id && rec.box_scale !== m.scale_id ? `only ${scaleName(rec.box_scale)}` : ''].filter(Boolean);
      if (clash.length && !confirm(`${label} is set for ${clash.join(' and ')}. Move this car there anyway?`)) return;
      await store.update('inventory', c.inventory_id, { storage_location: label });
      await store.logChange('inventory', c.inventory_id, 'storage_location', old, label, 'moved to another box');
      toast(label ? `Moved to ${label} ✓` : 'Taken out of its box ✓'); moveBoxFor = null; autoSyncSoon(); route();
    };
    owned.forEach((c, i) => {
      if (owned.length > 1) moveCard.append(h('p', { class: 'muted small', style: 'margin:var(--sp-12) 0 0' }, `Copy ${i + 1} · now ${c.storage_location || 'no box'}`));
      moveCard.append(h('div', { class: 'chips', style: 'margin:var(--sp-8) 0' },
        used.map(([label, n]) => { const nm = names.get(label.toLowerCase())?.box_name; const on = sameBox(label, c.storage_location);
          return h('button', { type: 'button', class: `chip ${on ? 'on' : ''}`, 'aria-pressed': on ? 'true' : 'false', onclick: () => moveCopy(c, label) }, [label, nm].filter(Boolean).join(' · ') + ` (${n})`); }),
        h('button', { type: 'button', class: 'chip', onclick: async () => moveCopy(c, await newBox()) }, icon('plus'), 'New box'),
        c.storage_location ? h('button', { type: 'button', class: 'chip', onclick: () => moveCopy(c, '') }, 'No box') : null));
    });
    moveCard.append(h('button', { type: 'button', class: 'ghost small', onclick: () => { moveBoxFor = null; route(); } }, 'Cancel'));
    v.append(moveCard);
  }
  if (m.deleted_at) v.append(h('div', { class: 'banner warn' }, h('div', { class: 'hd' }, 'Removed: hidden from your garage.'),
    h('button', { type: 'button', class: 'small', style: 'margin-top:var(--sp-8)', onclick: restore }, 'Restore to garage')));
  async function restore() { await store.update('models', modelId, { deleted_at: '' }); await store.logChange('models', modelId, 'deleted_at', m.deleted_at, '', 'restored in app'); toast('Restored ✓'); route(); autoSyncSoon(); }
  if (rec.conflict) renderConflict(v, rec);
  if (rec.lastError) v.append(h('div', { class: 'banner bad' }, `Last sync error: ${rec.lastError}`));

  // Photos (audit I2): tap a photo to change its label, make it the main photo, or remove it.
  if (selectedPhoto.model !== modelId) selectedPhoto = { model: modelId, id: null };
  const heroP = photos.find(p => p.photo_id === (selectedPhoto.id || m.primary_photo_id)) || photos.find(p => p.shot_role === 'box_front') || photos[0];
  if (heroP) {
    const himg = h('img', { alt: SHOT_ROLES[heroP.shot_role]?.label || 'Photo' }); photoUrl(heroP, 'display').then(u => { if (u) himg.src = u; });
    const hero = h('div', { class: 'pdp-hero' }, himg);
    // Before / after (s1-0.71.0): only when enhancing is on and the photo was actually changed
    if (enhanceOn() || lookFor(heroP.photo_id)) {
      const tog = h('button', { type: 'button', class: 'enhtog small', hidden: true });
      const paint = () => { const off = enhanceOffSet().has(heroP.photo_id); tog.replaceChildren(...(off ? [icon('sparkle'), 'Enhance'] : ['Show original'])); tog.setAttribute('aria-pressed', off ? 'false' : 'true'); };
      tog.onclick = () => { setPhotoEnhance(heroP.photo_id, enhanceOffSet().has(heroP.photo_id)); paint(); reEnhanceAll(); };
      const reveal = () => setTimeout(() => { if (himg.classList.contains('enh') || enhanceOffSet().has(heroP.photo_id)) { tog.hidden = false; paint(); } }, 0);
      himg.addEventListener('load', reveal); himg.addEventListener('smg-enh', reveal);
      hero.append(tog);
    }
    v.append(hero);
  }
  else v.append(h('div', { class: 'pdp-hero empty' }, icon('car'), h('span', { class: 'muted' }, 'No photo yet')));
  const gal = h('div', { class: 'gallery thumbs' });
  for (const p of photos.sort((a, b) => Object.keys(SHOT_ROLES).indexOf(a.shot_role) - Object.keys(SHOT_ROLES).indexOf(b.shot_role))) {
    const img = h('img', { alt: SHOT_ROLES[p.shot_role]?.label || 'Photo', class: p.crop_corners ? 'fit' : '' });
    photoUrl(p, 'display').then(u => { if (u) img.src = u; });
    const main = p.photo_id === m.primary_photo_id;
    gal.append(h('button', { type: 'button', class: `fig ${selectedPhoto.id === p.photo_id ? 'sel' : ''}`, 'aria-label': `Photo options: ${SHOT_ROLES[p.shot_role]?.label || p.shot_role}`,
      onclick: () => { selectedPhoto.id = selectedPhoto.id === p.photo_id ? null : p.photo_id; route(); } }, img,
      h('span', { class: 'cap' }, `${main ? '★ ' : ''}${SHOT_ROLES[p.shot_role]?.label || p.shot_role}${p.crop_corners ? ' · edited' : ''}${p.original_file_id ? '' : ' · waiting'}`)));
  }
  v.append(gal);
  const sp = photos.find(p => p.photo_id === selectedPhoto.id);
  if (sp) {
    const isMain = sp.photo_id === m.primary_photo_id;
    v.append(h('div', { class: 'card' }, h('h3', {}, 'This photo'),
      h('label', { class: 'f' }, 'Label'),
      h('select', { onchange: async (e) => { const role = e.target.value; await store.update('photos', sp.photo_id, { shot_role: role, photo_type: SHOT_ROLES[role].type }); await store.logChange('photos', sp.photo_id, 'shot_role', sp.shot_role, role, 'relabelled in app'); toast('Label changed ✓'); route(); autoSyncSoon(); } },
        Object.entries(SHOT_ROLES).map(([k, r]) => h('option', { value: k, selected: k === sp.shot_role ? true : undefined }, r.label))),
      h('div', { class: 'row', style: 'margin-top:var(--sp-12)' },
        h('button', { type: 'button', class: 'quiet', disabled: isMain ? true : undefined, onclick: async () => { await store.update('models', modelId, { primary_photo_id: sp.photo_id }); await store.logChange('models', modelId, 'primary_photo_id', m.primary_photo_id, sp.photo_id, 'main photo changed in app'); toast('Main photo set ✓'); route(); autoSyncSoon(); } }, isMain ? '★ Main photo' : 'Make main photo'),
        h('button', { type: 'button', class: 'ghost', onclick: async () => {
          if (!confirm(sp.original_file_id ? 'Remove this photo from the car?\n\nIt is hidden, and the copy in Drive stays there. You can restore it from Removed photos at the bottom of this page.' : 'Remove this photo from the car? (It is hidden; a photo that has not reached Drive yet cannot be brought back.)')) return;
          await store.archive('photos', sp.photo_id);
          if (!sp.original_file_id) for (const vv of ['original', 'display', 'thumb']) await blobs.remove(`${sp.photo_id}:${vv}`);
          if (isMain) { const next = photos.find(p => p.photo_id !== sp.photo_id && p.shot_role === 'box_front') || photos.find(p => p.photo_id !== sp.photo_id); await store.update('models', modelId, { primary_photo_id: next?.photo_id || '' }); }
          await store.logChange('photos', sp.photo_id, 'deleted_at', '', 'removed', 'photo removed in app');
          selectedPhoto.id = null; toast('Photo removed'); route(); autoSyncSoon();
        } }, 'Remove photo')),
      // Fine controls (s1-0.77.0, B 30 Nov): look sliders and rotation by the degree
      h('div', { class: 'row', style: 'margin-top:var(--sp-12)' },
        h('a', { class: 'btn quiet lookbtn', href: `#/look/${encodeURIComponent(sp.photo_id)}` }, icon('sliders'), `Adjust look${lookFor(sp.photo_id) ? ' · edited' : ''}`),
        h('a', { class: 'btn quiet finerotbtn', href: `#/rotate/${encodeURIComponent(sp.photo_id)}` }, icon('ruler'), 'Fine rotate')),
      h('div', { class: 'row rotrow', style: 'margin-top:var(--sp-12)' },
        ...[[-1, '↺ 90° left'], [1, '90° right ↻']].map(([dir, label]) => h('button', { type: 'button', class: 'quiet', onclick: async (e) => {
          e.target.disabled = true; e.target.textContent = 'Rotating…';
          try { if (await rotatePhoto(sp, dir)) toast('Rotated ✓ The original is kept.', 2000); } catch (err) { toast(`Couldn't rotate: ${err.message}`, 4000, 'bad'); }
          route();
        } }, label))),
      h('div', { class: 'row', style: 'margin-top:var(--sp-12)' },
        h('a', { class: 'btn quiet', href: `#/crop/${encodeURIComponent(sp.photo_id)}` }, sp.crop_corners ? 'Adjust straightening' : 'Crop / straighten'),
        sp.crop_corners ? h('button', { type: 'button', class: 'ghost', onclick: async () => {
          await store.update('photos', sp.photo_id, { crop_corners: '', cropped_file_id: '' });
          await store.logChange('photos', sp.photo_id, 'crop_corners', sp.crop_corners, '', 'straightening undone in app');
          for (const k of ['cropped', 'cropthumb']) { await blobs.remove(`${sp.photo_id}:${k}`); urlCache.delete(`${sp.photo_id}:${k}`); }
          toast('Back to the original photo'); route(); autoSyncSoon();
        } }, 'Back to original') : null)));
  }
  const roleSel = h('select', { style: 'flex:2' }, Object.entries(SHOT_ROLES).map(([k, r]) => h('option', { value: k }, r.label)));
  v.append(h('div', { class: 'row', style: 'margin-top:var(--sp-8)' }, roleSel, h('button', { class: 'quiet', style: 'flex:1', onclick: async () => {
    const [f] = await pickPhoto({ camera: true }); if (!f) return;
    const prep = await preparePhoto(f);
    const role = roleSel.value; const photoId = newId('photos');
    const items = await savePhotoRecords(modelId, { [role]: { photoId, prep, capturedAt: new Date().toISOString() } });
    items[0].fields.is_primary = 'no';
    await store.createMany(items);
    const bc = await barcodeFromPhoto(modelId, f, photoId, role);
    toast(bc ? `Photo added · barcode ${bc} read ✓` : 'Photo added'); route(); autoSyncSoon();
  } }, icon('plus'), 'Photo')));
  const facts = [plural(owned.length, 'copy', 'copies'), ...new Set(owned.map(i => ({ sealed: 'Sealed', opened: 'Opened', loose: 'Loose' }[i.packaging_state])).filter(Boolean)),
    ...new Set(owned.map(i => i.storage_location).filter(Boolean)), idfs.find(i => i.identifier_type === 'barcode')?.value_raw ? `Barcode ${idfs.find(i => i.identifier_type === 'barcode').value_raw}` : null,
    m.completeness_status === 'complete' ? 'Complete' : 'Quick entry'].filter(Boolean);
  // Colour (B, 24 Nov): swatch row; Gemini's colour offered when none is set yet.
  if (!m.deleted_at) {
    const ai = aiAll.family ? aiAll : null;
    const cBlock = h('div', { class: 'colourblock' },
      h('div', { class: 'row', style: 'align-items:center;gap:var(--sp-8)' }, h('span', { class: 'f', style: 'margin:0' }, 'Colour'),
        m.colour_family ? h('span', { class: 'muted' }, [familyLabel(m.colour_family), m.colour_name && m.colour_name.toLowerCase() !== familyLabel(m.colour_family).toLowerCase() ? m.colour_name : ''].filter(Boolean).join(' · ')) : h('span', { class: 'muted' }, 'not set')),
      !m.colour_family && ai ? h('div', { class: 'aicolour' }, h('span', { class: 'dot', style: `background:${familySwatch(ai.family)}` }), `Gemini said: ${ai.name}`,
        h('button', { type: 'button', class: 'quiet small', onclick: async () => { await setColour(modelId, ai.family, ai.name, 'colour from Gemini, confirmed'); colourOpenFor = null; toast(`Colour: ${familyLabel(ai.family)} ✓`); route(); } }, `Use ${familyLabel(ai.family)}`)) : null,
      colourOpenFor === modelId ? swatchRow(m.colour_family, async (k) => { await setColour(modelId, k === m.colour_family ? '' : k, k === m.colour_family ? '' : (ai?.family === k ? ai.name : ''), 'colour set in app'); colourOpenFor = null; route(); }) : null);
    var colourBlock = cBlock;
  }
  v.append(h('div', { class: 'facts' }, facts.map(t => /^Box /.test(t) ? h('a', { class: 'fact', href: '#/', onclick: (e) => { e.preventDefault(); garageFilter = 'all'; garageSearch = t; location.hash = '#/'; } }, icon('box'), t) : h('span', { class: 'fact' }, t))));

  // shown under the name only while the picker is open, or while Gemini's colour waits for a tap
  if (typeof colourBlock !== 'undefined' && colourBlock && (colourOpenFor === modelId || (!m.colour_family && aiAll.family))) colourSlot.append(colourBlock);
  // Editable product fields
  // Typed edits are saved before any navigation or redraw (audit I1): see leaveHooks in route().
  const barcodes = idfs.filter(i => i.identifier_type === 'barcode');
  const bc0 = barcodes[0];
  const sc0 = idfs.find(i => i.identifier_type === 'second_code'); // s1-0.45.0: e.g. Hot Wheels "-4B10" under the code
  const f = { line_id: m.line_id || '', display_name: m.display_name || '', brand_id: m.brand_id || '', scale_id: m.scale_id || '', product_code: m.product_code || '', variant: m.variant || '', series: m.series || '', notes: m.notes || '', barcode: bc0?.value_raw || '', barcode_absent: m.barcode_absent || '', code_absent: m.code_absent || '', second_code: sc0?.value_raw || '' };
  let productDirty = false;
  const set = (k) => (e) => { f[k] = e.target.value; productDirty = true; markDirty(); };
  const markDirty = () => $('#pdpSave')?.classList.remove('quiet');
  const form = h('div', { class: 'card', id: 'pdpDetails' }, h('h3', {}, 'Details'));
  const field = (label, el) => form.append(h('label', { class: 'f' }, label), el);
  field('Name', h('input', { value: f.display_name, oninput: set('display_name') }));
  field('Brand', h('select', { onchange: async (e) => { const v = e.target.value; const id = v.startsWith('known:') || v === '__new' ? await pickedBrandId(v, ref.brands, e.target) : v; if (v && !id) { e.target.value = f.brand_id; return; } if (f.brand_id !== id) f.line_id = ''; f.brand_id = id; productDirty = true; markDirty(); drawLine(); } }, brandOptions(ref.brands, f.brand_id, '—')));
  field('Scale', h('select', { onchange: set('scale_id') }, h('option', { value: '' }, '—'), ref.scales.map(s => h('option', { value: s.scale_id, selected: s.scale_id === f.scale_id ? true : undefined }, s.label))));
  // "No product code on this box" (s1-0.58.0, B 28 Nov): some boxes print no code at all. Shown only while the code is
  // empty; typing a code clears it on save. Stops To check / Data health / Ask Gemini again treating the car as unfinished.
  const noCode = h('label', { class: 'checkline', style: 'display:flex;gap:var(--sp-8);align-items:center;margin:-4px 0 var(--sp-12)' },
    h('input', { type: 'checkbox', 'aria-label': 'No product code on this box', checked: f.code_absent === 'yes' ? true : undefined, onchange: (e) => { f.code_absent = e.target.checked ? 'yes' : ''; productDirty = true; markDirty(); } }),
    'No product code printed on this box? Tick so the app stops asking.');
  const showNoCode = () => { noCode.style.display = String(f.product_code || '').trim() ? 'none' : 'flex'; };
  field('Product code (exactly as printed)', h('input', { value: f.product_code, autocapitalize: 'characters', oninput: (e) => { set('product_code')(e); drawLine(); showNoCode(); } }));
  form.append(noCode); showNoCode();
  // Product line (s1-0.47.0): lines of the chosen brand; a hint when the code starts like a known line (one tap)
  const lineWrap = h('div');
  form.append(h('label', { class: 'f' }, 'Product line (optional)'), lineWrap);
  function drawLine() {
    const mine = ref.lines.filter(l => l.brand_id === f.brand_id && !l.deleted_at).sort((a, b) => a.name.localeCompare(b.name));
    const sel = h('select', { 'aria-label': 'Product line', disabled: f.brand_id ? undefined : true, onchange: async (e) => {
      if (e.target.value === '__new') { const t = prompt('New product line for this brand (e.g. Silver Series, Premium):', ''); const l = t ? await newLine(f.brand_id, t) : null; if (l) { ref.lines.push(l); f.line_id = l.line_id; productDirty = true; markDirty(); } drawLine(); return; }
      f.line_id = e.target.value; productDirty = true; markDirty(); drawLine(); } },
      h('option', { value: '' }, f.brand_id ? (mine.length ? 'No line' : 'No lines yet for this brand') : 'Choose a brand first'),
      mine.map(l => h('option', { value: l.line_id, selected: l.line_id === f.line_id ? true : undefined }, l.name)),
      f.brand_id ? h('option', { value: '__new' }, icon('plus'), 'New line…') : null);
    const hint = !f.line_id ? suggestLine(f.product_code, mine) : null;
    lineWrap.replaceChildren(sel, ...(hint ? [h('div', { class: 'banner info', style: 'margin-top:var(--sp-8)' }, `Code starts like ${hint.name} (${hint.code_prefix_hint}…). `,
      h('button', { type: 'button', class: 'small quiet', onclick: () => { f.line_id = hint.line_id; productDirty = true; markDirty(); drawLine(); } }, `Set ${hint.name}`))] : [])); // spread: replaceChildren would print a null as the text "null"
  }
  // Progressive disclosure: the less-used fields fold away while empty; anything already filled stays visible.
  const moreBox = h('details', { class: 'more inner', open: (f.variant || f.series || f.notes || f.barcode || f.barcode_absent || f.second_code || garageFilter === 'nobarcode') ? true : undefined }, h('summary', {}, 'More details', h('span', { class: 'muted', style: 'font-weight:400' }, 'variant, series, notes, barcode, second code')));
 drawLine();
  form.append(moreBox);
  const field2 = (label, el) => moreBox.append(h('label', { class: 'f' }, label), el);
  field2('Variant / colour', h('input', { value: f.variant, oninput: set('variant') }));
  field2('Series', h('input', { value: f.series, oninput: set('series') }));
  field2('Notes', h('textarea', { oninput: set('notes') }, f.notes));
  // Barcode can be corrected (audit I2), with the same check-digit warning as quick capture.
  const bcWarn = h('div', { class: 'muted' });
  const bcCheck = () => { const ok = gtinCheckOk(f.barcode); bcWarn.textContent = f.barcode.trim() && ok === false ? '⚠ These digits don\'t add up (check digit). Please re-check.' : ''; bcWarn.style.color = 'var(--warn)'; };
  // "No barcode on this box" only shows while the barcode is empty (B, 25 Nov: next to a real barcode it read like a claim)
  const noBc = h('label', { class: 'checkline', style: 'display:flex;gap:var(--sp-8);align-items:center;margin-top:var(--sp-8)' },
    h('input', { type: 'checkbox', 'aria-label': 'No barcode on this box', checked: f.barcode_absent === 'yes' ? true : undefined, onchange: (e) => { f.barcode_absent = e.target.checked ? 'yes' : ''; productDirty = true; markDirty(); } }),
    'No barcode on this box? Tick so the app stops asking.');
  const showNoBc = () => { noBc.style.display = String(f.barcode || '').trim() ? 'none' : 'flex'; };
  field2('Barcode', h('input', { inputmode: 'numeric', value: f.barcode, placeholder: 'None yet', oninput: (e) => { set('barcode')(e); bcCheck(); showNoBc(); } }));
  moreBox.append(bcWarn); bcCheck();
  // Shared barcode note (s1-0.65.0): say so when this barcode is on cars with other codes.
  const bcShared = h('div', { class: 'muted small sharedbc' });
  moreBox.append(bcShared);
  Promise.all([store.list('models'), store.list('product_identifiers')]).then(([ms, is]) => {
    const b = barcodeCmp(f.barcode); if (!b || !sharedBarcodes(ms, is).has(b)) return;
    const others = new Set(is.filter(i => !i.deleted_at && i.identifier_type === 'barcode' && (i.value_cmp || barcodeCmp(i.value_raw)) === b && i.model_id !== m.model_id).map(i => i.model_id));
    const n = ms.filter(x => !x.deleted_at && others.has(x.model_id)).length;
    bcShared.textContent = `Shared barcode: also on ${plural(n, 'other car', 'other cars')} with a different code (likely an importer's sticker), so it isn't used to spot duplicates. The product code is.`;
  });
  moreBox.append(noBc); showNoBc();
  if (barcodes.length > 1) moreBox.append(h('p', { class: 'muted' }, `Other barcodes: ${barcodes.slice(1).map(i => i.value_raw).join(', ')}`));
  // Second code (s1-0.45.0): a smaller code printed near the product code (Hot Wheels "-4B10"). Kept exactly as
  // printed, separate from the product code, never used for the duplicate check (D11: alternate identifiers apart).
  field2('Second code on the box (optional)', h('input', { value: f.second_code, autocapitalize: 'characters', placeholder: 'e.g. -4B10', 'aria-label': 'Second code', oninput: set('second_code') }));
  moreBox.append(h('p', { class: 'muted small', style: 'margin:var(--sp-4) 0 0' }, 'A smaller code near the product code. Kept separate: it never changes the product code or the duplicate check.'));
  async function saveSecondCode() {
    const nv = f.second_code.trim(), ov = sc0?.value_raw || '';
    if (nv === ov) return;
    const fields = { value_raw: nv, value_cmp: codeCmp(nv), source: 'typed' };
    if (sc0 && nv) await store.update('product_identifiers', sc0.identifier_id, fields);
    else if (sc0) await store.archive('product_identifiers', sc0.identifier_id);
    else await store.create('product_identifiers', { model_id: modelId, identifier_type: 'second_code', ...fields });
    await store.logChange('models', modelId, 'second_code', ov, nv, 'edited in app');
  }
  async function saveBarcode() {
    const nb = f.barcode.trim(), ob = bc0?.value_raw || '';
    if (nb === ob) return;
    const ck = gtinCheckOk(nb), fields = { value_raw: nb, value_cmp: barcodeCmp(nb), check_digit_ok: ck === null ? '' : (ck ? 'yes' : 'no'), barcode_format: '', source: 'typed' };
    if (bc0 && nb) await store.update('product_identifiers', bc0.identifier_id, fields);
    else if (bc0) await store.archive('product_identifiers', bc0.identifier_id);
    else await store.create('product_identifiers', { model_id: modelId, identifier_type: 'barcode', ...fields });
    await store.logChange('models', modelId, 'barcode', ob, nb, 'edited in app');
  }
  async function saveProduct() {
    await saveBarcode();
    await saveSecondCode();
    const brand = ref.brands.find(b => b.brand_id === f.brand_id);
    const ns = assignNamespace(brand, null);
    const { barcode: _bc, second_code: _sc, ...fields } = f;
    if (f.product_code.trim()) f.code_absent = ''; // a typed code wins over "no code on this box"
    const patch = { ...fields, code_absent: f.code_absent || '', product_code: f.product_code.trim(), product_code_cmp: codeCmp(f.product_code), printed_brand_text: m.printed_brand_text || brand?.name || '',
      code_namespace_type: ns.type, code_namespace_id: ns.id, namespace_status: ns.status };
    patch.duplicate_check_status = duplicateCheckStatus(patch);
    for (const k of ['brand_id', 'product_code', 'line_id', 'code_absent']) if (String(m[k] || '') !== String(patch[k] || '')) await store.logChange('models', modelId, k, m[k], patch[k], 'edited in app');
    await store.update('models', modelId, patch);
    Object.assign(m, patch); productDirty = false;
    if (bc0) bc0.value_raw = f.barcode.trim();
  }
  form.append(h('div', { class: 'row', style: 'margin-top:var(--sp-12)' },
    h('button', { id: 'pdpSave', class: 'quiet', onclick: async () => { if (!productDirty) { toast('Nothing changed'); return; } await saveProduct(); toast('Saved ✓'); route(); autoSyncSoon(); } }, 'Save'),
    h('button', { class: m.completeness_status === 'complete' ? 'quiet' : 'ghost', onclick: async () => {
      if (productDirty) await saveProduct();
      await store.update('models', modelId, { completeness_status: m.completeness_status === 'complete' ? 'quick' : 'complete' }); route(); autoSyncSoon();
    } }, m.completeness_status === 'complete' ? 'Mark as quick' : 'Mark complete')));
  v.append(form);
  const copies = [];
  // Copies header with ＋ Add a copy (B, 24 Nov: "I buy another one later")
  if (!m.deleted_at) v.append(h('div', { class: 'row copyhead' },
    h('h3', {}, owned.length === 1 ? '1 copy' : `${owned.length} copies`),
    h('button', { type: 'button', class: 'quiet small', onclick: async () => {
      const { n, box } = await addCopy(modelId); toast(`Copy ${n} added${box ? ` to ${box}` : ''} ✓ · set its box, state and price below`, 3500); route();
    } }, icon('plus'), 'Add a copy')));

  // Copies (physical)
  const allTx = await store.list('transactions');
  for (const [idx, c] of inv.entries()) {
    const cf = { ownership_status: c.ownership_status, packaging_state: c.packaging_state, condition: c.condition, packaging_condition: c.packaging_condition, storage_location: c.storage_location, purchase_price: c.purchase_price, purchase_date: c.purchase_date, purchase_source: c.purchase_source };
    const cc = { dirty: false };
    const csum = [c.storage_location, { sealed: 'sealed', opened: 'opened', loose: 'loose' }[c.packaging_state], c.purchase_price ? `₹${c.purchase_price}` : 'price unknown', c.ownership_status !== 'Owned' ? c.ownership_status : ''].filter(Boolean).join(' · ');
    const card = h('details', { class: 'card more copy' }, h('summary', {}, `${inv.length > 1 ? `Copy ${idx + 1} of ${inv.length}` : 'Your copy'}`, h('span', { class: 'muted', style: 'font-weight:400' }, csum)));
    const add = (label, el) => card.append(h('label', { class: 'f' }, label), el);
    const sel = (key, opts) => h('select', { onchange: e => { cf[key] = e.target.value; cc.dirty = true; } }, h('option', { value: '' }, '— unknown —'), opts.map(o => h('option', { value: o, selected: o === cf[key] ? true : undefined }, o)));
    add('Status', sel('ownership_status', ['Owned', 'Sold', 'Gifted', 'Traded', 'Missing']));
    add('Box', sel('packaging_state', ['sealed', 'opened', 'loose']));
    add('Condition', sel('condition', CONDITIONS));
    add('Box condition', sel('packaging_condition', CONDITIONS));
    add('Storage box / place', h('input', { value: cf.storage_location, placeholder: 'e.g. Box 12', oninput: e => { cf.storage_location = e.target.value; cc.dirty = true; } }));
    add('Price paid (₹) — leave empty if unknown', h('input', { inputmode: 'decimal', value: cf.purchase_price, placeholder: 'Unknown', oninput: e => { cf.purchase_price = e.target.value; cc.dirty = true; } }));
    add('Date bought — leave empty if unknown', h('input', { type: 'date', value: cf.purchase_date, oninput: e => { cf.purchase_date = e.target.value; cc.dirty = true; } }));
    add('Bought from', h('input', { value: cf.purchase_source, oninput: e => { cf.purchase_source = e.target.value; cc.dirty = true; } }));
    // MRP on the India import sticker (s1-0.84.0): a retail reference, kept apart from the price paid
    cf.mrp_reference_amount = c.mrp_reference_amount || '';
    add('MRP on the sticker (₹) — retail reference, not what you paid', h('input', { inputmode: 'decimal', class: 'mrpin', value: cf.mrp_reference_amount, placeholder: 'No sticker / unknown', oninput: e => { cf.mrp_reference_amount = e.target.value; cc.dirty = true; } }));
    // quiet = saving on the way out: an invalid price is left unchanged, everything else is kept.
    cc.save = async (quiet) => {
      let price = String(cf.purchase_price || '').replace(/[^\d.]/g, '');
      if (cf.purchase_price && price === '') {
        toast('Price must be a number (or empty for unknown) — price not saved', 3500, 'warn');
        if (!quiet) return false;
        price = c.purchase_price || '';
      }
      let mrp = String(cf.mrp_reference_amount || '').trim();
      if (mrp) { const n = normaliseMrp(mrp); if (n == null) { toast('MRP must be an amount like 799 (or empty) — MRP not saved', 3500, 'warn'); if (!quiet) return false; mrp = c.mrp_reference_amount || ''; } else mrp = String(n); }
      if (mrp !== String(c.mrp_reference_amount || '')) await store.logChange('inventory', c.inventory_id, 'mrp_reference_amount', c.mrp_reference_amount || '', mrp, 'MRP edited in app');
      await store.update('inventory', c.inventory_id, { ...cf, storage_location: canonBox(cf.storage_location), purchase_price: price, mrp_reference_amount: mrp, mrp_reference_currency: mrp ? 'INR' : '', purchase_date_precision: cf.purchase_date ? 'day' : 'unknown', acquisition_type: price ? 'Purchase' : c.acquisition_type });
      cc.dirty = false;
      return true;
    };
    copies.push(cc);
    card.append(h('div', { class: 'row', style: 'margin-top:var(--sp-12)' },
      h('button', { onclick: async () => { if (await cc.save(false)) { toast('Copy saved ✓'); route(); autoSyncSoon(); } } }, 'Save copy'),
      inv.length > 1 ? h('button', { class: 'ghost small', onclick: async () => {
        if (!confirm('Remove this copy (added by mistake)?\n\nIt goes to "Removed copies" at the bottom of this page, where you can restore it. If you sold or gave it away, set Status to Sold or Gifted instead, so your history stays right.')) return;
        await store.archive('inventory', c.inventory_id);
        await store.logChange('inventory', c.inventory_id, 'deleted_at', '', 'archived', 'copy removed');
        toast('Copy removed · restore it from Removed copies below'); route(); autoSyncSoon();
      } }, 'Remove this copy') : null));
    card.append(moneyBlock(c, allTx.filter(t => t.inventory_id === c.inventory_id)));
    v.append(card);
  }
  // Removed photos (s1-0.104.0, audit 7 Dec P1 #5): photos removed here or in the Photo run come back. A retaken photo is not listed
  // (its replacement is the photo now), and a photo that never reached Drive cannot come back (its local copy is deleted on removal).
  const goneShots = (await store.list('photos', { includeDeleted: true })).filter(p => p.model_id === modelId && p.deleted_at && p.original_file_id);
  if (goneShots.length && !m.deleted_at) {
    const log = (await store.list('change_log')).filter(c => c.entity === 'photos' && c.field === 'deleted_at' && /^photo removed in/.test(c.reason || ''));
    const byPhoto = new Map(log.map(c => [c.record_id, c]));
    const back = goneShots.filter(p => byPhoto.has(p.photo_id));
    if (back.length) v.append(h('details', { class: 'card more removedphotos' }, h('summary', {}, `Removed photos (${back.length})`),
      ...back.map(p => h('div', { class: 'row', style: 'margin-top:var(--sp-8)' },
        h('span', { class: 'small', style: 'flex:1' }, `${SHOT_ROLES[p.shot_role]?.label || 'Photo'} · removed ${fmtDay(p.deleted_at)}`),
        h('button', { type: 'button', class: 'small quiet', onclick: async () => {
          await store.update('photos', p.photo_id, { deleted_at: '' });
          await store.logChange('photos', p.photo_id, 'deleted_at', p.deleted_at, '', 'photo restored');
          toast('Photo restored ✓'); route(); autoSyncSoon();
        } }, 'Restore')))));
  }
  // Removed copies (s1-0.82.0, audit 7 Dec P1 #5: every reversible action has a way back)
  const gone = (await store.list('inventory', { includeDeleted: true })).filter(i => i.model_id === modelId && i.deleted_at);
  if (gone.length && !m.deleted_at) v.append(h('details', { class: 'card more removedcopies' }, h('summary', {}, `Removed copies (${gone.length})`),
    ...gone.map((c, k) => h('div', { class: 'row', style: 'margin-top:var(--sp-8)' },
      h('span', { class: 'small', style: 'flex:1' }, [`Copy ${k + 1}`, c.storage_location, c.purchase_price ? `${c.currency || '₹'} ${c.purchase_price}` : ''].filter(Boolean).join(' · ')),
      h('button', { type: 'button', class: 'small quiet', onclick: async () => {
        await store.update('inventory', c.inventory_id, { deleted_at: '' });
        await store.logChange('inventory', c.inventory_id, 'deleted_at', c.deleted_at, '', 'copy restored');
        toast('Copy restored ✓'); route(); autoSyncSoon();
      } }, 'Restore')))));
  const dirtyHere = () => productDirty || copies.some(x => x.dirty);
  itemDirty = dirtyHere;
  leaveHooks.push(async () => {
    if (!dirtyHere()) return; // checks this page's own state (route() resets itemDirty before hooks run)
    if (productDirty) await saveProduct();
    for (const x of copies) if (x.dirty) await x.save(true);
    toast('Your changes were saved ✓');
    autoSyncSoon();
  });
  if (!m.deleted_at) v.append(await valueCard(m, ref, inv));
  v.append(h('details', { class: 'card more' }, h('summary', {}, 'Record info'), h('dl', { class: 'kv' },
    h('dt', {}, 'Duplicate check'), h('dd', {}, { checkable: 'Checkable', not_checkable: 'Not checkable yet (no code)', needs_review: 'Brand needs review' }[m.duplicate_check_status] || m.duplicate_check_status),
    h('dt', {}, 'Added'), h('dd', {}, new Date(m.created_at).toLocaleString()),
    h('dt', {}, 'Sync'), h('dd', {}, rec.dirty ? 'Waiting to sync' : 'Synced'),
    h('dt', {}, 'ID'), h('dd', { class: 'muted' }, m.model_id)),
    !m.deleted_at ? h('button', { type: 'button', class: 'quiet small', style: 'margin-top:var(--sp-12)', onclick: () => { mergeFor = modelId; route(); } }, 'Merge with another entry…') : null));
  if (!m.deleted_at && mergeFor === modelId) v.append(await mergePanel(m, ref));
  v.append(m.deleted_at ? h('button', { class: 'wide', onclick: restore }, 'Restore to garage')
    : h('button', { class: 'ghost wide', onclick: archiveModel }, 'Remove from garage'));
  // Tablet / desktop (s1-0.40.0): photos on the left (sticky), name, actions and details on the right.
  if (wideLayout()) {
    const kids = [...v.children];
    const start = kids.findIndex(k => k.classList?.contains('pdp-hero'));
    const end = kids.indexOf(roleSel.closest('.row'));
    if (start >= 0 && end >= start) {
      const left = h('div', { class: 'pdp-left' }), right = h('div', { class: 'pdp-right' });
      kids.forEach((k, i) => (i >= start && i <= end ? left : right).append(k));
      v.append(h('div', { class: 'pdp-cols' }, left, right));
    }
  }
}

// ---------- To check (roadmap DR-0.2 next build #2) ----------
// One place for every gap, each opening the matching Garage list. Cheap checks only, so it stays fast at 1,000+ cars.
// Photo backup reminder (s1-0.60.0, D25 quarterly). The sheet's date is read once per session when signed in, so
// a backup marked on another device counts here too.
let photoSheetChecked = false;
async function photoBackupState() {
  let lastAt = await photoBackupLocal();
  if (!photoSheetChecked && hasToken() && navigator.onLine) {
    photoSheetChecked = true;
    try { const cfg = await getConfig(); if (cfg?.workbookId) { const sh = await photoBackupFromSheet(cfg); const nw = newest(lastAt, sh); if (nw && nw !== lastAt) { lastAt = nw; await meta.set('photoBackupAt', nw); } } } catch { /* offline or sheet unreachable: use this phone's date */ }
  }
  const photos = (await store.list('photos')).filter(p => !p.deleted_at && p.original_file_id);
  const firstPhotoAt = photos.reduce((a, p) => (!a || (p.created_at && p.created_at < a) ? p.created_at : a), '');
  return { lastAt, photos, ...photoBackupDue({ lastAt, firstPhotoAt }) };
}
const fmtDay = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

function photoBackupBlock(st) {
  const gb = folderSizeGB(st.photos);
  const size = gb >= 1 ? `about ${gb.toFixed(1)} GB` : `about ${Math.max(1, Math.round(gb * 1024))} MB`;
  const line = !st.dueAt ? 'Nothing to back up yet: no photos have been synced.'
    : st.due ? `⏰ Due${st.lastAt ? ` (last done ${fmtDay(st.lastAt)})` : ''}. Every ${EVERY_DAYS} days.`
    : `Next by ${fmtDay(st.dueAt)} (in ${plural(st.days, 'day', 'days')})${st.lastAt ? ` · last done ${fmtDay(st.lastAt)}` : ' · not done yet'}.`;
  return h('div', { class: 'photobackup', id: 'photobackup', style: 'margin-top:var(--sp-16)' },
    h('h3', {}, 'Photo backup'),
    h('p', { class: st.due ? '' : 'muted', style: 'margin:0 0 var(--sp-8)' }, line),
    st.dueAt ? h('details', { class: 'more', open: st.due ? true : undefined }, h('summary', {}, 'How (on a computer, ~10 minutes)'),
      h('ol', { class: 'small', style: 'margin:var(--sp-8) 0 var(--sp-8);padding-left:var(--sp-24)' },
        h('li', {}, 'Open drive.google.com on your computer.'),
        h('li', {}, 'Right-click the SCALE GARAGE folder → Download. Google zips it (', size, '; a big folder comes as several zip files).'),
        h('li', {}, 'Keep the zips off Google Drive: on the computer or an external drive. That copy is what protects you if the Google account is ever lost.'),
        h('li', {}, 'Come back here and tap "I\'ve downloaded them".')),
      h('p', { class: 'muted small', style: 'margin:0 0 var(--sp-8)' }, 'Google\'s menus may be worded slightly differently. Google Takeout (takeout.google.com → Drive) works too.')) : '',
    st.dueAt ? h('button', { type: 'button', class: st.due ? 'small' : 'small quiet', onclick: async (e) => {
      if (!confirm('Mark the photo backup as done today?\n\nOnly do this once the zip files are saved off Google Drive.')) return;
      e.target.disabled = true; const at = new Date().toISOString();
      let inSheet = false; try { if (hasToken()) inSheet = await recordPhotoBackup(await getConfig(), at); else await meta.set('photoBackupAt', at); } catch { await meta.set('photoBackupAt', at); }
      await store.logChange('workbook', (await getConfig())?.workbookId || 'local', 'last_photo_backup_at', st.lastAt || '', at, 'photo backup marked done');
      toast(inSheet ? 'Photo backup marked done ✓' : 'Marked done on this phone ✓ (saved to your sheet when you\'re signed in)', 4000); route();
    } }, 'I\'ve downloaded them') : '');
}

// Re-check barcodes on saved cars (s1-0.54.0, B 28 Nov); logic in recheck.js. Shown on Garage → To check → No barcode.
let recheckStop = false;
function recheckCard(redraw) {
  const card = h('div', { class: 'card recheck' });
  (async () => {
    const [models, ids, photos] = await Promise.all([store.list('models'), store.list('product_identifiers'), store.list('photos')]);
    // Photos already re-checked with this reader and nothing found aren't downloaded again (meta, per device)
    const done = new Set(await meta.get('recheckNone_v1', []));
    // s1-0.59.0: every photo that can carry a barcode (close-up, then extra sides); a car is offered again when it
    // gets a photo that hasn't been read yet (e.g. a Bottom photo added later)
    const all = recheckTargets(models, ids, photos, done), targets = all.filter(t => !t.done);
    const nPhotos = targets.reduce((a, t) => a + t.photos.length, 0);
    if (!all.length) { card.remove(); return; }
    if (!targets.length) { card.append(h('p', { class: 'muted small', style: 'margin:0' }, `${plural(all.length, 'car was', 'cars were')} already re-checked: no barcode found in their photos. Add a closer photo of the barcode, type it on the car page, or tick "No barcode on this box".`)); return; }
    const status = h('p', { class: 'muted small', 'aria-live': 'polite', style: 'margin:var(--sp-8) 0 0' });
    const stopBtn = h('button', { type: 'button', class: 'small quiet', hidden: true, onclick: () => { recheckStop = true; stopBtn.disabled = true; stopBtn.textContent = 'Stopping…'; } }, 'Stop');
    const go = h('button', { type: 'button', class: 'small', onclick: async () => {
      recheckStop = false; go.disabled = true; stopBtn.hidden = false;
      const owners = new Map(); ids.filter(i => !i.deleted_at && i.identifier_type === 'barcode' && i.value_cmp).forEach(i => owners.set(i.value_cmp, i.model_id));
      const sum = await runRecheck(targets, {
        getOriginal: async (p) => { // on the phone if not yet synced; otherwise fetched from Drive (signs in once if needed)
          const local = await blobs.get(`${p.photo_id}:original`); if (local) return local;
          if (!p.original_file_id || !navigator.onLine) return null;
          if (!hasToken()) await signIn();
          return drive.download(p.original_file_id);
        },
        scan: (b) => scanPhoto(b),
        cmp: barcodeCmp, checkOk: gtinCheckOk,
        otherOwner: (cmp, mid) => { // a different code means a shared barcode, not a clash (s1-0.65.0)
          const o = owners.get(cmp); if (!o || o === mid) return null;
          const mc = codeCmp(models.find(x => x.model_id === mid)?.product_code), oc = codeCmp(models.find(x => x.model_id === o)?.product_code);
          return mc && oc && mc !== oc ? null : { model_id: o };
        },
        save: async (m, f, p) => {
          await store.create('product_identifiers', { model_id: m.model_id, identifier_type: 'barcode', value_raw: f.raw, value_cmp: f.cmp, barcode_format: f.format, check_digit_ok: f.checkOk === null ? '' : (f.checkOk ? 'yes' : 'no'), source: 'rear_photo_recheck', evidence_photo_id: p.photo_id });
          await store.logChange('models', m.model_id, 'barcode', '', f.raw, `read again from the ${(SHOT_ROLES[p.shot_role]?.label || 'barcode').toLowerCase()} photo (re-check)`);
          owners.set(f.cmp, owners.get(f.cmp) || m.model_id);
        },
        onProgress: ({ i, n, found }) => { status.textContent = `Checking ${i} of ${n}… found ${found}`; },
        onNone: (p) => done.add(p.photo_id),
        stopped: () => recheckStop,
      });
      await meta.set('recheckNone_v1', [...done]);
      toast(recheckSummary(sum), 6000);
      if (sum.found) autoSyncSoon();
      redraw();
    } }, icon('refresh'), `Re-check ${plural(targets.length, 'car', 'cars')}`);
    const skipped = all.length - targets.length;
    card.append(
      h('p', { style: 'margin:0' }, h('b', {}, 'Barcode missed?'), ' The app reads photos better since s1-0.53.0. Re-check these cars\' barcode close-up and any extra side photos (Back, Bottom, End, Top); the first barcode found is added, never replaces one.'),
      h('p', { class: 'muted small', style: 'margin:var(--sp-4) 0 var(--sp-8)' }, `${plural(nPhotos, 'photo', 'photos')} to read at most; synced ones are downloaded from your Drive (about 3 MB each, up to ~${Math.max(1, Math.round(nPhotos * 2.9))} MB) and not kept on the phone. Best on Wi-Fi.`),
      h('div', { class: 'row', style: 'gap:var(--sp-8);justify-content:flex-start' }, go, stopBtn), status,
      skipped ? h('p', { class: 'muted small', style: 'margin:var(--sp-8) 0 0' }, `${plural(skipped, 'other car was', 'other cars were')} already re-checked: no barcode found.`) : '');
  })().catch(() => card.remove());
  return card;
}

const CHECKS = [
  ['nobrand', 'No brand', (m) => !m.brand_id],
  ['noscale', 'No scale', (m) => !m.scale_id],
  ['nocode', 'No product code', (m) => !String(m.product_code || '').trim() && m.code_absent !== 'yes'],
  // a box with no barcode printed on it is marked on the car page and leaves this list
  ['nobarcode', 'No barcode', (m, x) => !x.withBarcode.has(m.model_id) && m.barcode_absent !== 'yes'],
  ['nobox', 'Not in a storage box', (m, x) => x.ownedNoBox.has(m.model_id)],
  ['nocolour', 'No colour', (m) => !m.colour_family],
  ['nophoto', 'Missing front or barcode photo', (m, x) => !x.bothPhotos.has(m.model_id)],
  ['dupes', 'Possible duplicates', (m, x) => x.dupes.has(m.model_id)],
];
function checkContext(models, inventory, ids, photos = []) {
  const roles = new Map(); for (const p of photos) if (!p.deleted_at && p.model_id) (roles.get(p.model_id) || roles.set(p.model_id, new Set()).get(p.model_id)).add(p.shot_role);
  const bothPhotos = new Set([...roles].filter(([, r]) => r.has('box_front') && r.has('box_rear')).map(([k]) => k));
  const owned = inventory.filter(i => i.ownership_status === 'Owned' && !i.deleted_at);
  const ownedNoBox = new Set(owned.filter(i => !String(i.storage_location || '').trim()).map(i => i.model_id));
  // possible duplicates: two or more entries sharing a code, a barcode or a name (years ignored)
  const groups = new Map(); const add = (k, mid) => { if (!k) return; (groups.get(k) || groups.set(k, new Set()).get(k)).add(mid); };
  for (const m of models) { add(m.product_code_cmp && `c:${m.product_code_cmp}`, m.model_id); add(nameKey(m.display_name) && `n:${nameKey(m.display_name)}`, m.model_id); }
  for (const i of ids) if (i.identifier_type === 'barcode' && !i.deleted_at) add(`b:${i.value_cmp || i.value_raw}`, i.model_id);
  const live = new Set(models.map(m => m.model_id)); const dupes = new Set();
  for (const g of groups.values()) { const inG = [...g].filter(x => live.has(x)); if (inG.length > 1) inG.forEach(x => dupes.add(x)); }
  const withBarcode = new Set(ids.filter(i => i.identifier_type === 'barcode' && !i.deleted_at && String(i.value_raw || '').trim()).map(i => i.model_id));
  return { ownedNoBox, dupes, withBarcode, bothPhotos };
}

// ---------- Brands screen (roadmap DR-0.2 next build #3) ----------
// Rename, merge look-alikes, mark checked. Printed brand text on each car is never changed (D10.1 rule 1);
// an old or merged name is kept as an alias so it is still recognised; every change is logged.
let brandOpen = null;
async function addBrandAlias(text, brandId) {
  const t = String(text || '').trim(); if (!t) return;
  const al = await store.list('aliases');
  if (al.some(a => a.target_type === 'brand' && a.target_id === brandId && a.alias_cmp === normName(t))) return;
  await store.create('aliases', { alias_text: t, alias_cmp: normName(t), target_type: 'brand', target_id: brandId, source: 'brands screen' });
}
async function mergeBrand(fromId, toId) {
  const ref = await refData();
  const from = ref.brands.find(b => b.brand_id === fromId), to = ref.brands.find(b => b.brand_id === toId);
  const models = (await store.list('models')).filter(m => m.brand_id === fromId);
  for (const m of models) {
    const ns = assignNamespace(to, null);
    const patch = { brand_id: toId, code_namespace_type: ns.type, code_namespace_id: ns.id, namespace_status: ns.status };
    patch.duplicate_check_status = duplicateCheckStatus({ ...m, ...patch });
    await store.update('models', m.model_id, patch);
    await store.logChange('models', m.model_id, 'brand_id', fromId, toId, `brand merged: ${from?.name} → ${to?.name}`);
  }
  for (const b of await store.list('storage_boxes')) if (b.box_brand === fromId) await store.update('storage_boxes', b.storage_box_id, { box_brand: toId });
  await addBrandAlias(from?.name, toId);
  await store.archive('brands', fromId);
  await store.logChange('brands', fromId, 'merged_into', '', toId, `merged into ${to?.name}: ${models.length} cars`);
  autoSyncSoon();
  return models.length;
}
// Product lines under a brand (s1-0.47.0): see, add, rename, mark checked. Lines group and count only.
function linesBlock(b, ref, models) {
  const lines = ref.lines.filter(l => l.brand_id === b.brand_id && !l.deleted_at).sort((x, y) => x.name.localeCompare(y.name));
  const n = (lid) => models.filter(m => !m.deleted_at && m.line_id === lid).length;
  return h('div', { class: 'lines' }, h('div', { class: 'muted small', style: 'margin:var(--sp-12) 0 var(--sp-4);font-weight:600' }, 'Product lines'),
    lines.length ? lines.map(l => h('div', { class: 'linerow' },
      h('span', { class: 'ln' }, l.name, l.code_prefix_hint ? h('span', { class: 'muted small' }, ` · codes start ${l.code_prefix_hint}`) : null, l.record_status === 'needs_review' ? h('span', { class: 'tag warn' }, 'not checked') : null),
      h('span', { class: 'muted small' }, plural(n(l.line_id), 'car', 'cars')),
      n(l.line_id) ? h('button', { type: 'button', class: 'quiet small', onclick: () => { garageFilter = 'line'; garageSearch = l.name; location.hash = '#/'; } }, 'See') : null,
      l.record_status === 'needs_review' ? h('button', { type: 'button', class: 'quiet small', onclick: async () => { await store.update('product_lines', l.line_id, { record_status: 'confirmed' }); await store.logChange('product_lines', l.line_id, 'record_status', 'needs_review', 'confirmed', 'checked in Brands'); autoSyncSoon(); toast(`${l.name} checked ✓`); route(); } }, 'It\'s right') : null,
      h('button', { type: 'button', class: 'quiet small', onclick: async () => { const t = cleanLineName(prompt(`Rename "${l.name}" to:`, l.name)); if (!t || t === l.name) return; await store.update('product_lines', l.line_id, { name: t, record_status: 'confirmed' }); await store.logChange('product_lines', l.line_id, 'name', l.name, t, 'renamed in Brands'); autoSyncSoon(); toast('Renamed ✓'); route(); } }, 'Rename')))
      : h('p', { class: 'muted small', style: 'margin:0' }, 'No lines yet.'),
    h('button', { type: 'button', class: 'ghost small', style: 'margin-top:var(--sp-8)', onclick: async () => { const t = prompt(`New product line for ${b.name} (e.g. Premium, Silver Series):`, ''); if (!t) return; const l = await newLine(b.brand_id, t); if (l) { toast(`${l.name} added ✓`); route(); } } }, icon('plus'), `Add a line to ${b.name}`));
}

async function renderBrands(v) {
  const ref = await refData();
  const models = await store.list('models');
  const count = new Map(); models.forEach(m => m.brand_id && count.set(m.brand_id, (count.get(m.brand_id) || 0) + 1));
  const brands = ref.brands.slice().sort((a, b) => (count.get(b.brand_id) || 0) - (count.get(a.brand_id) || 0) || a.name.localeCompare(b.name));
  v.append(h('a', { href: '#/settings', class: 'back' }, '← Settings'), h('div', { class: 'row' }, h('h2', {}, 'Brands'),
    h('div', { class: 'muted' }, `${plural(brands.filter(b => count.get(b.brand_id)).length, 'brand', 'brands')} in use`)));
  // Look-alike names among brands in use: maybe the same brand typed two ways
  const used = brands.filter(b => count.get(b.brand_id));
  const pairs = [];
  for (let i = 0; i < used.length; i++) for (let j = i + 1; j < used.length; j++) if (looksLike(used[i].name, used[j].name)) pairs.push([used[i], used[j]]);
  if (pairs.length) v.append(h('div', { class: 'card' }, h('h3', {}, 'Same brand?'),
    h('p', { class: 'muted' }, 'These names look alike. Merge only if they are really one brand.'),
    ...pairs.map(([a, b]) => h('div', { class: 'row', style: 'align-items:center;margin-top:var(--sp-8)' },
      h('div', { style: 'flex:1' }, h('b', {}, a.name), ` (${count.get(a.brand_id)}) · `, h('b', {}, b.name), ` (${count.get(b.brand_id)})`),
      h('button', { type: 'button', class: 'quiet small', onclick: () => { brandOpen = b.brand_id; route(); setTimeout(() => $(`[data-brand="${b.brand_id}"]`)?.scrollIntoView({ behavior: 'smooth' }), 300); } }, 'Look')))));
  const list = h('div', { class: 'card brandlist' });
  for (const b of brands) {
    const n = count.get(b.brand_id) || 0, open = brandOpen === b.brand_id;
    const row = h('div', { class: `brandrow ${open ? 'open' : ''}`, 'data-brand': b.brand_id },
      h('button', { type: 'button', class: 'brandhead', 'aria-expanded': open ? 'true' : 'false', onclick: () => { brandOpen = open ? null : b.brand_id; route(); } },
        h('span', { class: 'bn' }, b.name), b.record_status === 'needs_review' ? h('span', { class: 'tag warn' }, 'needs review') : null,
        h('span', { class: 'muted' }, n ? plural(n, 'car', 'cars') : 'no cars'), h('span', { class: 'chev', 'aria-hidden': 'true' }, open ? '⌃' : '›')));
    if (open) {
      const others = brands.filter(o => o.brand_id !== b.brand_id);
      const target = h('select', { 'aria-label': `Merge ${b.name} into` }, h('option', { value: '' }, 'Merge into…'), others.map(o => h('option', { value: o.brand_id }, `${o.name}${count.get(o.brand_id) ? ` (${count.get(o.brand_id)})` : ''}`)));
      row.append(h('div', { class: 'brandacts' },
        n ? h('button', { type: 'button', class: 'quiet small', onclick: () => { garageFilter = 'all'; garageSearch = b.name; location.hash = '#/'; } }, `See ${plural(n, 'car', 'cars')}`) : null,
        h('button', { type: 'button', class: 'quiet small', onclick: async () => {
          const t = (prompt(`Rename "${b.name}" to:`, b.name) || '').replace(/\s+/g, ' ').trim();
          if (!t || t === b.name) return;
          const r = resolveName(t, others);
          if (r.use || r.ask) { toast(`"${(r.use || r.ask).name}" already exists: use "Merge into" instead`, 4000, 'warn'); return; }
          await store.update('brands', b.brand_id, { name: t, record_status: 'confirmed' });
          await addBrandAlias(b.name, b.brand_id);
          await store.logChange('brands', b.brand_id, 'name', b.name, t, 'renamed in Brands'); autoSyncSoon();
          toast(`Renamed to ${t} ✓ (the old name still works)`, 3000); route();
        } }, 'Rename'),
        b.record_status === 'needs_review' ? h('button', { type: 'button', class: 'quiet small', onclick: async () => {
          await confirmBrand(b, models, 'checked in Brands'); toast(`${b.name} checked ✓`); route();
        } }, 'Mark as checked') : null,
        h('div', { class: 'row', style: 'width:100%;margin-top:var(--sp-8)' }, target, h('button', { type: 'button', class: 'small', onclick: async () => {
          const to = others.find(o => o.brand_id === target.value); if (!to) { toast('Pick the brand to merge into', 2500, 'warn'); return; }
          if (!confirm(`Merge "${b.name}" into "${to.name}"?\n\n${plural(n, 'car moves', 'cars move')} to ${to.name}. "${b.name}" is kept as another name for ${to.name}, and the brand text printed on each car is not changed.`)) return;
          const moved = await mergeBrand(b.brand_id, to.brand_id); brandOpen = to.brand_id; toast(`Merged ✓ ${plural(moved, 'car', 'cars')} now ${to.name}`, 3500); route();
        } }, 'Merge')),
        !n ? h('button', { type: 'button', class: 'ghost small', onclick: async () => { await store.archive('brands', b.brand_id); await store.logChange('brands', b.brand_id, 'deleted_at', '', 'archived', 'unused brand removed'); autoSyncSoon(); brandOpen = null; route(); } }, 'Remove (no cars)') : null));
    }
    if (open) row.append(linesBlock(b, ref, models));
    list.append(row);
  }
  v.append(list);
  // Removed brands (s1-0.104.0): brands removed because no car used them come back here. A brand merged into another is not
  // listed: its cars moved, so bringing it back would leave two brands for one maker.
  const goneBrands = (await store.list('brands', { includeDeleted: true })).filter(b => b.deleted_at);
  if (goneBrands.length) {
    const merged = new Set((await store.list('change_log')).filter(c => c.entity === 'brands' && c.field === 'merged_into').map(c => c.record_id));
    const back = goneBrands.filter(b => !merged.has(b.brand_id)).sort((a, b) => a.name.localeCompare(b.name));
    if (back.length) v.append(h('details', { class: 'card more removedbrands', style: 'margin-top:var(--sp-16)' }, h('summary', {}, `Removed brands (${back.length})`),
      ...back.map(b => h('div', { class: 'row', style: 'margin-top:var(--sp-8)' },
        h('span', { class: 'small', style: 'flex:1' }, b.name),
        h('button', { type: 'button', class: 'small quiet', onclick: async () => {
          if (brands.some(x => x.name.toLowerCase() === b.name.toLowerCase()) && !confirm(`A brand called "${b.name}" exists already. Restore this one as well?`)) return;
          await store.update('brands', b.brand_id, { deleted_at: '' });
          await store.logChange('brands', b.brand_id, 'deleted_at', b.deleted_at, '', 'brand restored');
          toast(`${b.name} restored ✓`); autoSyncSoon(); route();
        } }, 'Restore')))));
  }
}

// ---------- Merge two entries (B, 24 Nov) ----------
// Two entries that are the same car become one car with all their copies and photos. Only ever by B's choice
// (D10.1 rule 5: no automatic merging). The emptied entry is archived, never deleted; every move is logged.
const nameKey = (t) => normTxt(t).replace(/\b(19|20)\d{2}\b/g, ' ').replace(/\s+/g, ' ').trim();
async function mergeCandidates(m) {
  const [models, ids] = await Promise.all([store.list('models'), store.list('product_identifiers')]);
  const sharedBc = sharedBarcodes(models, ids);
  const bc = (mid) => new Set(ids.filter(i => i.model_id === mid && i.identifier_type === 'barcode' && !i.deleted_at).map(i => i.value_cmp || i.value_raw).filter(b => !sharedBc.has(b)));
  const mine = bc(m.model_id), myKey = nameKey(m.display_name), myWords = new Set(myKey.split(' ').filter(w => w.length > 1));
  const out = [];
  for (const o of models) {
    if (o.model_id === m.model_id) continue;
    const why = [];
    let score = 0;
    if (m.product_code_cmp && o.product_code_cmp === m.product_code_cmp) { score += 3; why.push('same code'); }
    if ([...bc(o.model_id)].some(b => mine.has(b))) { score += 3; why.push('same barcode'); }
    const k = nameKey(o.display_name);
    if (myKey && k === myKey) { score += 2; why.push('same name'); }
    else if (myWords.size) { const w = k.split(' ').filter(x => myWords.has(x)).length / myWords.size; if (w >= 0.6) { score += 1; why.push('similar name'); } }
    if (score && o.brand_id && o.brand_id === m.brand_id) score += 0.5;
    out.push({ m: o, score, why });
  }
  return out.sort((a, b) => b.score - a.score || String(a.m.display_name).localeCompare(String(b.m.display_name)));
}
async function mergeInto(sourceId, targetId) {
  const [src, tgt] = await Promise.all([store.get('models', sourceId), store.get('models', targetId)]);
  if (!src || !tgt) throw new Error('entry not found');
  const [inv, photos, ids] = await Promise.all([store.list('inventory'), store.list('photos'), store.list('product_identifiers')]);
  let copies = 0, pics = 0;
  for (const c of inv.filter(i => i.model_id === sourceId)) { await store.update('inventory', c.inventory_id, { model_id: targetId }); await store.logChange('inventory', c.inventory_id, 'model_id', sourceId, targetId, 'merged'); copies++; }
  for (const p of photos.filter(x => x.model_id === sourceId)) { await store.update('photos', p.photo_id, { model_id: targetId }); await store.logChange('photos', p.photo_id, 'model_id', sourceId, targetId, 'merged'); pics++; }
  const have = new Set(ids.filter(i => i.model_id === targetId).map(i => `${i.identifier_type}:${i.value_cmp || i.value_raw}`));
  for (const i of ids.filter(x => x.model_id === sourceId)) {
    if (have.has(`${i.identifier_type}:${i.value_cmp || i.value_raw}`)) await store.archive('product_identifiers', i.identifier_id);
    else await store.update('product_identifiers', i.identifier_id, { model_id: targetId });
  }
  // Fill only what the kept entry is missing; nothing it already has is overwritten.
  const patch = {};
  for (const k of ['product_code', 'product_code_cmp', 'variant', 'series', 'release_year', 'colour_family', 'colour_name', 'car_note', 'car_note_source', 'keywords', 'primary_photo_id'])
    if (!String(tgt[k] || '').trim() && String(src[k] || '').trim()) patch[k] = src[k];
  if (patch.product_code) patch.duplicate_check_status = duplicateCheckStatus({ ...tgt, ...patch });
  if (Object.keys(patch).length) await store.update('models', targetId, patch);
  await store.update('models', sourceId, { notes: [src.notes, `Merged into "${tgt.display_name || targetId}" (${new Date().toLocaleDateString()})`].filter(Boolean).join(' · ') });
  await store.archive('models', sourceId);
  await store.logChange('models', sourceId, 'merged_into', '', targetId, `merged into ${tgt.display_name || targetId}: ${copies} copies, ${pics} photos`);
  autoSyncSoon();
  return { copies, pics };
}
let mergeFor = null; // car page: the model whose merge panel is open
async function mergePanel(m, ref) {
  const cands = await mergeCandidates(m);
  const [inv, photos] = await Promise.all([store.list('inventory'), store.list('photos')]);
  const brandN = (id) => ref.brands.find(b => b.brand_id === id)?.name || '';
  const nCopies = inv.filter(i => i.model_id === m.model_id).length, nPhotos = photos.filter(p => p.model_id === m.model_id).length;
  const list = h('div', { class: 'mergelist' });
  const draw = (q) => {
    const t = normTxt(q);
    const rows = (t ? cands.filter(c => normTxt([c.m.display_name, c.m.product_code, brandN(c.m.brand_id)].join(' ')).includes(t)) : cands.filter(c => c.score > 0)).slice(0, 8);
    list.replaceChildren(...(rows.length ? rows.map(c => {
      const box = inv.find(i => i.model_id === c.m.model_id && i.storage_location)?.storage_location;
      return h('button', { type: 'button', class: 'mergerow', onclick: async () => {
        if (!confirm(`Merge this entry into "${c.m.display_name || '(no name)'}"?\n\nIts ${plural(nCopies, 'copy', 'copies')} and ${plural(nPhotos, 'photo', 'photos')} move there; anything that entry is missing (code, colour, note) is filled in. This entry then goes to Removed (Garage → Removed), where you can restore it.`)) return;
        try { const r = await mergeInto(m.model_id, c.m.model_id); mergeFor = null; toast(`Merged ✓ ${plural(r.copies, 'copy', 'copies')} and ${plural(r.pics, 'photo', 'photos')} moved`, 3500); location.hash = `#/item/${encodeURIComponent(c.m.model_id)}`; }
        catch (e) { toast(`Couldn't merge: ${e.message}`, 4000, 'bad'); }
      } }, h('div', { class: 'nm' }, c.m.display_name || '(no name)'),
        h('div', { class: 'muted small' }, [brandN(c.m.brand_id), c.m.product_code, box, c.why.join(', ')].filter(Boolean).join(' · ')));
    }) : [h('p', { class: 'muted' }, t ? 'No entry matches that search.' : 'No likely matches. Search by name or code.')]));
  };
  const q = h('input', { type: 'search', placeholder: 'Search the entry to merge into', 'aria-label': 'Search entry to merge into', oninput: (e) => draw(e.target.value) });
  draw('');
  return h('div', { class: 'card mergepanel', id: 'mergePanel' }, h('h3', {}, 'Merge into another entry'),
    h('p', { class: 'muted' }, `Pick the entry to keep. This one's ${plural(nCopies, 'copy', 'copies')} and ${plural(nPhotos, 'photo', 'photos')} move into it.`),
    q, list, h('button', { type: 'button', class: 'ghost small', style: 'margin-top:var(--sp-8)', onclick: () => { mergeFor = null; route(); } }, 'Cancel'));
}

// ---------- Full-screen photo viewer (s1-0.72.2) ----------
// Opened on the page itself (document.body), so no card animation or filter can shrink it. The photo fills the
// screen; tap it to zoom in (drag to look around), tap again to fit; Front/Barcode switch; × or Back closes.
function openPhotoViewer(pics, start = 0) {
  if (!pics.length) return;
  document.querySelector('.pviewer')?.remove();
  let i = Math.max(0, Math.min(start, pics.length - 1)), zoomed = false;
  const img = h('img', { alt: '', class: 'pv-img' });
  const stage = h('div', { class: 'pv-stage' }, img);
  const label = h('span', { class: 'pv-label' });
  const tabs = pics.length > 1 ? h('div', { class: 'pv-tabs' }, pics.map((p, k) => h('button', { type: 'button', class: 'chip', 'aria-pressed': 'false', onclick: (e) => { e.stopPropagation(); show(k); } }, p.label))) : null;
  // Quick fade out; the page underneath works at once (the fading layer ignores taps).
  const dismiss = () => { if (motionOn()) { ov.classList.add('closing'); setTimeout(() => ov.remove(), 160); } else ov.remove(); };
  const close = () => { dismiss(); document.removeEventListener('keydown', onKey); window.removeEventListener('popstate', onPop); if (history.state?.pviewer) history.back(); };
  const onKey = (e) => { if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight' && pics.length > 1) show((i + 1) % pics.length); else if (e.key === 'ArrowLeft' && pics.length > 1) show((i + pics.length - 1) % pics.length); };
  const onPop = () => { dismiss(); document.removeEventListener('keydown', onKey); window.removeEventListener('popstate', onPop); };
  const ov = h('div', { class: 'pviewer', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Photo' },
    h('div', { class: 'pv-top' }, label, h('button', { type: 'button', class: 'pv-x', 'aria-label': 'Close photo', onclick: close }, '×')),
    stage, tabs, h('p', { class: 'pv-hint' }, 'Tap the photo to zoom in · tap again to fit'));
  function setZoom(z, ev) {
    zoomed = z; ov.classList.toggle('zoomed', z);
    if (z && ev && img.naturalWidth) {
      const r = img.getBoundingClientRect(), fx = (ev.clientX - r.left) / r.width, fy = (ev.clientY - r.top) / r.height;
      requestAnimationFrame(() => { stage.scrollLeft = fx * stage.scrollWidth - stage.clientWidth / 2; stage.scrollTop = fy * stage.scrollHeight - stage.clientHeight / 2; });
    }
  }
  function show(k) {
    i = k; setZoom(false); label.textContent = pics.length > 1 ? `${pics[k].label} · ${k + 1} of ${pics.length}` : pics[k].label;
    tabs?.querySelectorAll('button').forEach((b, n) => { b.classList.toggle('on', n === k); b.setAttribute('aria-pressed', String(n === k)); });
    img.removeAttribute('src'); photoUrl(pics[k].photo, 'display').then(u => { if (u && i === k) img.src = u; });
  }
  img.addEventListener('click', (e) => { e.stopPropagation(); setZoom(!zoomed, e); });
  stage.addEventListener('click', (e) => { if (e.target === stage && !zoomed) close(); });
  document.addEventListener('keydown', onKey);
  try { history.pushState({ ...(history.state || {}), pviewer: true }, ''); window.addEventListener('popstate', onPop); } catch {}
  document.body.append(ov); show(i);
  ov.querySelector('.pv-x').focus();
}

// ---------- Export downloads ----------
function download(blob, name) {
  const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}
const stamp = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
async function exportCollection() {
  const [models, inventory, photos, identifiers, brands, scales, boxes] = await Promise.all(['models', 'inventory', 'photos', 'product_identifiers', 'brands', 'scales', 'storage_boxes'].map(e => store.list(e)));
  const rows = collectionRows({ models, inventory, photos, identifiers, brands, scales, boxes });
  download(new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' }), `Scale Model Garage collection ${stamp()}.csv`);
  toast(`Exported ${plural(rows.length - 1, 'row', 'rows')} ✓`);
}
async function exportEverything() {
  const files = [];
  for (const [tab, t] of Object.entries(TABS)) {
    if (!SYNCED_ENTITIES.includes(t.entity)) continue;
    const head = headersFor(tab), rows = await store.list(t.entity, { includeDeleted: true });
    files.push({ name: `${tab}.csv`, text: toCsv([head, ...rows.map(r => head.map(k => r[k] ?? ''))]) });
  }
  files.push({ name: 'README.txt', text: `Scale Model Garage export, ${new Date().toString()}\r\nApp version ${APP_VERSION}. One CSV per tab, same columns as your Google Sheet (SCALE_GARAGE_MASTER). Archived and removed rows are included (deleted_at is filled in). Photos are not included: they stay in your Google Drive (SCALE GARAGE folders); the PHOTOS tab holds their Drive file IDs.\r\n` });
  download(new Blob([zip(files)], { type: 'application/zip' }), `Scale Model Garage export ${stamp()}.zip`);
  toast(`Exported ${plural(files.length - 1, 'tab', 'tabs')} ✓`);
}

// =====================================================================
// Crop / straighten (D14, D19): drag four corners onto the box; the app makes a straight copy.
// The original is never changed; the copy is stored as `cropped` (uploaded) + `cropthumb` (phone only).
// =====================================================================
// The display copy (1600 px); after a sync the phone may only have the thumbnail, so fetch it from Drive.
async function photoSource(p) {
  let src = await blobs.get(`${p.photo_id}:display`);
  if (!src && p.display_file_id && navigator.onLine) {
    try { if (!hasToken()) await signIn(); src = await drive.download(p.display_file_id); await blobs.put(`${p.photo_id}:display`, src); } catch (e) { console.warn('display download', e); }
  }
  return src || await blobs.get(`${p.photo_id}:original`);
}
// Rotate a quarter turn (B, 25 Nov). Same idea as straightening: the corners are turned and a new straight copy is
// made, so it combines with any straightening, the original is never changed, and "Back to original" undoes it.
async function rotatePhoto(p, dir) {
  const src = await photoSource(p);
  if (!src) { toast('The full photo is not on this phone. Connect to the internet and sign in, then try again.', 4500, 'warn'); return false; }
  let q = [[0, 0], [1, 0], [1, 1], [0, 1]];
  try { const saved = JSON.parse(p.crop_corners || 'null'); if (Array.isArray(saved) && saved.length === 4) q = saved; } catch { /* full photo */ }
  q = dir > 0 ? [q[3], q[0], q[1], q[2]] : [q[1], q[2], q[3], q[0]]; // clockwise: the old bottom-left becomes the top-left
  const bmp = await createImageBitmap(src); const W = bmp.width, H = bmp.height; bmp.close?.();
  const out = await straighten(src, q.map(([x, y]) => [x * W, y * H]));
  await blobs.put(`${p.photo_id}:cropped`, out.cropped); await blobs.put(`${p.photo_id}:cropthumb`, out.cropthumb);
  for (const k of ['cropped', 'cropthumb']) urlCache.delete(`${p.photo_id}:${k}`);
  const corners = JSON.stringify(q.map(([x, y]) => [Math.round(x * 10000) / 10000, Math.round(y * 10000) / 10000]));
  await store.update('photos', p.photo_id, { crop_corners: corners, cropped_file_id: '' });
  await store.logChange('photos', p.photo_id, 'crop_corners', p.crop_corners || '', corners, dir > 0 ? 'rotated right in app' : 'rotated left in app');
  autoSyncSoon();
  return true;
}
// Before / after on the crop screen (pilot, s1-0.80.0): once a straightened copy is saved, drag the slider to compare
// it with the original. Left of the slider: straightened copy. Right: original. Native range input, so touch,
// mouse and arrow keys all work. Hidden when there is no saved copy.
async function addCropCompare(v, p, originalUrl) {
  const saved = p.crop_corners ? await blobs.get(`${p.photo_id}:cropped`) : null;
  if (!saved) return;
  const after = h('div', { class: 'cmp-after' }, h('img', { src: URL.createObjectURL(saved), alt: 'Straightened copy', draggable: 'false' }));
  const range = h('input', { type: 'range', min: '0', max: '100', value: '50', class: 'cmp-range', 'aria-label': 'Compare straightened copy with original, drag to change how much of the straightened copy shows' });
  const paint = () => { after.style.clipPath = `inset(0 ${100 - Number(range.value)}% 0 0)`; };
  range.addEventListener('input', paint); paint();
  v.append(h('div', { class: 'cmp' }, h('img', { src: originalUrl, alt: 'Original photo', draggable: 'false' }), after),
    h('div', { class: 'row small muted', style: 'justify-content:space-between;margin-top:var(--sp-4)' }, h('span', {}, '← Straightened'), h('span', {}, 'Original →')), range);
}

async function renderCrop(v, photoId) {
  const p = (await store.list('photos')).find(x => x.photo_id === photoId);
  if (!p) { v.append(h('p', {}, 'Photo not found.'), h('a', { href: '#/' }, '← Garage')); return; }
  const back = `#/item/${encodeURIComponent(p.model_id)}`;
  v.append(h('a', { href: back, class: 'back' }, '← Back'), h('h2', {}, 'Straighten photo'),
    h('p', { class: 'muted' }, 'Drag the four corners onto the corners of the box. A magnifier helps you place them exactly.'));
  // Source: the display copy (1600 px). After a sync the phone may only have the thumbnail, so fetch it from Drive.
  const src = await photoSource(p);
  if (!src) { v.append(h('div', { class: 'banner warn' }, 'The full photo is not on this phone. Connect to the internet and sign in, then try again.')); return; }
  const url = URL.createObjectURL(src);
  const img = h('img', { src: url, alt: 'Photo to straighten', draggable: 'false' });
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'cropsvg'); svg.setAttribute('viewBox', '0 0 1 1'); svg.setAttribute('preserveAspectRatio', 'none');
  const poly = document.createElementNS(NS, 'polygon'); poly.setAttribute('class', 'cropq'); svg.append(poly);
  const stage = h('div', { class: 'cropstage' }, img, svg);
  const mag = h('canvas', { class: 'cropmag', width: '240', height: '240', 'aria-hidden': 'true' });
  stage.append(mag);
  let q = [[0.1, 0.1], [0.9, 0.1], [0.9, 0.9], [0.1, 0.9]];
  try { const saved = JSON.parse(p.crop_corners || 'null'); if (Array.isArray(saved) && saved.length === 4) q = saved; } catch { /* use defaults */ }
  const start = q.map(x => [...x]);
  const handles = q.map((_, i) => { const d = h('button', { type: 'button', class: 'croph', 'aria-label': ['Top-left corner', 'Top-right corner', 'Bottom-right corner', 'Bottom-left corner'][i] }); stage.append(d); return d; });
  const draw = () => {
    poly.setAttribute('points', q.map(([x, y]) => `${x},${y}`).join(' '));
    handles.forEach((d, i) => { d.style.left = `${q[i][0] * 100}%`; d.style.top = `${q[i][1] * 100}%`; });
    stage.classList.toggle('bad', !validQuad(q.map(([x, y]) => [x * (img.naturalWidth || 1), y * (img.naturalHeight || 1)])));
  };
  const magDraw = (i) => {
    const c = mag.getContext('2d'), W = img.naturalWidth, H = img.naturalHeight;
    const cx = q[i][0] * W, cy = q[i][1] * H;
    c.clearRect(0, 0, 240, 240); c.save(); c.beginPath(); c.arc(120, 120, 118, 0, Math.PI * 2); c.clip();
    const span = (W / img.clientWidth) * 80; // ~80 css px of photo around the corner, shown 3x
    c.drawImage(img, cx - span / 2, cy - span / 2, span, span, 0, 0, 240, 240);
    c.restore();
    // Crosshair (B: "not visible"): bold accent lines with a white outline and a gap in the middle, so the exact
    // point stays visible on any photo, light or dark.
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#2f6a4f';
    const arms = [[120, 70, 120, 108], [120, 132, 120, 170], [70, 120, 108, 120], [132, 120, 170, 120]];
    c.lineCap = 'round';
    for (const [w, col] of [[9, '#ffffff'], [4.5, accent]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); for (const [x1, y1, x2, y2] of arms) { c.moveTo(x1, y1); c.lineTo(x2, y2); } c.stroke(); }
    c.beginPath(); c.arc(120, 120, 4, 0, Math.PI * 2); c.fillStyle = '#ffffff'; c.fill(); c.lineWidth = 2; c.strokeStyle = accent; c.stroke();
    c.beginPath(); c.arc(120, 120, 117, 0, Math.PI * 2); c.lineWidth = 4; c.strokeStyle = accent; c.stroke();
    // Follows the finger, offset towards the middle of the photo: never under the finger, never on another corner.
    const sw = stage.clientWidth, sh = stage.clientHeight, hx = q[i][0] * sw, hy = q[i][1] * sh;
    const dx = sw / 2 - hx, dy = sh / 2 - hy, len = Math.hypot(dx, dy) || 1, dist = Math.min(130, len * 0.9), R = 66;
    const mx = Math.max(R + 4, Math.min(sw - R - 4, hx + dx / len * dist)), my = Math.max(R + 4, Math.min(sh - R - 4, hy + dy / len * dist));
    mag.style.left = `${mx - R}px`; mag.style.top = `${my - R}px`;
    mag.classList.add('on');
  };
  handles.forEach((d, i) => {
    d.addEventListener('pointerdown', (e) => { e.preventDefault(); d.setPointerCapture(e.pointerId); d.classList.add('drag'); magDraw(i); });
    d.addEventListener('pointermove', (e) => {
      if (!d.hasPointerCapture(e.pointerId)) return;
      const r = img.getBoundingClientRect();
      q[i] = [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))];
      draw(); magDraw(i);
    });
    const end = (e) => { if (d.hasPointerCapture?.(e.pointerId)) d.releasePointerCapture(e.pointerId); d.classList.remove('drag'); mag.classList.remove('on'); };
    d.addEventListener('pointerup', end); d.addEventListener('pointercancel', end);
  });
  img.addEventListener('load', draw);
  v.append(stage);
  await addCropCompare(v, p, url);
  const saveBtn = h('button', { class: 'wide', style: 'margin-top:var(--sp-16)', onclick: async () => {
    const W = img.naturalWidth, H = img.naturalHeight, quad = q.map(([x, y]) => [x * W, y * H]);
    if (!validQuad(quad)) { toast('The corners cross over. Put them in order: top-left, top-right, bottom-right, bottom-left.', 4500, 'warn'); return; }
    saveBtn.disabled = true; saveBtn.textContent = 'Straightening…';
    try {
      const out = await straighten(src, quad);
      await blobs.put(`${p.photo_id}:cropped`, out.cropped); await blobs.put(`${p.photo_id}:cropthumb`, out.cropthumb);
      for (const k of ['cropped', 'cropthumb']) urlCache.delete(`${p.photo_id}:${k}`);
      const corners = JSON.stringify(q.map(([x, y]) => [Math.round(x * 10000) / 10000, Math.round(y * 10000) / 10000]));
      await store.update('photos', p.photo_id, { crop_corners: corners, cropped_file_id: '' });
      await store.logChange('photos', p.photo_id, 'crop_corners', p.crop_corners || '', corners, 'straightened in app');
      toast('Straightened ✓ The original is kept.'); location.hash = back; autoSyncSoon();
    } catch (e) { toast(`Couldn't straighten: ${e.message}`, 4000, 'bad'); saveBtn.disabled = false; saveBtn.textContent = 'Save straightened copy'; }
  } }, 'Save straightened copy');
  v.append(saveBtn, h('div', { class: 'row', style: 'margin-top:var(--sp-8)' },
    h('button', { type: 'button', class: 'quiet', onclick: () => { q = start.map(x => [...x]); draw(); } }, 'Reset corners'),
    h('a', { class: 'btn ghost', href: back }, 'Cancel')));
  v.append(h('p', { class: 'muted', style: 'margin-top:var(--sp-12)' }, 'Your original photo is never changed. You can undo this later from the photo\'s options.'));
  draw();
}

// Adjust look (s1-0.77.0, B 30 Nov: "the enhance button seems to be just burning the image… any separate fine
// controls?"). Sliders for one photo; saved with the photo (PHOTOS.look), shown on every device. On screen only:
// nothing is re-saved, the original is untouched (D13.1). Photos sent to Gemini get the same look.
async function renderLook(v, photoId) {
  const p = (await store.list('photos')).find(x => x.photo_id === photoId);
  if (!p) { v.append(h('p', {}, 'Photo not found.'), h('a', { href: '#/' }, '← Garage')); return; }
  const back = `#/item/${encodeURIComponent(p.model_id)}`;
  const saved = parseLook(p.look);
  let look = saved ? { ...saved } : { auto: enhanceOn(), b: 0, c: 0, s: 0, w: 0 };
  let autoP; // worked out from the photo once it has loaded
  v.append(h('a', { href: back, class: 'back' }, '← Back'), h('h2', {}, 'Adjust look'),
    h('p', { class: 'muted', style: 'margin-top:0' }, 'For this photo only. Your photo is never re-saved: this changes how it is shown, here and on your other devices.'));
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.style.position = 'absolute';
  const defs = document.createElementNS(NS, 'defs'); svg.append(defs);
  const img = h('img', { class: 'lookimg', alt: 'Photo being adjusted' });
  const url = await photoUrl(p, 'display');
  const stage = h('div', { class: 'lookstage' }, img, svg);
  const paint = (orig = false) => {
    const pr = lookParams(look, autoP);
    if (orig || isIdentity(pr)) { img.style.filter = 'none'; return; }
    const { xml } = svgFilter(pr);
    defs.innerHTML = xml.replace(/id="[^"]+"/, 'id="lookprev"'); img.style.filter = 'url(#lookprev)';
  };
  img.addEventListener('load', () => { try { autoP = enhanceParams(enhanceSample(img), { tint: enhanceTint() }); } catch { autoP = null; } paint(); });
  img.dataset.noenh = '1'; if (url) img.src = url; // this preview is painted here, not by the auto enhancer
  const cmp = h('button', { type: 'button', class: 'enhtog small lookcmp' }, 'Hold to see original');
  const down = (e) => { e.preventDefault(); paint(true); cmp.textContent = 'Original'; };
  const up = () => { paint(); cmp.textContent = 'Hold to see original'; };
  cmp.addEventListener('pointerdown', down); ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => cmp.addEventListener(t, up));
  stage.append(cmp);
  v.append(stage);
  const autoChips = h('div', { class: 'chips' });
  const drawAuto = () => autoChips.replaceChildren(...[['On', true], ['Off', false]].map(([t, val]) => h('button', { type: 'button', class: `chip ${look.auto === val ? 'on' : ''}`, onclick: () => { look.auto = val; drawAuto(); paint(); } }, t)));
  drawAuto();
  const NAMES = { b: ['Brightness', 'Darker', 'Brighter'], c: ['Contrast', 'Softer', 'Punchier'], s: ['Colour', 'Muted', 'Vivid'], w: ['Warmth', 'Cooler', 'Warmer'] };
  const sliders = {};
  const rows = LOOK_KEYS.map(k => {
    const val = h('span', { class: 'lookval' }, '');
    const inp = h('input', { type: 'range', min: '-50', max: '50', step: '1', value: String(look[k]), 'aria-label': NAMES[k][0], class: `lookrange look-${k}` });
    const show = () => { val.textContent = look[k] > 0 ? `+${look[k]}` : String(look[k]); };
    inp.addEventListener('input', () => { look[k] = Number(inp.value); show(); paint(); });
    inp.addEventListener('dblclick', () => { look[k] = 0; inp.value = '0'; show(); paint(); }); // double-tap resets one slider
    sliders[k] = { inp, show }; show();
    return h('div', { class: 'lookrow' }, h('div', { class: 'row lookhead' }, h('b', {}, NAMES[k][0]), val),
      inp, h('div', { class: 'row lookends muted small' }, h('span', {}, NAMES[k][1]), h('span', {}, NAMES[k][2])));
  });
  v.append(h('div', { class: 'card lookcard' }, h('label', { class: 'f', style: 'margin-top:0' }, 'Start from the automatic fix'), autoChips, ...rows));
  const saveBtn = h('button', { class: 'wide', style: 'margin-top:var(--sp-12)', onclick: async () => {
    const text = lookIsPlain(look) ? '' : JSON.stringify(look);
    if (text !== (p.look || '')) {
      await store.update('photos', p.photo_id, { look: text });
      await store.logChange('photos', p.photo_id, 'look', p.look || '', text, text ? 'look adjusted in app' : 'look reset in app');
      lookByPid.set(p.photo_id, parseLook(text)); setPhotoEnhance(p.photo_id, true); autoSyncSoon();
    }
    toast('Look saved ✓ Your photo itself is unchanged.', 2500); location.hash = back;
  } }, 'Save look');
  v.append(saveBtn, h('div', { class: 'row', style: 'margin-top:var(--sp-8)' },
    h('button', { type: 'button', class: 'quiet lookreset', onclick: () => { look = { auto: enhanceOn(), b: 0, c: 0, s: 0, w: 0 }; LOOK_KEYS.forEach(k => { sliders[k].inp.value = '0'; sliders[k].show(); }); drawAuto(); paint(); } }, 'Reset'),
    h('a', { class: 'btn ghost', href: back }, 'Cancel')),
    h('p', { class: 'muted small', style: 'margin-top:var(--sp-12)' }, 'Tip: double-tap a slider to put it back to 0. Photos sent to Gemini use this look too.'));
}

// Fine rotate (s1-0.77.0, B 30 Nov: "rotate it to whatever specific degree… instead of just 90°"). Drag on the photo
// to turn it, or use the slider and ±0.1° / ±1° buttons; the grid helps line up the box. Saved as a straightened
// copy, like the 90° buttons: the original is never changed and "Back to original" undoes it.
async function renderFineRotate(v, photoId) {
  const p = (await store.list('photos')).find(x => x.photo_id === photoId);
  if (!p) { v.append(h('p', {}, 'Photo not found.'), h('a', { href: '#/' }, '← Garage')); return; }
  const back = `#/item/${encodeURIComponent(p.model_id)}`;
  v.append(h('a', { href: back, class: 'back' }, '← Back'), h('h2', {}, 'Fine rotate'),
    h('p', { class: 'muted', style: 'margin-top:0' }, 'Drag on the photo to turn it, or use the slider. The edges are trimmed so no blank corners show.'));
  const url = await photoUrl(p, 'display');
  if (!url) { v.append(h('div', { class: 'banner warn' }, 'This photo is not on this phone yet. Connect to the internet and sign in, then try again.')); return; }
  let deg = 0;
  const img = h('img', { src: url, alt: 'Photo being rotated', draggable: 'false', class: 'rotimg' });
  const grid = h('div', { class: 'rotgrid', 'aria-hidden': 'true' });
  const stage = h('div', { class: 'rotstage' }, img, grid);
  const readout = h('div', { class: 'rotdeg', 'aria-live': 'polite' }, '0.0°');
  const slider = h('input', { type: 'range', min: '-45', max: '45', step: '0.1', value: '0', 'aria-label': 'Angle in degrees', class: 'rotrange' });
  const set = (d) => {
    deg = Math.round(Math.max(-45, Math.min(45, d)) * 10) / 10;
    const W = img.naturalWidth || 4, H = img.naturalHeight || 3;
    img.style.transform = `rotate(${deg}deg) scale(${1 / fitScale(W, H, deg)})`;
    readout.textContent = `${deg > 0 ? '+' : ''}${deg.toFixed(1)}°`; slider.value = String(deg);
  };
  img.addEventListener('load', () => { stage.style.aspectRatio = `${img.naturalWidth} / ${img.naturalHeight}`; set(deg); });
  slider.addEventListener('input', () => set(Number(slider.value)));
  // Drag on the photo: the angle follows the finger around the middle of the photo
  let drag = null;
  const angleAt = (e) => { const r = stage.getBoundingClientRect(); return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI; };
  stage.addEventListener('pointerdown', (e) => { e.preventDefault(); stage.setPointerCapture(e.pointerId); drag = { a: angleAt(e), d: deg }; stage.classList.add('drag'); });
  stage.addEventListener('pointermove', (e) => { if (!drag) return; let da = angleAt(e) - drag.a; if (da > 180) da -= 360; if (da < -180) da += 360; set(drag.d + da); });
  const end = () => { drag = null; stage.classList.remove('drag'); };
  stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
  const step = (d, label) => h('button', { type: 'button', class: 'quiet small', onclick: () => set(deg + d) }, label);
  v.append(stage, h('div', { class: 'card rotcard' }, readout, slider,
    h('div', { class: 'row rotsteps' }, step(-1, '−1°'), step(-0.1, '−0.1°'), h('button', { type: 'button', class: 'ghost small', onclick: () => set(0) }, '0°'), step(0.1, '+0.1°'), step(1, '+1°'))));
  const saveBtn = h('button', { class: 'wide', style: 'margin-top:var(--sp-12)', onclick: async () => {
    if (!deg) { location.hash = back; return; }
    saveBtn.disabled = true; saveBtn.textContent = 'Rotating…';
    try {
      const src = await photoSource(p);
      if (!src) throw new Error('the full photo is not on this phone; connect and sign in, then try again');
      let q = [[0, 0], [1, 0], [1, 1], [0, 1]];
      try { const sv = JSON.parse(p.crop_corners || 'null'); if (Array.isArray(sv) && sv.length === 4) q = sv; } catch { /* full photo */ }
      const nq = fineRotateQuad(q, img.naturalWidth, img.naturalHeight, deg);
      const bmp = await createImageBitmap(src); const W = bmp.width, H = bmp.height; bmp.close?.();
      const quad = nq.map(([x, y]) => [x * W, y * H]);
      if (!validQuad(quad)) throw new Error('that angle does not work on this photo');
      const out = await straighten(src, quad);
      await blobs.put(`${p.photo_id}:cropped`, out.cropped); await blobs.put(`${p.photo_id}:cropthumb`, out.cropthumb);
      for (const k of ['cropped', 'cropthumb']) urlCache.delete(`${p.photo_id}:${k}`);
      const corners = JSON.stringify(nq.map(([x, y]) => [Math.round(x * 10000) / 10000, Math.round(y * 10000) / 10000]));
      await store.update('photos', p.photo_id, { crop_corners: corners, cropped_file_id: '' });
      await store.logChange('photos', p.photo_id, 'crop_corners', p.crop_corners || '', corners, `rotated ${deg > 0 ? '+' : ''}${deg}° in app`);
      toast(`Rotated ${deg > 0 ? '+' : ''}${deg}° ✓ The original is kept.`, 2500); location.hash = back; autoSyncSoon();
    } catch (e) { toast(`Couldn't rotate: ${e.message}`, 4500, 'bad'); saveBtn.disabled = false; saveBtn.textContent = 'Save rotation'; }
  } }, 'Save rotation');
  v.append(saveBtn, h('div', { class: 'row', style: 'margin-top:var(--sp-8)' }, h('a', { class: 'btn ghost', href: back }, 'Cancel')),
    h('p', { class: 'muted small', style: 'margin-top:var(--sp-12)' }, 'Your original photo is never changed. "Back to original" in the photo\'s options undoes this.'));
}

function renderConflict(v, rec) {
  const c = rec.conflict;
  const box = h('div', { class: 'banner bad' }, icon('alert'), 'Changed on another device too. Pick which value to keep:');
  for (const f of c.fields) {
    box.append(h('div', { style: 'margin-top:var(--sp-8)' }, h('b', {}, f), h('div', { class: 'row' },
      h('button', { class: 'small quiet', onclick: () => resolve(f, c.local[f]) }, `This phone: ${c.local[f] || '(empty)'}`),
      h('button', { class: 'small quiet', onclick: () => resolve(f, c.remote[f]) }, `Sheet: ${c.remote[f] || '(empty)'}`))));
  }
  v.append(box);
  async function resolve(field, value) {
    const fresh = await store.getRecord(rec.entity, rec.id);
    const remaining = fresh.conflict.fields.filter(x => x !== field);
    // Accept the Sheet's newer version as the new base so the next sync writes cleanly.
    const base = { ...(fresh.sync?.base || {}), ...fresh.conflict.remote, version: String(fresh.conflict.remoteVersion) };
    await store.update(rec.entity, rec.id, { [field]: value }, { local: { conflict: remaining.length ? { ...fresh.conflict, fields: remaining } : undefined, sync: { base } } });
    await store.logChange(rec.entity, rec.id, field, fresh.conflict.local[field], value, 'clash resolved by B');
    route(); autoSyncSoon();
  }
}

// =====================================================================
// Settings
// =====================================================================
// Sync check (Stage 1 check 2): read-only comparison of this phone with the Sheet and Drive.
const TAB_WORDS = { MODELS: ['car', 'cars'], INVENTORY: ['copy', 'copies'], PHOTOS: ['photo record', 'photo records'], PRODUCT_IDENTIFIERS: ['barcode', 'barcodes'], STORAGE_BOXES: ['storage box', 'storage boxes'], BRANDS: ['brand', 'brands'], PRODUCT_LINES: ['product line', 'product lines'], SCALES: ['scale', 'scales'], CATEGORIES: ['category', 'categories'], AI_LOG: ['Gemini round', 'Gemini rounds'], CHANGE_LOG: ['change-log row', 'change-log rows'], ALIASES: ['brand alias', 'brand aliases'] };
function auditSummary(a) {
  const when = new Date(a.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  const cars = a.tabs.MODELS?.sheetRows ?? 0;
  const lines = [];
  for (const [tab, t] of Object.entries(a.tabs)) {
    const [one, many] = TAB_WORDS[tab] || [`${tab.toLowerCase()} row`, `${tab.toLowerCase()} rows`];
    if (t.missing.length) lines.push(`${plural(t.missing.length, `${one} is`, `${many} are`)} on this phone but not in the sheet`);
    if (t.dupes.length) lines.push(`${plural(t.dupes.length, `${one} appears`, `${many} appear`)} twice in the sheet`);
  }
  for (const [k, txt] of [['missing', 'missing from Drive'], ['trashed', 'in the Drive bin'], ['changed', 'different from what was uploaded']]) if (a.photos[k].length) lines.push(`${plural(a.photos[k].length, 'photo file is', 'photo files are')} ${txt}`);
  const extra = Object.values(a.tabs).reduce((n, t) => n + t.extra.length, 0);
  return h('div', { class: `banner ${a.ok ? 'ok' : 'warn'} auditres`, style: 'margin-top:var(--sp-8)' },
    h('div', { class: 'hd' }, a.ok ? [icon('checkcircle', 'ok'), `All good: ${plural(cars, 'car', 'cars')} in the sheet once${a.photos.checked ? `, ${a.photos.ok} photo files intact` : ''}`] : `${plural(a.problems, 'problem', 'problems')} found`),
    ...lines.map(t => h('div', { class: 'auditbad' }, icon('xcircle', 'bad'), t)),
    a.pending ? h('div', { class: 'muted' }, `${plural(a.pending, 'change is', 'changes are')} still waiting to sync, so they weren't checked. Sync, then check again.`) : null,
    a.photos.notUploaded ? h('div', { class: 'muted' }, `${plural(a.photos.notUploaded, 'photo is', 'photos are')} not uploaded yet.`) : null,
    extra ? h('div', { class: 'muted' }, `${plural(extra, 'row', 'rows')} in the sheet ${extra === 1 ? 'is' : 'are'} not on this phone (normal if you also use another device).`) : null,
    h('div', { class: 'muted small' }, `Checked ${when} · reads only, changes nothing`));
}
async function auditCard() {
  const last = await meta.get('lastAudit', null);
  const card = h('div', { class: 'card', id: 'auditCard' }, h('h3', {}, 'Check sync'),
    h('p', { class: 'muted' }, 'Compares this phone with your sheet and Drive: every car once, nothing missing, photo files intact.'));
  const msg = h('p', { class: 'muted', id: 'auditMsg' });
  const res = h('div', {});
  // Rows written twice in the sheet (s1-0.73.0): removed only on B's tap, after a backup; the newest copy stays.
  const showResult = (a) => {
    res.replaceChildren(auditSummary(a));
    const dupes = Object.values(a.tabs).reduce((n, t) => n + t.dupes.length, 0);
    if (!dupes) return;
    const tidy = h('button', { type: 'button', class: 'wide tidybtn', style: 'margin-top:var(--sp-8)', onclick: async () => {
      if (!confirm(`Tidy the sheet?\n\nThe app first makes a backup copy of your sheet, then deletes the extra copy of each row that appears twice (the newest copy stays). Nothing on this phone changes. Then run Check again.`)) return;
      tidy.disabled = true; tidy.textContent = 'Tidying…';
      try {
        const r = await tidyDuplicateRows({ progress: (t) => { msg.textContent = t; } });
        msg.textContent = '';
        toast(r.removed ? `Removed ${plural(r.removed, 'extra row', 'extra rows')} ✓ (backup made first). Checking again…` : 'No extra rows found any more ✓', 4000);
        btn.click();
      } catch (e) { msg.textContent = ''; toast(`Not tidied: ${e.message}`, 5000, 'bad'); tidy.disabled = false; tidy.textContent = `Tidy duplicate rows (${dupes})`; }
    } }, `Tidy duplicate rows (${dupes})`);
    res.append(h('p', { class: 'muted small', style: 'margin:var(--sp-8) 0 0' }, 'Rows written twice: nothing is lost, the app uses one copy. Tidying backs the sheet up first, then removes the extra copies.'), tidy);
  };
  if (last) showResult(last);
  const nPhotos = (await store.list('photos')).filter(p => p.original_file_id).length;
  const files = h('input', { type: 'checkbox', 'aria-label': 'Also check photo files', checked: nPhotos <= 400 ? true : undefined });
  // Sign-in renewed first, like Sync (B, 29 Nov: the check stopped with "sign-in expired"); renewed once more if it
  // runs out during a long photo check, then the check starts again.
  const btn = h('button', { type: 'button', class: 'quiet wide', onclick: async () => {
    btn.disabled = true; btn.textContent = 'Checking…';
    const run = () => runAudit({ checkFiles: files.checked, progress: (t) => { msg.textContent = t; } });
    try {
      if (!hasToken()) { msg.textContent = 'Renewing your Google sign-in…'; await signIn(); }
      let a;
      try { a = await run(); }
      catch (e) { if (e.status !== 401 && hasToken()) throw e; msg.textContent = 'Sign-in ran out during the check. Renewing and starting again…'; await signIn(); a = await run(); }
      await meta.set('lastAudit', a); msg.textContent = ''; showResult(a);
    } catch (e) {
      msg.textContent = last ? `This check didn't finish. The result below is the last complete one.` : '';
      toast(`Check stopped: ${e.message}`, 5000, 'bad');
    }
    btn.disabled = false; btn.textContent = 'Check again';
  } }, last ? 'Check again' : 'Check that everything reached Google');
  card.append(h('label', { style: 'display:flex;gap:var(--sp-8);align-items:center;margin:0 0 var(--sp-8)' }, files, `Also check ${plural(nPhotos, 'photo file', 'photo files')} on Drive${nPhotos > 400 ? ' (slower: one Drive request per photo)' : ''}`), btn, msg, res);
  if (!hasToken()) card.append(h('p', { class: 'muted small' }, 'Google may show a quick sign-in when the check starts.'));
  return card;
}

// What do these words mean? (s1-0.104.0): the glossary from js/glossary.js, searchable; no search match ends in a button (R10).
async function renderWords(v) {
  v.append(h('a', { href: '#/settings', class: 'back' }, '← Settings'), h('h2', {}, 'What do these words mean?'));
  const q = h('input', { type: 'search', placeholder: 'Search a word', 'aria-label': 'Search the words' });
  const list = h('div', { class: 'wordlist' });
  const draw = () => {
    const hits = searchGlossary(q.value);
    list.replaceChildren(...(hits.length
      ? hits.map(e => h('div', { class: 'card wordrow' }, h('b', {}, e.term), h('p', { style: 'margin:var(--sp-4) 0 0' }, e.means)))
      : [h('div', { class: 'card' }, h('p', { style: 'margin:0 0 var(--sp-12)' }, 'No word matches that.'), h('button', { type: 'button', class: 'wide', onclick: () => { q.value = ''; draw(); q.focus(); } }, 'Show all words'))]));
  };
  q.addEventListener('input', draw);
  v.append(h('div', { style: 'margin-bottom:var(--sp-12)' }, q), list);
  draw();
}

async function renderSettings(v) {
  v.append(h('h2', {}, 'Settings'));
  const config = await getConfig();
  const last = await meta.get('lastSync', null);
  const c = await store.counts();
  const ps = await store.pendingSummary();

  const acct = h('div', { class: 'card' }, h('h3', {}, 'Google account'));
  const cid = h('input', { value: getClientId(), placeholder: 'OAuth Client ID (….apps.googleusercontent.com)', 'aria-label': 'Google Client ID' });
  const cidBlock = [h('label', { class: 'f' }, 'Google Client ID (saved on this phone only)'), cid,
    h('p', { class: 'muted' }, getClientId() ? 'Saved on this phone ✓' : 'Paste the Client ID from your Google Cloud project (same one the test kit used).')];
  // Signed in: one status line, the Client ID folded away, and no second Sync button (the Sync card has it).
  if (hasToken()) acct.append(h('p', {}, `Signed in ✓`), h('p', { class: 'muted' }, `${tokenMinutesLeft()} min left; renews by itself on sync.`),
    h('details', { class: 'more' }, h('summary', {}, 'Change Client ID'), ...cidBlock,
      h('button', { class: 'quiet small', onclick: () => { if (cid.value.trim()) { setClientId(cid.value); toast('Client ID saved'); } } }, 'Save Client ID')));
  else acct.append(...cidBlock, h('p', { class: 'muted' }, 'Not signed in. You can still capture offline.'),
    h('button', { class: 'wide', onclick: async () => { if (cid.value.trim()) setClientId(cid.value); try { await signIn(); toast('Signed in'); await runSync(true); } catch (e) { toast(e.message, 4000, 'bad'); } route(); } }, 'Sign in & set up'));
  v.append(acct);

  const sync = h('div', { class: 'card' }, h('h3', {}, 'Sync'),
    h('p', {}, ps.boxes || ps.other ? `${ps.boxes ? plural(ps.boxes, 'car', 'cars') : 'Some changes'} waiting${ps.photos ? ` · ${plural(ps.photos, 'photo', 'photos')} not uploaded yet` : ''}${c.conflicts ? ` · ${plural(c.conflicts, 'clash', 'clashes')} to review` : ''}` : (c.conflicts ? `${plural(c.conflicts, 'clash', 'clashes')} to review` : 'Nothing waiting to sync.')),
    h('p', { class: 'muted', id: 'syncMsg' }, lastSyncMsg || (last ? `Last sync ${new Date(last.finishedAt).toLocaleString()} · ${last.errors.length ? last.errors.length + ' error(s)' : 'no errors'}` : 'Never synced.')),
    last?.errors?.length ? h('details', {}, h('summary', {}, 'Show errors'), h('pre', { style: 'white-space:pre-wrap;font-size:var(--fs-1)' }, last.errors.join('\n'))) : null,
    hasToken() ? h('button', { class: 'syncbtn', onclick: () => runSync(true) }, 'Sync now')
      : h('p', { class: 'muted' }, 'Sign in above to sync.')); // signed out: one bold button on the page, not two
  v.append(sync);
  v.append(await auditCard());

  v.append(await helperCard());
  v.append(h('a', { href: '#/words', class: 'card linkcard' }, h('span', {}, h('b', {}, 'What do these words mean?'), h('span', { class: 'muted' }, ' · short plain explanations')), h('span', { class: 'chev', 'aria-hidden': 'true' }, '›')));
  v.append(h('a', { href: '#/brands', class: 'card linkcard' }, h('span', {}, h('b', {}, 'Brands'), h('span', { class: 'muted' }, ' · rename, merge look-alikes')), h('span', { class: 'chev', 'aria-hidden': 'true' }, '›')));
  const where = h('div', { class: 'card' }, h('h3', {}, 'Your data'),
    config?.workbookId ? h('p', {}, h('a', { href: `https://docs.google.com/spreadsheets/d/${config.workbookId}`, target: '_blank', rel: 'noopener noreferrer' }, 'Open SCALE_GARAGE_MASTER sheet ↗')) : h('p', { class: 'muted' }, 'Not set up yet — sign in above.'),
    config?.rootId ? h('p', {}, h('a', { href: `https://drive.google.com/drive/folders/${config.rootId}`, target: '_blank', rel: 'noopener noreferrer' }, 'Open SCALE GARAGE folder ↗')) : null);
  v.append(where);

  // Backups (D25): automatic after a successful sync (daily, monthly) + on demand.
  const lb = await lastBackup();
  const when = (iso) => (iso ? new Date(iso).toLocaleString() : 'not yet');
  v.append(h('div', { class: 'card' }, h('h3', {}, 'Backups'),
    h('dl', { class: 'kv' },
      h('dt', {}, 'Daily copy'), h('dd', {}, when(lb.dailyAt)),
      h('dt', {}, 'Monthly copy'), h('dd', {}, lb.monthlyMonth || 'not yet'),
      h('dt', {}, 'Manual copy'), h('dd', {}, when(lb.manualAt))),
    h('p', { class: 'muted' }, 'A copy of your sheet goes to SCALE GARAGE › 06_BACKUPS after a sync, once a day (7 kept) and once a month (12 kept). Photos stay in Drive and are not copied: download them every 3 months (below).'),
    h('button', { class: 'quiet', disabled: config?.workbookId ? undefined : true, onclick: async (e) => {
      e.target.disabled = true; e.target.textContent = 'Backing up…';
      try { if (!hasToken()) await signIn(); await backupNow(await getConfig()); toast('Backup made ✓'); }
      catch (err) { toast(`Backup failed: ${err.message}`, 4000, 'bad'); }
      route();
    } }, 'Back up now'),
    // Restore (D25): pick a copy; the current sheet is kept and backed up first; nothing is deleted.
    restoreList === null
      ? h('button', { class: 'ghost', style: 'margin-top:var(--sp-12)', disabled: config?.workbookId ? undefined : true, onclick: async (e) => {
          e.target.disabled = true; e.target.textContent = 'Finding backups…';
          try { if (!hasToken()) await signIn(); restoreList = await listBackups(); } catch (err) { toast(`Couldn't list backups: ${err.message}`, 4000, 'bad'); }
          route();
        } }, 'Restore from a backup…')
      : h('div', { class: 'restore' }, h('h3', {}, 'Restore from a backup'),
          h('p', { class: 'muted' }, 'Pick a copy. Your current sheet is backed up first and kept in Drive, renamed "(replaced …)". Nothing is deleted. Photos are not affected.'),
          restoreList.length ? restoreList.slice(0, 30).map(b => h('div', { class: 'row removed' },
            h('div', {}, h('b', {}, b.at ? new Date(b.at.length > 10 ? b.at : b.at + 'T00:00').toLocaleString('en-IN', b.at.length > 10 ? { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short', year: 'numeric' }) : b.name),
              h('div', { class: 'muted small' }, { manual: 'Made with "Back up now"', daily: 'Daily copy', monthly: 'Monthly copy' }[b.kind])),
            h('button', { type: 'button', class: 'small quiet', onclick: (e) => doRestore(b, e.target) }, 'Restore'))) : h('p', { class: 'muted' }, 'No backups yet. They appear after your first sync.'),
          h('button', { type: 'button', class: 'small ghost', style: 'margin-top:var(--sp-8)', onclick: () => { restoreList = null; route(); } }, 'Cancel')),
    photoBackupBlock(await photoBackupState())));

  async function doRestore(b, btn) {
    const p = await store.pendingSummary();
    if (p.boxes || p.other) { toast('Sync first: some changes on this phone are not in your sheet yet.', 4500, 'warn'); return; }
    const label = btn.closest('.row').querySelector('b').textContent;
    if (!confirm(`Restore the backup from ${label}?\n\n• Your current sheet is backed up first and kept in Drive, renamed "(replaced …)".\n• The app then shows the collection as it was in that backup.\n• Photos stay in Drive. Nothing is deleted.`)) return;
    btn.disabled = true; btn.textContent = 'Restoring…';
    try {
      if (!hasToken()) await signIn();
      await restoreNow(b);
      restoreList = null;
      await runSync(true);
      await store.logChange('workbook', (await getConfig()).workbookId, 'restored_from', '', b.name, 'restored in app; previous sheet kept as "(replaced …)"');
      autoSyncSoon();
      toast(`Restored the backup from ${label} ✓`, 4500);
      location.hash = '#/';
    } catch (err) { toast(`Restore failed: ${err.message}`, 5000, 'bad'); btn.disabled = false; btn.textContent = 'Restore'; }
  }

  // Export (brief R6): never locked in. Both files are made on the phone from what is stored here.
  v.append(h('div', { class: 'card' }, h('h3', {}, 'Export'),
    h('p', { class: 'muted' }, 'Download your collection. Opens in Excel, Google Sheets or Numbers. Made on this phone from what is stored here; sync first for the latest.'),
    h('button', { class: 'quiet wide', onclick: () => exportCollection() }, 'Collection list (CSV, one row per car)'),
    h('button', { class: 'ghost wide', style: 'margin-top:var(--sp-8)', onclick: () => exportEverything() }, 'Everything (ZIP, every tab as CSV)')));

  // Collection size, for the Garage progress bar.
  const curAccent = document.documentElement.dataset.accent;
  v.append(h('div', { class: 'card' }, h('h3', {}, 'Look'),
    h('p', { class: 'muted' }, 'Accent colour, used for the main buttons and where you are in the app.'),
    h('div', { class: 'swatches' }, ACCENTS.map(([k, label, hex]) => h('button', { type: 'button', class: `swatch ${curAccent === k ? 'on' : ''}`, style: `background:${hex}`, 'aria-label': label, 'aria-pressed': curAccent === k ? 'true' : 'false', title: label, onclick: () => { localStorage.setItem('smg.accent', k); applyAccent(); route(); } }))),
    h('p', { class: 'muted', style: 'margin-top:var(--sp-8)' }, ACCENTS.find(x => x[0] === curAccent)?.[1] || ''),
    h('label', { class: 'f', style: 'margin-top:var(--sp-12)' }, 'Motion & moments (screen transitions, car drives into its box, start lights, chequered flag…)'),
    (() => { const off = (() => { try { return localStorage.getItem('smg.motion') === 'off'; } catch { return false; } })();
      const set = (v) => { try { localStorage.setItem('smg.motion', v); } catch {} route(); };
      return h('div', { class: 'chips' }, h('button', { type: 'button', class: `chip ${!off ? 'on' : ''}`, onclick: () => set('on') }, 'On'), h('button', { type: 'button', class: `chip ${off ? 'on' : ''}`, onclick: () => set('off') }, 'Off')); })(),
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? h('p', { class: 'muted small' }, 'Your phone asks for less motion, so moments stay off.') : null,
    h('label', { class: 'f', style: 'margin-top:var(--sp-12)' }, 'Auto-enhance photos (levels, brightness, contrast)'),
    h('div', { class: 'chips', id: 'enhChips' }, ['On', 'Off'].map(t => h('button', { type: 'button', class: `chip ${(t === 'On') === enhanceOn() ? 'on' : ''}`, onclick: () => { try { localStorage.setItem('smg.enhance', t === 'On' ? '1' : '0'); } catch {} reEnhanceAll(); route(); } }, t))),
    enhanceOn() ? h('label', { class: 'f' }, 'Also fix colour tint from room lighting (mild)') : null,
    enhanceOn() ? h('div', { class: 'chips', id: 'tintChips' }, ['On', 'Off'].map(t => h('button', { type: 'button', class: `chip ${(t === 'On') === enhanceTint() ? 'on' : ''}`, onclick: () => { try { localStorage.setItem('smg.enhanceTint', t === 'On' ? '1' : '0'); } catch {} reEnhanceAll(); route(); } }, t))) : null,
    h('p', { class: 'muted small' }, 'Works on every photo as it appears, old and new. Nothing is re-saved: your photos and originals stay as taken. Photos sent to Gemini are enhanced and lightly sharpened. Each car page has "Show original", and a photo\'s options have Adjust look for your own settings (saved with the photo). Remembered on this phone.')));
  const estIn = h('input', { inputmode: 'numeric', value: String(collectionEstimate()), 'aria-label': 'About how many boxes in your collection' });
  v.append(h('div', { class: 'card' }, h('h3', {}, 'Your collection'),
    h('label', { class: 'f' }, 'Rough guess: how many boxes in total?'), estIn,
    h('p', { class: 'muted' }, 'Only sets how full the progress bars look. It is never shown as a target. Raise it any time as the collection grows.'),
    h('button', { class: 'quiet', onclick: () => { const n = Number(estIn.value.replace(/\D/g, '')); if (n > 0) { localStorage.setItem('smg.collectionEstimate', String(n)); toast('Saved ✓'); } else toast('Please enter a number', 3000, 'warn'); } }, 'Save')));

  const est = await storageEstimate();
  const persisted = await (navigator.storage?.persisted?.() ?? Promise.resolve(false));
  const times = await meta.get(TIMES_KEY, []);
  const median = times.length ? times.slice().sort((a, b) => a - b)[Math.floor(times.length / 2)] : null;
  v.append(h('div', { class: 'card' }, h('h3', {}, 'This phone'),
    h('dl', { class: 'kv' },
      h('dt', {}, 'Storage used'), h('dd', {}, est ? `${(est.usage / 1048576).toFixed(1)} MB of ${(est.quota / 1073741824).toFixed(1)} GB` : '—'),
      h('dt', {}, 'Protected storage'), h('dd', {}, persisted ? 'Yes ✓' : 'No'),
      h('dt', {}, 'Capture time'), h('dd', {}, median ? `median ${median} s per car (${plural(times.length, 'car', 'cars')}; time spent on each car in the app)` : 'Not measured yet (counts from this version on)'),
      h('dt', {}, 'Shooting pace'), h('dd', {}, paceText(await shootingPace()) || 'Not enough photos yet'),
      h('dt', {}, 'Last photos'), h('dd', {}, (() => { try { const l = JSON.parse(localStorage.getItem('smg.photoTiming') || '[]').slice(0, 4); return l.length ? l.map(x => `${SHOT_ROLES[x.role]?.label || x.role}: ${(x.total / 1000).toFixed(1)} s`).join(' · ') + ' (prepared in the background)' : 'Not measured yet'; } catch { return '—'; } })()),
      h('dt', {}, 'App version'), h('dd', {}, APP_VERSION),
      h('dt', {}, 'Schema version'), h('dd', {}, String(SCHEMA_VERSION))),
    persisted ? null : h('button', { class: 'quiet', style: 'margin-top:var(--sp-8)', onclick: async () => { const ok = await requestPersistentStorage(); toast(ok ? 'Storage protected ✓' : 'Chrome said no (try after installing the app)', 3500, ok ? 'ok' : 'warn'); route(); } }, 'Protect storage on this phone')));
}

// =====================================================================
// Helper mode (D32, helper-mode-plan.md). A helper catalogues the backlog on THEIR phone: no sign-in, no sync.
// Owner: Settings → Helper → "File for a helper" (lookup: what you own, no money) and "Import a helper's boxes".
// Helper: opens #/helper, loads the file, fills boxes, sends one file per box (the Send tab).
// =====================================================================
let helperInfo = null; // { made_at, cars, photos, loaded_at } once this phone is in Helper mode
let inboxState = null; // owner side: the helper files being reviewed
function applyHelperLook() {
  document.body.classList.toggle('helper', !!helperInfo);
  const a = document.querySelector('nav.bottom a[href="#/settings"]');
  if (a?.lastChild?.nodeType === 3) a.lastChild.textContent = helperInfo ? 'Send' : 'Settings';
}
async function allRecs() { return (await Promise.all(SYNCED_ENTITIES.map(e => store.listRecords(e)))).flat(); }
const mb = (bytes) => `${(bytes / 1048576).toFixed(bytes < 10485760 ? 1 : 0)} MB`;
const boxTitle = (label) => label || 'Cars not in a storage box';
// Share sheet when the phone can share files (Drive, WhatsApp…), otherwise a download. Returns false if cancelled.
async function shareOrDownload(blob, name, title) {
  const file = new File([blob], name, { type: blob.type || 'application/zip' });
  try {
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title }); return 'shared'; }
  } catch (e) { if (e?.name === 'AbortError') return false; console.warn('share', e); }
  download(blob, name);
  return 'downloaded';
}
async function helperToSend() {
  const sent = await meta.get('helperSent', {});
  return helperBoxes(await allRecs()).map(b => ({ ...b, sent: sent[b.label] || null, state: !sent[b.label] ? 'new' : sent[b.label].signature === b.signature ? 'sent' : 'changed' }));
}
async function refreshHelperStatus() {
  const pill = $('#status');
  let n = 0; try { n = (await helperToSend()).filter(b => b.state !== 'sent').length; } catch {}
  pill.textContent = n ? `Helper · ${plural(n, 'box', 'boxes')} to send` : 'Helper mode';
  pill.style.color = `var(--${n ? 'warn' : 'ok'})`;
  pill.setAttribute('aria-label', `${pill.textContent}. Tap to send.`);
}
function helperBanner() {
  return h('div', { class: 'banner info helperbanner' }, h('div', { class: 'hd' }, 'Helper mode'),
    h('div', {}, `You're cataloguing for the owner. Their cars are here so you can spot ones they already have. Fill a box, then send it from the Send tab.`));
}

// ---------- owner: the lookup file ----------
async function exportForHelper(btn) {
  btn.disabled = true; btn.textContent = 'Making the file…';
  try {
    const tables = {}; for (const e of LOOKUP_ENTITIES) tables[e] = await store.list(e);
    const L = buildLookup(tables);
    const files = [], made = store.nowIso();
    let withPhoto = 0;
    for (const id of L.photoIds) {
      const b = await blobs.get(`${id}:thumb`);
      if (b) { files.push({ name: photoPath(id, 'thumb'), bytes: new Uint8Array(await b.arrayBuffer()) }); withPhoto++; }
    }
    const manifest = { kind: LOOKUP_KIND, format: HELPER_FORMAT, app_version: APP_VERSION, made_at: made, cars: L.tables.models.length, photos: withPhoto };
    files.unshift({ name: 'manifest.json', text: JSON.stringify(manifest) }, { name: 'lookup.json', text: JSON.stringify(L.tables) });
    const blob = new Blob([zip(files)], { type: 'application/zip' });
    await meta.set('helperLookupMade', { at: made, cars: manifest.cars, photos: withPhoto, bytes: blob.size });
    const how = await shareOrDownload(blob, `Garage helper file ${stamp()}.zip`, 'Scale Model Garage: file for your helper');
    if (how) toast(`Helper file ready ✓ ${plural(manifest.cars, 'car', 'cars')}, ${withPhoto} with a photo · ${mb(blob.size)}`, 4500);
  } catch (e) { toast(`Couldn't make the helper file: ${e.message}`, 4500, 'bad'); }
  route();
}
async function helperCard() {
  const made = await meta.get('helperLookupMade', null);
  const link = new URL('#/helper', location.href.split('#')[0]).href;
  return h('div', { class: 'card helpercard' }, h('h3', {}, 'Helper'),
    h('p', { class: 'muted' }, 'Someone helping you catalogue, on their own phone. They never sign in or see prices: they get a file of what you own (names, codes, barcodes, small box photos) to spot duplicates, and send you one file per storage box.'),
    h('ol', { class: 'steps small' },
      h('li', {}, 'Make the helper file just before you hand over (it\'s a snapshot) and send it to them.'),
      h('li', {}, 'They open the helper link on their phone and load the file.'),
      h('li', {}, 'Split the work by box number, so nobody does the same car twice.'),
      h('li', {}, 'When they send a box, import it here and check it.')),
    h('button', { type: 'button', class: 'wide', onclick: (e) => exportForHelper(e.target) }, 'Make the file for a helper'),
    made ? h('p', { class: 'muted small' }, `Last made ${new Date(made.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · ${plural(made.cars, 'car', 'cars')} · ${mb(made.bytes)}`) : null,
    h('div', { class: 'row', style: 'margin-top:var(--sp-8)' }, h('code', { class: 'helperlink' }, link),
      h('button', { type: 'button', class: 'quiet small', onclick: async () => toast(await copyText(link) ? 'Helper link copied ✓' : 'Copy the link by hand', 2500, 'ok') }, 'Copy link')),
    h('a', { href: '#/inbox', class: 'btn ghost wide', style: 'margin-top:var(--sp-12)' }, "Import a helper's boxes…"));
}

// ---------- helper: loading the owner's file ----------
async function phoneHasOwnGarage() {
  if (await getConfig()) return true;
  return (await store.listRecords('models')).some(r => !r.lookup);
}
async function loadLookup(file) {
  const files = unzip(new Uint8Array(await file.arrayBuffer()));
  const man = JSON.parse(fileText(files, 'manifest.json') || 'null');
  if (man?.kind === INBOX_KIND) throw new Error('This is a box file from a helper. The owner imports it in Settings → Helper.');
  if (man?.kind !== LOOKUP_KIND) throw new Error('This is not a helper file from Scale Model Garage');
  if (man.format > HELPER_FORMAT) throw new Error('This file is from a newer app version. Reopen the app to update it, then try again.');
  const tables = JSON.parse(fileText(files, 'lookup.json'));
  // A newer file replaces the older one; what the helper made is never touched
  const old = (await allRecs()).filter(r => r.lookup && !r.dirty);
  await records.removeMany(old);
  const recs = [];
  for (const [entity, rows] of Object.entries(tables)) {
    if (!LOOKUP_ENTITIES.includes(entity)) continue;
    const idCol = TABS[Object.keys(TABS).find(k => TABS[k].entity === entity)].id;
    for (const row of rows) recs.push({ key: `${entity}:${row[idCol]}`, entity, id: row[idCol], data: { ...store.blank(entity), ...row }, dirty: 0, lookup: true, sync: { base: null } });
  }
  await records.putMany(recs);
  let photos = 0;
  for (const f of files) { const m = /^photos\/(pho_[^-]+)-thumb\.jpg$/.exec(f.name); if (m) { await blobs.put(`${m[1]}:thumb`, new Blob([f.bytes], { type: 'image/jpeg' })); photos++; } }
  helperInfo = { made_at: man.made_at, cars: man.cars, photos, loaded_at: store.nowIso(), app_version: man.app_version };
  await meta.set('helper', helperInfo);
  urlCache.clear(); store.notifyChange(); applyHelperLook();
  return helperInfo;
}
function lookupPicker(after) {
  const inp = h('input', { type: 'file', accept: '.zip,application/zip', hidden: true, onchange: async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    try { const i = await loadLookup(f); toast(`Loaded ✓ ${plural(i.cars, 'car', 'cars')} from the owner's garage`, 3500); after(); }
    catch (err) { toast(err.message, 5000, 'bad'); }
  } });
  return [inp, () => inp.click()];
}
async function renderHelperStart(v) {
  v.append(h('h2', {}, 'Helper mode'));
  if (helperInfo) { v.append(h('p', {}, 'This phone is already in Helper mode.'), h('a', { href: '#/settings', class: 'btn wide' }, 'Go to Send')); return; }
  if (await phoneHasOwnGarage()) {
    v.append(h('div', { class: 'banner bad' }, h('div', { class: 'hd' }, 'This phone has its own garage'),
      h('div', {}, 'Helper mode is for a helper\'s phone. To help someone, use a phone that hasn\'t been set up with a garage.')), h('a', { href: '#/', class: 'back' }, '← Garage'));
    return;
  }
  const [inp, pickFile] = lookupPicker(() => { location.hash = '#/'; });
  v.append(h('p', {}, 'You\'re helping someone catalogue their scale model collection.'),
    h('ol', { class: 'steps' },
      h('li', {}, h('b', {}, 'Load the file'), ' the owner sent you (a .zip). It shows what they already own, so you can spot duplicates. Nothing is uploaded and you don\'t sign in.'),
      h('li', {}, h('b', {}, 'Fill a storage box: '), 'Garage → tap the box → Fill box. For each car take the front, then a close-up of the barcode (back or bottom).'),
      h('li', {}, h('b', {}, 'Send the box'), ' from the Send tab when it\'s done. Send each box when you finish it, so nothing is lost.')),
    h('p', { class: 'muted small' }, 'Tip: install this page on your home screen (browser menu → Install app / Add to Home Screen) so it opens like an app.'),
    inp, h('button', { type: 'button', class: 'wide', onclick: pickFile }, "Load the owner's file"));
}

// ---------- helper: the Send tab ----------
async function sendBox(b, btn) {
  btn.disabled = true; btn.textContent = 'Packing…';
  try {
    const recs = await allRecs();
    const part = boxRecords(recs, b.label);
    const files = [];
    for (const id of part.photoIds) for (const variant of PHOTO_VARIANTS) {
      const blob = await blobs.get(`${id}:${variant}`);
      if (blob) files.push({ name: photoPath(id, variant), bytes: new Uint8Array(await blob.arrayBuffer()) });
    }
    const manifest = { kind: INBOX_KIND, format: HELPER_FORMAT, app_version: APP_VERSION, made_at: store.nowIso(), box: b.label, helper_device: store.deviceId(), cars: b.cars, copies: b.copies, photos: part.photoIds.length };
    files.unshift({ name: 'manifest.json', text: JSON.stringify(manifest) }, { name: 'records.json', text: JSON.stringify(part.records) });
    const blob = new Blob([zip(files)], { type: 'application/zip' });
    const safe = (b.label || 'no box').replace(/[^\w -]+/g, '').trim();
    const how = await shareOrDownload(blob, `Garage helper ${safe} ${stamp()}.zip`, `Scale Model Garage: ${boxTitle(b.label)}`);
    if (!how) { toast('Not sent', 2000, 'warn'); route(); return; }
    const sent = await meta.get('helperSent', {});
    sent[b.label] = { signature: part.signature, at: store.nowIso(), bytes: blob.size, how };
    await meta.set('helperSent', sent);
    toast(how === 'shared' ? `${boxTitle(b.label)} shared ✓ ${mb(blob.size)}` : `${boxTitle(b.label)} saved to Downloads ✓ ${mb(blob.size)}: send it to the owner`, 4500);
  } catch (e) { toast(`Couldn't pack ${boxTitle(b.label)}: ${e.message}`, 5000, 'bad'); }
  route();
}
async function renderHelperHome(v) {
  v.append(h('h2', {}, 'Send to the owner'));
  const boxes = await helperToSend();
  const todo = boxes.filter(b => b.state !== 'sent');
  const when = (iso) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  if (!boxes.length) v.append(h('div', { class: 'card' }, h('p', {}, 'Nothing to send yet.'), h('p', { class: 'muted' }, 'Fill a box first: Garage → tap a box → Fill box.'), h('a', { href: '#/', class: 'btn wide' }, icon('box'), 'Go to Garage')));
  else {
    v.append(h('p', { class: 'muted' }, todo.length ? `${plural(todo.length, 'box', 'boxes')} to send. Send each box when it's done.` : 'Everything you made has been sent ✓'));
    for (const b of boxes) {
      const extra = b.copies - b.cars;
      v.append(h('div', { class: `card sendbox ${b.state}` },
        h('div', { class: 'row', style: 'justify-content:space-between' }, h('b', {}, boxTitle(b.label)),
          h('span', { class: `pillish ${b.state}` }, b.state === 'sent' ? `Sent ✓ ${when(b.sent.at)}` : b.state === 'changed' ? 'Changed since you sent it' : 'Not sent yet')),
        h('p', { class: 'muted small', style: 'margin:var(--sp-4) 0 var(--sp-8)' }, [plural(b.cars, 'new car', 'new cars'), extra > 0 ? plural(extra, 'extra copy', 'extra copies') : '', plural(b.photos, 'photo', 'photos')].filter(Boolean).join(' · ')),
        h('button', { type: 'button', class: b.state === 'sent' ? 'quiet wide' : 'wide', onclick: (e) => sendBox(b, e.target) }, b.state === 'sent' ? 'Send again' : `Send ${boxTitle(b.label)}`)));
    }
  }
  const est = await storageEstimate();
  const persisted = await (navigator.storage?.persisted?.() ?? Promise.resolve(false));
  v.append(h('div', { class: 'card' }, h('h3', {}, 'This phone'),
    h('dl', { class: 'kv' },
      h('dt', {}, "Owner's file"), h('dd', {}, helperInfo?.made_at ? `made ${when(helperInfo.made_at)} · ${plural(helperInfo.cars || 0, 'car', 'cars')}` : '—'),
      h('dt', {}, 'Storage used'), h('dd', {}, est ? `${mb(est.usage)} of ${(est.quota / 1073741824).toFixed(1)} GB` : '—'),
      h('dt', {}, 'Protected storage'), h('dd', {}, persisted ? 'Yes ✓' : 'No'),
      h('dt', {}, 'App version'), h('dd', {}, APP_VERSION)),
    persisted ? null : h('button', { class: 'quiet', style: 'margin-top:var(--sp-8)', onclick: async () => { const ok = await requestPersistentStorage(); toast(ok ? 'Storage protected ✓' : 'The browser said no (try after installing the app)', 3500, ok ? 'ok' : 'warn'); route(); } }, 'Protect storage on this phone')));
  const [inp, pickFile] = lookupPicker(() => route());
  v.append(h('div', { class: 'card' }, h('h3', {}, 'Newer file from the owner'),
    h('p', { class: 'muted' }, 'If the owner sends you a newer file, load it here. What you made stays.'), inp,
    h('button', { type: 'button', class: 'quiet wide', onclick: pickFile }, 'Load a newer file')));
  v.append(h('div', { class: 'card' }, h('h3', {}, 'Finished helping?'),
    todo.length ? h('p', { class: 'muted' }, `Send ${todo.length === 1 ? 'the last box' : `the ${todo.length} boxes`} first. Leaving Helper mode clears everything on this phone.`)
      : h('p', { class: 'muted' }, 'Leaving Helper mode clears the owner\'s file and your photos from this phone.'),
    h('button', { type: 'button', class: 'ghost wide', disabled: todo.length ? true : undefined, onclick: async () => {
      if (!confirm('Leave Helper mode?\n\nEverything on this phone (the owner\'s file and your photos) is cleared. Everything you made was sent.')) return;
      await records.clearAll(); try { localStorage.clear(); } catch {}
      helperInfo = null; location.hash = '#/'; location.reload();
    } }, 'Leave Helper mode')));
}
// The owner's car, seen on the helper's phone: look, don't touch; ＋1 adds a copy the owner will check.
async function renderLookupItem(v, modelId) {
  const m = await store.get('models', modelId);
  const ref = await refData();
  const inv = (await store.listRecords('inventory')).filter(r => r.data.model_id === modelId && !r.data.deleted_at);
  const photos = (await store.list('photos')).filter(p => p.model_id === modelId);
  const idfs = (await store.list('product_identifiers')).filter(i => i.model_id === modelId);
  const brandN = ref.brands.find(b => b.brand_id === m.brand_id)?.name || m.printed_brand_text || '';
  const scaleN = ref.scales.find(x => x.scale_id === m.scale_id)?.label || '';
  v.append(h('a', { href: '#/', class: 'back' }, '← Garage'),
    h('div', { class: 'pdp-head' }, h('div', { class: 'pdp-kicker' }, [brandN, scaleN].filter(Boolean).join(' · ') || 'Brand and scale not set'), h('h2', {}, m.display_name || '(no name yet)'),
      m.product_code ? h('div', { class: 'muted' }, m.product_code) : null));
  const url = await photoUrl(photos.find(p => p.photo_id === m.primary_photo_id) || photos[0]);
  if (url) v.append(h('div', { class: 'pdp-photo' }, h('img', { src: url, alt: m.display_name || 'Box front' })));
  const mine = inv.filter(r => !r.lookup), theirs = inv.filter(r => r.lookup);
  const where = [...new Set(theirs.map(r => r.data.storage_location || 'no box'))].join(', ');
  v.append(h('div', { class: 'banner have' }, h('div', { class: 'hd' }, `The owner has ${plural(theirs.length, 'copy', 'copies')}`), h('div', {}, where ? `In ${where}.` : ''),
    idfs.filter(i => i.identifier_type === 'barcode').length ? h('div', { class: 'muted small' }, `Barcode ${idfs.filter(i => i.identifier_type === 'barcode').map(i => i.value_raw).join(', ')}`) : null,
    mine.length ? h('div', { style: 'margin-top:var(--sp-8)' }, `You added ${plural(mine.length, 'more copy', 'more copies')}: ${mine.map(r => r.data.storage_location || 'no box').join(', ')}`) : null));
  const boxIn = h('input', { inputmode: 'numeric', value: cap?.box || '', placeholder: 'Box number', 'aria-label': 'Box number for the extra copy', style: 'max-width:9rem' });
  v.append(h('div', { class: 'card' }, h('h3', {}, 'Found another one of these?'),
    h('p', { class: 'muted' }, 'Add it as an extra copy. The owner checks it when they import your box.'),
    h('div', { class: 'row' }, boxIn, h('button', { type: 'button', onclick: async () => {
      const b = String(boxIn.value || '').replace(/^box\s*/i, '').trim();
      if (!b) { toast('Which box is it going in?', 2500, 'warn'); return; }
      await store.create('inventory', { model_id: modelId, ownership_status: 'Owned', storage_location: boxLoc(b), packaging_state: '', purchase_date_precision: 'unknown' });
      toast(`＋1 copy in Box ${b} ✓ Send Box ${b} when it's done`, 3500); route();
    } }, '＋1 copy')),
    h('p', { class: 'muted small' }, "This car is in the owner's garage, so it can't be changed here.")));
}

// ---------- owner: importing a helper's boxes ----------
async function readInbox(fileList) {
  const pkgs = [], photoFiles = new Map(), seen = new Set(), records0 = [];
  for (const f of fileList) {
    const files = unzip(new Uint8Array(await f.arrayBuffer()));
    const man = JSON.parse(fileText(files, 'manifest.json') || 'null');
    if (man?.kind === LOOKUP_KIND) throw new Error(`${f.name} is the file you made for your helper, not a box from them.`);
    if (man?.kind !== INBOX_KIND) throw new Error(`${f.name} is not a helper box file from Scale Model Garage`);
    if (man.format > HELPER_FORMAT) throw new Error(`${f.name} is from a newer app version. Reopen the app to update it.`);
    let list = []; try { list = JSON.parse(fileText(files, 'records.json') || '[]'); } catch { throw new Error(`${f.name} is damaged (records can't be read)`); }
    for (const raw of Array.isArray(list) ? list : []) {
      const r = cleanInboxRecord(raw, (e) => Object.keys(store.blank(e)), isId); // only what a box file may carry, known columns only
      if (!r) continue;
      const k = `${r.entity}:${Object.values(r.data)[0]}`; if (seen.has(k)) continue; seen.add(k); records0.push(r);
    }
    for (const x of files) if (x.name.startsWith('photos/')) photoFiles.set(x.name, x.bytes);
    pkgs.push({ name: f.name, manifest: man });
  }
  const live = {};
  for (const e of ['models', 'product_identifiers', 'inventory', 'brands', 'product_lines', 'storage_boxes', 'photos', 'aliases']) live[e] = await store.list(e, { includeDeleted: e === 'inventory' || e === 'photos' });
  return { pkgs, photoFiles, plan: planImport({ records: records0 }, live) };
}
async function renderInbox(v) {
  v.append(h('a', { href: '#/settings', class: 'back' }, '← Settings'), h('h2', {}, "Import a helper's boxes"));
  if (helperInfo) { v.append(h('p', {}, 'Not on a helper\'s phone: the owner imports boxes.')); return; }
  const pick = h('input', { type: 'file', accept: '.zip,application/zip', multiple: true, hidden: true, onchange: async (e) => {
    const fl = [...(e.target.files || [])]; if (!fl.length) return;
    try { inboxState = await readInbox(fl); } catch (err) { toast(err.message, 5000, 'bad'); }
    route();
  } });
  if (!inboxState) {
    v.append(h('p', { class: 'muted' }, 'Pick the box files your helper sent you (one or several). Nothing goes into your garage until you check it and tap Import.'), pick,
      h('button', { type: 'button', class: 'wide', onclick: () => pick.click() }, 'Pick helper box files'));
    return;
  }
  const { pkgs, photoFiles, plan } = inboxState;
  const ref = await refData();
  const models = await store.list('models');
  const nameOf = (id) => { const m = models.find(x => x.model_id === id); return m ? (m.display_name || m.product_code || 'a car with no name yet') : 'a car'; };
  const brandName = (id) => ref.brands.find(b => b.brand_id === id)?.name || plan.brands.find(b => b.create && b.data.brand_id === id)?.name || '';
  const urls = new Map();
  const thumbOf = (row) => { const p = row.photos.find(x => x.shot_role === 'box_front') || row.photos[0]; if (!p) return null;
    const bytes = photoFiles.get(photoPath(p.photo_id, 'thumb')) || photoFiles.get(photoPath(p.photo_id, 'display')); if (!bytes) return null;
    if (!urls.has(p.photo_id)) urls.set(p.photo_id, URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' }))); return urls.get(p.photo_id); };
  v.append(h('p', { class: 'muted' }, `${plural(pkgs.length, 'file', 'files')}: ${pkgs.map(p => boxTitle(p.manifest.box)).join(', ')}`));
  const newBrands = plan.brands.filter(b => b.create), sameBrands = plan.brands.filter(b => b.use);
  if (newBrands.length || sameBrands.length) v.append(h('div', { class: 'banner info' },
    newBrands.length ? h('div', {}, `New brand${newBrands.length > 1 ? 's' : ''} from your helper: ${newBrands.map(b => b.name).join(', ')} (added only if you import a car that uses it; shown under Needs review to check).`) : null,
    sameBrands.length ? h('div', {}, `Matched to your brands: ${sameBrands.map(b => `${b.name} → ${b.use}`).join(', ')}.`) : null));
  const STATUS = { new: ['New car', 'new'], possible: ['Might be one you have', 'warn'], duplicate: ['You already have this', 'have'], copy: ['Another copy of your car', 'have'], already: ['Already imported', 'muted'], missing: ["Its car isn't in your garage any more", 'muted'] };
  const list = h('div', { class: 'inboxlist' });
  const count = () => plan.rows.filter(r => r.choice !== 'skip').length;
  const goBtn = h('button', { type: 'button', class: 'wide' });
  const setGo = () => { const n = count(); goBtn.textContent = n ? `Import ${plural(n, 'car', 'cars')}` : 'Nothing chosen to import'; goBtn.disabled = !n || undefined; };
  for (const row of plan.rows) {
    const [label, cls] = STATUS[row.status];
    const m = row.model;
    const title = row.kind === 'copy' ? nameOf(row.target) : (m.display_name || m.product_code || '(no name yet)');
    const sub = [row.kind === 'copy' ? brandName(models.find(x => x.model_id === row.target)?.brand_id) : brandName(m.brand_id), row.kind === 'car' ? m.product_code : '', row.box, row.inventory.length > 1 ? `×${row.inventory.length}` : ''].filter(Boolean).join(' · ');
    const why = row.status === 'duplicate' ? `Same code as your ${nameOf(row.target)}.` : row.status === 'possible' ? `Like your ${nameOf(row.target)} (${row.dup.possible[0].reason}).` : row.status === 'copy' ? 'Your helper marked it as another copy.' : '';
    const chips = h('div', { class: 'chips' });
    const drawChips = () => {
      const opts = row.status === 'already' || row.status === 'missing' ? [] : row.kind === 'copy' ? [['copy', 'Add copy'], ['skip', 'Skip']]
        : [['new', 'Add as a new car'], ...(row.target ? [['copy', `Copy of your ${nameOf(row.target)}`]] : []), ['skip', 'Skip']];
      chips.replaceChildren(...opts.map(([k, t]) => h('button', { type: 'button', class: `chip ${row.choice === k ? 'on' : ''}`, 'aria-pressed': row.choice === k ? 'true' : 'false', onclick: () => { row.choice = k; drawChips(); setGo(); } }, t)));
    };
    drawChips();
    const img = thumbOf(row);
    list.append(h('div', { class: `card inboxrow ${row.status}` },
      h('div', { class: 'row', style: 'align-items:flex-start;flex-wrap:nowrap' },
        img ? h('img', { src: img, alt: '', class: 'inboxthumb' }) : h('div', { class: 'inboxthumb none' }),
        h('div', { style: 'flex:1;min-width:0' }, h('b', {}, title), h('div', { class: 'muted small' }, sub), h('div', { class: `small st-${cls}`, style: 'font-weight:700;margin-top:var(--sp-4)' }, label), why ? h('div', { class: 'muted small' }, why) : null)),
      chips));
  }
  v.append(list);
  goBtn.onclick = async () => {
    goBtn.disabled = true; goBtn.textContent = 'Importing…';
    try {
      const out = applyPlan(plan);
      await store.importRecords(out.records);
      let pics = 0;
      for (const id of out.photoIds) for (const variant of PHOTO_VARIANTS) {
        const bytes = photoFiles.get(photoPath(id, variant));
        if (bytes) { await blobs.put(`${id}:${variant}`, new Blob([bytes], { type: 'image/jpeg' })); if (variant === 'original') pics++; }
      }
      const boxes = pkgs.map(p => boxTitle(p.manifest.box)).join(', ');
      for (const r of out.records.filter(x => x.entity === 'models' || x.entity === 'inventory')) await store.logChange(r.entity, r.data[r.entity === 'models' ? 'model_id' : 'inventory_id'], 'created', '', 'imported from helper', `helper box file: ${boxes}`);
      urls.forEach(u => URL.revokeObjectURL(u)); inboxState = null;
      toast(`Imported ✓ ${plural(out.cars, 'new car', 'new cars')}, ${plural(out.copies, 'copy', 'copies')}, ${plural(pics, 'photo', 'photos')} · syncing`, 4500);
      autoSyncSoon(); location.hash = '#/';
    } catch (e) { toast(`Import failed: ${e.message}. Nothing was lost; try again.`, 5000, 'bad'); setGo(); }
  };
  setGo();
  v.append(h('div', { class: 'savebar' }, goBtn), h('button', { type: 'button', class: 'ghost wide', style: 'margin-top:var(--sp-8)', onclick: () => { urls.forEach(u => URL.revokeObjectURL(u)); inboxState = null; route(); } }, 'Cancel'));
}

// ---------- start ----------
async function start() {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
  requestPersistentStorage();
  await seedLocal();
  helperInfo = await meta.get('helper', null);
  // s1-0.57.0: combined photos become the default once, even if separate was picked during the trial
  try { if (!localStorage.getItem('smg.combineV1')) { localStorage.setItem('smg.aiCombine', '1'); localStorage.setItem('smg.combineV1', '1'); } } catch {}
  applyHelperLook();
  $('#status').addEventListener('click', () => { if (helperInfo) location.hash = '#/settings'; else runSync(true); });
  setInterval(refreshStatus, 30_000); // sign-in expiry has no event of its own
  window.addEventListener('hashchange', route);
  window.addEventListener('online', () => { refreshStatus(); autoSyncSoon(); });
  window.addEventListener('offline', refreshStatus);
  // s1-0.72.2 (B, 29 Nov: saving after Gemini froze): every write used to recount the whole collection for the status
  // pill (about 8 writes per car). Writes close together now share one recount, at most four a second.
  store.onChange(refreshStatusSoon);
  // The box in progress is kept as a draft (C5); only unsaved item-page edits need a warning here.
  window.addEventListener('beforeunload', (e) => { if (itemDirty()) { e.preventDefault(); e.returnValue = ''; } });
  await route();
}
start();
