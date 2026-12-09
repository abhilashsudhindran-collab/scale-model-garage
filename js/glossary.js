// What the app's words mean (s1-0.103.0, audit 7 Dec P1 #2). One plain sentence or two per term, in the words the app
// itself uses on screen. Pure data + a search; tests/glossary.test.mjs checks that each term still appears in the app.
export const GLOSSARY = [
  { term: 'Car', means: 'One model in your catalogue, for example one Mini GT Skyline. If you own two of it, that is one car with two copies.' },
  { term: 'Copy', means: 'One real item you own of a car. The ＋1 button adds a copy with its own storage box, state, price and date.' },
  { term: 'Storage box', means: 'The box you keep cars in, like Box 7. Not the box a car came in.' },
  { term: 'Box front / Box rear', means: 'The two photos of the box a car came in: the front, and the back with the barcode.' },
  { term: 'Sealed, Opened, Loose', means: 'The state of a car: still sealed in its box, box opened, or taken out of the box.' },
  { term: 'Possible match', means: 'The app thinks you may already own this car, because of the same barcode, the same code or a similar name. It never merges on its own: you choose Open it, Add as copy, or Different model.' },
  { term: 'Needs review', means: 'Things the app is not sure about, so it will not guess. Nothing changes until you tap.' },
  { term: 'To check', means: 'Lists of gaps: no brand, no scale, no product code, no barcode, not in a storage box, no colour, a missing front or barcode photo, or possible duplicates. The Photo run\'s "to check" count is narrower: a car with no name, no barcode (unless marked "no barcode") or no colour.' },
  { term: 'Data health', means: 'One percentage for how complete your catalogue is. It counts every check on every car, so a car missing one thing is mostly complete, not zero. Excellent is 95 or more, Good 80, Getting there 60, below that Needs work.' },
  { term: 'Box journey', means: 'Five steps for each storage box: Photos, Names, Gaps, Label, Packed. The next step to do is highlighted.' },
  { term: 'Remove', means: 'Takes a car, copy or box out of your lists. It goes to Removed, and you can restore it.' },
  { term: 'Removed', means: 'Where removed items wait. Restore brings an item back.' },
  { term: 'Discard', means: 'Throws away a car you have not saved yet, with its photos. Nothing was saved, so there is nothing to restore.' },
  { term: 'Undo last car', means: 'Photo run only: takes back the car you just saved.' },
  { term: 'MRP', means: 'The price printed on a sticker on the box. Many boxes have no sticker, so MRP is only a partial reference.' },
  { term: 'Market value', means: 'What the same car actually sold for. A car needs at least 2 sold prices for the exact same product from the last 12 months. Asking prices never count.' },
  { term: 'Collection value', means: 'The total of the market value of the cars that have enough sold prices. It shows how many of your cars that covers. Cars without enough prices are left out, not counted as zero.' },
  { term: 'Replacement value', means: 'About what it would cost to buy these cars again at your typical shop prices. Your own estimate: not what you paid, not MRP, not market value.' },
  { term: 'Coverage', means: 'How many of your cars a total is based on, for example "known for 120 of 396 cars". An unknown price is never counted as ₹0.' },
];

const norm = (s) => String(s || '').toLowerCase();
/** Entries whose term or meaning contains every word typed; all entries for an empty search. */
export function searchGlossary(q, list = GLOSSARY) {
  const words = norm(q).split(/\s+/).filter(Boolean);
  if (!words.length) return list.slice();
  return list.filter(e => { const hay = `${norm(e.term)} ${norm(e.means)}`; return words.every(w => hay.includes(w)); });
}
