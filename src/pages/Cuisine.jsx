import { useEffect, useRef, useState } from 'preact/hooks';
import Connexion, { useEquipe } from '../components/Connexion.jsx';
import Carte from '../components/Carte.jsx';
import TablesCuisine from '../components/TablesCuisine.jsx';
import Audience from '../components/Audience.jsx';
import Invitation from '../components/Invitation.jsx';
import { api, prix, heure, tel, nomPaiement } from '../lib/api.js';
import { Marque } from '../components/Coque.jsx';
import { Icone } from '../lib/icones.jsx';
import { Bascule, Maintenir, Onglets, Bouton } from '../lib/gestes.jsx';
import { DEMO } from '../lib/base.js';

const COLS = [['nouvelle', 'Nouvelles', 'cuisine', 'Lancer'], ['cuisine', 'En cuisine', 'prete', 'Prête'], ['prete', 'À récupérer'], ['route', 'En route']];
let audio; const sonner = () => { try { audio ??= new AudioContext(); [0, 0.16].forEach((d, i) => { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = i ? 990 : 740; g.gain.setValueAtTime(0.18, audio.currentTime + d); g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + d + 0.35); o.connect(g).connect(audio.destination); o.start(audio.currentTime + d); o.stop(audio.currentTime + d + 0.4); }); } catch { /* son bloqué */ } };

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

