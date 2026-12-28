// Sync engine (architecture §3.3). Proven patterns from R0 6b:
// - photos uploaded idempotently (tagged with their photo ID; looked up only if an earlier attempt may have uploaded),
// - md5 checked against Drive's checksum,
// - rows written idempotently (an ID already in the Sheet is updated, never appended twice),
// - each tab read ONCE per run, writes batched (Sheets quota 60/min per user; D18),
// - clashes: version check; different fields merge, same field → B decides (D23),
// - queued data is never discarded (brief §13.3).
import { drive, sheets, hasToken, signIn, ApiError } from './google.js';
import { records, blobs, meta } from './idb.js';
import { ensureSetup, colLetter, seedLocal } from './setup.js';
import { TABS, headersFor, SYNCED_ENTITIES, tabOfEntity, idColOfEntity, SHOT_ROLES } from './schema.js';
import { md5Blob } from './md5.js';
import { smallerCopy } from './images.js';
import { nowIso, notifyChange, logChange, pendingSummary } from './store.js';
import { backupNow, restoreBackup } from './backup.js';
import { getConfig } from './setup.js';

let running = null;
export const isSyncing = () => !!running;

const str = (v) => (v === null || v === undefined ? '' : String(v));
const rowToObj = (headers, row) => { const o = {}; headers.forEach((h, i) => { o[h] = str(row[i]); }); return o; };

export const PHOTO_POOL = 3;
// The files of one photo and the column that holds each one's Drive ID. cropped = the straightened copy (D14), when there is one.
const VARIANTS = [['original', 'original_file_id'], ['display', 'display_file_id'], ['thumb', 'thumb_file_id'], ['cropped', 'cropped_file_id']];

// One sync at a time across every window of the app on this phone (s1-0.73.0, B 29 Nov: Check sync found rows written
// twice in the sheet). Two windows syncing at once could each find a car "not in the sheet yet" and both add it.
// A second window now waits for the first to finish, then reads the sheet afresh.
const withSyncLock = (fn) => (typeof navigator !== 'undefined' && navigator.locks?.request ? navigator.locks.request('smg-sync', () => fn()) : fn());

export function syncNow(opts = {}) {
  if (running) return running;
  running = withSyncLock(() => doSync(opts)).finally(() => { running = null; notifyChange(); });
  return running;
}

// Pure: which rows of one tab are extra copies of the same id. Keeps the copy with the highest version (then the latest
// updated_at, then the lowest row on the sheet, which is the newest append); returns the 1-based sheet rows to delete.
export function duplicateRows(values, idCol) {
  const headers = (values[0] || []).map(x => String(x ?? ''));
  const vi = headers.indexOf('version'), ui = headers.indexOf('updated_at');
  const groups = new Map();
  for (let r = 1; r < values.length; r++) {
    const id = String(values[r]?.[idCol] ?? '').trim(); if (!id) continue;
    (groups.get(id) || groups.set(id, []).get(id)).push(r);
  }
  const out = [];
  for (const [id, rows] of groups) {
    if (rows.length < 2) continue;
    const score = (r) => [Number(values[r]?.[vi]) || 0, String(values[r]?.[ui] ?? ''), r];
    const keep = rows.reduce((a, b) => { const x = score(a), y = score(b); return (y[0] > x[0] || (y[0] === x[0] && (y[1] > x[1] || (y[1] === x[1] && y[2] > x[2])))) ? b : a; });
    for (const r of rows) if (r !== keep) out.push({ id, row: r + 1, keptRow: keep + 1 });
  }
  return out;
}

