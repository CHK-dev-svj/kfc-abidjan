import { useEffect, useState } from 'preact/hooks';
import Carte from '../components/Carte.jsx';
import { Marque } from '../components/Coque.jsx';
import { api, ecouter, prix, km, heure, nomPaiement } from '../lib/api.js';
import { Icone } from '../lib/icones.jsx';
import { Maintenir, Bouton } from '../lib/gestes.jsx';
import { lien } from '../lib/base.js';

const ETAPES = [['nouvelle', 'Reçue'], ['cuisine', 'En cuisine'], ['prete', 'Prête'], ['route', 'En route'], ['livree', 'Livrée']];
const PHRASES = {
  nouvelle: 'Le restaurant a votre commande.', cuisine: 'Votre poulet est en cuisine.', prete: 'C’est prêt. Le livreur passe la prendre.',
  route: 'Votre commande roule vers vous.', livree: 'Bon appétit.', annulee: 'Cette commande est annulée.',
};
export const nomResto = (c) => c.restaurant?.nom;

export default function Suivi({ token }) {
  const [c, setC] = useState(null), [err, setErr] = useState(''), [lien, setLien] = useState(true), [msg, setMsg] = useState('');
  useEffect(() => {
    document.title = 'Ma commande, KFC Abidjan'; let stop = () => {};
    api(`commandes/${token}`).then((x) => { setC(x); stop = ecouter(`commandes/${token}/flux`, setC, setLien); }).catch((e) => setErr(e.message));
    return () => stop();
  }, [token]);
  if (err) return <div class="attente"><p>{err}</p><Bouton as="a" href={lien('/')}>Retour à la carte</Bouton></div>;
  if (!c) return <div class="attente" role="status">Chargement…</div>;
  const k = ETAPES.findIndex((e) => e[0] === c.statut), fini = ['livree', 'annulee'].includes(c.statut), l = c.livreur;
  const points = [{ id: 'r', type: 'resto', lat: c.restaurant.lat, lng: c.restaurant.lng, texte: c.restaurant.nom }, { id: 'c', type: 'client', lat: c.lat, lng: c.lng, texte: 'Vous' }, ...(l?.lat != null ? [{ id: 'l', type: 'livreur', lat: l.lat, lng: l.lng, texte: l.nom }] : [])];
  const etroit = innerWidth <= 860;
  return (
    <main class="suivi">
      <Carte points={points} trajet={c.trajet} suivre={c.statut === 'route'} marge={etroit ? { top: 90, bottom: 60, left: 50, right: 50 } : { top: 80, bottom: 80, left: 500, right: 80 }} libelle="Trajet du livreur" />
      <div class="suivi-marque"><Marque /></div>
      <section class="volet" aria-label="État de la commande">
        {!lien && <p class="horsligne" role="status">Connexion perdue. Nouvelle tentative…</p>}
        <div aria-live="polite">
          <h1>{PHRASES[c.statut]}</h1>
          {!fini && <p class="eta"><b key={c.minutes}>{c.minutes}</b> min environ{c.statut === 'route' && <span>encore {km(c.restant)}</span>}</p>}
        </div>
        {c.statut !== 'annulee' && <ol class="fil">{ETAPES.map(([s, n], i) => { const h = c.histo.find((x) => x.statut === s); return <li key={s} class={i < k || c.statut === 'livree' ? 'fait' : i === k ? 'la' : ''} aria-current={i === k ? 'step' : undefined}><i /><span>{n}</span><small>{h ? heure(h.le) : ''}</small></li>; })}</ol>}
        {!fini && <div class="code"><span>Donnez ce code au livreur, une fois la commande en main</span><b aria-label={[...c.code].join(' ')}>{c.code}</b></div>}
        {l && !fini && <p class="livreur-info"><Icone n="moped" t={24} /><span><b>{l.nom}</b>{c.statut === 'route' ? 'vous livre' : 'est affecté à votre commande'}</span>{l.tel && <a class="rond" href={`tel:+225${l.tel}`} aria-label={`Appeler ${l.nom}`}><Icone n="phone" /></a>}</p>}
        <details class="pli"><summary>Détail, {prix(c.total)}</summary><ul>{c.lignes.map((x) => <li key={x.id + x.choix}><span>{x.qte} × {x.nom}</span><span>{prix(x.prix * x.qte)}</span></li>)}<li><span>Livraison</span><span>{prix(c.frais)}</span></li></ul><p>À payer à la livraison : {nomPaiement(c.paiement)}{c.monnaie ? `, monnaie sur ${prix(c.monnaie)}` : ''}. Repère : {c.repere}.</p></details>
        <div class="suivi-actions">
          {c.statut === 'nouvelle' && <Maintenir question="Annuler cette commande ?" surConfirme={() => api(`commandes/${token}/annuler`, {}).then(setC).catch((e) => setMsg(e.message))}>Annuler la commande</Maintenir>}
          {fini && <Bouton as="a" href={lien('/')}>Commander à nouveau</Bouton>}
          {c.offres && <button class="lien" onClick={() => api(`commandes/${token}/stop-offres`, {}).then(() => setMsg('Vous ne recevrez plus nos offres.'))}>Ne plus recevoir les offres</button>}
        </div>
        {msg && <p class="aide" role="status">{msg}</p>}
      </section>
    </main>
  );
}
