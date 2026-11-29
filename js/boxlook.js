// Storage box look, style 3 "Colour + peek" (s1-0.62.0, B 29 Nov: boxes were hard to tell apart at a glance; picked
// style 3 on the design canvas). Every box has a colour, given by its number, used everywhere a box is drawn; the big
// number on the lid stays the real identifier and the colour is the quick cue.
// Palette checked with the dataviz validator (29 Nov, all pairs): 8 or 6 dark colours that carry white text can't all
// be told apart (ochre/orange, indigo/blue, petrol/blue failed), so 4 strong ones repeat: Box 1 green, 2 blue,
// 3 orange, 4 plum, 5 green… Normal vision: every pair passes (worst ΔE 15.3). Colour-blind (protan): green/orange
// ΔE 6.0, legal only with a second cue, which the lid number is. White text on each: 4.9–7.7 : 1.

export const BOX_COLOURS = [['green', '#1e7a4a'], ['blue', '#2a59a8'], ['orange', '#b5541a'], ['plum', '#7a3e6b']];

/** The number in a box label ("Box 12" → 12), or null. */
export function boxNumber(label) { const m = String(label || '').match(/\d+/); return m ? Number(m[0]) : null; }

/** A box's colour: by its number (Box 1 → green, 2 → blue, 3 → orange, 4 → plum, 5 → green again); boxes without a
 *  number get a stable colour from their label's letters. */
export function boxColour(label) {
  const n = boxNumber(label);
  let i;
  if (n !== null) i = (n - 1) % BOX_COLOURS.length;
  else { let h = 0; for (const ch of String(label || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0; i = h % BOX_COLOURS.length; }
  return BOX_COLOURS[(i + BOX_COLOURS.length) % BOX_COLOURS.length][1];
}

/** What goes on the lid: the box number, else the label itself (shortened). */
export function lidText(label) { const n = boxNumber(label); return n !== null ? String(n) : String(label || '').trim().slice(0, 3).toUpperCase(); }

/** WCAG contrast of white text on a hex colour (used by the unit test to keep the palette honest). */
export function contrastWithWhite(hex) {
  const v = hex.replace('#', '').match(/../g).map(x => parseInt(x, 16) / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const L = 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  return 1.05 / (L + 0.05);
}
