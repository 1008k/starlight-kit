import { existsSync, lstatSync, readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';

const versionHeading = /^## (\d+\.\d+\.\d+(?:-[\w.-]+)?)\r?$/gm;
const versions = (source) => [...source.matchAll(versionHeading)].map((match) => match[1]);

function optionalFile(path) {
  if (!existsSync(path)) return false;
  if (!lstatSync(path).isFile()) throw new Error('Expected a regular file: ' + path);
  return true;
}

export function prepareProductContent(source, website, repository) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repository) || repository.split('/').some((part) => part === '.' || part === '..')) throw new Error('Invalid repository');
  const en = join(source, 'CHANGELOG.md');
  const ja = join(source, 'CHANGELOG.ja.md');
  const english = optionalFile(en) ? readFileSync(en, 'utf8') : undefined;
  const japanese = optionalFile(ja) ? readFileSync(ja, 'utf8') : undefined;
  if (english !== undefined && japanese !== undefined && JSON.stringify(versions(english)) !== JSON.stringify(versions(japanese))) {
    throw new Error('English and Japanese changelog versions must match');
  }
  for (const [body, locale, title, link] of [
    [japanese, '', '更新履歴', 'GitHubでリリースを見る'],
    [english, 'en', 'Changelog', 'View release on GitHub'],
  ]) {
    if (body === undefined) continue;
    const directory = join(website, 'content', locale);
    if (!['index.md', 'index.mdx'].some((name) => optionalFile(join(directory, name)))) continue;
    if (['changelog.md', 'changelog.mdx', 'changelog'].some((name) => existsSync(join(directory, name)))) throw new Error('Changelog page already exists: ' + directory);
    const markdown = body.replace(/^# .+\r?\n+/, '').replace(versionHeading, (_, version) =>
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
