import { render } from 'preact';
import { useState, useEffect, useRef } from 'preact/hooks';
import '@fontsource-variable/anybody/standard.css';
import '@fontsource-variable/instrument-sans/wght.css';
import './styles.css';
import Accueil from './pages/Accueil.jsx';

import './salle.css';
import './gestes.css';
import { aimanter } from './lib/gestes.jsx';
import { cheminActuel, DEMO } from './lib/base.js';

const pages = [
  [/^\/compte$/, () => import('./pages/Compte.jsx')],
  [/^\/catalogues$/, () => import('./pages/Catalogues.jsx')],
  [/^\/catalogue\/(\w+)$/, () => import('./pages/Catalogue.jsx')],
  [/^\/reservation$/, () => import('./pages/Reservation.jsx')],
  [/^\/table\/([\w-]+)$/, () => import('./pages/Table.jsx')],
  [/^\/suivi\/([\w-]+)$/, () => import('./pages/Suivi.jsx')],
  [/^\/livreur$/, () => import('./pages/Livreur.jsx')],
  [/^\/cuisine$/, () => import('./pages/Cuisine.jsx')],
];

function Appli() {
  const [chemin, setChemin] = useState(cheminActuel());
  const [Page, setPage] = useState(null);
  useEffect(() => { const f = () => setChemin(cheminActuel()); addEventListener('popstate', f); return () => removeEventListener('popstate', f); }, []);
  const trouve = pages.find(([re]) => re.test(chemin)), type = trouve?.[0].source, vu = useRef(null);
  useEffect(() => {
    // D'un catalogue à l'autre, la page reste : l'onglet glisse et le titre se transforme.
    const meme = vu.current === type && type?.startsWith('^\\/catalogue\\/'); vu.current = type;
    if (!location.hash) scrollTo({ top: 0, behavior: 'instant' }); if (meme) return; setPage(null); let la = true;
    if (trouve) trouve[1]().then((m) => { if (la) setPage({ type, C: m.default }); });
    return () => { la = false; };
  }, [chemin]);
  if (!trouve) return <Accueil />;
  // Le composant n'est rendu que pour l'adresse qui l'a chargé, jamais avec celle de la page suivante.
  const C = Page?.type === type ? Page.C : null;
  return C ? <C key={type.startsWith('^\\/catalogue\\/') ? type : chemin} token={trouve[0].exec(chemin)[1]} /> : <div class="attente" role="status">Chargement…</div>;
}
// Prévient une fois par visite : la version en ligne n'est reliée à aucun restaurant.
function AvisDemo() {
  const [vu, setVu] = useState(() => { try { return sessionStorage.getItem('kfc.avis') === 'oui'; } catch { return false; } });
  if (vu) return null;
  return <aside class="avis-demo" aria-label="Démonstration"><p><b>Ceci est une démonstration.</b> Aucune commande ne part vers un restaurant. Le nom et le numéro que vous tapez restent sur ce téléphone.</p><button onClick={() => { try { sessionStorage.setItem('kfc.avis', 'oui'); } catch { /* rien */ } setVu(true); }}>Compris</button></aside>;
}
aimanter();
render(<><Appli />{DEMO && <AvisDemo />}</>, document.getElementById('app'));
