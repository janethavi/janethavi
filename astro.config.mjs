import { defineConfig } from 'astro/config';
import tailwind from '@astrojs/tailwind';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  output: 'static',
  integrations: [
    tailwind(),
    // noindex pages stay out of the sitemap too: the 404 page, and /resources/ (plus its planners) while it's a draft.
    sitemap({
      filter: (page) =>
        !page.endsWith('/404/') && !page.endsWith('/404') && !page.includes('/resources/'),
    }),
  ],
  site: 'https://janethfernando.me',
});
