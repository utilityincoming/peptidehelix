import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://peptidehelix.com',
  output: 'static',
  trailingSlash: 'never',
  build: { format: 'file', inlineStylesheets: 'never' },
  integrations: [sitemap({ filter: (page) => !page.endsWith('/404') && !page.includes('/embed/') && !page.endsWith('/brand') })],
  vite: {
    plugins: [tailwindcss()],
    // Never inline scripts: CSP is script-src 'self' with no 'unsafe-inline'.
    build: { assetsInlineLimit: 0 },
  },
});
