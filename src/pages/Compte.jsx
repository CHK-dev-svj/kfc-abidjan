import { useEffect, useState } from 'preact/hooks';
import Optin from '../components/Optin.jsx';
import { Marque, Lien, quitter, lireCarte } from '../components/Coque.jsx';
import { useRef } from 'preact/hooks';
import { client, suivis, tables, favoris } from '../lib/panier.js';
import { CATALOGUES } from '../lib/catalogues.js';
import { Coeur } from '../lib/gestes.jsx';
import { aller, tel, heure, jourLong } from '../lib/api.js';
import { Icone } from '../lib/icones.jsx';
import { BASE } from '../lib/base.js';

export default function Compte() {
  const moi = client.utiliser(), cmd = suivis.utiliser(), tab = tables.utiliser();
  const suite = new URLSearchParams(location.search).get('suite') === 'reservation' ? '/reservation#table' : '/catalogues';
  useEffect(() => { document.title = 'Mon compte, KFC Abidjan'; import('./Catalogues.jsx'); }, []);
  const neuf = useRef(!client.lire()), aimes = favoris.utiliser(), [carte, setCarte] = useState(null);
  useEffect(() => { lireCarte().then(setCarte).catch(() => {}); }, []);
  const l = carte ? aimes.map((id) => { const p = carte.plats.find((x) => x.id === id), f = carte.formules.find((x) => x.id === id); return p ? { id, nom: p.nom, vers: `/catalogue/${CATALOGUES.find((c) => c.cats.includes(p.cat)).id}#plat-${id}` } : f && { id, nom: f.nom, vers: '/reservation' }; }).filter(Boolean) : [];
  return (
    <main class="compte-page">
      <header><Marque /><Lien class="rond" vers="/" aria-label="Fermer"><Icone n="x" /></Lien></header>
      {!moi || neuf.current ? (
        <div class="compte-neuf"><div><h1>Créez votre compte</h1><p>Il ouvre les catalogues, garde votre adresse et vos tables.</p></div>
          <Optin prefixe="c" bouton={suite === '/catalogues' ? 'Voir les catalogues' : 'Continuer ma réservation'} surFini={() => aller(suite, '#fff')} /></div>
      ) : (
        <div class="compte-moi">
          <div><h1>{moi.prenom}</h1><p>{tel(moi.tel)}</p></div>
          <div class="compte-listes">
            <section><h2>Mes favoris</h2>{l.length ? <ul>{l.map((x) => <li key={x.id} class="favori"><Lien vers={x.vers} teinte="#fff"><img src={`${BASE}plats/${x.id}.webp`} alt="" />{x.nom}</Lien><Coeur id={x.id} nom={x.nom} /></li>)}</ul> : <p>Touchez le cœur d’un plat pour le retrouver ici.</p>}</section>
            <section><h2>Mes tables</h2>{tab.length ? <ul>{tab.map((t) => <li key={t.token}><Lien vers={`/table/${t.token}`}>{jourLong(t.debut)} à {heure(t.debut)}<span>{t.nom}</span></Lien></li>)}</ul> : <p>Aucune table réservée depuis cet appareil.</p>}</section>
            <section><h2>Mes commandes</h2>{cmd.length ? <ul>{cmd.map((c) => <li key={c.token}><Lien vers={`/suivi/${c.token}`}>{jourLong(c.le)}<span>{heure(c.le)}</span></Lien></li>)}</ul> : <p>Aucune commande passée depuis cet appareil.</p>}</section>
          </div>
          <div class="rang"><Lien class="bouton" vers="/catalogues" teinte="#fff">Voir les catalogues</Lien><button class="lien" onClick={quitter}>Me déconnecter de cet appareil</button></div>
        </div>)}
    </main>
  );
}
