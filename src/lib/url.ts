/**
 * Prefix an internal path with Astro's configured `base` so links work both
 * locally and under a GitHub Pages project subpath (e.g. /pleasereadsomething).
 * Pass root-relative paths like "/blog" or "blog".
 *
 * PAGE paths get a trailing slash ("/blog" -> "/blog/"). The site builds
 * `blog/index.html`-style folders (build.format 'directory'), and GitHub Pages
 * answers "/blog" with a 301 redirect to "/blog/". Linking straight to the
 * slash form avoids that redirect, which Search Console reports as
 * "Page with redirect". File paths (anything with an extension, like
 * /images/x.jpg or /favicon.svg) are left alone. A ?query or #hash is kept.
 */
export function withBase(path: string): string {
  const base = import.meta.env.BASE_URL; // always has a trailing slash in Astro
  const clean = path.replace(/^\/+/, '');
  return (base.endsWith('/') ? base : base + '/') + withTrailingSlash(clean);
}

/** Add a trailing slash to a page path (not a file, not empty), before any ?query/#hash. */
export function withTrailingSlash(path: string): string {
  const match = path.match(/^([^?#]*)(.*)$/);
  const [pathname, rest] = match ? [match[1], match[2]] : [path, ''];
  if (pathname === '' || pathname.endsWith('/')) return path;
  const lastSegment = pathname.slice(pathname.lastIndexOf('/') + 1);
  if (/\.[a-z0-9]+$/i.test(lastSegment)) return path; // a file, e.g. image.jpg
  return `${pathname}/${rest}`;
}
