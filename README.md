# Please Read Something

A small static website for **Front Range independent bookstore reviews**. It has:

- a **map** of reviewed bookstores (Leaflet + OpenStreetMap — no API key, no
  billing),
- a browsable **bookstore index** (image, name, review, address,
  directions),
- a **blog** for articles (store-specific or standalone),
- a **contact** page ("tell me about your bookstore"),
- and simple **`npm run` commands** so you can add content and publish the live
  site **without ever using git**.

It's built with [Astro](https://astro.build/) and deploys free to GitHub Pages.
There's no server and no database. The one API key (YouTube, build-time only)
lives in `.env` locally or in GitHub secrets.

---

## For the writer: the everyday workflow

You only need four commands. You never touch git.

### 1. Add a blog post

```bash
npm run new:post
```

It asks a few questions and creates a file at `src/content/blog/<slug>.mdx`.
Open that file, write your article under the `---` block, and set `draft: false`
when it's ready. (Hero image optional — drop it in `public/images/blog/` and set
`heroImage` in the file.) Posts are `.mdx` so you can embed a YouTube video; for
everyday writing it's just Markdown.

Prefer one line? `npm run new:post -- --title "My first review"`

### 2. Add a bookstore

```bash
npm run new:bookstore
```

It asks for the name, address, a short review, tags, and website. It
**automatically looks up the map location from the address** and shows you what
it found. The new store is added to `src/content/bookstores.json`.

Then:

- Add a photo at `public/images/bookstores/<id>.jpg` (or `.png`/`.webp`) and
  change that store's `"image"` to `"/images/bookstores/<id>.jpg"`.
- If the location looked wrong, re-run `npm run geocode -- "<the address>"` to
  get coordinates, or edit `lat`/`lng` in the file by hand.

One line: `npm run new:bookstore -- --name "Boulder Bookstore" --address "1107 Pearl St, Boulder, CO 80302"`

Libraries work exactly the same way with `npm run new:library` — it adds to
`src/content/libraries.json` and photos go in `public/images/libraries/`.

### 3. Preview it

```bash
npm run dev
```

