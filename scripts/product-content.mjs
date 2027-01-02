import { existsSync, lstatSync, readdirSync, readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';

const versionHeading = /^## (\d+\.\d+\.\d+(?:-[\w.-]+)?)[ \t]*\r?$/gm;
const versionLikeHeading = /^## (?:v|\[)?\d+\.\d+/gm;

function versions(source, path) {
  const matched = [...source.matchAll(versionHeading)].map((match) => match[1]);
  const candidates = [...source.matchAll(versionLikeHeading)];
  if (matched.length !== candidates.length) {
    throw new Error('Unsupported changelog version heading (expected "## X.Y.Z"): ' + path);
  }
  return matched;
}

function optionalFile(path) {
  if (!existsSync(path)) return false;
  if (!lstatSync(path).isFile()) throw new Error('Expected a regular file: ' + path);
  return true;
}

function assertRealDirectory(path) {
  if (!existsSync(path)) return;
  const stat = lstatSync(path);
  if (stat.isSymbolicLink()) throw new Error('Symlink is not allowed: ' + path);
  if (!stat.isDirectory()) throw new Error('Expected a directory: ' + path);
}

export function prepareProductContent(source, website, repository) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repository) || repository.split('/').some((part) => part === '.' || part === '..')) throw new Error('Invalid repository');
  for (const path of [
    website,
    join(website, 'content'),
    join(website, 'content', 'en'),
    join(website, 'public'),
    join(website, 'public', 'assets'),
  ]) {
    assertRealDirectory(path);
  }
  const en = join(source, 'CHANGELOG.md');
  const ja = join(source, 'CHANGELOG.ja.md');
  const english = optionalFile(en) ? readFileSync(en, 'utf8') : undefined;
  const japanese = optionalFile(ja) ? readFileSync(ja, 'utf8') : undefined;
  const englishVersions = english !== undefined ? versions(english, en) : undefined;
  const japaneseVersions = japanese !== undefined ? versions(japanese, ja) : undefined;
  if (englishVersions !== undefined && japaneseVersions !== undefined && JSON.stringify(englishVersions) !== JSON.stringify(japaneseVersions)) {
    throw new Error('English and Japanese changelog versions must match');
  }
  for (const [body, locale, title, link] of [
    [japanese, '', '更新履歴', 'GitHubでリリースを見る'],
    [english, 'en', 'Changelog', 'View release on GitHub'],
  ]) {
    if (body === undefined) continue;
    const directory = join(website, 'content', locale);
    if (!['index.md', 'index.mdx'].some((name) => optionalFile(join(directory, name)))) continue;
    if (readdirSync(directory).some((name) => ['changelog.md', 'changelog.mdx', 'changelog'].includes(name.toLowerCase()))) {
      throw new Error('Changelog page already exists: ' + directory);
    }
    const markdown = body.replace(/^\uFEFF?(?:\r?\n)*# .+\r?\n+/, '').replace(versionHeading, (_, version) =>
      `## ${version}\n\n[${link}](https://github.com/${repository}/releases/tag/v${version})`);
    writeFileSync(join(directory, 'changelog.md'), `---\ntitle: ${title}\nsidebar:\n  order: 100\n---\n\n${markdown}`, { flag: 'wx' });
  }
  for (const name of ['logo-icon.svg', 'logo-horizontal.svg', 'eyecatch.webp']) {
    const asset = join(source, 'assets', name);
    if (!optionalFile(asset)) continue;
    const target = join(website, 'public', 'assets', name);
    if (existsSync(target)) continue;
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(asset, target);
  }
}
