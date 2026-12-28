import { copyFileSync, writeFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

// « npm run build » : l'appli complète, servie par server/index.mjs.
// « npm run demo »  : la démonstration sans serveur, pour GitHub Pages (dossier dist-demo).
const pages = {
  name: 'pages-demo',
  transformIndexHtml: () => [{ tag: 'meta', attrs: { name: 'robots', content: 'noindex, nofollow' }, injectTo: 'head' }],
  closeBundle() { copyFileSync('dist-demo/index.html', 'dist-demo/404.html'); writeFileSync('dist-demo/.nojekyll', ''); },
};
export default defineConfig(({ mode }) => ({
  base: mode === 'demo' ? process.env.BASE || '/kfc-abidjan/' : '/',
  plugins: [preact(), ...(mode === 'demo' ? [pages] : [])],
  build: { target: 'es2022', chunkSizeWarningLimit: 1200, outDir: mode === 'demo' ? 'dist-demo' : 'dist' },
}));