Open the URL it prints (usually http://localhost:4321). Leave it running while
you edit — it refreshes automatically. Press `Ctrl+C` to stop.

### 4. Publish it (goes live)

```bash
npm run publish
```

This checks the site builds, then sends your changes to GitHub, which puts them
online in a minute or two. It does all the git work for you and explains
anything that goes wrong in plain language.

If it ever says someone else changed the site, run `npm run update` first, then
`npm run publish` again.

### Hiding a store or library (without deleting it)

```bash
npm run disable:bookstore -- <store-id>      # removes its pin, card AND its own page
npm run enable:bookstore  -- <store-id>      # brings it back
npm run disable:library   -- <library-id>    # same, for libraries
npm run enable:library    -- <library-id>
```

Run the disable command with no id to see the list of ids.

---

## What goes where

| You want to… | Edit / run |
|---|---|
| Write an article | `npm run new:post`, then `src/content/blog/<slug>.mdx` |
| Add a bookstore | `npm run new:bookstore` |
| Add a library | `npm run new:library` |
| Add a store photo | `public/images/bookstores/<id>.jpg` + set `image` in `bookstores.json` |
| Hide/show a store | `npm run disable:bookstore` / `enable:bookstore` |
| Hide/show a library | `npm run disable:library` / `enable:library` |
| Fix a map pin | `npm run geocode -- "<address>"`, then edit `lat`/`lng` |
| Change contact emails | `.env` locally / GitHub secrets in CI (see "Contact email addresses" below) |
| Put it live | `npm run publish` |

A bookstore record looks like this (`src/content/bookstores.json`):

```json
{
  "id": "boulder-bookstore",
  "name": "Boulder Bookstore",
  "image": "/images/bookstores/boulder-bookstore.jpg",
  "address": "1107 Pearl St, Boulder, CO 80302",
  "lat": 40.01781,
  "lng": -105.28103,
  "review": "Three floors of new and used on the Pearl Street Mall…",
  "tags": ["used", "events", "pearl-street"],
  "website": "https://boulderbookstore.net/",
  "mapsLink": "https://www.google.com/maps/search/?api=1&query=Boulder%20Bookstore%2C%201107%20Pearl%20St%2C%20Boulder%2C%20CO%2080302",
  "sourceAliases": ["Boulder Bookstore"],
  "enabled": true
}
```

- `enabled: false` hides the store from the map and index, and its own page is
  not built (so it's gone from search and the sitemap), without deleting the entry.
- An **enabled** store must have real `lat`/`lng` numbers, or the site won't
  build (this is a safety check so you never publish a broken pin).
- The home page's "Latest indie bookstores" section shows the most recently
  added enabled stores. New stores are appended to the end of
  `bookstores.json` (which is what `npm run new:bookstore` does), so "latest"
  follows that order.
- `mapsLink` (the "Get directions" button) is created for you as a Google Maps
  search for the store's **name + address**, so it opens on the actual business
  (with its hours and reviews), not just a dot on the map. For a store with a
  common name you can replace it by hand with a Google "Place ID" link for an
  exact match — but the default is fine for almost everything, and no Google
  account or API key is involved.

A blog post's top section (front-matter) looks like this:

```markdown
---
title: "Why I started reviewing the Front Range's indie bookstores"
description: "A short summary used for previews."
pubDate: 2026-10-15
# heroImage: "/images/blog/intro.jpg"
tags: ["meta", "front-range"]
# bookstore: "boulder-bookstore"   # optional: link this post to a store
draft: false
---

Your article here.
```

The `bookstore` line is optional. With it, the post is cross-linked to that
store. Without it, the post is a standalone article — it still shows in the blog
list.

### Adding a photo or a YouTube video to an article

- **A photo in the body:** drop the image in `public/images/blog/`, then
  reference it where you want it:

  ```markdown
  ![A short description](/images/blog/storefront.jpg)
  ```

- **A YouTube video or Short:** paste the URL into a `<YouTube/>` tag anywhere
  in the post. It works for both regular (widescreen) videos and vertical
  Shorts — it detects which automatically and sizes the frame to match. No setup
  or import needed:

  ```mdx
  <YouTube url="https://www.youtube.com/watch?v=1Zq5fAD2n0Y" />
  <YouTube url="https://www.youtube.com/shorts/qyL8XcY8ZG4" />
  ```

  You can also pass a `title="…"` for screen readers, or just the bare video id
  (`<YouTube id="1Zq5fAD2n0Y" />`). New posts are created as `.mdx` files so this
  works out of the box — otherwise you write them exactly like normal Markdown.
  (The scaffolded post includes a commented-out example you can uncomment.)

### Photos: sizes and descriptions (mostly automatic)

Drop photos in straight from your phone; you don't need to resize them.

- **Automatic shrinking.** `npm run dev` and `npm run publish` both run
  `npm run optimize-images`. Any photo bigger than 1600 pixels on its longest
  side, or over 500 KB, is resized and compressed (usually 90% smaller, with
  no visible difference). Photos saved as `.png` become `.jpg`, and the script
  updates the `"image"` / `heroImage` / `<BlogImage>` references for you.
  Photos with a transparent background stay `.png`.
- **Originals are kept.** The untouched originals are copied to
  `image-originals/` (not published, not in git). Delete that folder whenever
  you like.
- **Preview first** (optional): `npm run optimize-images -- --dry-run` lists
  what it would change without touching anything.
- **Sizes on the page are automatic.** The build reads each photo's real
  width and height, so pages don't jump around while photos load.
- **Describe your photos (alt text).** Search engines and screen readers rely
  on it. Every photo already gets a sensible default, and you can be more
  specific:
  - Bookstore/library photo: add `"imageAlt": "Front window of Boulder
    Bookstore on Pearl Street"` to that entry in `bookstores.json` /
    `libraries.json`. (Default: the store name plus "storefront", or the
    library name.)
  - Post banner: add `heroImageAlt: "…"` next to `heroImage`. (Default: the
    post title.)
  - Photos inside a post: the `alt="…"` on `<BlogImage>` or the text in
    `![…](…)`. Always write something real here; it's the only description.
- **Sharing previews.** A store, library, or post with a real photo uses it as
  the preview image when the link is shared (Facebook, iMessage, Bluesky, …).
  Pages without one use the site logo.

### City and type pages (automatic)

The site builds pages like **Independent bookstores in Denver, CO**, **Used
bookstores on the Front Range**, and **Libraries in Boulder, CO** for you. You
never create them: add a store or library with `npm run new:bookstore` /
`new:library` and it appears on the right pages the next time the site builds.

- **Where they come from.** The city is read from the address. The "type"
  pages come from a bookstore's `tags` (for example `used books`, `coffee`,
  `book clubs`, `romance`). Retyping a tag differently ("used" vs "used books")
  splits it into two groups, so reuse the existing wording.
- **Don't tag the city.** The city is read from the address, so a tag like
  `denver` or `boulder` adds nothing (it used to clutter the library filter).
  Use tags for what a place is or offers: `used books`, `coffee`, `makerspace`.
  Keep them lowercase, with spaces instead of hyphens.
- **Denver metro.** One extra page, **Independent bookstores in the Denver metro
  area** (and the same for libraries), groups Denver with its suburbs, so a
  town with only one or two places (Edgewater, Littleton, Wheat Ridge) still
  appears on a page people search for. It groups the cards by city and links
  each city that has its own page. Which cities count is the `REGIONS` list in
  `src/lib/areas.ts`; add a suburb there, or add a second region (say a
  "Boulder area"), and the page follows.
- **When a page exists.** A page needs at least 3 places, so a one- or
  two-store city gets no page until it grows. There is one level of pages: a
  page per city (plus the Denver metro page) and a page per type. There are no
  combined pages like "used bookstores in Denver". They're found under **Browse
  by city** and **Browse by type** on `/bookstores/` (and **Browse by city** on
  `/libraries/`), and from each store's "More bookstores in ..." box.
- **Write your own intro (recommended).** Each page starts with a plain
  sentence built from the data. A paragraph in your own voice does far more for
  search. Add it to `src/data/areas.json`, keyed by the page's address:

  ```json
  {
    "bookstores/in/boulder": {
      "intro": [
        "Boulder's bookstores cluster around Pearl Street...",
        "A second paragraph if you like."
      ]
    },
    "bookstores/tag/used-books": { "intro": "Where to find secondhand books..." }
  }
  ```

  Keys look like `bookstores/in/denver`, `bookstores/in/denver-metro`,
  `bookstores/tag/coffee`, `libraries/in/colorado-springs`. You can also set
  `title` and `description` the same way.
- **Events on the book clubs page.** That page only lists events that look like
  book clubs (the title says book club, book group, reading club and so on),
  not every event at those stores, and it shows every book club in the events
  feed for the next 4 months, including libraries and venues that don't have a
  page on this site. The first 15 show, and the rest are behind "Show N more".
  The rule lives in `TAG_EVENT_FILTERS` in `src/lib/areas.ts`, where another tag
  can get its own filter.
- **Name a new tag.** A new tag with 3+ stores gets a page titled
  `Bookstores tagged "name"`. For a nicer heading (like "Bookstores with
  coffee") add a line to `TAG_LABELS` in `src/lib/areas.ts`.

---

## Changing the look (theme)

The site uses the **classic** theme, with a light/dark toggle (the `◐` button in
the header). The default mode is set in `src/layouts/BaseLayout.astro`:

```js
const DEFAULT_THEME = 'classic';
const DEFAULT_MODE = 'light';    // 'light' | 'dark'
```

Styling is driven by CSS design tokens, so the look is easy to change without
touching components. The active theme's tokens live in
`src/styles/themes/classic.css` (with `src/styles/tokens.css` holding the
defaults). Edit those values — colors, fonts, spacing, corners, shadows — and
the whole site restyles, because components read the tokens rather than
hard-coding anything.

Two extra theme files (`zine.css`, `minimal.css`) also exist in
`src/styles/themes/` but are **not** loaded — only `classic.css` is imported in
`BaseLayout.astro`. To switch themes, change that import (and the
`DEFAULT_THEME` value); to add a new one, copy `classic.css`, edit the values
under its `[data-theme="<name>"]` selector, and import it.

---

## Events from book-events-aggregator

The site lists upcoming book events from the sibling
[`book-events-aggregator`](../book-events-aggregator) project on the `/events`
page, the home page, and each matching store or library page. **This is
enabled.**

`npm run sync:events` copies the aggregator's `output/events.json` into
`src/data/events.json`, and CI does the same before each deploy. Events are
matched to a store by its `sourceAliases` (plus the store name/address
appearing in the event). The site rebuilds itself every night (about 2-3am
Denver time), which drops past events, so you don't need to publish just to
keep events current. New events are crawled every 3rd night (change
`CRAWL_EVERY_DAYS` in `.github/workflows/deploy.yml`), and also on every
publish or manual workflow run.

A single feature flag in `src/lib/events.ts` can hide events everywhere:

```ts
const eventsFeature = {
  disabled: false, // set to true to hide events site-wide
};
```

Either way the site builds fine.

---

## One-time setup (for whoever sets up the site)

This section is for the initial technical setup. The writer above never needs
it.

### Install

```bash
npm install
```

### Contact email addresses

The `/contact` page shows two addresses, read from environment variables so
they're not hardcoded in the committed source:

| Variable | Used for | Current value |
|---|---|---|
| `PUBLIC_CONTACT_EMAIL` | General "tell me about your bookstore" contact | `dearreader@pleasereadsomething.org` |
| `PUBLIC_ADMIN_EMAIL` | Tech support / problems with the site | `admin@pleasereadsomething.org` |

**Locally:** copy `.env.example` to `.env` and fill in the real addresses.
`.env` is gitignored; `.env.example` holds only placeholders and is committed.

```bash
cp .env.example .env    # then edit .env with the real addresses
```

**In CI / production:** set them as repository secrets so they're injected at
build time instead of living in the repo. In GitHub:
**Settings → Secrets and variables → Actions → New repository secret**, add
`PUBLIC_CONTACT_EMAIL` and `PUBLIC_ADMIN_EMAIL`. The deploy workflow passes them
to the build (see `.github/workflows/deploy.yml`). If a secret isn't set, the
build falls back to `…@example.com` placeholders.

> Reality check: this is a **static** site, so whatever email the page shows is
> visible in the published HTML to anyone who views the page — that's
> unavoidable for a contact page. The `PUBLIC_` prefix is Astro's way of marking
> a value as browser-visible. Using env/secrets here keeps the addresses out of
> the **git repository** (and code search), not out of the browser. Don't treat
> these as secret, and never put a real secret in a `PUBLIC_` variable.

### Domain and base path

This site is served from the custom domain **pleasereadsomething.org**, at the
root, so `astro.config.mjs` pins:

```js
const site = process.env.SITE ?? 'https://pleasereadsomething.org';
const base = process.env.BASE ?? '/';
```

The domain is kept in `public/CNAME`, which Astro copies into the build every
time — that's what keeps GitHub Pages pointed at the custom domain across
deploys. The deploy workflow does **not** feed a base path from
`actions/configure-pages` (for a project repo that would wrongly inject a
`/<repo>/` subpath even under a custom domain), so the pinned `base: '/'` is
what ships.

If you ever move off the custom domain to a project site
(`https://<user>.github.io/<repo>/`), set `base` to `'/<repo>'` and `site` to
that origin, and remove `public/CNAME`.

### Connect the repo to GitHub (enables `npm run publish`)

The repo is already connected to
`github.com/fahseltc/pleasereadsomethingdotorg` on the `main` branch. For a
fresh clone elsewhere you don't need to re-do this. To wire a brand-new repo:

```bash
git init
git add -A
git commit -m "Initial site"
git branch -M main
git remote add origin https://github.com/<user>/<repo>.git
git push -u origin main
```

Note: this environment has a global git rule that rewrites
`https://github.com/...` remotes to SSH (`git@github.com:...`), so pushing uses
your SSH key even when the remote URL is HTTPS.

Then in the repo on GitHub: **Settings → Pages → Build and deployment →
Source: GitHub Actions**, and set the **Custom domain** to
`pleasereadsomething.org` (DNS: four `A` records to GitHub's Pages IPs for the
apex, or a `CNAME` to `fahseltc.github.io` for `www`). The repo must be public
(or on a paid plan) for Pages to work. The workflow in
`.github/workflows/deploy.yml` builds and deploys on every push to `main` —
which is exactly what `npm run publish` triggers.

### Developer commands

```bash
npm run dev       # local dev server
npm run build     # sync YouTube Shorts, then static build into dist/
npm run preview   # serve the built dist/
npm run sync:youtube  # refresh src/data/youtube-shorts.json on its own
npm run check     # Astro type/content diagnostics
```

There's no automated test suite; verify changes with `npm run build` and
`npm run check`.

---

## How it's built (quick tour)

- **Astro static site.** Content is files: `src/content/bookstores.json` and
  Markdown in `src/content/blog/`, validated by schemas in
  `src/content/config.ts`.
- **Map** (`src/components/Map.astro`): Leaflet + OpenStreetMap, one pin per
  enabled store, rendered client-side. No key, no billing.
- **Blog:** Markdown/MDX in `src/content/blog/`. `.mdx` lets posts embed the
  `<YouTube/>` component (`src/components/YouTube.astro`); it's registered via
  the `@astrojs/mdx` integration in `astro.config.mjs`.
- **Styling:** CSS design tokens in `src/styles/` — `tokens.css` defaults, the
  active `themes/classic.css`, and mobile-first `global.css`.
- **Scripts** (`scripts/*.mjs`): the npm authoring commands. Plain Node, no
  dependencies.
- **Deploy:** `.github/workflows/deploy.yml` → GitHub Pages, custom domain via
  `public/CNAME`.

See `.kiro/steering/` for deeper architecture notes.

### Note on in-post links

Because the site is served from the root of its custom domain (`base: '/'`),
links written inside a Markdown/MDX post body (e.g. `[the map](/bookstores)`)
work as-is. (This would only need care if the site moved back to a project
subpath, where in-post links aren't auto-prefixed with the base path — the page
templates handle that themselves via `withBase()`.)

---

## License

MIT.
