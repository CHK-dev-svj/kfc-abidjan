import { useState, useEffect, useRef } from 'preact/hooks';
import { lazy, Suspense } from 'preact/compat';
import { Boite } from './Panier.jsx';
import Optin from './Optin.jsx';
import { QUARTIERS } from '../lib/quartiers.js';
import { api, prix, km, tel, aller, PAIEMENTS } from '../lib/api.js';
import { panier, client, lieu, suivis, detailler } from '../lib/panier.js';
import { Icone } from '../lib/icones.jsx';
import { lien } from '../lib/base.js';
import { compterAction } from '../lib/mesure.js';
import { BoutonBarre, useBarre, Bouton } from '../lib/gestes.jsx';
const Carte = lazy(() => import('./Carte.jsx'));

const cleUnique = () => Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => b.toString(16).padStart(2, '0')).join('');
const ETAPES = ['Vous', 'Où livrer', 'Paiement'];

export default function Commande({ plats, ouvert, fermer }) {
  const c = client.utiliser(), garde = lieu.utiliser(), { lignes, total } = detailler(panier.utiliser(), plats);
  const [e, setE] = useState(0), [pos, setPos] = useState(garde), [viser, setViser] = useState(garde), [repere, setRepere] = useState(garde?.repere || '');
  const [devis, setDevis] = useState(null), [calcul, setCalcul] = useState(false), [geo, setGeo] = useState('');
  const [paie, setPaie] = useState('especes'), [monnaie, setMonnaie] = useState(null), [note, setNote] = useState('');
  const [err, setErr] = useState({}), barre = useBarre(), cle = useRef(cleUnique()), tete = useRef(), [neuf, setNeuf] = useState(true);

  useEffect(() => { if (!ouvert) return setNeuf(true); setE(client.lire() ? 1 : 0); setErr({}); const t = setTimeout(() => setNeuf(false), 900); return () => clearTimeout(t); }, [ouvert]);
  useEffect(() => { if (ouvert) tete.current?.focus({ preventScroll: true }); }, [e, ouvert]);
  useEffect(() => {
    if (!pos || !ouvert) return; let vivant = true; setCalcul(true);
    const t = setTimeout(() => api('devis', { lat: pos.lat, lng: pos.lng }).then((d) => { if (vivant) { setDevis(d); setErr((x) => ({ ...x, lieu: '' })); } }).catch((x) => { if (vivant) { setDevis(null); setErr({ lieu: x.message }); } }).finally(() => vivant && setCalcul(false)), 350);
    return () => { vivant = false; clearTimeout(t); };
  }, [pos?.lat, pos?.lng, ouvert]);

  const localiser = () => {
    if (!navigator.geolocation) return setGeo('Votre appareil ne donne pas sa position. Déplacez la carte.');
    setGeo('Recherche de votre position…');
    navigator.geolocation.getCurrentPosition((p) => { setGeo(''); setViser({ lat: p.coords.latitude, lng: p.coords.longitude, zoom: 17, n: Date.now() }); }, () => setGeo('Position introuvable. Choisissez un quartier, puis déplacez la carte.'), { enableHighAccuracy: true, timeout: 10000 });
  };
  const versPaiement = (ev) => {
    ev.preventDefault(); const n = {};
    if (!pos) n.lieu = 'Placez le repère sur votre adresse.'; else if (calcul) return; else if (devis && !devis.servi) n.lieu = 'Cette adresse est hors de notre zone de livraison.'; else if (!devis) n.lieu = err.lieu || 'Le trajet n’a pas pu être calculé. Déplacez légèrement la carte.';
    if (repere.trim().length < 4) n.repere = 'Donnez un repère : immeuble, pharmacie, portail…';
    setErr(n); if (n.repere) return document.getElementById('repere').focus(); if (n.lieu) return;
    lieu.poser({ lat: pos.lat, lng: pos.lng, zoom: 16.5, repere: repere.trim() }); setE(2);
  };
  const totalFinal = total + (devis?.frais || 0);
  const billets = [5000, 10000, 20000, 50000].filter((b) => b > totalFinal).slice(0, 3);
  const valider = async (ev) => {
    ev.preventDefault(); if (barre.occupe) return; setErr({});
    try {
      const r = await barre.lancer(() => api('commandes', { jeton: client.lire().jeton, cle: cle.current, lignes: lignes.map(({ id, choix, qte }) => ({ id, choix, qte })), lat: pos.lat, lng: pos.lng, repere, note, paiement: paie, monnaie }));
      barre.remettre(); compterAction('commande');
      cle.current = cleUnique(); panier.poser([]); suivis.poser((s) => [{ token: r.token, le: Date.now() }, ...s].slice(0, 10)); fermer(); aller(`/suivi/${r.token}`);
    } catch (x) {
      if (x.champ === 'optin') { client.poser(null); setE(0); } else if (x.champ === 'lieu' || x.champ === 'repere') setE(1);
      setErr({ [x.champ || 'tout']: x.message, tout: x.message });
    }
  };

  return (
    <Boite ouvert={ouvert} fermer={fermer} class={`commande e${e} ${neuf ? 'neuf' : ''}`} titre="Commander">
      <div class="rideau" aria-hidden="true">{Array.from({ length: 10 }, (_, k) => <i key={k} style={`--k:${k}`} />)}</div>
      <header>
        <button class="rond" onClick={() => (e > (c ? 1 : 0) ? setE(e - 1) : fermer())} aria-label={e > (c ? 1 : 0) ? 'Étape précédente' : 'Fermer'}><Icone n={e > (c ? 1 : 0) ? 'caret-left' : 'x'} /></button>
        <ol class="etapes">{ETAPES.map((n, k) => <li key={n} class={k < e ? 'fait' : ''} aria-current={k === e ? 'step' : undefined}>{n}</li>)}</ol>
        <b class="somme">{prix(e === 2 ? totalFinal : total)}</b>
      </header>

      {ouvert && e === 0 && <section class="pas-vous"><h2 ref={tete} tabIndex={-1}>Qui passe commande ?</h2><Optin bouton="Continuer" surFini={() => setE(1)} /></section>}

      {ouvert && e === 1 && (
        <form class="pas-lieu" onSubmit={versPaiement} noValidate>
          <div class="lieu-carte">
            <Suspense fallback={<div class="carte attente">Chargement de la carte…</div>}><Carte viser={viser} surDeplace={(p) => setPos(p)} libelle="Placez le repère sur votre adresse" /></Suspense>
            <button type="button" class="ici" onClick={localiser}><Icone n="crosshair" /> Me localiser</button>
          </div>
          <div class="lieu-form">
            <h2 ref={tete} tabIndex={-1}>Où livrer, {c?.prenom} ?</h2>
            <p class="qui">{c && tel(c.tel)} <button type="button" class="lien" onClick={() => setE(0)}>Modifier</button></p>
            {geo && <p class="aide" role="status">{geo}</p>}
            <p class="consigne">Choisissez un quartier, puis glissez la carte sous le repère.</p>
            <div class="quartiers">{QUARTIERS.map((q) => <button type="button" key={q.nom} onClick={() => setViser({ ...q, zoom: 15, n: Date.now() })}>{q.nom}</button>)}</div>
            <label for="repere">Repère pour le livreur</label>
            <input id="repere" value={repere} maxLength={200} placeholder="Portail bleu, face à la pharmacie" aria-invalid={!!err.repere} aria-describedby="repere-e" onInput={(x) => { setRepere(x.currentTarget.value); setErr({ ...err, repere: '' }); }} />
            <p id="repere-e" class="erreur" role="alert">{err.repere}</p>
            <div class="devis" aria-live="polite">
              {err.lieu ? <p class="erreur">{err.lieu}</p> : !pos ? <p>Le prix de la livraison s’affiche dès que vous placez le repère.</p> : calcul || !devis ? <p>Calcul du trajet…</p>
                : devis.servi ? <><b>{prix(devis.frais)}</b><span>Environ {devis.minutes} min<br />{devis.restaurant.nom}, {km(devis.distance)}</span></> : <p class="erreur">Trop loin : {km(devis.distance)} du restaurant le plus proche.</p>}
            </div>
            <Bouton>Continuer</Bouton>
          </div>
        </form>)}

      {ouvert && e === 2 && (
        <form class="pas-paie" onSubmit={valider}>
          <div>
            <h2 ref={tete} tabIndex={-1}>Vous payez à la livraison</h2>
            <fieldset class="moyens"><legend class="cache">Moyen de paiement</legend>{PAIEMENTS.map(([id, n]) => <label key={id}><input type="radio" name="paie" checked={paie === id} onChange={() => setPaie(id)} /><span>{n}</span></label>)}</fieldset>
            {paie === 'especes' && <fieldset class="billets"><legend>Prévoir la monnaie sur</legend>{[null, ...billets].map((b) => <label key={b}><input type="radio" name="monnaie" checked={monnaie === b} onChange={() => setMonnaie(b)} /><span>{b ? prix(b) : 'J’ai l’appoint'}</span></label>)}</fieldset>}
            <label for="note">Une précision sur vos plats (facultatif)</label>
            <input id="note" value={note} maxLength={200} onInput={(x) => setNote(x.currentTarget.value)} />
          </div>
          <div class="ticket-fin">
            <ul>{lignes.map((l) => <li key={l.id + l.choix}><span>{l.qte} × {l.nom}{l.unique ? '' : `, ${l.choixNom.toLowerCase()}`}</span><span>{prix(l.prix * l.qte)}</span></li>)}
              <li><span>Livraison depuis {devis?.restaurant.nom}</span><span>{prix(devis?.frais || 0)}</span></li></ul>
            <p class="total"><span>Total</span><b>{prix(totalFinal)}</b></p>
            {err.tout && <p class="erreur" role="alert">{err.tout}</p>}
            <BoutonBarre etat={barre.etat} fait="Commande envoyée" disabled={!lignes.length}>Confirmer la commande</BoutonBarre>
            <p class="mentions">En confirmant, vous acceptez les <a href={lien('/conditions')} target="_blank">conditions générales</a>.</p>
          </div>
        </form>)}
    </Boite>
  );
}
