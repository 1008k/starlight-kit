import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { docsSchema } from '@astrojs/starlight/schema';
import { website } from '../scripts/website.mjs';

export const collections = {
  docs: defineCollection({
    loader: glob({ base: website().content, pattern: ['**/*.{md,mdx}', '!**/_*/**', '!**/_*.{md,mdx}'] }),
    schema: docsSchema(),
  }),
};
