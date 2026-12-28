import { useEffect, useRef, useState } from 'preact/hooks';
import { lazy, Suspense } from 'preact/compat';
import Vitrine from '../stage/Vitrine.jsx';
import Coque, { Marque, Lien } from '../components/Coque.jsx';
import Optin from '../components/Optin.jsx';
import { api, prix, km, calme, aller } from '../lib/api.js';
import { QUARTIERS } from '../lib/quartiers.js';
import { Icone } from '../lib/icones.jsx';
import { Photo, Coeur, Suiveur } from '../lib/gestes.jsx';
import { BASE, lien } from '../lib/base.js';
const Carte = lazy(() => import('../components/Carte.jsx'));

function Tuile({ p, surAjout }) {
  const c = p.choix[0];
  return (
    <article class={`tuile t-${p.id}`} id={`plat-${p.id}`}>
      <Photo src={`${BASE}plats/${p.id}.webp`} loading="lazy" />
      <Coeur id={p.id} nom={p.nom} />
      <div><h3>{p.nom}</h3><p>{p.desc}</p></div>
      <button onClick={(e) => surAjout(p, c, e.currentTarget)} disabled={!p.dispo} aria-label={`Ajouter ${p.nom}, ${c.nom}, ${prix(c.prix)}`}><b>{p.dispo ? prix(c.prix) : 'En rupture'}</b>{p.dispo && <Icone n="plus" />}</button>
    </article>
  );
}

export const LigneListe = ({ p, ajout }) => <li id={`plat-${p.id}`}><b>{p.nom}</b><span>{p.desc}</span><button onClick={(e) => ajout(p, p.choix[0], e.currentTarget)} disabled={!p.dispo} aria-label={`Ajouter ${p.nom}, ${prix(p.choix[0].prix)}`}>{p.dispo ? prix(p.choix[0].prix) : 'En rupture'}{p.dispo && <Icone n="plus" t={18} />}</button></li>;

function Zone({ restaurants }) {
  const [q, setQ] = useState(null), [d, setD] = useState(null), [err, setErr] = useState(''), [vu, setVu] = useState(false), boite = useRef();
  useEffect(() => { const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setVu(true); o.disconnect(); } }, { rootMargin: '300px' }); o.observe(boite.current); return () => o.disconnect(); }, []);
  const choisir = async (x) => { setQ(x); setErr(''); setD(null); try { setD(await api('devis', { lat: x.lat, lng: x.lng })); } catch (e) { setErr(e.message); } };
  const points = [...restaurants.map((r) => ({ id: r.id, type: 'resto', lat: r.lat, lng: r.lng, texte: r.nom })), ...(q && d ? [{ id: 'q', type: 'client', lat: q.lat, lng: q.lng, texte: q.nom }] : [])];
  return (
    <section class="zone" id="livraison" ref={boite}>
      <div class="zone-texte">
        <h2>Le prix de la livraison, avant de commander</h2>
        <div class="quartiers">{QUARTIERS.map((x) => <button key={x.nom} aria-pressed={q?.nom === x.nom} onClick={() => choisir(x)}>{x.nom}</button>)}</div>
        <div class="devis" aria-live="polite">{err ? <p class="erreur">{err}</p> : !q ? <p>Touchez votre quartier : le trajet se trace depuis le restaurant le plus proche.</p> : !d ? <p>Calcul du trajet…</p> : d.servi ? <><b>{prix(d.frais)}</b><span>Environ {d.minutes} min<br />{d.restaurant.nom}, {km(d.distance)}</span></> : <p>Trop loin pour l’instant : {km(d.distance)} du restaurant le plus proche.</p>}</div>
      </div>
      {vu ? <Suspense fallback={<div class="carte" />}><Carte points={points} trajet={d?.trajet} libelle="Nos restaurants à Abidjan" /></Suspense> : <div class="carte" />}
    </section>
  );
}

