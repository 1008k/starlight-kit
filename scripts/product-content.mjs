import { fromMarkdown } from 'mdast-util-from-markdown';
import { constants, lstatSync, readdirSync, readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';

const versionHeading = /^## (\d+\.\d+\.\d+(?:-[\w.-]+)?)[ \t]*$/;
const versionLikeHeading = /^## (?:v|\[)?\d+\.\d+/;

function headings(source, path) {
  const tree = fromMarkdown(source);
  function validate(node) {
    if (['link', 'image', 'definition'].includes(node.type) && !/^[a-z][a-z0-9+.-]*:/i.test(node.url)) {
      throw new Error('Use absolute URLs in changelog: ' + path + ': ' + node.url);
    }
    for (const child of node.children ?? []) validate(child);
  }
  validate(tree);
  return tree.children.flatMap((node) => {
    if (node.type !== 'heading' || node.depth !== 2) return [];
    const raw = source.slice(node.position.start.offset, node.position.end.offset);
    const version = raw.match(versionHeading);
    if (version) return [{ version: version[1], start: node.position.start.offset, end: node.position.end.offset }];
    if (versionLikeHeading.test(raw)) throw new Error('Unsupported changelog version heading (expected "## X.Y.Z"): ' + path);
    return [];
  });
}

function versions(source, path) {
  return headings(source, path).map(({ version }) => version);
}

function optionalFile(path) {
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (!stat) return false;
  if (!stat.isFile()) throw new Error('Expected a regular file: ' + path);
  return true;
}

function assertRealDirectory(path) {
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (!stat) return;
  if (stat.isSymbolicLink()) throw new Error('Symlink is not allowed: ' + path);
  if (!stat.isDirectory()) throw new Error('Expected a directory: ' + path);
}

export function prepareProductContent(source, website, repository) {
  if (repository && (!/^[\w.-]+\/[\w.-]+$/.test(repository) || repository.split('/').some((part) => part === '.' || part === '..'))) throw new Error('Invalid repository');
  for (const path of [
    website,
    join(website, 'content'),
    join(website, 'content', 'en'),
    join(website, 'public'),
    join(website, 'public', 'assets'),
  ]) {
    assertRealDirectory(path);
  }
  assertRealDirectory(source);
  assertRealDirectory(join(source, 'assets'));
  const en = join(source, 'CHANGELOG.md');
  const ja = join(source, 'CHANGELOG.ja.md');
  const english = optionalFile(en) ? readFileSync(en, 'utf8').replace(/^\uFEFF/, '') : undefined;
  const japanese = optionalFile(ja) ? readFileSync(ja, 'utf8').replace(/^\uFEFF/, '') : undefined;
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
    let markdown = body.replace(/^(?:\r?\n)*# .+\r?\n+/, '');
    if (repository) {
      for (const { version, start, end } of headings(markdown, locale || 'ja').reverse()) {
        markdown = markdown.slice(0, start) + '## ' + version + '\n\n[' + link + '](https://github.com/' + repository + '/releases/tag/v' + version + ')' + markdown.slice(end);
      }
    }
    writeFileSync(join(directory, 'changelog.md'), `---\ntitle: ${title}\nsidebar:\n  order: 100\n---\n\n${markdown}`, { flag: 'wx' });
  }
  for (const name of ['logo-icon.svg', 'logo-horizontal.svg', 'eyecatch.webp']) {
    const asset = join(source, 'assets', name);
    if (!optionalFile(asset)) continue;
    const target = join(website, 'public', 'assets', name);
    if (optionalFile(target)) continue;
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(asset, target, constants.COPYFILE_EXCL);
  }
}