// "Tidy duplicate rows" (s1-0.73.0): only on B's tap. Backs the sheet up first, then deletes the extra copies of rows
// that appear twice (the kept copy is the newest). Holds the sync lock so no sync runs meanwhile. Logged in CHANGE_LOG.
export function tidyDuplicateRows({ progress = () => {} } = {}) {
  if (running) return Promise.reject(new Error('A sync is running. Try again when it has finished.'));
  running = withSyncLock(async () => {
    const config = await getConfig();
    if (!config?.workbookId) throw new Error('Not set up yet: sign in and sync once first.');
    if (!hasToken()) { progress('Signing in…'); await signIn(); }
    progress('Backing up your sheet first…');
    await backupNow(config);
    progress('Reading your sheet…');
    const tabs = SYNCED_ENTITIES.map(tabOfEntity);
    const res = await sheets.batchGet(config.workbookId, tabs.map(t => `${t}!A1:ZZ`));
    const info = await sheets.meta(config.workbookId);
    const sheetIdOf = new Map((info.sheets || []).map(x => [x.properties.title, x.properties.sheetId]));
    const byTab = {}; const requests = [];
    tabs.forEach((tab, k) => {
      const values = res.valueRanges?.[k]?.values || [];
      const col = (values[0] || []).map(x => String(x ?? '')).indexOf(TABS[tab].id);
      if (col < 0 || !sheetIdOf.has(tab)) return;
      const extra = duplicateRows(values, col);
      if (!extra.length) return;
      byTab[tab] = extra;
      // bottom-up, so deleting one row never moves the next one to delete
      for (const x of [...extra].sort((a, b) => b.row - a.row)) requests.push({ deleteDimension: { range: { sheetId: sheetIdOf.get(tab), dimension: 'ROWS', startIndex: x.row - 1, endIndex: x.row } } });
    });
    if (requests.length) { progress(`Removing ${requests.length} extra ${requests.length === 1 ? 'row' : 'rows'}…`); await sheets.structure(config.workbookId, requests); }
    for (const [tab, extra] of Object.entries(byTab)) {
      const ids = [...new Set(extra.map(x => x.id))];
      await logChange('sheet', tab, 'duplicate_rows_removed', String(extra.length), ids.slice(0, 40).join(', ') + (ids.length > 40 ? ` (+${ids.length - 40} more)` : ''), 'tidy duplicate rows (backup made first; newest copy kept)');
    }
    return { removed: requests.length, byTab: Object.fromEntries(Object.entries(byTab).map(([t, x]) => [t, x.length])) };
  }).finally(() => { running = null; notifyChange(); });
  return running;
}

// Restore a backup (D25) with no sync running (s1-0.109.0): waits for one to finish, then holds the sync lock, so a sync
// can never put cars from the old sheet back. What is waiting is counted again inside the lock.
export async function restoreNow(backup) {
  while (running) await running.catch(() => {});
  running = withSyncLock(async () => {
    const config = await getConfig();
    if (!config?.workbookId) throw new Error('Not set up yet: sign in and sync once first.');
    if (!hasToken()) await signIn();
    await restoreBackup(config, backup, { pending: await pendingSummary() });
    await seedLocal();
  }).finally(() => { running = null; notifyChange(); });
  return running;
}

