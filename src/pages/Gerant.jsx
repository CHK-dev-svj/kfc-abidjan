import { useEffect, useRef, useState } from 'preact/hooks';
import Connexion, { useEquipe } from '../components/Connexion.jsx';
import Carte from '../components/Carte.jsx';
import Reservations from '../components/Reservations.jsx';
import { sonner } from '../lib/son.js';
import Audience from '../components/Audience.jsx';
import { api, heure, tel } from '../lib/api.js';
import { Marque } from '../components/Coque.jsx';
import { Icone } from '../lib/icones.jsx';
import { Bascule, Onglets, Bouton } from '../lib/gestes.jsx';
import { DEMO } from '../lib/base.js';

function Prix({ p, maj }) {
  const [v, setV] = useState(() => Object.fromEntries(p.choix.map((c) => [c.id, String(c.prix)]))), [err, setErr] = useState(''), [ok, setOk] = useState(false);
  const garder = (dispo) => api(`equipe/carte/${p.id}`, dispo === undefined ? { prix: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, Number(x)])) } : { dispo }).then((r) => { maj(r.plats); setErr(''); setOk(true); setTimeout(() => setOk(false), 1600); }).catch((e) => setErr(e.message));
  return (
    <li><form onSubmit={(e) => { e.preventDefault(); garder(); }}>
      <b>{p.nom}</b>
      <div>{p.choix.map((c) => <label key={c.id}>{c.nom}{!c.lu && <em>à confirmer</em>}<input inputMode="numeric" value={v[c.id]} onInput={(e) => setV({ ...v, [c.id]: e.currentTarget.value.replace(/\D/g, '') })} /></label>)}</div>
      <button class="petit">{ok ? 'Enregistré' : 'Enregistrer'}</button>
      <Bascule actif={p.dispo} surChange={garder}>{p.dispo ? 'En vente' : 'En rupture'}</Bascule>
      {err && <p class="erreur" role="alert">{err}</p>}
    </form></li>);
}

export default function Gerant() {
  const { etat, lien, recharger, quitter } = useEquipe('gerant'), [onglet, setOnglet] = useState('tables'), [plats, setPlats] = useState(null), [msg, setMsg] = useState(''), [, tic] = useState(0);
  const vues = useRef(null);
  useEffect(() => { const t = setInterval(() => tic((x) => x + 1), 30000); return () => clearInterval(t); }, []);
  useEffect(() => { if (!etat) return; const n = etat.tables.map((t) => t.id); if (vues.current && n.some((i) => !vues.current.has(i))) sonner(); vues.current = new Set([...(vues.current || []), ...n]); }, [etat]);
  useEffect(() => { if (onglet === 'carte') api('carte').then((r) => setPlats(r.plats)); }, [onglet]);
  if (etat === undefined) return <div class="attente" role="status">Chargement…</div>;
  if (!etat) return <Connexion titre="Espace gérant" role="gerant" ok={recharger} />;
  const enAttente = etat.livreurs.filter((l) => !l.valide).length;
  const aVenir = etat.tables.filter((t) => t.statut === 'confirmee').length;
  return (
    <main class="gerant">
      <header><Marque />
        <Onglets libelle="Gérant" actif={onglet} items={[['tables', `Réservations${aVenir ? ` (${aVenir})` : ''}`], ['livreurs', `Livreurs${enAttente ? ` (${enAttente})` : ''}`], ['carte', 'Carte et prix'], ['inscrits', 'Inscrits'], ['audience', 'Audience']].map(([id, nom]) => ({ id, nom, faire: () => setOnglet(id) }))} />
        <Bascule actif={etat.ouvert} surChange={(v) => api('equipe/ouvert', { ouvert: v }).catch((x) => setMsg(x.message))}>{etat.ouvert ? 'Commandes ouvertes' : 'Commandes en pause'}</Bascule>
        <button class="rond" onClick={quitter} aria-label="Se déconnecter"><Icone n="power" /></button></header>
      {(!lien || msg) && <p class="horsligne" role="status">{lien ? msg : 'Connexion perdue. Nouvelle tentative…'}</p>}

      {onglet === 'tables' && <Reservations tables={etat.tables} dire={setMsg} />}

      {onglet === 'livreurs' && <div class="flotte"><Carte palette="jour" points={etat.livreurs.filter((l) => l.actif && l.lat).map((l) => ({ id: l.id, type: 'livreur', lat: l.lat, lng: l.lng, texte: l.nom }))} viser={{ lat: 5.345, lng: -4.0, zoom: 11 }} libelle="Position des livreurs" />
        <ul>{etat.livreurs.map((l) => <li key={l.id}><Icone n="moped" t={24} /><div><b>{l.nom}</b><span>{tel(l.tel)}</span><span>{!l.valide ? 'Attend votre accord' : l.actif ? l.vu ? `En service, vu à ${heure(l.vu)}` : 'En service, position inconnue' : 'Hors service'}</span><Bascule actif={!!l.valide} surChange={(v) => api(`equipe/livreurs/${l.id}`, { valide: v }).catch((x) => setMsg(x.message))}>{l.valide ? 'Autorisé à livrer' : 'Non autorisé'}</Bascule></div></li>)}{!etat.livreurs.length && <li>Aucun livreur pour l’instant. Ils s’inscrivent depuis « Livreur » dans les catalogues.</li>}</ul></div>}

      {onglet === 'carte' && <section class="reglages"><h2>Carte et prix</h2><p>Les prix « à confirmer » sont provisoires : corrigez-les puis enregistrez.</p>{plats && <ul>{plats.map((p) => <Prix key={p.id} p={p} maj={setPlats} />)}</ul>}</section>}

      {onglet === 'audience' && <Audience />}

      {onglet === 'inscrits' && <section class="reglages"><h2>{etat.inscrits.o || 0} client{(etat.inscrits.o || 0) > 1 ? 's' : ''} accepte{(etat.inscrits.o || 0) > 1 ? 'nt' : ''} les offres</h2><p>Sur {etat.inscrits.n} inscrit{etat.inscrits.n > 1 ? 's' : ''}. Le fichier ne contient que ceux qui ont coché la case, avec la date de leur accord.</p><Bouton as="a" href={DEMO ? undefined : '/api/equipe/inscrits.csv?r=gerant'} role={DEMO ? 'button' : undefined} tabIndex={0} onClick={import.meta.env.VITE_DEMO === '1' ? async () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([(await import('../demo/serveur.js')).csv()], { type: 'text/csv' })); a.download = 'inscrits-offres.csv'; a.click(); } : undefined} download><Icone n="download-simple" /> Télécharger la liste</Bouton></section>}
    </main>
  );
}
