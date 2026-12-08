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

// s1-0.89.0: a car with a confirmed shop price found online uses that price; others use B's typical price.
export function replacementTotals(copies, modelById, map, shop = new Map()) {
  let sum = 0, covered = 0, fromShop = 0;
  for (const c of copies) {
    const m = modelById.get(c.model_id); if (!m) continue;
    const s = shop.get(c.model_id);
    const p = s != null ? s : map.get(typicalKey(m.brand_id, m.scale_id));
    if (p != null) { sum += p; covered++; if (s != null) fromShop++; }
  }
  return { sum, covered, total: copies.length, fromShop };
}

// Latest confirmed shop price (retail, in ₹ or with a typed rate) per car → Map(model_id → ₹)
export function shopPriceMap(evidence) {
  const best = new Map();
  for (const e of evidence) {
    if (e.deleted_at || e.evidence_type !== 'retail' || e.match_confirmed !== 'yes') continue;
    const p = num(e.price); if (p == null) continue;
    const cur = String(e.currency || 'INR').toUpperCase(), fx = Number(e.fx_rate);
    const inr = cur === 'INR' ? p : (fx > 0 ? Math.round(p * fx * 100) / 100 : null);
    if (inr == null) continue;
    const prev = best.get(e.model_id);
    if (!prev || String(e.observed_date || '') > prev.date) best.set(e.model_id, { inr, date: String(e.observed_date || '') });
  }
  return new Map([...best].map(([k, v]) => [k, v.inr]));
}
