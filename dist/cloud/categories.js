export const noteCategoryNames = Object.freeze(['Love notes', 'Poems', 'My admiration', 'Reminders']);

// Canonical album names. Stable image IDs keep these choices independent of display order.
export const categoryNames = [
  'London', 'Food', 'Goofy Nono', 'Together',
  'My Nono', 'Outfits', 'Paris', 'Holidays'
];
const [london, food, goofy, together, beautiful, outfits, paris, holidays] = categoryNames;
// Keep each stack distinct even when photos are shared between albums.
export const albumCovers = new Map([
  [london, '95b27c1ff6c055fa'],
  [food, '0c9cb58c8b522944'],
  [goofy, 'c10699619c68db77'],
  [together, 'e90f4d2736e9a251'],
  [beautiful, '3a70961d66971fd8'],
  [outfits, '2d93e21fa7b12383'],
  [paris, 'df8c1f33c584e03b'],
  [holidays, '7157ddab14bf736c'],
]);

const names = new Map(categoryNames.map(name => [name.toLowerCase(), name]));
names.set('my beautiful nono', beautiful);
names.set('food with nono', food);
names.set('exploring london with nono', london);
names.set('exploring london', london);
names.set('exploring paris with nono', paris);
names.set('exploring paris', paris);
names.set("nono's outfits", outfits);
names.set('me and nono', together);
const retired = new Set(['at home', 'at home with nono', 'the day i fell in love', 'random']);

export function canonicalCategory(value) {
  const name = value?.trim().replace(/\s+/g, ' ') || '';
  const key = name.toLowerCase().replaceAll('’', "'");
  return retired.has(key) ? '' : names.get(key) || name;
}

// Additional memberships, or replacement memberships for the five retired-album photos.
const memberships = {
  '95b27c1ff6c055fa': [outfits],
  'c6f722b57e6a7da8': [goofy],
  '5db9d9ec1b30a1b1': [outfits],
  '5c79383fbe83433c': [outfits],
  '603565dab4ea88ac': [outfits, beautiful],
  '3620830d979ca649': [holidays],
  '0bc346432b17a94b': [goofy],
  'cf8b5bca83448b0a': [together],
  '4994e0c7da5ccbc5': [beautiful],
  '907dd87ae570b476': [beautiful],
  'c10699619c68db77': [outfits],
  'b67929c3f3c64f39': [outfits],
  '9af1a94e090b098f': [together, paris],
  'd555a20f624c2337': [outfits],
  '16b87329242b3147': [outfits],
  'df8c1f33c584e03b': [paris],
  'f96c0e5650530193': [outfits],
  'd148c7febef3283c': [holidays],
  '2dc01f9967edfbab': [goofy],
  'db303b41cd6df536': [goofy, london],
  '1d99d66a3718a677': [goofy],
  '5ec5fb1aea69423d': [goofy],
  '7c568ca81d6867a0': [goofy],
  'e90f4d2736e9a251': [outfits],
  '7157ddab14bf736c': [holidays, outfits],
  '4950bb36c30ce7e1': [london],
  'c2295678e4494e0f': [holidays, outfits],
  '29639eeb6ff13391': [london, outfits],
  '3dfb3b369d1e55e9': [goofy],
  '80373339fbccf9d3': [food],
  'af89c74f7824cc63': [london],
  '0c9c31b0edcc5896': [holidays, beautiful],
  '2d93e21fa7b12383': [holidays, beautiful],
  '4ca9069a9671bb2d': [goofy],
  '6a7c2f4868b1770c': [london],
  '87209687f6b33cc2': [london],
  'bc29c63302963605': [beautiful, outfits],
  '047c1372a62e1dfb': [beautiful, paris, outfits],
  'c428b9f859b0bafa': [beautiful, outfits],
  '5c938fcb13332646': [together],
  '5f12cb2a7a9acfcd': [beautiful],
};

export function photoCategories(id, original, change) {
  const base = canonicalCategory(original);
  const saved = canonicalCategory(change?.category);
  // An explicit selection must win even if someone removes all but the original tag.
  // Legacy date and note edits also stored a copy of the original category.
  const chosen = change?.categories ?? (saved && saved !== base
    ? [saved] : [base, ...(memberships[id] || [])]);
  const result = [...new Set(chosen.map(canonicalCategory).filter(Boolean))];
  return result.length ? result.slice(0, 3) : [together];
}
