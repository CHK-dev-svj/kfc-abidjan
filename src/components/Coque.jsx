import { useEffect, useRef, useState } from 'preact/hooks';
import { lazy, Suspense } from 'preact/compat';
import Panier from './Panier.jsx';
import { Menu, Recherche, Bouton } from '../lib/gestes.jsx';
import { api, prix, aller, calme } from '../lib/api.js';
import { panier, client, ajouter, detailler, suivis, tables, lieu, brouillon, favoris } from '../lib/panier.js';
import { Icone } from '../lib/icones.jsx';
import { BASE, lien, cheminActuel, DEMO } from '../lib/base.js';
const Commande = lazy(() => import('./Commande.jsx'));

// Lien interne : garde l'ouverture dans un nouvel onglet, sinon passe par le rideau de colonnes.
export const quitter = () => { api('livreur/sortir', {}).catch(() => {}); client.poser(null); suivis.poser([]); tables.poser([]); lieu.poser(null); brouillon.poser({}); favoris.poser([]); };
export const Lien = ({ vers, teinte, children, ...p }) => <a href={lien(vers)} onClick={(e) => { if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; e.preventDefault(); aller(vers, teinte); }} {...p}>{/\bbouton\b/.test(p.class || '') ? <span class="mot">{children}</span> : children}</a>;
export const Marque = () => <a class="marque" href={BASE} onClick={(e) => { if (e.ctrlKey || e.metaKey) return; e.preventDefault(); cheminActuel() === '/' ? scrollTo({ top: 0, behavior: calme() ? 'auto' : 'smooth' }) : aller('/', 'var(--rouge)'); }}><span aria-hidden="true"><i /><i /><i /></span>KFC Abidjan{DEMO && <small class="demo-mot">démo</small>}</a>;

let memoire = null, premiere = true;
export const lireCarte = async (frais) => (frais || !memoire ? (memoire = await api('carte')) : memoire);
/** Cadre commun des pages client : barre du haut, panier et commande. children reçoit les données de la carte. */
export default function Coque({ flotte, scene, liens, droite, sansPanier, class: cl, children }) {
  const [carte, setCarte] = useState(memoire), [err, setErr] = useState(''), [boite, setBoite] = useState(''), [haut, setHaut] = useState(true), [dit, setDit] = useState('');
  const sac = useRef(), lignes = panier.utiliser(), moi = client.utiliser(), enCours = suivis.utiliser()[0];
  const charger = () => { setErr(''); api('carte').then((c) => { memoire = c; setCarte(c); }).catch((e) => { if (!memoire) setErr(e.message); }); };
  useEffect(() => { charger(); const f = () => setHaut(scrollY < (flotte ? innerHeight * 0.86 : 8)); f(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f); }, []);
  // Après un changement de page, le lecteur d'écran et le clavier repartent du contenu.
  useEffect(() => { if (!carte) return; if (premiere) premiere = false; else document.getElementById('contenu')?.focus({ preventScroll: true }); }, [!!carte]);
  if (err) return <div class="attente"><p>{err}</p><Bouton class="clair" onClick={charger}>Réessayer</Bouton></div>;
  if (!carte) return <div class="attente" role="status"><span class="marque charge"><span aria-hidden="true"><i /><i /><i /></span>KFC Abidjan</span></div>;
  const { nb, total } = detailler(lignes, carte.plats);
  const dire = (t) => { setDit(''); requestAnimationFrame(() => setDit(t)); };
  const ajout = (p, c, el, qte = 1) => {
    ajouter(p.id, c.id, qte); dire(`${qte} × ${p.nom} ajouté au panier.`); if (calme()) return;
    el?.closest('article,li')?.querySelector('img')?.animate([{ transform: 'none' }, { transform: 'translateY(-14%) rotate(-5deg) scale(1.05)' }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.3,1.5,.5,1)' });
    sac.current?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }], { duration: 300 });
  };
  const recent = enCours && Date.now() - enCours.le < 3 * 3600e3;
  const ctx = { ...carte, sac, ajout, dire, boite, ouvrirPanier: () => setBoite('panier'), moi };
  return (
    <>
      <a class="saut" href="#contenu">Aller au contenu</a>
      <header class={`barre ${haut && flotte ? '' : 'pleine'}`}>
        <Marque />
        <nav aria-label="Principale">
          {(liens || [['/catalogues', 'Catalogues'], ['/reservation', 'Réserver une table'], ['/livreur', 'Livreur']]).map(([h, n]) => (h[0] === '#' ? <a key={h} href={h}>{n}</a> : <Lien key={h} vers={h} teinte="var(--rouge)" aria-current={cheminActuel() === h ? 'page' : undefined}>{n}</Lien>))}
          {recent && <Lien vers={`/suivi/${enCours.token}`}>Ma commande</Lien>}
        </nav>
        <div class="barre-fin">
          <Recherche plats={carte.plats} formules={carte.formules} scene={scene} />
          <Menu libelle={moi ? `Menu de ${moi.prenom}` : 'Menu'} bouton={<><Icone n="user" /><span>{moi ? moi.prenom : 'Mon compte'}</span></>}>
            {!moi && <Lien vers="/compte" teinte="var(--rouge)">Créer mon compte</Lien>}
            <Lien vers="/catalogues" teinte="var(--rouge)">Catalogues</Lien>
            <Lien vers="/reservation" teinte="var(--sombre)">Réserver une table</Lien>
            <Lien vers="/livreur" teinte="var(--sombre)">Espace livreur</Lien>
            {recent && <Lien vers={`/suivi/${enCours.token}`}>Suivre ma commande</Lien>}
            {moi && <Lien vers="/compte" teinte="var(--rouge)">Tables, commandes, favoris</Lien>}
            <Lien vers="/confidentialite">Confidentialité et cookies</Lien>
            {moi && <button type="button" onClick={() => { quitter(); aller('/', 'var(--rouge)'); }}>Me déconnecter</button>}
          </Menu>
          {droite ? droite(ctx) : <button class="sac" ref={sac} onClick={() => setBoite('panier')} aria-label={`Panier, ${nb} article${nb > 1 ? 's' : ''}, ${prix(total)}`}><Icone n="shopping-bag" /><span key={nb}>{nb ? prix(total) : 'Panier'}</span>{nb > 0 && <b key={`n${nb}`}>{nb}</b>}</button>}
        </div>
      </header>
      <main id="contenu" tabIndex={-1} class={cl}>{children(ctx)}</main>
      {!sansPanier && nb > 0 && !haut && !boite && <button class="flottant" onClick={() => setBoite('panier')}><span>{nb} article{nb > 1 ? 's' : ''}</span><b>{prix(total)}</b><Icone n="arrow-right" /></button>}
      <p class="cache" role="status">{dit}</p>
      {!sansPanier && <><Panier plats={carte.plats} ouvert={boite === 'panier'} fermer={() => setBoite('')} enPause={!carte.ouvert} commander={() => setBoite('commande')} />
        <Suspense fallback={null}><Commande plats={carte.plats} ouvert={boite === 'commande'} fermer={() => setBoite('')} /></Suspense></>}
    </>
  );
}
