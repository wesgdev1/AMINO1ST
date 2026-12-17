// @ts-check
import { defineConfig } from 'astro/config';
import node from '@astrojs/node';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';

// Dominio público: SITE_URL (Docker lo pasa como ARG).
const SITE = process.env.SITE_URL || 'https://amino1st.com';

export default defineConfig({
  site: SITE,
  trailingSlash: 'never',
  // Páginas pre-renderadas por defecto; las que leen productos del API usan `prerender = false`
  // o server islands. Express monta el handler (modo middleware) en el mismo servicio que el API.
  output: 'static',
  adapter: node({ mode: 'middleware' }),
  integrations: [
    sitemap({ filter: (page) => !['/verify', '/admin', '/order', '/track', '/account'].some((p) => page.includes(p)) }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
