/**
 * City, region and type landing pages ("Independent bookstores in Boulder, CO",
 * "Used bookstores on the Front Range", "Independent bookstores in the Denver
 * metro area").
 *
 * Everything here is derived from the stores/libraries already in the content
 * collections, so a new store appears on the right pages on the next build with
 * nothing to configure:
 *
 *   - City page     /bookstores/in/<city>/          a city with MIN_PLACES+ places
 *   - Region page   /bookstores/in/<region>/        e.g. denver-metro (see REGIONS)
 *   - Type page     /bookstores/tag/<tag>/          a tag with MIN_PLACES+ stores
 *   - Library city  /libraries/in/<city>/
 *
 * There are deliberately NO combined city + type pages (no /in/denver/used-books/):
 * one level of pages is enough. A page needs MIN_PLACES places so it never ships
 * as a thin one- or two-item list.
 *
 * Optional hand-written copy lives in src/data/areas.json (see areaOverride).
 */
import { getCollection, type CollectionEntry } from 'astro:content';
import areaOverrides from '../data/areas.json';
import { cityStateOf } from './nearby';
import { seoName, snippet } from './seo';
import type { AggregatorEvent } from './events';

export type AreaKind = 'bookstores' | 'libraries';
export type AreaType = 'city' | 'tag' | 'region';
export type PlaceEntry = CollectionEntry<'bookstores'> | CollectionEntry<'libraries'>;

/** Fewest places a generated page may list. */
export const MIN_PLACES = 3;

// Filler tags that describe nearly everything, so they make a useless page.
const EXCLUDED_TAGS = new Set(['books']);

// How a tag reads in a heading ("Used bookstores", "Bookstores with coffee").
// Unlisted tags fall back to `bookstores tagged "<tag>"`; add a line here to
// give a new tag a proper name.
const TAG_LABELS: Record<string, string> = {
  'used books': 'used bookstores',
  'book clubs': 'bookstores with book clubs',
  coffee: 'bookstores with coffee',
  romance: 'romance bookstores',
  children: "bookstores with children's sections",
  comics: 'comic book shops',
  games: 'bookstores with games',
  wine: 'bookstores with wine',
  beer: 'bookstores with beer',
  events: 'bookstores with events',
  curated: 'curated bookstores',
  'banned books': 'bookstores for banned books',
  horror: 'horror bookstores',
  mystery: 'mystery bookstores',
  'sci-fi': 'sci-fi bookstores',
  fantasy: 'fantasy bookstores',
  'weird fiction': 'weird fiction bookstores',
  witchy: 'witchy bookstores',
  cozy: 'cozy bookstores',
  coworking: 'bookstores with coworking space',
  'pearl street': 'bookstores on Pearl Street in Boulder',
  'old town': 'bookstores in Old Town Fort Collins',
  queer: 'queer-friendly bookstores',
  'third space': 'third-space bookstores',
  music: 'bookstores with music',
  alcohol: 'bookstores with a bar',
  patio: 'bookstores with patios',
  pinball: 'bookstores with pinball',
  cake: 'bookstores with cake',
  'disability friendly': 'disability-friendly bookstores',
  historic: 'historic bookstores',
  'online catalog': 'bookstores with an online catalog',
  spicy: 'spicy romance bookstores',
};

/**
 * Some type pages narrow their "Upcoming events" list to events that match the tag,
 * instead of listing everything happening at those stores. The /book-clubs/ type page
 * would otherwise show release parties, workshops and sales next to the book clubs.
 * Keyed by tag (lowercase). To filter another tag, add an entry here.
 */
export interface TagEventFilter {
  test: (e: AggregatorEvent) => boolean;
  /** "book club" / "book clubs": used in the intro sentence. */
  singular: string;
  plural: string;
  /** Heading above the list. */
  heading: string;
  /**
   * List matching events from EVERY venue in the feed (libraries and venues that
   * aren't on this page's list too), limited to the next EVENT_WINDOW_MONTHS months.
   * Without it, only events at the places the page lists are shown.
   */
  allVenues?: boolean;
}

