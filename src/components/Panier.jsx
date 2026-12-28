import { useEffect, useRef } from 'preact/hooks';
import { panier, changer, detailler, ajouter } from '../lib/panier.js';
import { prix } from '../lib/api.js';
import { Icone } from '../lib/icones.jsx';
import { Bouton } from '../lib/gestes.jsx';
import { BASE } from '../lib/base.js';

export function Boite({ ouvert, fermer, class: cl, titre, children }) {
  const d = useRef();
  useEffect(() => { const e = d.current; if (ouvert && !e.open) e.showModal(); if (!ouvert && e.open) e.close(); document.documentElement.classList.toggle('fige', !!document.querySelector('dialog[open]')); }, [ouvert]);
  return <dialog ref={d} class={cl} aria-label={titre} onCancel={(e) => { e.preventDefault(); fermer(); }} onClose={() => { document.documentElement.classList.toggle('fige', !!document.querySelector('dialog[open]')); }} onClick={(e) => { if (e.target === d.current) fermer(); }}>{children}</dialog>;
}

export default function Panier({ plats, ouvert, fermer, commander, enPause }) {
  const { lignes, total, nb } = detailler(panier.utiliser(), plats);
  const plus = !lignes.some((l) => l.id === 'krushers') && plats.find((p) => p.id === 'krushers' && p.dispo);
  return (
    <Boite ouvert={ouvert} fermer={fermer} class="panier" titre="Votre panier">
      <header><h2>Votre panier</h2><button class="rond" onClick={fermer} aria-label="Fermer le panier"><Icone n="x" /></button></header>
      {!nb ? <div class="vide"><p>Rien ici pour l’instant.</p><Bouton onClick={fermer}>Choisir un plat</Bouton></div> : <>
        <ul class="lignes">{lignes.map((l) => (
          <li key={l.id + l.choix}>
            {l.sansPhoto ? <span class="sans" aria-hidden="true">{l.nom[0]}</span> : <img src={`${BASE}plats/${l.id}.webp`} alt="" />}
            <div><b>{l.nom}</b><small>{l.unique ? '' : `${l.choixNom}, `}{prix(l.prix)}{!l.dispo && ' · en rupture'}</small></div>
            <div class="pas"><button onClick={() => changer(l.id, l.choix, l.qte - 1)} aria-label={`Retirer un ${l.nom}`}><Icone n="minus" t={16} /></button><output>{l.qte}</output><button onClick={() => ajouter(l.id, l.choix)} aria-label={`Ajouter un ${l.nom}`}><Icone n="plus" t={16} /></button></div>
          </li>))}
        </ul>
        {plus && <button class="suggestion" onClick={() => ajouter(plus.id, plus.choix[0].id)}><img src={BASE + 'plats/krushers.webp'} alt="" /><span>Un {plus.nom} pour finir ?<small>{prix(plus.choix[0].prix)}</small></span><Icone n="plus" /></button>}
        <footer>
          <p><span>Sous-total</span><b>{prix(total)}</b></p>
          {enPause && <p class="erreur" role="status">Les commandes sont en pause. Réessayez dans quelques minutes.</p>}
          <Bouton onClick={commander} disabled={enPause || lignes.some((l) => !l.dispo)}>Commander</Bouton>
        </footer></>}
    </Boite>
  );
}
