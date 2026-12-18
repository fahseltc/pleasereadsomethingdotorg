/**
 * Aggregator bridge (design §3).
 *
 * `book-events-aggregator` emits output/events.json whose events carry a
 * free-text `location` and a `source` label. `npm run sync:events` copies that
 * file to src/data/events.json. Here we map each event to a bookstore `id` using
 * the store's `sourceAliases` (plus a name/location substring fallback), so a
 * store's detail page can list its upcoming events.
 *
 * The file is OPTIONAL: if it's absent (never synced), this returns no events
 * and the site degrades gracefully.
 *
 * FEATURE FLAG: set `disabled: true` to sever the events→bookstore link
 * site-wide (store "Upcoming events" sections and the global /events page both
 * go empty) without removing any wiring.
 */
const eventsFeature = {
  disabled: false,
};

export interface AggregatorEvent {
  title: string;
  description?: string;
  start: string;
  end?: string | null;
  location?: string;
  url?: string;
  source?: string;
  /** true = full / sold out, false = open, null/absent = the source doesn't say. */
  soldOut?: boolean | null;
  /** Open seats/spots when the source gives a count, else null/absent. */
  seatsRemaining?: number | null;
  /** Labels the aggregator adds ("book-club", "library", "free", "registration", ...). */
  tags?: string[];
}

interface EventsFile {
  events?: AggregatorEvent[];
}

let cache: AggregatorEvent[] | null = null;

async function loadEvents(): Promise<AggregatorEvent[]> {
  if (cache) return cache;
  try {
    // Vite resolves this at build time; the ?? guards a missing file.
    const mod = (await import('../data/events.json')) as { default?: EventsFile };
    const data = (mod.default ?? mod) as EventsFile;
    cache = Array.isArray(data.events) ? data.events : [];
  } catch {
    cache = [];
  }
  return cache;
}

function matchesStore(
  event: AggregatorEvent,
  aliases: string[],
  storeName: string
): boolean {
  const haystack = `${event.source ?? ''} ${event.location ?? ''}`.toLowerCase();
  const needles = [...aliases, storeName].map((s) => s.toLowerCase().trim()).filter(Boolean);
  return needles.some((n) => haystack.includes(n));
}

/**
 * Upcoming events for one store, soonest first. `now` is injectable for tests.
 */
export async function upcomingEventsForStore(
  store: { name: string; sourceAliases?: string[] },
  now: Date = new Date()
): Promise<AggregatorEvent[]> {
  // Link severed: return nothing while the events feature is disabled.
  if (eventsFeature.disabled) return [];

  const events = await loadEvents();
  const aliases = store.sourceAliases ?? [];
  return events
    .filter((e) => matchesStore(e, aliases, store.name))
    .filter((e) => {
      const start = new Date(e.start);
      return !Number.isNaN(start.getTime()) && start >= now;
    })
    .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
}

/**
 * All upcoming events (every source), soonest first — for the global /events
 * page. Respects the same feature flag. `now` is injectable for tests.
 */
export async function allUpcomingEvents(
  now: Date = new Date()
): Promise<AggregatorEvent[]> {
  if (eventsFeature.disabled) return [];

  const events = await loadEvents();
  return events
    .filter((e) => {
      const start = new Date(e.start);
      return !Number.isNaN(start.getTime()) && start >= now;
    })
    .sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
}

export interface StoreRef {
  id: string;
  name: string;
  sourceAliases?: string[];
}

/**
 * Resolve an event to an indexed bookstore `id`, or null if none matches. Uses
 * the same source/location matching as the per-store listing, so the Events
 * page can link a location to the store's detail page when we already index it.
 * If several stores match, the one with the longest matching alias/name wins
 * (most specific), so "Second Star to the Right Books" beats a generic token.
 */
export function matchStoreForEvent(
  event: AggregatorEvent,
  stores: StoreRef[]
): string | null {
  const haystack = `${event.source ?? ''} ${event.location ?? ''}`.toLowerCase();
  let bestId: string | null = null;
  let bestLen = 0;
  for (const store of stores) {
    const aliases = store.sourceAliases ?? [];
    if (!matchesStore(event, aliases, store.name)) continue;
    const matchLen = Math.max(
      0,
      ...[...aliases, store.name]
        .map((s) => s.toLowerCase().trim())
        .filter((n) => n && haystack.includes(n))
        .map((n) => n.length)
    );
    if (matchLen > bestLen) {
      bestLen = matchLen;
      bestId = store.id;
    }
  }
  return bestId;
}

/**
 * How far ahead the site's event lists look: this many whole calendar months (the
 * current month plus the next ones). Venues rarely post further out, so later months
 * are sparse. Shared by /events and the book clubs page so they never disagree.
 */
export const EVENT_WINDOW_MONTHS = 4;

/** Midnight on the 1st of the first month NOT shown (local time; CI builds in America/Denver). */
export function eventWindowEnd(now: Date = new Date()): Date {
  return new Date(now.getFullYear(), now.getMonth() + EVENT_WINDOW_MONTHS, 1);
}

/**
 * Which library an event is at, only when we can be sure. A library system posts all
 * its branches under one source name ("Boulder Public Library") and often gives no
 * location, so matching on the source alone would pin every event to whichever branch
 * holds that name as an alias (the Main library), which is a guess. So a library is
 * chosen only when:
 *   1. the event's own location text names it (the longest unique match wins), or
 *   2. the source name is exactly that library's name (a single-branch library).
 * Otherwise null: the caller shows the source name and doesn't claim a branch.
 */
export function matchLibraryForEvent(event: AggregatorEvent, libraries: StoreRef[]): string | null {
  const location = (event.location ?? '').toLowerCase();
  if (location) {
    let bestLen = 0;
    let bestIds: string[] = [];
    for (const lib of libraries) {
      const needles = [...(lib.sourceAliases ?? []), lib.name].map((s) => s.toLowerCase().trim()).filter(Boolean);
      const len = Math.max(0, ...needles.filter((n) => location.includes(n)).map((n) => n.length));
      if (len === 0) continue;
      if (len > bestLen) { bestLen = len; bestIds = [lib.id]; }
      else if (len === bestLen) bestIds.push(lib.id);
    }
    if (bestIds.length === 1) return bestIds[0];
    if (bestIds.length > 1) return null;
  }
  const source = (event.source ?? '').toLowerCase().trim();
  if (!source) return null;
  const exact = libraries.filter((l) => l.name.toLowerCase().trim() === source);
  return exact.length === 1 ? exact[0].id : null;
}

/** Lowercase URL-safe slug for analytics paths ("Boulder Public Library" -> "boulder-public-library"). */
function slug(s: string | undefined | null): string {
  return (s ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60) || 'unknown';
}

/**
 * Attributes for an outbound event link so the click is counted in GoatCounter
 * (see the delegated listener in BaseLayout.astro). Spread onto the <a>:
 *   <a href={e.url} {...eventClickAttrs(e, 'events-page')}>
 * Counted as path `event-click/<source>/<title>`; `where` says which page
 * section the click came from (events-page, home, store, library).
 */
export function eventClickAttrs(e: AggregatorEvent, where: string): Record<string, string> {
  return {
    'data-gc-event': `event-click/${slug(e.source)}/${slug(e.title)}`,
    'data-gc-title': `Event: ${e.title}${e.source ? ` (${e.source})` : ''} [from ${where}]`,
  };
}