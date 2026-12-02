// @vitest-environment node
//
// Deployability. The constraint that broke the 2017 build was asset paths, so
// this pins them against the real build output rather than against intent.
// Run `npm run build` first; `npm run verify` does both in order.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, test } from 'vitest';

const DIST = resolve(process.cwd(), 'dist');

function walk(dir: string): string[] {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath ?? dir, entry.name));
}

test('the build produced a dist/ directory', () => {
  expect(existsSync(DIST), 'run `npm run build` before this test').toBe(true);
});

const html = () => readFileSync(join(DIST, 'index.html'), 'utf8');

test('dist/index.html exists and references hashed bundles', () => {
  const page = html();
  expect(page).toMatch(/<script[^>]+src="[^"]+"/);
  // Content hashes are what make the deploy cacheable and atomic.
  expect(page).toMatch(/assets\/index-[A-Za-z0-9_-]+\.js/);
  expect(page).toMatch(/assets\/index-[A-Za-z0-9_-]+\.css/);
});

test('every asset reference in index.html carries the /vixmix/ prefix', () => {
  // Replaces an assertion that no reference was absolute, which was the right
  // rule while `base` was './'. Relative URLs resolve against the DIRECTORY of
  // the page URL, so they worked at /vixmix/ and not at /vixmix — and forcing
  // the slash with a redirect produced a loop, because Next matches
  // `source: "/vixmix"` against `/vixmix/` too.
  //
  // The requirement is now the opposite: every reference must carry the
  // prefix. A bare '/assets/...' would resolve against the PORTFOLIO's root
  // and return its 404 page, which renders as a blank screen rather than as
  // an error — the same silent failure, arrived at from the other direction.
  const refs = [...html().matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]!);
  expect(refs.length).toBeGreaterThan(0);
  for (const ref of refs) {
    if (/^(https?:)?\/\//.test(ref) || ref.startsWith('data:') || ref.startsWith('#')) continue;
    expect(ref.startsWith('/vixmix/'), `not prefixed: ${ref}`).toBe(true);
  }
});

test('no asset reference inside the built CSS is absolute', () => {
  const cssFiles = walk(DIST).filter((f) => f.endsWith('.css'));
  expect(cssFiles.length).toBeGreaterThan(0);
  for (const file of cssFiles) {
    const refs = [...readFileSync(file, 'utf8').matchAll(/url\((['"]?)([^'")]+)\1\)/g)].map(
      (m) => m[2]!,
    );
    for (const ref of refs) {
      if (/^(https?:)?\/\//.test(ref) || ref.startsWith('data:')) continue;
      // Same rule as the HTML: either prefixed, or relative to the CSS file,
      // which resolves correctly because the stylesheet itself is prefixed.
      const stays = ref.startsWith('/vixmix/') || !ref.startsWith('/');
      expect(stays, `reference escapes the prefix in ${file}: ${ref}`).toBe(true);
    }
  }
});

test('the fonts and UI images actually shipped', () => {
  // The 2017 failure mode was assets that existed only on the author's
  // machine. This asserts all thirteen are reachable from the artifact that
  // gets deployed — either emitted as files or, for the small ones, inlined
  // as data URIs, which Vite does below assetsInlineLimit.
  const files = walk(DIST).map((f) => f.replace(`${DIST}/`, ''));
  expect(files.filter((f) => f.endsWith('.woff2'))).toHaveLength(2);

  const bundled = [...files.filter((f) => /\.(js|css)$/.test(f))]
    .map((f) => readFileSync(join(DIST, f), 'utf8'))
    .join('');
  const emittedImages = files.filter((f) => /\.(png|jpe?g)$/.test(f)).length;
  const inlinedImages = (bundled.match(/data:image\/(png|jpeg)/g) ?? []).length;

  expect(emittedImages + inlinedImages).toBeGreaterThanOrEqual(13);
});

test('the legacy 2017 tree is not copied into the build', () => {
  // Vite's default publicDir is `public/`, which here is the entire 2017 app.
  // Left at the default it shipped keys.json, 23 retail .otf fonts, the old
  // main.js and a pile of .DS_Store files into dist.
  const files = walk(DIST).map((f) => f.replace(`${DIST}/`, ''));
  expect(files.filter((f) => f.includes('/03/'))).toEqual([]);
  expect(files.filter((f) => f.endsWith('main.js'))).toEqual([]);
  expect(files.filter((f) => f.endsWith('.DS_Store'))).toEqual([]);
});

test('no .otf is shipped', () => {
  // The 2017 faces are retail commercial fonts; shipping them would be a
  // licensing problem, not just a size one.
  expect(walk(DIST).filter((f) => f.toLowerCase().endsWith('.otf'))).toHaveLength(0);
});

test('no keys.json is shipped', () => {
  expect(walk(DIST).filter((f) => f.endsWith('keys.json'))).toHaveLength(0);
});

test('no secret-looking file reached the build', () => {
  const suspicious = walk(DIST).filter((f) => /\.env|credential|secret|\.pem$|\.key$/i.test(f));
  expect(suspicious).toEqual([]);
});

test('no source map leaks the source tree by default', () => {
  expect(walk(DIST).filter((f) => f.endsWith('.map'))).toHaveLength(0);
});
