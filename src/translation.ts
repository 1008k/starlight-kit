import { getCollection } from 'astro:content';
import { defineRouteMiddleware } from '@astrojs/starlight/route-data';
import { normalizeNavigation } from './navigation';

export async function findCounterpart(route: { id: string; locale?: string }) {
  const english = route.locale === 'en';
  const slug = english ? route.id.replace(/^en(?:\/|$)/, '') : route.id;
  const id = english ? slug || 'index' : slug ? 'en/' + slug : 'en';
  const [entry] = await getCollection('docs', ({ id: candidate, data }) => candidate === id && (!import.meta.env.PROD || !data.draft));
  return entry;
}

export const onRequest = defineRouteMiddleware(async ({ locals }) => {
  const route = locals.starlightRoute;
  await normalizeNavigation(route);
  const alternates = route.head.filter(({ tag, attrs }) => tag === 'link' && attrs?.rel === 'alternate' && attrs.hreflang);
  if (!alternates.length) return;

  if (route.isFallback) {
    // The URL remains usable, but fallback content is not a separate translation.
    const original = alternates.find(({ attrs }) => attrs?.hreflang === 'x-default')?.attrs?.href;
    route.head = route.head.filter((entry) => !alternates.includes(entry) && entry.attrs?.name !== 'robots');
    route.head.push({ tag: 'meta', attrs: { name: 'robots', content: 'noindex' } });
    if (original) {
      for (const entry of route.head) {
        if (entry.attrs?.rel === 'canonical') entry.attrs.href = original;
        if (entry.attrs?.property === 'og:url') entry.attrs.content = original;
      }
    }
    return;
  }

  if (!(await findCounterpart(route))) {
    route.head = route.head.filter((entry) => !alternates.includes(entry));
  }
});
