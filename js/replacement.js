// Replacement value (s1-0.88.0, B 8 Dec: most boxes have no MRP sticker → option B). B sets a typical shop price per
// brand + scale ("a Mini GT 1:64 costs about ₹X"); every owned copy of that brand and scale counts at that price.
// It is B's own estimate, labelled "replacement value (your typical prices)", never mixed with sold prices (C18),
// MRP or the price paid. Copies of a brand + scale without a typical price are left out, never ₹0.
const num = (v) => { const t = String(v ?? '').replace(/[₹,\s]/g, ''); if (!/^\d+(\.\d{1,2})?$/.test(t)) return null; const n = Number(t); return n > 0 && n < 10000000 ? n : null; };
export const typicalKey = (brandId, scaleId) => `${brandId || ''}|${scaleId || ''}`;
export const typicalNum = num;

// typical: TYPICAL_PRICES rows → Map(key → price)
export function typicalMap(rows) {
  const m = new Map();
  for (const r of rows) if (!r.deleted_at && num(r.price) != null) m.set(typicalKey(r.brand_id, r.scale_id), num(r.price));
  return m;
}

// The brand + scale groups B owns, biggest first: [{ key, brand_id, scale_id, n }]. Copies with no brand or scale are
// grouped too (shown as "brand not set" / "scale not set") so nothing is hidden.
export function ownedGroups(copies, modelById) {
  const g = new Map();
  for (const c of copies) {
    const m = modelById.get(c.model_id); if (!m) continue;
    const k = typicalKey(m.brand_id, m.scale_id);
    const x = g.get(k) || { key: k, brand_id: m.brand_id || '', scale_id: m.scale_id || '', n: 0 };
    x.n++; g.set(k, x);
  }
  const unset = (x) => (!x.brand_id || !x.scale_id ? 1 : 0); // groups missing a brand or scale go last
  return [...g.values()].sort((a, b) => unset(a) - unset(b) || b.n - a.n || a.key.localeCompare(b.key));
}

export function replacementTotals(copies, modelById, map) {
  let sum = 0, covered = 0;
  for (const c of copies) {
    const m = modelById.get(c.model_id); if (!m) continue;
    const p = map.get(typicalKey(m.brand_id, m.scale_id));
    if (p != null) { sum += p; covered++; }
  }
  return { sum, covered, total: copies.length };
}
