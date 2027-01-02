import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const kit = fileURLToPath(new URL('../', import.meta.url));
export function files(root, prefix = '') {
  if (!existsSync(root)) return [];
  const stat = lstatSync(root);
  if (stat.isSymbolicLink()) throw new Error('Symlink is not allowed: ' + root);
  if (!stat.isDirectory()) throw new Error('Expected a directory: ' + root);
  return readdirSync(root, { withFileTypes: true }).flatMap((entry) => {
    const path = join(prefix, entry.name);
    if (entry.isDirectory()) return files(join(root, entry.name), path);
    if (entry.isFile()) return [path];
    throw new Error('Unsupported file in website: ' + path);
  });
}

function isHiddenPath(path) {
  return path.split(sep).some((part) => part.startsWith('.'));
}

const allowedSiteKeys = new Set(['title', 'brand', 'logo', 'accent']);

export function website(env = process.env, { preparing = false } = {}) {
  const root = resolve(env.KIT_WEBSITE ?? join(kit, 'examples/single/website'));
  if (!existsSync(root)) throw new Error('Website directory does not exist: ' + root);
  const rootStat = lstatSync(root);
  if (rootStat.isSymbolicLink()) throw new Error('Website root cannot be a symlink');
  if (!rootStat.isDirectory()) throw new Error('Website root must be a directory: ' + root);
  const content = join(root, 'content');
  const publicDir = join(root, 'public');
  const pages = files(content).filter((path) => /\.(md|mdx)$/.test(path) && !path.split(sep).some((part) => part.startsWith('_') || part.startsWith('.')));
  if (!pages.length) throw new Error('No Markdown or MDX pages in ' + content);
  const assets = files(publicDir).filter((path) => !isHiddenPath(path));
  const configPath = join(root, 'site.json');
  if (existsSync(configPath) && !lstatSync(configPath).isFile()) throw new Error('site.json must be a regular file');
  const config = existsSync(configPath) ? JSON.parse(readFileSync(configPath, 'utf8')) : {};
  if (!config || typeof config !== 'object' || Array.isArray(config)) throw new Error('site.json must be an object');
  for (const key of Object.keys(config)) {
    if (!allowedSiteKeys.has(key)) throw new Error('Unknown key in site.json: ' + key);
  }
  const repository = env.KIT_REPOSITORY ?? env.GITHUB_REPOSITORY;
  if (repository && (!/^[\w.-]+\/[\w.-]+$/.test(repository) || repository.split('/').some((part) => part === '.' || part === '..'))) throw new Error('Invalid KIT_REPOSITORY');
  if (config.title !== undefined && (typeof config.title !== 'string' || !config.title.trim())) throw new Error('title must be a non-empty string');
  if (config.brand !== undefined && config.brand !== 'happas' && config.brand !== 'none') throw new Error('brand must be happas or none');
  if (config.accent !== undefined && (typeof config.accent !== 'string' || !/^#[0-9a-f]{6}$/i.test(config.accent))) throw new Error('accent must be a six-digit HEX color');
  let logo;
  const logoSetting = config.logo ?? (config.brand !== 'happas' && assets.includes(join('assets', 'logo-icon.svg')) ? 'assets/logo-icon.svg' : undefined);
  if (logoSetting !== undefined) {
    if (typeof logoSetting !== 'string' || isAbsolute(logoSetting) || (!preparing && !assets.includes(logoSetting.split('/').join(sep)))) throw new Error('logo must identify a regular file in website/public');
    const logoPath = join(publicDir, logoSetting);
    const rel = relative(kit, logoPath).split(sep).join('/');
    logo = isAbsolute(rel) ? logoPath : rel.startsWith('.') ? rel : './' + rel;
  } else if (config.brand === 'happas') {
    logo = './src/happas.webp';
  }
  const site = env.KIT_SITE ? new URL(env.KIT_SITE) : undefined;
  if (site && (!['http:', 'https:'].includes(site.protocol) || site.pathname !== '/' || site.search || site.hash || site.username || site.password)) throw new Error('KIT_SITE must be an HTTP(S) origin');
  const base = (env.KIT_BASE ?? '/').replace(/\/$/, '') || '/';
  if (!/^\/(?:[\w-][\w.-]*(?:\/[\w-][\w.-]*)*)?$/.test(base)) throw new Error('Invalid KIT_BASE');
  return { root, content, publicDir, assets, pages, repository, site, base, logo, brand: config.brand, accent: config.accent, title: config.title ?? repository?.split('/')[1] ?? 'Starlight Kit' };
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
