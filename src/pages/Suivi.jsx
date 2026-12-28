import { useEffect, useMemo, useState } from 'preact/hooks';
import Carte from '../components/Carte.jsx';
import Discussion, { useNonLus } from '../components/Discussion.jsx';
import { Marque, Lien } from '../components/Coque.jsx';
import { api, ecouter, prix, km, heure, nomPaiement } from '../lib/api.js';
import { Icone } from '../lib/icones.jsx';
import { Maintenir } from '../lib/gestes.jsx';

const ETAPES = [['nouvelle', 'Reçue'], ['prise', 'Livreur trouvé'], ['route', 'En route'], ['livree', 'Livrée']];
const phrase = (c) => ({
  nouvelle: 'On cherche votre livreur.', prise: `${c.livreur?.nom} va chercher votre commande.`, route: `${c.livreur?.nom} arrive chez vous.`,
  livree: 'Bon appétit.', annulee: 'Cette commande est annulée.',
}[c.statut]);
const RAPIDES = ['Je vous attends dehors', 'Appelez-moi en arrivant', 'Où êtes-vous ?', 'J’arrive tout de suite'];

export default function Suivi({ token }) {
  const [c, setC] = useState(null), [err, setErr] = useState(''), [connecte, setConnecte] = useState(true), [msg, setMsg] = useState(''), [parle, setParle] = useState(false);
  useEffect(() => {
    let stop = () => {}, la = true; const lire = () => api(`commandes/${token}`).then((x) => { if (la) setC(x); return x; });
    lire().then(() => { if (la) stop = ecouter(`commandes/${token}/flux`, setC, setConnecte); }).catch((e) => la && setErr(e.message));
    // Le temps estimé baisse aussi quand personne ne bouge.
    const t = setInterval(() => { if (!document.hidden) lire().catch(() => {}); }, 30000);
    return () => { la = false; stop(); clearInterval(t); };
  }, [token]);
  const messages = c?.messages || [], nonLus = useNonLus(messages, 'client', parle, token), l = c?.livreur, suivi = l?.lat != null;
  const points = useMemo(() => (c ? [{ id: 'r', type: 'resto', lat: c.restaurant.lat, lng: c.restaurant.lng, texte: c.restaurant.nom }, { id: 'c', type: 'client', lat: c.lat, lng: c.lng, texte: 'Vous' }, ...(suivi ? [{ id: 'l', type: 'livreur', lat: l.lat, lng: l.lng, texte: l.nom }] : [])] : []), [c?.id, l?.lat, l?.lng, l?.nom]);
  if (err) return <div class="attente"><p>{err}</p><Lien class="bouton clair" vers="/">Retour à l’accueil</Lien></div>;
  if (!c) return <div class="attente" role="status">Chargement…</div>;
  const k = ETAPES.findIndex((e) => e[0] === c.statut), fini = ['livree', 'annulee'].includes(c.statut), etroit = innerWidth <= 860, vieux = suivi && Date.now() - l.vu > 12e4, dernier = messages.at(-1);
  return (
    <main class="suivi">
      <Carte points={points} trajet={c.trajet} decoupe={c.statut === 'route'} suivre={c.statut === 'route'} marge={etroit ? { top: 100, bottom: 60, left: 50, right: 50 } : { top: 90, bottom: 80, left: 500, right: 80 }} libelle="Position du livreur sur la carte" />
      <div class="suivi-marque"><Marque /></div>
      <section class="volet" aria-label="État de la commande">
        {!connecte && <p class="horsligne" role="status">Connexion perdue. Nouvelle tentative…</p>}
        <div aria-live="polite">
          <h1>{phrase(c)}</h1>
          {!fini && <p class="eta"><b key={c.minutes}>{c.minutes}</b> min<span>vers {heure(Date.now() + c.minutes * 6e4)}{c.statut === 'route' && `, encore ${km(c.restant)}`}</span></p>}
        </div>
        {l && !fini ? <div class="carte-livreur">
          <p><Icone n="moped" t={28} /><span><b>{l.nom}</b><small>{!suivi ? 'Sa position arrive' : vieux ? `Dernière position à ${heure(l.vu)}` : 'Position en direct'}</small></span>{l.tel && <a class="rond" href={`tel:+225${l.tel}`} aria-label={`Appeler ${l.nom}`}><Icone n="phone" /></a>}</p>
          <button class="ecrire" onClick={() => setParle(true)}><Icone n="chat-circle-dots" t={24} /><span>{dernier ? <><b>{dernier.de === 'client' ? 'Vous' : l.nom}</b> {dernier.texte}</> : 'Écrire au livreur'}</span>{nonLus > 0 && <b class="pastille" aria-label={`${nonLus} nouveau${nonLus > 1 ? 'x' : ''} message${nonLus > 1 ? 's' : ''}`}>{nonLus}</b>}</button>
        </div> : c.statut === 'nouvelle' && <p class="aide">Dès qu’un livreur prend la course, vous verrez sa position et pourrez lui écrire ici.</p>}
        {c.statut !== 'annulee' && <ol class="fil">{ETAPES.map(([s, n], i) => { const h = c.histo.findLast((x) => x.statut === s); return <li key={s} class={i < k || c.statut === 'livree' ? 'fait' : i === k ? 'la' : ''} aria-current={i === k ? 'step' : undefined}><i /><span>{n}</span><small>{h && i <= k ? heure(h.le) : ''}</small></li>; })}</ol>}
        {!fini && <div class="code"><span>Donnez ce code au livreur, une fois la commande en main</span><b aria-label={[...c.code].join(' ')}>{c.code}</b></div>}
        <details class="pli"><summary>Détail, {prix(c.total)}</summary><ul>{c.lignes.map((x) => <li key={x.id + x.choix}><span>{x.qte} × {x.nom}</span><span>{prix(x.prix * x.qte)}</span></li>)}<li><span>Livraison</span><span>{prix(c.frais)}</span></li></ul><p>À payer à la livraison : {nomPaiement(c.paiement)}{c.monnaie ? `, monnaie sur ${prix(c.monnaie)}` : ''}. Repère : {c.repere}.</p></details>
        <div class="suivi-actions">
          {c.statut === 'nouvelle' && <Maintenir question="Annuler cette commande ?" surConfirme={() => api(`commandes/${token}/annuler`, {}).then(setC).catch((e) => setMsg(e.message))}>Annuler la commande</Maintenir>}
          {fini && <Lien class="bouton" vers="/catalogues" teinte="var(--rouge)">Commander à nouveau</Lien>}
          {c.offres && <button class="lien" onClick={() => api(`commandes/${token}/stop-offres`, {}).then(() => setMsg('Vous ne recevrez plus nos offres.'))}>Ne plus recevoir les offres</button>}
        </div>
        {msg && <p class="aide" role="status">{msg}</p>}
      </section>
      {l && <Discussion ouvert={parle} fermer={() => setParle(false)} messages={messages} moi="client" nom={l.nom} active={!fini} rapides={RAPIDES} envoyer={(texte) => api(`commandes/${token}/messages`, { texte })} />}
    </main>
  );
}