async function doSync({ interactive = false, progress = () => {}, repair = true } = {}) {
  const t0 = Date.now();
  const summary = { startedAt: nowIso(), photosUploaded: 0, filesReused: 0, rowsAppended: 0, rowsUpdated: 0, pulled: 0, conflicts: 0, photosRepaired: 0, errors: [] };
  if (!navigator.onLine) throw new ApiError('No internet connection — items stay safely on the phone', 0, true);
  if (!hasToken()) {
    if (!interactive) throw new ApiError('Sign-in needed — tap Sync now', 401, false);
    progress('Signing in…');
    await signIn();
  }
  const config = await ensureSetup(progress, (s) => { summary.restoredElsewhere = s; });

  // 1. Photos: upload files first (rows need the Drive file IDs).
  const photoRecs = (await records.byEntity('photos')).filter(r => r.dirty && !r.data.deleted_at);
  // Up to PHOTO_POOL photos upload at the same time (s1-0.34.0; was one at a time). Each photo keeps its own
  // safety: "attempted" mark before upload, look-before-retry, checksum check. A sign-in failure stops the rest.
  const queue = photoRecs.slice(); let started = 0, fatal = null;
  const worker = async () => {
    while (queue.length && !fatal) {
      const rec = queue.shift();
      progress(`Uploading photo ${++started} of ${photoRecs.length}…`);
      try { await uploadPhoto(rec.id, config, summary); }
      catch (e) {
        const now = await patchPhoto(rec.id, (r) => { if (!r.data.deleted_at) r.lastError = e.message; });
        if (!now || now.data.deleted_at) continue; // removed meanwhile: nothing to retry
        summary.errors.push(`Photo ${rec.id}: ${e.message}`);
        if (!e.retryable && e.status === 401) fatal = e;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(PHOTO_POOL, photoRecs.length) }, worker));
  if (fatal) throw fatal;

  // 2. Read every synced tab in ONE request.
  progress('Reading your sheet…');
  const tabs = SYNCED_ENTITIES.map(tabOfEntity);
  const res = await sheets.batchGet(config.workbookId, tabs.map(t => `${t}!A1:ZZ`));
  const remote = {};
  for (let k = 0; k < tabs.length; k++) {
    const values = res.valueRanges?.[k]?.values || [];
    const headers = (values[0] || []).map(str);
    const byId = new Map();
    for (let r = 1; r < values.length; r++) {
      const obj = rowToObj(headers, values[r]);
      const id = obj[TABS[tabs[k]].id];
      if (id) byId.set(id, { row: r + 1, obj });
    }
    remote[tabs[k]] = { headers, byId, lastRow: values.length };
  }

  // 3. Make sure every expected column exists (add missing at the end; never delete).
  const headerFixes = [];
  for (const tab of tabs) {
    const want = headersFor(tab);
    const have = remote[tab].headers;
    const missing = want.filter(h => !have.includes(h));
    if (missing.length || !have.length) {
      const full = have.length ? [...have, ...missing] : want;
      remote[tab].headers = full;
      headerFixes.push({ range: `${tab}!A1:${colLetter(full.length)}1`, values: [full] });
    }
  }
  if (headerFixes.length) await sheets.batchUpdate(config.workbookId, headerFixes);

  // 4. Push local changes.
  const dirty = (await records.dirty()).filter(r => SYNCED_ENTITIES.includes(r.entity));
  const appends = {}; const updates = []; const done = [];
  for (const rec of dirty) {
    if (rec.entity === 'photos' && !rec.data.original_file_id) {
      // Removed before it was ever uploaded: nothing to write to the Sheet; stop counting it as waiting.
      if (rec.data.deleted_at) await patchPhoto(rec.id, (r) => { if (r.data.deleted_at && !r.data.original_file_id) r.dirty = 0; });
      continue; // otherwise its files are not up yet
    }
    const tab = tabOfEntity(rec.entity);
    const R = remote[tab];
    const hit = R.byId.get(rec.id);
    let toWrite;
    if (!hit) {
      toWrite = { ...rec.data, version: Number(rec.data.version) || 1 };
      (appends[tab] ||= []).push({ rec, obj: toWrite });
      continue;
    }
    const remoteObj = hit.obj;
    // A starter row (brand, scale…) made on this device is only a default: the sheet's row may have been renamed or removed
    // since, so it is compared with the starter values and only what was changed HERE is written (s1-0.109.0).
    const untouched = rec.seed && !rec.sync?.base && rec.data.updated_at === rec.data.created_at;
    const base = rec.sync?.base || (rec.seedData ? { ...rec.seedData, version: '0' } : null);
    const rv = Number(remoteObj.version) || 0;
    const META = ['created_at', 'updated_at', 'version', 'device_id'];
    if (untouched || !rec.sync?.base && headersFor(tab).every(f => META.includes(f) || str(rec.data[f]) === str(remoteObj[f]))) {
      // Already in the Sheet with the same content (e.g. seed rows, or a write whose reply was lost): just mark synced.
      done.push({ rec, obj: { ...remoteObj } });
      continue;
    }
    if (!base || rv === (Number(base.version) || 0)) {
      toWrite = { ...rec.data, version: rv + 1 };
    } else {
      // Remote changed since our last sync: field-by-field merge (D23).
      const fields = headersFor(tab).filter(h => !['version', 'updated_at', 'device_id'].includes(h));
      // Both devices completed the same photo: either smaller copy will do, so the Sheet's is kept (never a clash for B).
      const eitherCopy = (f) => rec.entity === 'photos' && ['display_file_id', 'thumb_file_id', 'uploaded_at'].includes(f) && remoteObj[f];
      const localChanged = fields.filter(f => str(rec.data[f]) !== str(base[f]) && !eitherCopy(f));
      const conflicts = localChanged.filter(f => str(remoteObj[f]) !== str(base[f]) && str(remoteObj[f]) !== str(rec.data[f]));
      if (conflicts.length) {
        rec.conflict = { fields: conflicts, local: Object.fromEntries(conflicts.map(f => [f, str(rec.data[f])])), remote: Object.fromEntries(conflicts.map(f => [f, str(remoteObj[f])])), remoteVersion: rv, at: nowIso() };
        await records.put(rec);
        summary.conflicts++;
        continue;
      }
      const merged = { ...remoteObj };
      localChanged.forEach(f => { merged[f] = rec.data[f]; });
      toWrite = { ...merged, updated_at: rec.data.updated_at, device_id: rec.data.device_id, version: rv + 1 };
    }
    updates.push({ range: `${tab}!A${hit.row}:${colLetter(R.headers.length)}${hit.row}`, values: [R.headers.map(h => str(toWrite[h]))] });
    done.push({ rec, obj: toWrite });
    summary.rowsUpdated++;
  }

  progress('Saving to your sheet…');
  if (updates.length) await sheets.batchUpdate(config.workbookId, updates);
  for (const [tab, items] of Object.entries(appends)) {
    const R = remote[tab];
    await sheets.append(config.workbookId, `${tab}!A1`, items.map(x => R.headers.map(h => str(x.obj[h]))));
    summary.rowsAppended += items.length;
    done.push(...items);
  }
  // Mark written rows as synced in ONE database transaction (perf: one per row took ~1 min for 1,500 cars).
  if (done.length) {
    const here = new Set(await blobs.keys());
    await records.modify(done.map(({ rec, obj }) => ({ key: rec.key, fn: (fresh) => {
      // If B edited it again while we were syncing, keep it dirty; the base still moves forward.
      const editedMeanwhile = fresh && fresh.data.updated_at !== rec.data.updated_at;
      const data = editedMeanwhile ? { ...fresh.data, version: obj.version } : { ...obj };
      // A photo with a file still missing in Drive stays "waiting", so the next sync sends the rest (s1-0.108.0).
      const unfinished = rec.entity === 'photos' && !data.deleted_at && missingFiles(data, here).length > 0;
      return { ...(fresh || rec), data, dirty: editedMeanwhile || unfinished ? 1 : 0, sync: { base: { ...obj } }, lastError: unfinished ? fresh?.lastError : undefined, conflict: undefined };
    } })));
  }

  // 5. Pull rows changed elsewhere (e.g. laptop) into the phone's copy.
  const local = new Map();
  for (const ent of SYNCED_ENTITIES) for (const r of await records.byEntity(ent)) local.set(r.key, r);
  const pulls = [];
  const writtenKeys = new Set(done.map(d => d.rec.key));
  for (const tab of tabs) {
    const entity = TABS[tab].entity;
    for (const [id, { obj }] of remote[tab].byId) {
      const key = `${entity}:${id}`;
      const l = local.get(key);
      if (writtenKeys.has(key)) continue;
      if (!l) { pulls.push({ key, entity, id, data: obj, dirty: 0, sync: { base: { ...obj } } }); continue; }
      if (!l.dirty && (Number(obj.version) || 0) > (Number(l.data.version) || 0)) pulls.push({ ...l, data: obj, sync: { base: { ...obj } } });
    }
  }
  if (pulls.length) await records.putMany(pulls);
  summary.pulled = pulls.length;

  // 5b. Photos on another device (audit G3): fetch missing thumbnails (~33 KB each) so tiles show real
  //     photos on the laptop or after clearing Chrome. Capped per sync so a first sync stays quick.
  summary.thumbsFetched = 0;
  const haveBlobs = new Set(await blobs.keys());
  for (const r of await records.byEntity('photos')) {
    if (summary.thumbsFetched >= 60) break;
    if (r.data.crop_corners && r.data.cropped_file_id && !haveBlobs.has(`${r.id}:cropped`) && !haveBlobs.has(`${r.id}:cropthumb`)) {
      try { await blobs.put(`${r.id}:cropped`, await drive.download(r.data.cropped_file_id)); summary.thumbsFetched++; } catch (e) { console.warn('cropped download', r.id, e.message); }
    }
    if (r.data.deleted_at || !r.data.thumb_file_id || haveBlobs.has(`${r.id}:thumb`)) continue;
    try {
      progress(`Fetching photo previews… ${summary.thumbsFetched + 1}`);
      await blobs.put(`${r.id}:thumb`, await drive.download(r.data.thumb_file_id));
      summary.thumbsFetched++;
    } catch (e) { console.warn('thumbnail download', r.id, e.message); }
  }

  // 6. Free phone storage: once a photo row is safely in the Sheet, drop the local original
  //    (and display copy, except box fronts kept for the offline shop check). Thumbnails stay.
  // Only touches photos that still have a big file here (perf: trying every photo on every sync grew with the collection).
  const stillHere = new Set(await blobs.keys());
  for (const r of await records.byEntity('photos')) {
    if (r.dirty || !r.data.original_file_id || !r.data.thumb_file_id) continue;
    if (stillHere.has(`${r.id}:original`)) await blobs.remove(`${r.id}:original`);
    if (r.data.shot_role !== 'box_front' && stillHere.has(`${r.id}:display`)) await blobs.remove(`${r.id}:display`);
  }

  // 7. Complete photos left half uploaded by an older version, then write their rows with one more pass.
  if (repair) {
    summary.photosRepaired = await repairPhotos(config, summary, progress);
    if (summary.photosRepaired) {
      const more = await doSync({ interactive, progress, repair: false });
      for (const k of ['photosUploaded', 'filesReused', 'rowsAppended', 'rowsUpdated', 'pulled', 'conflicts', 'thumbsFetched']) summary[k] += more[k];
      summary.errors.push(...more.errors);
    }
  }

  summary.ms = Date.now() - t0;
  summary.finishedAt = nowIso();
  await meta.set('lastSync', summary);
  return summary;
}

