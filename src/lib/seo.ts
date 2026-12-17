/**
 * Trim text to a search-snippet-friendly length (~155 chars), cutting at a word
 * boundary and adding an ellipsis, instead of chopping mid-word.
 */
export function snippet(text: string, max = 155): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:.\-–—]+$/, '') + '…';
}

/**
 * A place's name for titles and descriptions: drops the internal two-letter branch
 * code some library names carry, e.g. "East Library (EA)" -> "East Library".
 */
export function seoName(name: string): string {
  return name.replace(/\s*\([A-Z]{2}\)\s*$/, '').trim();
}

/**
 * Short description of what kind of place a bookstore is, from its tags
 * (e.g. "used bookstore and cafe"). Used in titles and meta descriptions so
 * they say what the place is, not just its name.
 */
export function bookstoreKind(tags: string[]): string {
  const t = new Set(tags.map((x) => x.toLowerCase()));
  let kind = 'independent bookstore';
  // A store that also carries other genres (horror, mystery, ...) isn't just a
  // romance bookstore, so don't title it as one.
  const otherGenres = ['horror', 'mystery', 'sci-fi', 'fantasy', 'weird fiction'].some((g) => t.has(g));
  if (t.has('romance') && !otherGenres) kind = 'romance bookstore';
  else if (t.has('comics')) kind = 'comic book shop';
  // Many stores have a children's section, so `children` only makes a store a
  // "children's bookstore" when it's the FIRST tag (the store's main identity).
  else if (tags[0]?.toLowerCase() === 'children' || tags[0]?.toLowerCase() === 'storytime') kind = "children's bookstore";
  else if (t.has('witchy')) kind = 'witchy bookstore';
  else if (t.has('used books')) kind = 'used bookstore';
  else if (t.has('curated')) kind = 'curated bookstore';
  if (t.has('coffee') && kind !== 'comic book shop') kind += ' and cafe';
  return kind;
}

/** "Name: kind in City, ST" (falls back to "in Colorado" when the city is unknown). */
export function placeSeoTitle(name: string, kind: string, city: string | null, state: string): string {
  const full = `${seoName(name)}: ${kind} in ${city ? `${city}, ${state}` : 'Colorado'}`;
  // Google shows roughly the first 60 characters of a title, so long ones drop
  // the ", CO" to keep the city visible.
  if (city && full.length > TITLE_LIMIT) return `${seoName(name)}: ${kind} in ${city}`;
  return full;
}

/** Titles longer than this lose their ", CO" (see placeSeoTitle). */
const TITLE_LIMIT = 60;

interface PlaceDescriptionInput {
  name: string;
  kind: string;
  city: string | null;
  state: string;
  review: string;
  tags: string[];
  eventCount: number;
}

/**
 * Meta description for a store or library page: what it is and where, how many
 * upcoming events, then the review (or its tags when the review is a few words).
 */
export function placeSeoDescription(p: PlaceDescriptionInput): string {
  // "used" and "unique" start with a vowel letter but a consonant sound.
  const article = /^[aeiou]/i.test(p.kind) && !/^(used|uni)/i.test(p.kind) ? 'an' : 'a';
  const where = p.city ? `${p.city}, ${p.state}` : 'Colorado';
  const parts = [`${seoName(p.name)} is ${article} ${p.kind} in ${where}.`];
  if (p.eventCount > 0) parts.push(`${p.eventCount} upcoming event${p.eventCount === 1 ? '' : 's'}.`);
  const review = p.review.replace(/\s+/g, ' ').trim();
  if (review.length >= 25) parts.push(review);
  else if (p.tags.length > 0) parts.push(`Known for ${p.tags.slice(0, 3).join(', ')}. Address, map and directions.`);
  else parts.push('Address, map and directions.');
  return snippet(parts.join(' '));
}
