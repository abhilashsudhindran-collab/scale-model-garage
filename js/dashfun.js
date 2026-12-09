// Dashboard delight, direction A "Living shelf" (s1-0.61.0, B 29 Nov: "Start with A"). Pure helpers: this week's
// count, the next milestone, today's quests and the dots that fill each storage box on the shelf. Every number comes
// from saved data; nothing is invented, and a quest is "done" only when its real count reaches zero.

const DAY = 86400000;

/** Cars added in the last 7 days, and whether that beats every earlier 7-day block (only when there are earlier
 *  blocks with cars, so the first week isn't called "best week yet"). Dates: ISO strings of copies' created_at. */
export function weekStats(dates, now = new Date()) {
  const t = now.getTime(), blocks = new Map();
  for (const d of dates) {
    const ms = Date.parse(d); if (isNaN(ms) || ms > t + DAY) continue;
    const b = Math.floor((t - ms) / (7 * DAY)); blocks.set(b, (blocks.get(b) || 0) + 1);
  }
  const thisWeek = blocks.get(0) || 0;
  const earlier = [...blocks.entries()].filter(([b, n]) => b > 0 && n > 0).map(([, n]) => n);
  return { thisWeek, best: thisWeek > 0 && earlier.length > 0 && thisWeek > Math.max(...earlier) };
}

/** Next milestone above n from the app's own list (moments.js MILESTONES), and the average per active week over the
 *  last 4 weeks, to say roughly how many weeks are left (null when there's no recent pace). */
export function nextMilestone(n, milestones, dates = [], now = new Date()) {
  const target = milestones.find(m => m > n) || (Math.floor(n / 1000) + 1) * 1000;
  const t = now.getTime(), perWeek = [0, 0, 0, 0];
  for (const d of dates) { const ms = Date.parse(d); if (isNaN(ms)) continue; const b = Math.floor((t - ms) / (7 * DAY)); if (b >= 0 && b < 4) perWeek[b]++; }
  const active = perWeek.filter(x => x > 0);
  const pace = active.length ? active.reduce((a, b) => a + b, 0) / active.length : 0;
  const toGo = target - n;
  return { target, toGo, weeks: pace > 0 ? Math.max(1, Math.ceil(toGo / pace)) : null };
}

/** cv-03 R14, "Medium" rule (B, 9 Dec 2026): a car needs a check when it has no name, or no barcode (unless marked "no barcode"), or no colour.
 *  Same three things as the daily quests, so the two numbers never disagree. m = a model record; hasBarcode = it has a barcode on file. */
export function needsCheck(m, hasBarcode) {
  return !String(m.display_name || '').trim() || (!hasBarcode && m.barcode_absent !== 'yes') || !m.colour_family;
}

/** Up to three quests from real counts, in this order of usefulness. Each: { key, title, sub, n, done }.
 *  c = { unnamed, noBarcode, noColour, nextBox: { label, cars } | null } */
export function questList(c) {
  const q = [];
  q.push(c.unnamed > 0
    ? { key: 'name', title: `Name ${c.unnamed} car${c.unnamed === 1 ? '' : 's'} with Gemini`, sub: 'One Gemini round does names, codes, colours and notes', n: c.unnamed, done: false }
    : { key: 'name', title: 'Every car has a name', sub: 'Nothing waiting for Gemini', n: 0, done: true });
  q.push(c.noBarcode > 0
    ? { key: 'barcode', title: `Add ${c.noBarcode} barcode${c.noBarcode === 1 ? '' : 's'}`, sub: 'Re-check the photos, type them, or mark "no barcode"', n: c.noBarcode, done: false }
    : { key: 'barcode', title: 'Every barcode found', sub: 'Or marked as not printed', n: 0, done: true });
  if (c.nextBox) q.push({ key: 'pack', title: `Pack ${c.nextBox.label}`, sub: `${c.nextBox.cars} car${c.nextBox.cars === 1 ? '' : 's'} · label it, then mark it packed`, n: 1, done: false });
  else if (c.noColour > 0) q.push({ key: 'colour', title: `Add colours to ${c.noColour} car${c.noColour === 1 ? '' : 's'}`, sub: 'Gemini suggests them; you confirm', n: c.noColour, done: false });
  else q.push({ key: 'pack', title: 'Every box packed', sub: 'Start a new box when more cars arrive', n: 0, done: true });
  return q;
}

/** Dots for one box on the shelf: one per ~step cars (max 12), coloured from the cars' saved colour families in the
 *  order they're most common; cars without a colour use the neutral swatch. */
export function shelfDots(colours, swatchOf, max = 12) {
  const n = colours.length; if (!n) return [];
  const k = Math.min(max, Math.max(1, Math.ceil(n / Math.max(1, Math.ceil(n / max)))));
  const counts = new Map(); colours.forEach(c => counts.set(c || '', (counts.get(c || '') || 0) + 1));
  const order = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const out = [];
  for (const [c, cnt] of order) { const share = Math.max(1, Math.round(cnt / n * k)); for (let i = 0; i < share && out.length < k; i++) out.push(swatchOf(c)); }
  while (out.length < k) out.push(swatchOf(''));
  return out;
}

/** Next up (s1-0.83.0, audit 7 Dec P1 #3): at most three things to do now, most useful first. Counts in:
 *  { backupDue, unnamed, review, nextBox: {label, cars} | null, gaps: [{ key, label, n }], pending }.
 *  Returns [{ key, title, sub, n }] (never more than `max`); empty when nothing is waiting. */
export function nextActions(c, max = 3) {
  const s = (n, one, many) => `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`;
  const out = [];
  if (c.backupDue) out.push({ key: 'backup', title: 'Download your photos', sub: 'Photo backup is due · Settings → Backups', n: 1 });
  if (c.unnamed > 0) out.push({ key: 'name', title: `Name ${s(c.unnamed, 'car', 'cars')} with Gemini`, sub: 'One round does names, codes, colours and notes', n: c.unnamed });
  if (c.review > 0) out.push({ key: 'review', title: `Decide ${s(c.review, 'thing', 'things')} in Needs review`, sub: 'Only you can make these calls', n: c.review });
  if (c.nextBox) out.push({ key: 'pack', title: `Pack ${c.nextBox.label}`, sub: `${s(c.nextBox.cars, 'car', 'cars')} · label it, then mark it packed`, n: 1 });
  const gap = [...(c.gaps || [])].filter(g => g.n > 0).sort((a, b) => b.n - a.n)[0];
  if (gap) out.push({ key: `gap:${gap.key}`, title: `${gap.label}: ${gap.n.toLocaleString('en-IN')}`, sub: 'Biggest gap in To do', n: gap.n });
  if (c.pending > 0) out.push({ key: 'sync', title: `${s(c.pending, 'car', 'cars')} waiting to sync`, sub: 'Sign in or tap the status pill to send them', n: c.pending });
  return out.slice(0, max);
}
