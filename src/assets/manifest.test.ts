import { expect, test } from 'vitest';
import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { FONT_ASSETS, UI_ASSETS } from './manifest';

// Deliberately not derived from `import.meta.url`: Vite rewrites that
// construct during transform (it becomes `self.location` under jsdom), so a
// path built from it is not the path this file lives at. Vitest runs with the
// project root as cwd.
const PROJECT_ROOT = process.cwd();

/**
 * The manifest holds whatever form Vite resolves an asset reference to. In the
 * browser build that is a hashed, base-relative URL; under Vitest it is either
 * a `file:` URL or a root-relative path. The requirement being tested is not
 * the form — it is that the reference points at a real file on disk.
 */
function toDiskPath(assetRef: string): string {
  if (assetRef.startsWith('file:')) return fileURLToPath(assetRef);
  const withoutQuery = assetRef.split('?')[0] ?? assetRef;
  return resolve(PROJECT_ROOT, withoutQuery.replace(/^\/+/, ''));
}

test('every manifest asset exists on disk', () => {
  const all = { ...UI_ASSETS, ...FONT_ASSETS };
  expect(Object.keys(all).length).toBeGreaterThan(0);
  for (const [name, ref] of Object.entries(all)) {
    expect(existsSync(toDiskPath(ref)), `${name} -> ${ref}`).toBe(true);
  }
});

test('manifest covers the twelve stylesheet assets plus the album placeholder', () => {
  // Twelve PNGs the 2017 stylesheet referenced, plus the album-art
  // placeholder that replaced 13_Album_Cover@3x.png.
  expect(Object.keys(UI_ASSETS)).toHaveLength(13);
  expect(UI_ASSETS.albumPlaceholder).toBeTruthy();
});

test('the oval shapes are not image assets', () => {
  // Ruling PF1: #outer_oval and #inner_oval are CSS background-color plus
  // border-radius in the 2017 stylesheet, not PNGs. The two oval files exist
  // in the gitignored source tree but were never referenced.
  expect(Object.keys(UI_ASSETS)).not.toContain('outerOval');
  expect(Object.keys(UI_ASSETS)).not.toContain('innerOval');
});

test('both replacement font families are present', () => {
  expect(Object.keys(FONT_ASSETS).sort()).toEqual(['barlowCondensed', 'bigShouldersDisplay']);
});

test('no .otf is shipped', () => {
  const underSrc = readdirSync(resolve(PROJECT_ROOT, 'src'), { recursive: true }) as string[];
  expect(underSrc.filter((f) => f.toLowerCase().endsWith('.otf'))).toHaveLength(0);
});

test('every font asset is really woff2', () => {
  for (const [name, ref] of Object.entries(FONT_ASSETS)) {
    expect(toDiskPath(ref).endsWith('.woff2'), `${name} -> ${ref}`).toBe(true);
  }
});
