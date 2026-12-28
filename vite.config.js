import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import preact from '@preact/preset-vite';
import { ENTETES, entete } from './src/lib/entetes.js';

const echapper = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
/** Écrit un fichier HTML par page, avec son titre, sa description et son aperçu, puis robots.txt et sitemap.xml. */
function pages({ site, demo, dossier }) {
  const remplir = (html, chemin) => {
    const e = entete(chemin), t = echapper(demo ? `${e.titre} (démonstration)` : e.titre), d = echapper(e.description), url = site && site + chemin.slice(1);
    const m = (cle, v, attr = 'property') => `<meta ${attr}="${cle}" content="${v}">`;
    const tetes = [
      m('og:type', 'website'), m('og:site_name', demo ? 'KFC Abidjan (démonstration)' : 'KFC Abidjan'), m('og:locale', 'fr_CI'), m('og:title', t), m('og:description', d),
      m('og:image', `${site || '/'}apercu.jpg`), m('og:image:width', 1200), m('og:image:height', 630), m('og:image:alt', 'Seau de poulet croustillant KFC sur fond rouge'), m('twitter:card', 'summary_large_image', 'name'),
      ...(url && chemin !== '/404' ? [`<link rel="canonical" href="${url}">`, m('og:url', url)] : []),
      ...(demo || e.prive ? [m('robots', 'noindex', 'name')] : []),
      ...(site ? ['<meta http-equiv="Content-Security-Policy" content="upgrade-insecure-requests">', "<script>if(location.protocol==='http:'&&!/^(localhost$|127\\.|192\\.168\\.|10\\.)/.test(location.hostname))location.replace('https'+location.href.slice(4))</script>"] : []),
    ];
    return html.replace('__TITRE__', t).replace('__DESCRIPTION__', d).replace('<!--entete-->', tetes.join('\n'));
  };
  let construit = false;
  return {
    name: 'pages', configResolved: (c) => { construit = c.command === 'build'; },
    transformIndexHtml: (html, ctx) => (construit ? html : remplir(html, new URL(ctx.originalUrl || '/', 'http://x').pathname)),
    closeBundle() {
      if (!construit) return;
      const modele = readFileSync(`${dossier}/index.html`, 'utf8'), ecrire = (f, t) => { mkdirSync(dirname(`${dossier}/${f}`), { recursive: true }); writeFileSync(`${dossier}/${f}`, t); };
      for (const c of Object.keys(ENTETES)) ecrire(c === '/' ? 'index.html' : `${c.slice(1)}.html`, remplir(modele, c));
      ecrire('robots.txt', `User-agent: *\n${demo ? 'Allow: /' : 'Disallow: /api/\nDisallow: /cuisine\nDisallow: /livreur\nDisallow: /suivi/\nDisallow: /table/'}\n${site ? `\nSitemap: ${site}sitemap.xml\n` : ''}`);
      if (site) ecrire('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${Object.keys(ENTETES).filter((c) => !entete(c).prive).map((c) => `  <url><loc>${site}${c.slice(1)}</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod></url>`).join('\n')}\n</urlset>\n`);
      else console.warn('SITE_URL absent : pas de sitemap ni d’adresse absolue pour les aperçus. Exemple : SITE_URL=https://mon-site.ci/');
      if (demo) ecrire('.nojekyll', '');
    },
  };
}

// « npm run build » : l'appli complète, servie par server/index.mjs.
// « npm run demo »  : la démonstration sans serveur, pour GitHub Pages (dossier dist-demo).
export default defineConfig(({ mode }) => {
  const demo = mode === 'demo', brut = process.env.SITE_URL || process.env.RENDER_EXTERNAL_URL || loadEnv(mode, process.cwd(), '').SITE_URL, site = brut ? brut.replace(/\/*$/, '/') : '', dossier = demo ? 'dist-demo' : 'dist';
  return { base: demo ? new URL(site).pathname : '/', plugins: [preact(), pages({ site, demo, dossier })], build: { target: 'es2022', chunkSizeWarningLimit: 1200, outDir: dossier } };
});
