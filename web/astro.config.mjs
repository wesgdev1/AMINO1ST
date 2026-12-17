// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';

// Dominio público: SITE_URL, o la URL que asigna Render (RENDER_EXTERNAL_URL) mientras no haya dominio propio.
const SITE = process.env.SITE_URL || process.env.RENDER_EXTERNAL_URL || 'https://aminoone.co';

export default defineConfig({
  site: SITE,
  trailingSlash: 'never',
  integrations: [
    sitemap({ filter: (page) => !['/verificacion', '/admin', '/pedido', '/seguimiento', '/cuenta'].some((p) => page.includes(p)) }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
