import { useEffect, useState } from 'preact/hooks';
import { api } from '../lib/api.js';
import { entete } from '../lib/entetes.js';
import { DEMO } from '../lib/base.js';

const titre = (p) => entete(p === '/suivi' ? '/suivi/x' : p === '/table' ? '/table/x' : p).titre.replace(', KFC Abidjan', '');
export default function Audience() {
  const [d, setD] = useState(null), [err, setErr] = useState('');
  useEffect(() => { api('equipe/audience').then(setD).catch((e) => setErr(e.message)); }, []);
  if (!d) return <section class="reglages">{err ? <p class="erreur">{err}</p> : <p role="status">Chargement…</p>}</section>;
  const somme = (n) => d.lignes.filter((l) => l.nom === n).reduce((t, l) => t + l.n, 0), jours = [...new Set(d.lignes.map((l) => l.jour))].sort().reverse(), de = (j, n) => d.lignes.find((l) => l.jour === j && l.nom === n)?.n || 0;
  const pages = [...new Set(d.lignes.filter((l) => l.nom.startsWith('page:')).map((l) => l.nom))].map((n) => [titre(n.slice(5)), somme(n)]).sort((a, b) => b[1] - a[1]).slice(0, 10);
  return (
    <section class="reglages audience"><h2>Audience, 30 derniers jours</h2>
      <p>{DEMO ? 'En démonstration, seules les visites de cet appareil sont comptées.' : 'Seuls les visiteurs qui ont accepté la mesure sont comptés : la fréquentation réelle est plus élevée.'}</p>
      <dl>{[['Visites', 'visite'], ['Comptes', 'action:compte'], ['Commandes', 'action:commande'], ['Tables', 'action:reservation']].map(([n, k]) => <div key={k}><dt>{n}</dt><dd>{somme(k)}</dd></div>)}</dl>
      {!jours.length ? <p>Aucune visite comptée pour l’instant.</p> : <div class="audience-tables">
        <table><caption>Par jour</caption><thead><tr><th>Jour</th><th>Visites</th><th>Commandes</th><th>Tables</th></tr></thead><tbody>{jours.map((j) => <tr key={j}><td>{new Date(j).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' })}</td><td>{de(j, 'visite')}</td><td>{de(j, 'action:commande')}</td><td>{de(j, 'action:reservation')}</td></tr>)}</tbody></table>
        <table><caption>Pages les plus vues</caption><thead><tr><th>Page</th><th>Vues</th></tr></thead><tbody>{pages.map(([n, v]) => <tr key={n}><td>{n}</td><td>{v}</td></tr>)}</tbody></table></div>}
    </section>
  );
}
