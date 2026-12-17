// Adds <lastmod> to dist/sitemap-*.xml after the build. Node built-ins only.
//
// @astrojs/sitemap has no per-page dates of its own, and a wrong lastmod is
// worse than none (Google learns to ignore it). So each page's date is the
// day its built HTML last CHANGED, tracked with its own small manifest:
//
//   .lastmod-cache/manifest.json   { "<url>": { "hash": "...", "lastmod": "YYYY-MM-DD" | null } }
//
// CI keeps that file in the Actions cache between runs. A page with no known
// baseline (first run, or the cache was evicted) gets NO <lastmod> until its
// content next changes, rather than a made-up date.
//
// Usage: node scripts/sitemap-lastmod.mjs   (after `npm run build`)
// It is independent of scripts/indexnow.mjs; either can be removed alone.
// It only runs in CI (the workflow calls it), so local builds are unchanged.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

const HOST = 'pleasereadsomething.org';
const ROOT = resolve(import.meta.dirname, '..');
const DIST = join(ROOT, 'dist');
const MANIFEST = join(ROOT, '.lastmod-cache', 'manifest.json');
// Dates are Denver calendar days, matching the build's TZ and the site's audience.
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Denver' }).format(new Date());

function* walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else yield p;
  }
}

function urlFor(file) {
  const rel = relative(DIST, file).split(sep).join('/');
  if (!rel.endsWith('index.html') && !rel.endsWith('.html')) return null;
  const path = rel === 'index.html' ? '' : rel.replace(/index\.html$/, '');
  return `https://${HOST}/${path}`;
}

if (!existsSync(DIST)) throw new Error('dist/ not found; run the build first');

const hadManifest = existsSync(MANIFEST);
const prev = hadManifest ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : {};
const next = {};
for (const file of walk(DIST)) {
  const url = urlFor(file);
  if (!url) continue;
  const hash = createHash('sha256').update(readFileSync(file)).digest('hex');
  const old = prev[url];
  if (!old) next[url] = { hash, lastmod: hadManifest ? today : null }; // new page vs. no baseline
  else if (old.hash !== hash) next[url] = { hash, lastmod: today };
  else next[url] = old;
}

mkdirSync(join(ROOT, '.lastmod-cache'), { recursive: true });
writeFileSync(MANIFEST, JSON.stringify(next));

let stamped = 0;
let total = 0;
for (const name of readdirSync(DIST).filter((f) => /^sitemap-\d+\.xml$/.test(f))) {
  const file = join(DIST, name);
  const xml = readFileSync(file, 'utf8').replace(/<url><loc>([^<]+)<\/loc>(<lastmod>[^<]*<\/lastmod>)?/g, (m, loc) => {
    total++;
    const lastmod = next[loc]?.lastmod;
    if (!lastmod) return `<url><loc>${loc}</loc>`;
    stamped++;
    return `<url><loc>${loc}</loc><lastmod>${lastmod}</lastmod>`;
  });
  writeFileSync(file, xml);
}
console.log(`sitemap lastmod: ${stamped} of ${total} URLs dated (${hadManifest ? 'baseline found' : 'no baseline yet'})`);
