import { render } from 'preact';
import { useState, useEffect, useRef } from 'preact/hooks';
import '@fontsource-variable/anybody/standard.css';
import '@fontsource-variable/instrument-sans/wght.css';
import './styles.css';
import Accueil from './pages/Accueil.jsx';

import './salle.css';
import './gestes.css';
import { aimanter } from './lib/gestes.jsx';
import './legal.css';
import './discussion.css';
import { cheminActuel } from './lib/base.js';
import { entete, estConnue } from './lib/entetes.js';
import { compterPage } from './lib/mesure.js';
import Bandeau from './components/Bandeau.jsx';
import BandeauTest from './components/BandeauTest.jsx';

const pages = [
  [/^\/compte$/, () => import('./pages/Compte.jsx')],
  [/^\/catalogues$/, () => import('./pages/Catalogues.jsx')],
  [/^\/catalogue\/(\w+)$/, () => import('./pages/Catalogue.jsx')],
  [/^\/reservation$/, () => import('./pages/Reservation.jsx')],
  [/^\/table\/([\w-]+)$/, () => import('./pages/Table.jsx')],
  [/^\/suivi\/([\w-]+)$/, () => import('./pages/Suivi.jsx')],
  [/^\/livreur$/, () => import('./pages/Livreur.jsx')],
  [/^\/confidentialite$/, () => import('./pages/Confidentialite.jsx')],
  [/^\/conditions$/, () => import('./pages/Conditions.jsx')],
  [/^\/gerant$/, () => import('./pages/Gerant.jsx')],
];

function Appli() {
  const [chemin, setChemin] = useState(cheminActuel());
  const [Page, setPage] = useState(null);
  useEffect(() => { const f = () => setChemin(cheminActuel()); addEventListener('popstate', f); return () => removeEventListener('popstate', f); }, []);
  const connue = estConnue(chemin), trouve = connue ? pages.find(([re]) => re.test(chemin)) : [/^404$/, () => import('./pages/Introuvable.jsx')], type = trouve?.[0].source, vu = useRef(null);
  useEffect(() => {
    // D'un catalogue à l'autre, la page reste : l'onglet glisse et le titre se transforme.
    const meme = vu.current === type && type?.startsWith('^\\/catalogue\\/'); vu.current = type;
    if (!location.hash) scrollTo({ top: 0, behavior: 'instant' }); if (meme) return; setPage(null); let la = true;
    if (trouve) trouve[1]().then((m) => { if (la) setPage({ type, C: m.default }); });
    return () => { la = false; };
  }, [chemin]);
  useEffect(() => { const e = entete(chemin); document.title = e.titre; document.querySelector('meta[name=description]')?.setAttribute('content', e.description); compterPage(chemin); }, [chemin]);
  if (!trouve) return <Accueil />;
  // Le composant n'est rendu que pour l'adresse qui l'a chargé, jamais avec celle de la page suivante.
  const C = Page?.type === type ? Page.C : null;
  return C ? <C key={type.startsWith('^\\/catalogue\\/') ? type : chemin} token={trouve[0].exec(chemin)?.[1]} /> : <div class="attente" role="status">Chargement…</div>;
}
aimanter();
render(<><BandeauTest /><Appli /><Bandeau /></>, document.getElementById('app'));
