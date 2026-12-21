import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const kit = fileURLToPath(new URL('../', import.meta.url));
export function files(root, prefix = '') {
  if (!existsSync(root)) return [];
  if (lstatSync(root).isSymbolicLink()) throw new Error('Symlink is not allowed: ' + root);
  return readdirSync(root, { withFileTypes: true }).flatMap((entry) => {
    const path = join(prefix, entry.name);
    if (entry.isDirectory()) return files(join(root, entry.name), path);
    if (entry.isFile()) return [path];
    throw new Error('Unsupported file in website: ' + path);
  });
}

export function website(env = process.env) {
  const root = resolve(env.KIT_WEBSITE ?? join(kit, 'examples/single/website'));
  if (lstatSync(root).isSymbolicLink()) throw new Error('Website root cannot be a symlink');
  const content = join(root, 'content');
  const publicDir = join(root, 'public');
  const pages = files(content).filter((path) => /\.(md|mdx)$/.test(path) && !path.split(sep).some((part) => part.startsWith('_') || part.startsWith('.')));
  if (!pages.length) throw new Error('No Markdown or MDX pages in ' + content);
  const assets = files(publicDir);
  const configPath = join(root, 'site.json');
  if (existsSync(configPath) && !lstatSync(configPath).isFile()) throw new Error('site.json must be a regular file');
  const config = existsSync(configPath) ? JSON.parse(readFileSync(configPath, 'utf8')) : {};
  if (!config || typeof config !== 'object' || Array.isArray(config)) throw new Error('site.json must be an object');
  const repository = env.KIT_REPOSITORY ?? env.GITHUB_REPOSITORY;
  if (repository && !/^[\w.-]+\/[\w.-]+$/.test(repository)) throw new Error('Invalid KIT_REPOSITORY');
  if (config.title !== undefined && (typeof config.title !== 'string' || !config.title.trim())) throw new Error('title must be a non-empty string');
  if (config.brand !== undefined && config.brand !== 'happas' && config.brand !== 'none') throw new Error('brand must be happas or none');
  let logo;
  if (config.logo !== undefined) {
    if (typeof config.logo !== 'string' || isAbsolute(config.logo) || !assets.includes(config.logo.split('/').join(sep))) throw new Error('logo must identify a regular file in website/public');
    logo = './' + relative(kit, join(publicDir, config.logo)).split(sep).join('/');
  } else if (config.brand === 'happas') {
    logo = './src/happas.webp';
  }
  const site = env.KIT_SITE ? new URL(env.KIT_SITE) : undefined;
  if (site && (!['http:', 'https:'].includes(site.protocol) || site.pathname !== '/' || site.search || site.hash || site.username || site.password)) throw new Error('KIT_SITE must be an HTTP(S) origin');
  const base = (env.KIT_BASE ?? '/').replace(/\/$/, '') || '/';
  if (!/^\/(?:[\w-][\w.-]*(?:\/[\w-][\w.-]*)*)?$/.test(base)) throw new Error('Invalid KIT_BASE');
  return { root, content, publicDir, assets, pages, repository, site, base, logo, brand: config.brand, title: config.title ?? repository?.split('/')[1] ?? 'Starlight Kit' };
}

export function requireHomepage(generated) {
  if (!generated.includes('index.html')) {
    throw new Error('Missing generated homepage: add a published website/content/index.md or index.mdx');
  }
}

export function checkAssetCollisions(generated, assets) {
  const paths = new Set(generated);
  const directories = new Set();
  const parents = (path) => path.split(sep).slice(0, -1).map((_, i, parts) => parts.slice(0, i + 1).join(sep));
  for (const path of generated) for (const parent of parents(path)) directories.add(parent);
  for (const path of assets) {
    if (paths.has(path) || directories.has(path) || parents(path).some((parent) => paths.has(parent))) {
      throw new Error('Public asset conflicts with generated output: ' + path);
    }
  }
}
