import { expect, test } from 'bun:test';
import { checkAssetCollisions, requireHomepage, website } from '../scripts/website.mjs';

test('minimal fixture needs no settings file', () => {
  expect(website({ KIT_REPOSITORY: 'example/sample' }).title).toBe('sample');
  expect(website({}).pages).toEqual(['index.md']);
});
test('validates deployment paths and origins', () => {
  expect(website({ KIT_SITE: 'https://example.com', KIT_BASE: '/sample/' }).base).toBe('/sample');
  expect(() => website({ KIT_SITE: 'https://example.com/sample/' })).toThrow('origin');
  expect(() => website({ KIT_BASE: '/a/../b' })).toThrow('KIT_BASE');
});
test('public files cannot overwrite generated files or directories', () => {
  expect(() => checkAssetCollisions(['guide/index.html'], ['guide/index.html'])).toThrow('conflicts');
  expect(() => checkAssetCollisions(['guide/index.html'], ['guide'])).toThrow('conflicts');
  expect(() => checkAssetCollisions(['guide'], ['guide/index.html'])).toThrow('conflicts');
  expect(() => checkAssetCollisions(['guide/index.html'], ['guide/example.json'])).not.toThrow();
});

test('requires the generated Japanese homepage, not a nested or public index', () => {
  expect(() => requireHomepage(['en/index.html', 'guide/index.html'])).toThrow('Missing generated homepage');
  expect(() => requireHomepage(['index.html'])).not.toThrow();
});
