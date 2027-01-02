import { expect, test } from 'bun:test';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { prepareProductContent } from '../scripts/product-content.mjs';
import { checkAssetCollisions, requireHomepage, website } from '../scripts/website.mjs';

function withTempWebsite(setup, run) {
  const base = mkdtempSync(join(tmpdir(), 'starlight-kit-test-'));
  try {
    const root = join(base, 'website');
    mkdirSync(join(root, 'content'), { recursive: true });
    writeFileSync(join(root, 'content', 'index.md'), '---\ntitle: Test\n---\n');
    setup(root, base);
    run(root, base);
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
}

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

test('validates website root existence, type, and symlink rejection', () => {
  withTempWebsite((root, base) => {
    const file = join(base, 'not-a-dir');
    writeFileSync(file, 'hello');
    const link = join(base, 'linked-website');
    symlinkSync(root, link);

    expect(() => website({ KIT_WEBSITE: join(base, 'missing') })).toThrow('does not exist');
    expect(() => website({ KIT_WEBSITE: file })).toThrow('must be a directory');
    expect(() => website({ KIT_WEBSITE: link })).toThrow('symlink');
  }, () => {});
});

test('excludes hidden files and directories from public assets', () => {
  withTempWebsite((root) => {
    mkdirSync(join(root, 'public', '.hidden'), { recursive: true });
    mkdirSync(join(root, 'public', 'assets'), { recursive: true });
    writeFileSync(join(root, 'public', '.DS_Store'), '');
    writeFileSync(join(root, 'public', '.hidden', 'secret.txt'), 'x');
    writeFileSync(join(root, 'public', 'assets', 'ok.txt'), 'ok');
    writeFileSync(join(root, 'site.json'), JSON.stringify({ logo: '.hidden/secret.txt' }));
  }, (root) => {
    expect(() => website({ KIT_WEBSITE: root })).toThrow('logo must identify a regular file');
    writeFileSync(join(root, 'site.json'), JSON.stringify({ logo: 'assets/ok.txt' }));
    const info = website({ KIT_WEBSITE: root });
    expect(info.assets).toEqual([join('assets', 'ok.txt')]);
    expect(info.logo.startsWith('./../')).toBe(false);
  });
});

test('validates site.json fields and rejects unknown keys', () => {
  withTempWebsite((root) => {
    writeFileSync(join(root, 'site.json'), JSON.stringify([]));
  }, (root) => {
    expect(() => website({ KIT_WEBSITE: root })).toThrow('must be an object');
    writeFileSync(join(root, 'site.json'), JSON.stringify({ ttle: 'typo' }));
    expect(() => website({ KIT_WEBSITE: root })).toThrow('Unknown key in site.json: ttle');
    writeFileSync(join(root, 'site.json'), JSON.stringify({ title: '   ' }));
    expect(() => website({ KIT_WEBSITE: root })).toThrow('non-empty string');
    writeFileSync(join(root, 'site.json'), JSON.stringify({ brand: 'other' }));
    expect(() => website({ KIT_WEBSITE: root })).toThrow('happas or none');
    writeFileSync(join(root, 'site.json'), JSON.stringify({ logo: 'missing.svg' }));
    expect(() => website({ KIT_WEBSITE: root })).toThrow('logo must identify a regular file');
  });
});

test('uses default happas logo and allows overriding it', () => {
  withTempWebsite((root) => {
    mkdirSync(join(root, 'public'), { recursive: true });
    writeFileSync(join(root, 'public', 'custom.svg'), '<svg></svg>');
    writeFileSync(join(root, 'site.json'), JSON.stringify({ brand: 'happas' }));
  }, (root) => {
    expect(website({ KIT_WEBSITE: root }).logo).toBe('./src/happas.webp');
    writeFileSync(join(root, 'site.json'), JSON.stringify({ brand: 'happas', logo: 'custom.svg' }));
    const customLogo = website({ KIT_WEBSITE: root }).logo;
    expect(customLogo.endsWith('public/custom.svg')).toBe(true);
    expect(customLogo.startsWith('./../')).toBe(false);
  });
});

test('rejects non-directory content or public paths', () => {
  const base = mkdtempSync(join(tmpdir(), 'starlight-kit-test-'));
  try {
    const badContent = join(base, 'bad-content');
    mkdirSync(badContent, { recursive: true });
    writeFileSync(join(badContent, 'content'), 'not a dir');
    expect(() => website({ KIT_WEBSITE: badContent })).toThrow('Expected a directory');

    const badPublic = join(base, 'bad-public');
    mkdirSync(join(badPublic, 'content'), { recursive: true });
    writeFileSync(join(badPublic, 'content', 'index.md'), '---\ntitle: Test\n---\n');
    writeFileSync(join(badPublic, 'public'), 'not a dir');
    expect(() => website({ KIT_WEBSITE: badPublic })).toThrow('Expected a directory');
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});

test('rejects dot and dotdot segments in KIT_REPOSITORY', () => {
  expect(() => website({ KIT_REPOSITORY: 'owner/..' })).toThrow('Invalid KIT_REPOSITORY');
  expect(() => website({ KIT_REPOSITORY: './repo' })).toThrow('Invalid KIT_REPOSITORY');
  expect(() => website({ KIT_REPOSITORY: '../repo' })).toThrow('Invalid KIT_REPOSITORY');
});

test('accepts optional HEX accent and rejects invalid colors', () => {
  expect(website({}).accent).toBeUndefined();
  withTempWebsite(() => {}, (root) => {
    const path = join(root, 'site.json');
    writeFileSync(path, JSON.stringify({ brand: 'happas', accent: '#FFA2A7' }));
    expect(website({ KIT_WEBSITE: root }).accent).toBe('#FFA2A7');
    for (const accent of ['red', '#abc', '#123456;}', 123]) {
      writeFileSync(path, JSON.stringify({ accent }));
      expect(() => website({ KIT_WEBSITE: root })).toThrow('accent must be a six-digit HEX color');
    }
  });
});

test('generates optional changelog and copies conventional assets', () => {
  withTempWebsite((root, base) => {
    writeFileSync(join(base, 'CHANGELOG.ja.md'), '# 更新履歴\n\n## 1.0.0\n\n- 更新\n');
    mkdirSync(join(base, 'assets'));
    writeFileSync(join(base, 'assets', 'logo-icon.svg'), '<svg/>');
  }, (root, base) => {
    prepareProductContent(base, root, 'owner/product');
    expect(readFileSync(join(root, 'content', 'changelog.md'), 'utf8')).toContain('/releases/tag/v1.0.0');
    expect(website({ KIT_WEBSITE: root }).logo).toContain('logo-icon.svg');
    expect(() => prepareProductContent(base, root, 'owner/product')).toThrow('already exists');
  });
});

test('rejects mismatched bilingual changelog versions', () => {
  withTempWebsite((root, base) => {
    writeFileSync(join(base, 'CHANGELOG.md'), '\uFEFF# Changelog\n\n## 2.0.0\n');
    writeFileSync(join(base, 'CHANGELOG.ja.md'), '# 更新履歴\n\n## 1.0.0\n');
  }, (root, base) => expect(() => prepareProductContent(base, root, 'owner/product')).toThrow('must match'));
});

test('strips BOM/leading blanks before H1 and allows trailing whitespace on version headings', () => {
  withTempWebsite((root, base) => {
    writeFileSync(join(base, 'CHANGELOG.ja.md'), '\uFEFF\n# 更新履歴\n\n## 1.2.3   \n\n- 修正\n');
  }, (root, base) => {
    prepareProductContent(base, root, 'owner/product');
    const output = readFileSync(join(root, 'content', 'changelog.md'), 'utf8');
    expect(output).not.toContain('# 更新履歴');
    expect(output).toContain('## 1.2.3\n\n[GitHubでリリースを見る](https://github.com/owner/product/releases/tag/v1.2.3)');
  });
});

test('rejects unsupported changelog version headings', () => {
  for (const heading of ['## v1.0.0', '## [1.0.0] - 2026-12-01']) {
    withTempWebsite((root, base) => {
      writeFileSync(join(base, 'CHANGELOG.ja.md'), `\uFEFF# 更新履歴\n\n${heading}\n`);
    }, (root, base) => {
      expect(() => prepareProductContent(base, root, 'owner/product')).toThrow('Unsupported changelog version heading');
    });
  }
});

test('rejects case-insensitive changelog collisions', () => {
  withTempWebsite((root, base) => {
    writeFileSync(join(base, 'CHANGELOG.ja.md'), '# 更新履歴\n\n## 1.0.0\n');
    writeFileSync(join(root, 'content', 'CHANGELOG.md'), '---\ntitle: Existing\n---\n');
  }, (root, base) => {
    expect(() => prepareProductContent(base, root, 'owner/product')).toThrow('already exists');
  });
});

test('rejects symlinked destination directories before writing', () => {
  withTempWebsite((root, base) => {
    const external = join(base, 'external-content');
    mkdirSync(external, { recursive: true });
    writeFileSync(join(external, 'index.md'), '---\ntitle: External\n---\n');
    rmSync(join(root, 'content'), { recursive: true, force: true });
    symlinkSync(external, join(root, 'content'));
    writeFileSync(join(base, 'CHANGELOG.ja.md'), '# 更新履歴\n\n## 1.0.0\n');
  }, (root, base) => {
    expect(() => prepareProductContent(base, root, 'owner/product')).toThrow('Symlink is not allowed');
    expect(existsSync(join(base, 'external-content', 'changelog.md'))).toBe(false);
  });
});

test('ignores version headings inside fenced examples', () => {
  withTempWebsite((root, base) => {
    mkdirSync(join(root, 'content', 'en'));
    writeFileSync(join(root, 'content', 'en', 'index.md'), '---\ntitle: English\n---\n');
    writeFileSync(join(base, 'CHANGELOG.md'), '\uFEFF# Changelog\n\n## 1.0.0\n\n~~~md\n## v9.9.9\n## 8.8.8\n~~~\n');
    writeFileSync(join(base, 'CHANGELOG.ja.md'), '# 更新履歴\n\n## 1.0.0\n');
  }, (root, base) => {
    prepareProductContent(base, root, 'owner/product');
    const output = readFileSync(join(root, 'content', 'en', 'changelog.md'), 'utf8');
    expect(output).toContain('~~~md\n## v9.9.9\n## 8.8.8\n~~~');
    expect(output).toContain('/releases/tag/v1.0.0');
    expect(output).not.toContain('/releases/tag/v8.8.8');
  });
});