export default function Cuisine() {
  const { etat, lien, recharger, quitter } = useEquipe('cuisine'), [onglet, setOnglet] = useState('commandes'), [plats, setPlats] = useState(null), [msg, setMsg] = useState(''), [, tic] = useState(0);
  const vues = useRef(null), zone = useRef();
  // Les flèches marchent sans avoir à cliquer d'abord dans la page.
  useEffect(() => {
    const fleches = (e) => {
      const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!d || !zone.current || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
      const t = [...zone.current.querySelectorAll('.ticket')]; if (!t.length) return; e.preventDefault();
      const i = t.indexOf(document.activeElement.closest('.ticket')); t[i < 0 ? (d > 0 ? 0 : t.length - 1) : (i + d + t.length) % t.length].focus();
    };
    addEventListener('keydown', fleches); return () => removeEventListener('keydown', fleches);
  }, []);
  useEffect(() => { const t = setInterval(() => tic((x) => x + 1), 30000); return () => clearInterval(t); }, []);
  useEffect(() => { if (!etat) return; const n = [...etat.commandes.filter((c) => c.statut === 'nouvelle').map((c) => c.id), ...etat.tables.map((t) => `t${t.id}`)]; if (vues.current && n.some((i) => !vues.current.has(i))) sonner(); vues.current = new Set([...(vues.current || []), ...n]); }, [etat]);
  useEffect(() => { if (onglet === 'carte') api('carte').then((r) => setPlats(r.plats)); }, [onglet]);
  if (etat === undefined) return <div class="attente" role="status">Chargement…</div>;
  if (!etat) return <Connexion titre="Espace cuisine" role="cuisine" ok={recharger} />;
  const pousser = (c, vers) => api(`equipe/commandes/${c.id}/etape`, { vers }).then(() => setMsg('')).catch((e) => setMsg(e.message));
  const aVenir = etat.tables.filter((t) => t.statut === 'confirmee').length;
  const livrees = etat.commandes.filter((c) => c.statut === 'livree');
  return (
    <main class="cuisine">
      <header><Marque />
        <Onglets libelle="Cuisine" actif={onglet} items={[['commandes', 'Commandes'], ['tables', `Réservations${aVenir ? ` (${aVenir})` : ''}`], ['livreurs', 'Livreurs'], ['carte', 'Carte et prix'], ['inscrits', 'Inscrits'], ['audience', 'Audience']].map(([id, nom]) => ({ id, nom, faire: () => setOnglet(id) }))} />
        <Bascule actif={etat.ouvert} surChange={(v) => api('equipe/ouvert', { ouvert: v }).catch((x) => setMsg(x.message))}>{etat.ouvert ? 'Commandes ouvertes' : 'Commandes en pause'}</Bascule>
        <button class="rond" onClick={quitter} aria-label="Se déconnecter"><Icone n="power" /></button></header>
      {(!lien || msg) && <p class="horsligne" role="status">{lien ? msg : 'Connexion perdue. Nouvelle tentative…'}</p>}

      {onglet === 'commandes' && <>
        {etat.invitation && <Invitation chemin={etat.invitation} />}
        <div class="cols" ref={zone}>{COLS.map(([s, n, vers, mot]) => { const l = etat.commandes.filter((c) => c.statut === s).reverse(); return (
          <section key={s}><h2>{n} <span>{l.length}</span></h2>
            {l.map((c) => { const age = Math.floor((Date.now() - c.cree) / 60000); return (
              <article class={`ticket ${age > 20 ? 'tard' : ''}`} key={c.id} tabIndex={0} aria-label={`Commande ${c.id}, ${c.prenom}`} onKeyDown={(e) => { if (e.key === 'Enter' && e.target === e.currentTarget && vers) pousser(c, vers); }}>
                <header><b>N° {c.id}</b><span>{age < 1 ? 'à l’instant' : `${age} min`}</span></header>
                <ul>{c.lignes.map((x) => <li key={x.id + x.choix}><b>{x.qte}</b> {x.nom}<small>{x.choixNom}</small></li>)}</ul>
                {c.note && <p class="note-client">{c.note}</p>}
                <p>{c.prenom}, <a href={`tel:+225${c.tel}`}>{tel(c.tel)}</a><br />{c.restaurant.nom}, {prix(c.total)}, {nomPaiement(c.paiement)}</p>
                <p class="qui">{c.livreur ? `${c.livreur.nom}${s === 'route' ? `, arrive dans ${c.minutes} min` : ''}` : s === 'nouvelle' ? '' : 'Pas encore de livreur'}</p>
                {vers && <div class="rang"><Bouton onClick={() => pousser(c, vers)}>{mot}</Bouton><Maintenir question={`Annuler la commande ${c.id} de ${c.prenom} ?`} surConfirme={() => pousser(c, 'annulee')}>Annuler</Maintenir></div>}
              </article>); })}
            {!l.length && <p class="rien">Rien pour l’instant</p>}
          </section>); })}</div>
        <p class="bilan">Dernières 24 h : <b>{livrees.length}</b> livrée{livrees.length > 1 ? 's' : ''}, <b>{prix(livrees.reduce((t, c) => t + c.total, 0))}</b> encaissés. Clavier : flèches pour choisir, Entrée pour avancer.</p></>}

      {onglet === 'tables' && <TablesCuisine tables={etat.tables} dire={setMsg} />}

      {onglet === 'livreurs' && <div class="flotte"><Carte palette="jour" points={etat.livreurs.filter((l) => l.actif && l.lat).map((l) => ({ id: l.id, type: 'livreur', lat: l.lat, lng: l.lng, texte: l.nom }))} viser={{ lat: 5.345, lng: -4.0, zoom: 11 }} libelle="Position des livreurs" />
        <ul>{etat.livreurs.map((l) => <li key={l.id}><Icone n="moped" t={24} /><div><b>{l.nom}</b><span>{l.actif ? l.vu ? `En service, vu à ${heure(l.vu)}` : 'En service, position inconnue' : 'Hors service'}</span></div></li>)}</ul></div>}

      {onglet === 'carte' && <section class="reglages"><h2>Carte et prix</h2><p>Les prix « à confirmer » sont provisoires : corrigez-les puis enregistrez.</p>{plats && <ul>{plats.map((p) => <Prix key={p.id} p={p} maj={setPlats} />)}</ul>}</section>}

      {onglet === 'audience' && <Audience />}

      {onglet === 'inscrits' && <section class="reglages"><h2>{etat.inscrits.o || 0} client{(etat.inscrits.o || 0) > 1 ? 's' : ''} accepte{(etat.inscrits.o || 0) > 1 ? 'nt' : ''} les offres</h2><p>Sur {etat.inscrits.n} inscrit{etat.inscrits.n > 1 ? 's' : ''}. Le fichier ne contient que ceux qui ont coché la case, avec la date de leur accord.</p><Bouton as="a" href={DEMO ? undefined : '/api/equipe/inscrits.csv?r=cuisine'} role={DEMO ? 'button' : undefined} tabIndex={0} onClick={import.meta.env.VITE_DEMO === '1' ? async () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([(await import('../demo/serveur.js')).csv()], { type: 'text/csv' })); a.download = 'inscrits-offres.csv'; a.click(); } : undefined} download><Icone n="download-simple" /> Télécharger la liste</Bouton></section>}
    </main>
  );
}
