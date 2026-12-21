import { getCollection } from 'astro:content';
import { defineRouteMiddleware } from '@astrojs/starlight/route-data';

export const onRequest = defineRouteMiddleware(async ({ locals }) => {
  const route = locals.starlightRoute;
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

  const slug = route.locale === 'en' ? route.id.replace(/^en\/?/, '') : route.id;
  const otherId = route.locale === 'en' ? slug || 'index' : slug ? 'en/' + slug : 'en';
  const [alternate] = await getCollection('docs', ({ id, data }) => id === otherId && (!import.meta.env.PROD || !data.draft));
  if (!alternate) {
    route.head = route.head.filter((entry) => !alternates.includes(entry));
  }
});
