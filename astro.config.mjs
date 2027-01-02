import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import sitemap from '@astrojs/sitemap';
import { copyFileSync, mkdirSync, existsSync, lstatSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkAssetCollisions, requireHomepage, files, website } from './scripts/website.mjs';

const input = website();
const dev = process.argv.includes('dev');
const multilingual = input.pages.some((path) => /^en[/\\]/.test(path));
// A translated landing is not a separate documentation page.
const hasDocs = input.pages.some((path) => !/^(?:en[/\\])?(?:index|404)\.mdx?$/.test(path));
const image = input.site && input.assets.includes(join('assets', 'eyecatch.webp'))
  ? new URL(input.base.replace(/\/$/, '') + '/assets/eyecatch.webp', input.site).href
  : undefined;
const nativeLocales = multilingual
  ? { defaultLocale: 'root', locales: { root: { label: '日本語', lang: 'ja' }, en: { label: 'English', lang: 'en' } } }
  : { defaultLocale: 'root', locales: { root: { label: '日本語', lang: 'ja' } } };

export default defineConfig({
  site: input.site?.origin,
  base: input.base,
  // Intentionally nonexistent on build to disable Astro's default public copy;
  // assets are verified for collisions and copied in astro:build:done instead.
  publicDir: dev ? input.publicDir : './src/empty-public',
  vite: {
    resolve: {
      alias: [
        // Match only the public barrel export, not Starlight's internal component subpaths.
        { find: /^@astrojs\/starlight\/components$/, replacement: fileURLToPath(import.meta.resolve('@astrojs/starlight/components')) },
      ],
    },
    server: { fs: { allow: [fileURLToPath(new URL('./', import.meta.url)), input.root] } },
  },
  integrations: [
    sitemap({
      // Starlight falls back to the Japanese page for untranslated routes.
      // The HTML supplies real alternates; do not synthesize a second set in XML.
      filter: (value) => {
        const path = new URL(value).pathname.slice(input.base === "/" ? 1 : input.base.length + 1);
        const page = fileURLToPath(new URL("./dist/" + path + (path.endsWith("/") || !path ? "index.html" : ""), import.meta.url));
        return !(existsSync(page) && lstatSync(page).isFile()) || !/<meta name="robots" content="noindex"/.test(readFileSync(page, "utf8"));
      },
    }),
    starlight({
      title: input.title,
      ...nativeLocales,
      routeMiddleware: "./src/translation.ts",
      components: {
        MarkdownContent: './src/MarkdownContent.astro',
        Footer: './src/Footer.astro',
        ...(multilingual ? { Header: './src/Header.astro', LanguageSelect: './src/LanguageSwitch.astro' } : {}),
      },
      ...(input.assets.includes(join('assets', 'logo-icon.svg')) ? { favicon: '/assets/logo-icon.svg' } : {}),
      ...(input.logo ? { logo: { src: input.logo } } : {}),
      customCss: ['./src/site.css', ...(input.brand === 'happas' ? ['./src/happas.css'] : [])],
      head: [
        ...(image ? [{ tag: 'meta', attrs: { property: 'og:image', content: image } }, { tag: 'meta', attrs: { name: 'twitter:image', content: image } }] : []),
        ...(input.accent ? [{ tag: 'style', content: `
:root, ::backdrop {
  --sl-color-accent-low: color-mix(in srgb, ${input.accent} 20%, #000);
  --sl-color-accent: color-mix(in srgb, ${input.accent} 55%, #fff);
  --sl-color-accent-high: color-mix(in srgb, ${input.accent} 25%, #fff);
}
:root[data-theme='light'], [data-theme='light'] ::backdrop {
  --sl-color-accent-low: color-mix(in srgb, ${input.accent} 15%, #fff);
  --sl-color-accent: color-mix(in srgb, ${input.accent} 45%, #000);
  --sl-color-accent-high: color-mix(in srgb, ${input.accent} 25%, #000);
}
` }] : []),
      ],
      ...(input.repository ? { social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/' + input.repository }] } : {}),
      ...(!hasDocs ? { sidebar: [], pagefind: false, tableOfContents: false, pagination: false } : {}),
    }),
    {
      name: 'starlight-kit-public',
      hooks: {
        'astro:build:done': ({ dir }) => {
          const output = fileURLToPath(dir);
          const assets = input.assets;
          const generated = files(output);
          requireHomepage(generated);
          checkAssetCollisions(generated, assets);
          for (const asset of assets) {
            const target = join(output, asset);
            mkdirSync(dirname(target), { recursive: true });
            copyFileSync(join(input.publicDir, asset), target);
          }
        },
      },
    },
  ],
});
