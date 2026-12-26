import { getCollection } from 'astro:content';
import type { StarlightRouteData } from '@astrojs/starlight/route-data';

type Item = StarlightRouteData['sidebar'][number];
type Link = Extract<Item, { type: 'link' }>;
type Node = { key: string; order: number } & ({ link: Link } | { children: Node[] });
type Page = Pick<StarlightRouteData, 'sidebar' | 'pagination' | 'hasSidebar' | 'entry' | 'locale'>;

function links(items: Item[]): Link[] {
  return items.flatMap((item) => item.type === 'link' ? [item] : links(item.entries));
}

function add(tree: Node[], dirs: string[], item: Node) {
  const [key, ...rest] = dirs;
  if (key === undefined) {
    tree.push(item);
    return;
  }
  let group = tree.find((node) => 'children' in node && node.key === key);
  if (!group || !('children' in group)) {
    group = { key, order: item.order, children: [] };
    tree.push(group);
  }
  group.order = Math.min(group.order, item.order);
  add(group.children, rest, item);
}

function render(tree: Node[], collator: Intl.Collator): Item[] {
  return tree
    .sort((a, b) => a.order - b.order || collator.compare(a.key, b.key))
    .map((node) => 'link' in node ? node.link : {
      type: 'group',
      label: node.key,
      collapsed: false,
      badge: undefined,
      entries: render(node.children, collator),
    });
}

function withBase(href: string, base: string): string {
  if (!base || !href.startsWith('/') || href.startsWith('//')) return href;
  if (href === base || href.startsWith(base + '/') || href.startsWith(base + '?') || href.startsWith(base + '#')) return href;
  return base + href;
}

function pageLink(link: Link | undefined, override: Page['entry']['data']['prev'], base: string): Link | undefined {
  if (override === false) return;
  if (typeof override === 'object') {
    const href = override.link ? withBase(override.link, base) : link?.href;
    if (link) return { ...link, label: override.label ?? link.label, href: href ?? link.href, attrs: {} };
    if (href && override.label) {
      return { type: 'link', href, label: override.label, attrs: {}, badge: undefined, isCurrent: false };
    }
  }
  return link && typeof override === 'string' ? { ...link, label: override } : link;
}

export async function normalizeNavigation(route: Page) {
  if (!route.sidebar.length) {
    route.hasSidebar = false;
    return;
  }

  // Workaround for Starlight 0.43 assuming src/content/docs for sidebar grouping.
  // Remove once custom collection roots are supported upstream and preserve
  // native links and physical file paths for MDX.
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const pathKey = (path: string) => {
    try {
      return decodeURI(path).replace(/\/$/, '').normalize();
    } catch {
      return path.replace(/\/$/, '').normalize();
    }
  };
  const byPath = new Map(links(route.sidebar).map((link) => [pathKey(link.href), link] as const));
  const tree: Node[] = [];
  const docs = await getCollection('docs', ({ id, data }) => {
    const english = id === 'en' || id.startsWith('en/');
    return english === (route.locale === 'en') && (!import.meta.env.PROD || !data.draft) && !data.sidebar.hidden;
  });
  const entries = docs.map(({ id, data }) => {
    const path = id === 'index' ? '' : id.replace(/\/index$/, '');
    const local = route.locale === 'en' ? path.replace(/^en(?:\/|$)/, '') : path;
    return { path, local, order: data.sidebar.order ?? Number.MAX_VALUE };
  });
  const sections = new Set(entries.flatMap(({ local }) => {
    const dirs = local.split('/').slice(0, -1);
    return dirs.map((_, index) => dirs.slice(0, index + 1).join('/'));
  }));
  for (const { path, local, order } of entries) {
    const link = byPath.get(pathKey(base + '/' + path));
    if (!link) continue;
    const segments = local.split('/');
    const dirs = sections.has(local) ? segments : segments.slice(0, -1);
    add(tree, dirs, { key: path, order, link });
  }

  route.sidebar = render(tree, new Intl.Collator(route.locale ?? 'ja'));
  route.hasSidebar &&= route.sidebar.length > 0;
  const ordered = links(route.sidebar);
  const current = ordered.findIndex((link) => link.isCurrent);
  route.pagination = {
    prev: pageLink(current > 0 ? ordered[current - 1] : undefined, route.entry.data.prev, base),
    next: pageLink(current === -1 ? undefined : ordered[current + 1], route.entry.data.next, base),
  };
}