// Which files of a photo are not in Drive yet. A straightened copy counts only when its file is on this phone
// (made on another device, that device sends it). localKeys = the photo files stored here.
export function missingFiles(d, localKeys) {
  const out = VARIANTS.filter(([v, col]) => v !== 'cropped' && !d[col]).map(([v]) => v);
  if (d.crop_corners && !d.cropped_file_id && localKeys.has(`${d.photo_id}:cropped`)) out.push('cropped');
  return out;
}

const patchPhoto = async (id, fn) => (await records.modify([{ key: `photos:${id}`, fn: (r) => { if (!r) return null; fn(r); return r; } }]))[0];

// A smaller copy whose file is no longer on this phone: made again from a larger copy here, else from Drive.
async function rebuildCopy(d, variant) {
  const src = await blobs.get(`${d.photo_id}:original`)
    || (variant === 'thumb' ? await blobs.get(`${d.photo_id}:display`) : null)
    || await drive.download((variant === 'thumb' && d.display_file_id) || d.original_file_id);
  const blob = await smallerCopy(src, variant);
  await blobs.put(`${d.photo_id}:${variant}`, blob); // kept, so a retry sends the same file
  return blob;
}

// Uploads whatever is missing for one photo. B can relabel, straighten, move or remove the photo meanwhile (s1-0.108.0),
// so the record is read again before every file, and only this function's own columns are ever written back.
async function uploadPhoto(id, config, summary) {
  const live = async () => { const r = await records.get('photos', id); return r && !r.data.deleted_at ? r : null; };
  for (const [variant, col] of VARIANTS) {
    const rec = await live();
    if (!rec) return; // removed meanwhile: nothing more to send
    const d = rec.data;
    if (d[col] || (variant === 'cropped' && !d.crop_corners)) continue;
    let blob = await blobs.get(`${id}:${variant}`);
    if (!blob && variant === 'cropped') continue; // made on another device and not here: nothing to upload
    if (!blob && variant !== 'original' && d.original_file_id) blob = await rebuildCopy(d, variant);
    if (!blob) {
      if (!(await live())) return; // its files went with the removal
      throw new ApiError(`Photo file missing on phone (${variant})`, 0, false);
    }
    const localMd5 = variant === 'original' ? d.original_md5 : await md5Blob(blob);
    let fileId = null;
    if (rec.upload?.[variant]?.attempted) {
      // An earlier attempt may have uploaded it but lost the reply (F1 case): look before uploading again.
      const found = await drive.list(`appProperties has { key='smgPhotoId' and value='${id}' } and appProperties has { key='smgVariant' and value='${variant}' } and trashed=false`);
      const f = found.files?.find(x => x.md5Checksum === localMd5);
      if (f) { fileId = f.id; summary.filesReused++; }
    }
    if (!fileId) {
      await patchPhoto(id, (r) => { r.upload = { ...r.upload, [variant]: { attempted: nowIso() } }; });
      const folderId = config.folders[SHOT_ROLES[d.shot_role]?.folder || '01_MODEL_IMAGES'];
      const name = `${d.shot_role || 'photo'}_${id}${variant === 'original' ? '' : '_' + variant}.jpg`;
      const r = await drive.upload(blob, { name, parents: [folderId], mimeType: blob.type || 'image/jpeg', appProperties: { smgPhotoId: id, smgVariant: variant } });
      if (r.md5Checksum && r.md5Checksum !== localMd5) throw new ApiError(`Checksum mismatch after upload (${variant}) — will retry`, 0, true);
      fileId = r.id;
      if (variant === 'original') summary.photosUploaded++;
    }
    await patchPhoto(id, (r) => {
      if (variant === 'cropped' && r.data.crop_corners !== d.crop_corners) return; // straightened again meanwhile: the newer copy goes next time
      r.data[col] = fileId; r.dirty = 1;
    });
  }
  await patchPhoto(id, (r) => { r.data.uploaded_at = r.data.uploaded_at || nowIso(); r.lastError = undefined; });
}

