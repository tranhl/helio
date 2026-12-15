import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  // Relative URLs, so the built site works from any folder (GitHub Pages serves it from /<repo>/).
  base: './',
  plugins: [svelte()],
  // GitHub Pages deploys this folder (see .github/workflows/ci.yml). Two pages: the app, and the
  // component gallery (ui.html), which nothing in the app links to.
  build: {
    outDir: '_site',
    rolldownOptions: {
      input: {
        index: fileURLToPath(new URL('index.html', import.meta.url)),
        ui: fileURLToPath(new URL('ui.html', import.meta.url)),
      },
    },
  },
  server: { port: 8765, strictPort: true },
  preview: { port: 8765, strictPort: true },
});