export default function Accueil() {
  const [merci, setMerci] = useState('');
  useEffect(() => { document.title = 'KFC Abidjan'; const t = setTimeout(() => { import('./Catalogues.jsx'); import('./Compte.jsx'); }, 2500); return () => clearTimeout(t); }, []);
  const versListe = (id) => { const e = document.getElementById(`plat-${id}`); e?.scrollIntoView({ block: 'center', behavior: calme() ? 'auto' : 'smooth' }); e?.querySelector('button').focus({ preventScroll: true }); };
  return (
    <Coque flotte scene="plat" liens={[['#carte', 'La carte'], ['#livraison', 'Livraison'], ['/reservation', 'Réserver une table'], ['#restaurants', 'Restaurants']]}>
      {({ plats, restaurants, sac, ajout, boite, ouvrirPanier, moi }) => <>
        <Vitrine plats={plats} bloque={!!boite} surPanier={ouvrirPanier} surListe={versListe} cibleVol={sac} />
        <section class="menu" id="carte">
          <header class="menu-tete"><h2>La carte</h2><Lien class="bouton" vers={moi ? '/catalogues' : '/compte'} teinte="var(--rouge)">{moi ? 'Voir les catalogues' : 'Créer mon compte'}<Icone n="arrow-right" /></Lien></header>
          <div class="tuiles">{plats.filter((p) => !p.sansPhoto).map((p) => <Tuile key={p.id} p={p} surAjout={ajout} />)}</div>
          <h3 class="aussi">Aussi au comptoir</h3>
          <ul class="liste">{plats.filter((p) => p.sansPhoto).map((p) => <LigneListe key={p.id} p={p} ajout={ajout} />)}</ul>
        </section>
        <section class="invite">
          <Suiveur mot="Réserver ici" surClic={() => aller('/reservation', 'var(--sombre)')}><img src={BASE + 'photos/epices.webp'} alt="La salle : banquettes rouges sous une fresque d’épices" loading="lazy" width="443" height="460" /></Suiveur>
          <div><h2>Ou venez manger chez nous</h2><p>Choisissez l’heure, le nombre de chaises et le menu. La table vous attend.</p><Lien class="bouton" vers="/reservation" teinte="var(--sombre)">Réserver une table<Icone n="arrow-right" /></Lien></div>
        </section>
        <Zone restaurants={restaurants} />
        <section class="lieux" id="restaurants">
          <figure class="f1"><img src={BASE + 'photos/facade.webp'} alt="La façade du restaurant, enseigne KFC rouge sur béton" loading="lazy" width="660" height="440" /></figure>
          <div class="lieux-texte"><h2>Six adresses, un seul panier</h2><p>Votre commande part toujours du restaurant le plus proche de vous.</p><ul>{restaurants.map((r) => <li key={r.id}><a href={`https://www.google.com/maps/search/?api=1&query=${r.lat},${r.lng}`} target="_blank" rel="noopener">{r.nom}<Icone n="arrow-right" t={18} /></a></li>)}</ul></div>
          <figure class="f2"><img src={BASE + 'photos/grande-table.webp'} alt="Les grandes tables en bois de la salle" loading="lazy" width="345" height="376" /></figure>
          <figure class="f3"><img src={BASE + 'photos/panneaux.webp'} alt="Panneaux décorés de poulet croustillant dans la salle" loading="lazy" width="350" height="680" /></figure>
        </section>
        <section class="offres" id="offres">
          <div><h2>Nos offres sur votre téléphone</h2><p>Laissez votre numéro pour recevoir les promotions par WhatsApp ou SMS.</p></div>
          {merci ? <p class="merci" role="status">C’est noté, {merci}. À très vite.</p> : <Optin prefixe="f" offresSeules bouton="Recevoir les offres" surFini={(r) => setMerci(r.prenom)} />}
        </section>
        <footer class="pied"><Marque /><p>Vos données servent à livrer votre commande et à garder votre table. Pour les offres, vous pouvez retirer votre accord depuis la page de suivi.</p><nav aria-label="Équipe"><a href={lien('/livreur')}>Espace livreur</a><a href={lien('/cuisine')}>Espace cuisine</a></nav></footer>
      </>}
    </Coque>
  );
}
