// IndexNow: tell Bing (and Yandex, Naver, Seznam; shared via api.indexnow.org)
// which pages changed. Node built-ins only. Runs in CI, never locally by default.
//
//   node scripts/indexnow.mjs prepare   after `npm run build`: hashes dist/ pages,
//                                       compares with the previous manifest, and
//                                       writes .indexnow/urls.json (changed URLs)
//                                       and .indexnow/manifest.json (new hashes).
//   node scripts/indexnow.mjs submit    after deploy: POSTs urls.json to IndexNow.
//
// The key is public by design: IndexNow verifies it by fetching
// https://<host>/<key>.txt, which is public/<key>.txt (any 8-128 char name works).
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

const HOST = 'pleasereadsomething.org';
const ENDPOINT = 'https://api.indexnow.org/indexnow';
const ROOT = resolve(import.meta.dirname, '..');
const DIST = join(ROOT, 'dist');
const WORK = join(ROOT, '.indexnow');
const MANIFEST_IN = join(ROOT, '.indexnow-cache', 'manifest.json'); // restored from cache
const MANIFEST_OUT = join(WORK, 'manifest.json');
const URLS_FILE = join(WORK, 'urls.json');
const BATCH = 10000; // IndexNow limit per request

function findKey() {
  const hit = readdirSync(join(ROOT, 'public')).find((f) => /^[a-f0-9]{32}\.txt$/.test(f));
  if (!hit) throw new Error('No IndexNow key file (32 hex chars + .txt) in public/');
  const key = hit.replace(/\.txt$/, '');
  if (readFileSync(join(ROOT, 'public', hit), 'utf8').trim() !== key) {
    throw new Error(`public/${hit} must contain exactly its own name's key`);
  }
  return key;
}

function* walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else yield p;
  }
}

function urlFor(file) {
  const rel = relative(DIST, file).split(sep).join('/');
  if (rel === '404.html' || !rel.endsWith('.html')) return null;
  const path = rel === 'index.html' ? '' : rel.replace(/index\.html$/, '');
  return `https://${HOST}/${path}`;
}

function prepare() {
  if (!existsSync(DIST)) throw new Error('dist/ not found; run the build first');
  const prev = existsSync(MANIFEST_IN) ? JSON.parse(readFileSync(MANIFEST_IN, 'utf8')) : {};
  const next = {};
  const changed = [];
  for (const file of walk(DIST)) {
    const url = urlFor(file);
    if (!url) continue;
    next[url] = createHash('sha256').update(readFileSync(file)).digest('hex');
    if (prev[url] !== next[url]) changed.push(url);
  }
  // Removed pages are worth announcing too (the engine re-fetches and sees a 404).
  for (const url of Object.keys(prev)) if (!(url in next)) changed.push(url);
  mkdirSync(WORK, { recursive: true });
  writeFileSync(MANIFEST_OUT, JSON.stringify(next));
  writeFileSync(URLS_FILE, JSON.stringify(changed, null, 2));
  console.log(`IndexNow: ${changed.length} changed of ${Object.keys(next).length} pages`);
}

async function submit() {
  const urls = existsSync(URLS_FILE) ? JSON.parse(readFileSync(URLS_FILE, 'utf8')) : [];
  if (urls.length === 0) {
    console.log('IndexNow: nothing changed, nothing to submit');
    return;
  }
  const key = findKey();
  for (let i = 0; i < urls.length; i += BATCH) {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host: HOST,
        key,
        keyLocation: `https://${HOST}/${key}.txt`,
        urlList: urls.slice(i, i + BATCH),
      }),
    });
    // 200/202 = accepted. 400/403/422/429 = bad request, key not verified yet, or throttled.
    console.log(`IndexNow: submitted ${Math.min(BATCH, urls.length - i)} URLs -> HTTP ${res.status}`);
    if (res.status !== 200 && res.status !== 202) {
      console.log(await res.text().catch(() => ''));
      process.exitCode = 1;
    }
  }
}

const mode = process.argv[2];
if (mode === 'prepare') prepare();
else if (mode === 'submit') await submit();
else {
  console.error('Usage: node scripts/indexnow.mjs prepare|submit');
  process.exit(2);
}
