// What a device keeps when the main sheet changes under it (a backup was restored here or on another device; s1-0.109.0).
// Pure function, no browser APIs, so it can be unit-tested.
//
// Everything already in the old sheet is dropped: the next sync loads the restored sheet instead. Work the restored sheet
// cannot know about is kept and sent to it:
// - changes not synced yet, and rows synced to the OLD sheet after the restore (a device that had not noticed it);
// - if such a change belongs to a car the backup lacks, that whole car comes along (copies, barcodes, photos, brand…),
//   so no row is ever left pointing at nothing.
// Something removed here that the backup lacks simply stays out.
const LOGS = new Set(['change_log', 'ai_log']);     // history rows: kept, but they never pull a car along
const CHILD_KEYS = ['model_id', 'inventory_id'];    // rows that belong to a car or to one copy

// recs: every stored record. inSheet: Map key ('models:mdl_…') -> row in the restored sheet. replacedAt: ISO time of the restore.
// Returns the records to keep.
export function carryOver(recs, inSheet, replacedAt = '') {
  const byId = new Map(recs.map(r => [r.id, r])), children = new Map();
  for (const r of recs) if (!LOGS.has(r.entity)) for (const k of CHILD_KEYS) {
    const v = r.data[k]; if (v && v !== r.id) (children.get(v) || children.set(v, []).get(v)).push(r);
  }
  const keep = new Map(), queue = [];
  const asNew = (r) => ({ ...r, dirty: 1, sync: { base: null }, conflict: undefined });
  const put = (r, next) => { if (!keep.has(r.key)) { keep.set(r.key, next); if (!LOGS.has(r.entity)) queue.push(r); } };

  for (const r of recs) {
    const late = !r.dirty && !!replacedAt && String(r.data.updated_at || '') > replacedAt;
    if (!r.dirty && !late) continue;
    const row = inSheet.get(r.key), base = r.sync?.base;
    if (!row) { if (!(r.data.deleted_at && (base || late))) put(r, base || late ? asNew(r) : r); continue; }
    // In the restored sheet too. Unsynced: only the fields changed here are merged in (version 0 makes the sync compare
    // field by field). Synced to the old sheet after the restore: this newer row wins.
    if (late) put(r, { ...r, dirty: 1, sync: { base: { ...row } }, conflict: undefined });
    else put(r, base ? { ...r, sync: { base: { ...base, version: '0' } }, conflict: undefined } : r);
  }
  while (queue.length) {
    const r = queue.pop();
    for (const [col, v] of Object.entries(r.data)) {
      const up = v && col.endsWith('_id') && v !== r.id ? byId.get(v) : null;
      if (up && !inSheet.has(up.key)) put(up, asNew(up));
    }
    if (!inSheet.has(r.key)) for (const c of children.get(r.id) || []) if (!c.data.deleted_at && !inSheet.has(c.key)) put(c, asNew(c));
  }
  return [...keep.values()];
}