// Photos an older version marked as synced although a smaller copy never reached Drive (s1-0.108.0). The original is safe.
// Completed a few per sync; one that cannot be completed is skipped until the app is opened again and never stops a sync.
const REPAIR_MAX = 30, REPAIR_DOWNLOADS = 5; // downloads are full-size photos: few at a time, for mobile data
const cannotRepair = new Set();
async function repairPhotos(config, summary, progress) {
  const here = new Set(await blobs.keys());
  let done = 0, downloads = 0;
  for (const r of await records.byEntity('photos')) {
    const d = r.data;
    if (done >= REPAIR_MAX) break;
    if (r.dirty || d.deleted_at || !d.original_file_id || cannotRepair.has(r.id)) continue;
    const missing = missingFiles(d, here);
    if (!missing.length) continue;
    if (!here.has(`${r.id}:original`) && missing.some(v => !here.has(`${r.id}:${v}`)) && ++downloads > REPAIR_DOWNLOADS) continue;
    progress(`Completing earlier photos… ${done + 1}`);
    try { await uploadPhoto(r.id, config, summary); done++; }
    catch (e) {
      if (e.status === 401 || e.retryable) break; // signed out or no connection: the next sync goes on
      cannotRepair.add(r.id); console.warn('photo repair', r.id, e.message);
    }
  }
  return done;
}