// Titles: "Book Club", "Book Group", "Reading Club", "Readers' Club", "Book Chat", "Literary Salon"...
const BOOK_CLUB_TITLE =
  /book[\s-]*clubs?\b|book[\s-]*groups?\b|reading[\s-]*(clubs?|groups?)\b|read(ers)?['’]?s?[\s-]*clubs?\b|book[\s-]*(discussion|chat|talk)s?\b|literary[\s-]*(club|group|salon)s?\b/i;
// Descriptions are only checked for the plain phrases, and only near the start, so an
// author talk that merely mentions "her book club" doesn't count.
const BOOK_CLUB_DESCRIPTION = /book[\s-]*clubs?\b|book[\s-]*groups?\b/i;

const TAG_EVENT_FILTERS: Record<string, TagEventFilter> = {
  'book clubs': {
    test: (e) => BOOK_CLUB_TITLE.test(e.title) || BOOK_CLUB_DESCRIPTION.test((e.description ?? '').slice(0, 200)),
    singular: 'book club',
    plural: 'book clubs',
    heading: 'Upcoming book clubs',
    allVenues: true,
  },
};

/** The event filter for a type page, if its tag has one. */
export function eventFilterFor(area: Area): TagEventFilter | undefined {
  return area.type === 'tag' && area.tag ? TAG_EVENT_FILTERS[area.tag.toLowerCase()] : undefined;
}

// Tags that name a place already say where, so they skip the "on the Front Range"
// ending that other type pages get. (Missing = use the ending.)
const TAG_SCOPE_NONE = new Set(['old town', 'pearl street']);

// Button names for tags where plain capitalizing isn't right ("Old Town").
const TAG_SHORT: Record<string, string> = {
  'old town': 'Old Town',
  'pearl street': 'Pearl Street',
};

/**
 * A metro area that groups several cities, so towns with only one or two places
 * still appear on a page people actually search for ("Denver bookstores" means
 * the whole metro, not just the city limits). Cities are matched by name; list
 * extra suburbs here even before they have places. To add another region (say
 * "Boulder area"), add an entry; its page appears once it has MIN_PLACES places
 * across 2+ cities.
 */
interface Region {
  slug: string;
  /** Full name used in headings: "the Denver metro area". */
  name: string;
  /** Short name for buttons: "Denver metro". */
  short: string;
  cities: string[];
}

const REGIONS: Region[] = [
  {
    slug: 'denver-metro',
    name: 'Denver metro area',
    short: 'Denver metro',
    cities: [
      'Denver', 'Aurora', 'Englewood', 'Edgewater', 'Wheat Ridge', 'Arvada', 'Lakewood', 'Littleton',
      'Centennial', 'Parker', 'Lone Tree', 'Highlands Ranch', 'Castle Pines', 'Castle Rock',
      'Greenwood Village', 'Sheridan', 'Glendale', 'Cherry Hills Village', 'Westminster', 'Thornton',
      'Northglenn', 'Commerce City', 'Broomfield', 'Golden', 'Federal Heights',
    ],
  },
];

/** The region a city belongs to, if any. */
export function regionOfCity(city: string | null | undefined): Region | undefined {
  if (!city) return undefined;
  const key = slugify(city);
  return REGIONS.find((r) => r.cities.some((c) => slugify(c) === key));
}

export interface Area {
  kind: AreaKind;
  type: AreaType;
  /** Path under the kind, no slashes at the ends: "in/boulder", "tag/used-books". */
  slug: string;
  /** Site path, no trailing slash: "/bookstores/in/boulder". Wrap with withBase(). */
  path: string;
  /** Value of the route parameter that builds this page. */
  param: string;
  city?: string;
  state?: string;
  tag?: string;
  /** Region name for a region page: "Denver metro area". */
  region?: string;
  /** Short label for buttons and links: "Boulder", "Used books", "Denver metro". */
  short: string;
  /** True for a type page whose tag already names its place (no "on the Front Range"). */
  placeTag?: boolean;
  /** Lowercase plural phrase: "independent bookstores", "used bookstores", "libraries". */
  label: string;
  h1: string;
  /** <title> text (the layout adds the site name when there's room). */
  title: string;
  places: PlaceEntry[];
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function tagLabel(tag: string): string {
  return TAG_LABELS[tag.toLowerCase()] ?? `bookstores tagged "${tag}"`;
}

/** "A", "A and B", "A, B and C", "A, B, C, D and 5 more". */
export function listNames(names: string[], max = 4): string {
  if (names.length <= 1) return names.join('');
  // Never say "and 1 more": just name it.
  if (names.length <= max + 1) return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  const rest = names.length - max;
  return `${names.slice(0, max).join(', ')} and ${rest} more`;
}

const cache = new Map<AreaKind, Promise<Area[]>>();

/** Every generated page for a kind. Memoized per build. */
export function getAreas(kind: AreaKind): Promise<Area[]> {
  let hit = cache.get(kind);
  if (!hit) {
    hit = build(kind);
    cache.set(kind, hit);
  }
  return hit;
}

/** The city page for a city name, if that city has enough places to have one. */
export async function cityAreaFor(kind: AreaKind, city: string | null): Promise<Area | undefined> {
  if (!city) return undefined;
  const slug = `in/${slugify(city)}`;
  return (await getAreas(kind)).find((a) => a.type === 'city' && a.slug === slug);
}

/** The region page a city falls under (e.g. Denver metro), if that page exists. */
export async function regionAreaFor(kind: AreaKind, city: string | null): Promise<Area | undefined> {
  const region = regionOfCity(city);
  if (!region) return undefined;
  return (await getAreas(kind)).find((a) => a.type === 'region' && a.slug === `in/${region.slug}`);
}

async function build(kind: AreaKind): Promise<Area[]> {
  const places = ((await getCollection(kind as 'bookstores')) as PlaceEntry[])
    .filter((p) => p.data.enabled)
    .sort((a, b) => a.data.name.localeCompare(b.data.name));
  const isStore = kind === 'bookstores';
  const areas: Area[] = [];

  // --- City pages
  const cities = new Map<string, { name: string; state: string; places: PlaceEntry[] }>();
  for (const p of places) {
    const { city, state } = cityStateOf(p.data.address);
    if (!city) continue;
    const key = slugify(city);
    if (!cities.has(key)) cities.set(key, { name: city, state, places: [] });
    cities.get(key)!.places.push(p);
  }
  const cityAreas: Area[] = [];
  for (const [key, c] of cities) {
    if (c.places.length < MIN_PLACES) continue;
    const label = isStore ? 'independent bookstores' : 'libraries';
    const h1 = `${cap(label)} in ${c.name}, ${c.state}`;
    cityAreas.push({
      kind, type: 'city', slug: `in/${key}`, path: `/${kind}/in/${key}`, param: key,
      city: c.name, state: c.state, short: c.name, label, h1, title: h1, places: c.places,
    });
  }
  areas.push(...cityAreas);

  // --- Region pages (e.g. Denver metro): every place in the region's cities, even
  // cities too small for their own page. Skipped when it would just repeat one
  // city's page.
  for (const r of REGIONS) {
    const inRegion = places.filter((p) => regionOfCity(cityStateOf(p.data.address).city)?.slug === r.slug);
    const cityCount = new Set(inRegion.map((p) => slugify(cityStateOf(p.data.address).city ?? ''))).size;
    if (inRegion.length < MIN_PLACES || cityCount < 2) continue;
    inRegion.sort(
      (a, b) =>
        (cityStateOf(a.data.address).city ?? '').localeCompare(cityStateOf(b.data.address).city ?? '') ||
        a.data.name.localeCompare(b.data.name),
    );
    const label = isStore ? 'independent bookstores' : 'libraries';
    const h1 = `${cap(label)} in the ${r.name}`;
    areas.push({
      kind, type: 'region', slug: `in/${r.slug}`, path: `/${kind}/in/${r.slug}`, param: r.slug,
      state: 'CO', region: r.name, short: r.short, label, h1, title: h1, places: inRegion,
    });
  }

  if (!isStore) return areas.sort(byPath);

  // --- Type pages (bookstores only: library tags are mostly place names)
  const tags = new Map<string, PlaceEntry[]>();
  for (const p of places) {
    for (const raw of p.data.tags) {
      const tag = raw.trim();
      if (!tag || EXCLUDED_TAGS.has(tag.toLowerCase())) continue;
      if (!tags.has(tag)) tags.set(tag, []);
      tags.get(tag)!.push(p);
    }
  }
  const tagAreas: Area[] = [];
  for (const [tag, list] of tags) {
    if (list.length < MIN_PLACES) continue;
    const label = tagLabel(tag);
    const placeTag = TAG_SCOPE_NONE.has(tag.toLowerCase());
    tagAreas.push({
      kind, type: 'tag', slug: `tag/${slugify(tag)}`, path: `/${kind}/tag/${slugify(tag)}`,
      param: slugify(tag), tag, short: TAG_SHORT[tag.toLowerCase()] ?? cap(tag), label, placeTag,
      h1: placeTag ? cap(label) : `${cap(label)} on the Front Range`,
      title: placeTag ? cap(label) : `${cap(label)} on Colorado's Front Range`,
      places: list,
    });
  }
  areas.push(...tagAreas);
  return areas.sort(byPath);
}

const byPath = (a: Area, b: Area) => a.path.localeCompare(b.path);

interface AreaOverride {
  intro?: string | string[];
  title?: string;
  description?: string;
}

/** [city, how many places] for a set of places, most places first. */
export function cityCounts(places: PlaceEntry[]): [string, number][] {
  const counts = new Map<string, number>();
  for (const p of places) {
    const c = cityStateOf(p.data.address).city;
    if (c) counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/** Hand-written text for a page from src/data/areas.json, if any. */
export function areaOverride(area: Area): AreaOverride {
  return ((areaOverrides as Record<string, AreaOverride>)[`${area.kind}/${area.slug}`] ?? {}) as AreaOverride;
}

/**
 * Intro paragraphs and meta description for a page. Uses the hand-written text
 * from src/data/areas.json when present, otherwise a plain sentence built from
 * the data. `eventCount` is the number of upcoming events at these places.
 */
export function areaCopy(area: Area, eventCount: number): { intro: string[]; description: string; title: string } {
  const o = areaOverride(area);
  const n = area.places.length;
  const names = area.places.map((p) => seoName(p.data.name));
  const where = area.city ? `${area.city}, ${area.state}` : '';
  const generated: string[] = [];

  if (area.type === 'tag') {
    generated.push(`Here are ${n} ${area.label}${area.placeTag ? '' : ' on the Front Range'}: ${listNames(names)}.`);
    const spread = new Map<string, number>();
    for (const p of area.places) {
      const c = cityStateOf(p.data.address).city;
      if (c) spread.set(c, (spread.get(c) ?? 0) + 1);
    }
    const top = [...spread].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([c, k]) => `${c} (${k})`);
    // A tag that names a place (Old Town) is all in one city, so skip the spread.
    if (top.length && !area.placeTag) generated.push(`You'll find them in ${listNames(top)}.`);
  } else if (area.type === 'region') {
    const counts = cityCounts(area.places);
    generated.push(
      `The ${area.region} has ${n} ${area.label} in ${counts.length} cities: ` +
      `${listNames(counts.map(([c, k]) => `${c} (${k})`))}.`,
    );
  } else if (area.kind === 'bookstores') {
    generated.push(`${area.city} has ${n} independent bookstores: ${listNames(names)}.`);
  } else {
    generated.push(`${area.city} has ${n} libraries: ${listNames(names)}.`);
  }
  if (eventCount > 0) {
    const filter = eventFilterFor(area);
    const noun = filter ? (eventCount === 1 ? filter.singular : filter.plural) : eventCount === 1 ? 'event' : 'events';
    const where = filter?.allVenues
      ? 'from bookstores, libraries and other venues around the Front Range'
      : n === 1 ? 'at this place' : 'at these places';
    generated.push(`${eventCount} upcoming ${noun} ${eventCount === 1 ? 'is' : 'are'} listed ${where}.`);
  }

  // Blank entries (an unfilled template) count as absent, so the generated text still shows.
  const written = (typeof o.intro === 'string' ? [o.intro] : (o.intro ?? [])).map((t) => t.trim()).filter(Boolean);
  const intro = written.length > 0 ? written : generated;

  const top3 = listNames(names, 3);
  let description: string;
  if (area.type === 'tag') {
    description = `${n} ${area.label}${area.placeTag ? '' : " on Colorado's Front Range"}: ${top3}. Map, reviews and events.`;
  } else if (area.type === 'region') {
    const cities = listNames(cityCounts(area.places).map(([c]) => c), 3);
    description = `${n} ${area.label} in the ${area.region}, from ${cities}. Map, ${area.kind === 'libraries' ? 'details' : 'reviews'} and events.`;
  } else if (area.kind === 'libraries') {
    description = `${n} libraries in ${where}: ${top3}. Map, details and events.`;
  } else {
    description = `${n} ${area.label} in ${where}: ${top3}. Map, reviews and book events.`;
  }
  return { intro, description: snippet(o.description ?? description), title: o.title ?? area.title };
}
