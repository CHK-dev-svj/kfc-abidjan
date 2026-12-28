import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import Coque, { Lien } from '../components/Coque.jsx';
import Vitrine from '../stage/Vitrine.jsx';
import PlanTable from '../components/PlanTable.jsx';
import Pied from '../components/Pied.jsx';
import { compterAction } from '../lib/mesure.js';
import { PLACEMENTS, compoTexte } from '../lib/catalogues.js';
import { api, prix, km, aller, calme, jourLong } from '../lib/api.js';
import { client, tables, brouillon, lieu } from '../lib/panier.js';
import { Icone } from '../lib/icones.jsx';
import { BoutonBarre, useBarre, Squelette } from '../lib/gestes.jsx';
import { BASE } from '../lib/base.js';

const JOUR = 864e5, iso = (t) => new Date(t).toISOString().slice(0, 10); // Abidjan est à l'heure UTC
const cleUnique = () => Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => b.toString(16).padStart(2, '0')).join('');
const loin = (a, b) => Math.hypot((b.lng - a.lng) * Math.cos(a.lat * Math.PI / 180), b.lat - a.lat) * 111320;
const court = (t, o) => new Date(t).toLocaleDateString('fr-FR', { ...o, timeZone: 'Africa/Abidjan' }).replace('.', '');

function Formulaire({ formules, restaurants, surPlace, b, poser, plan }) {
  const auj = Math.floor(Date.now() / JOUR) * JOUR, moi = client.utiliser(), ici = lieu.utiliser();
  const [creneaux, setCreneaux] = useState(null), [err, setErr] = useState({}), barre = useBarre(), [n, setN] = useState(0), cle = useRef(cleUnique()), form = useRef();
  const jours = useMemo(() => Array.from({ length: surPlace.jours }, (_, i) => auj + i * JOUR), [auj]);
  const restos = useMemo(() => (ici ? [...restaurants].sort((x, y) => loin(ici, x) - loin(ici, y)) : restaurants), [ici, restaurants]);
  const choisies = formules.filter((f) => b.formules[f.id]).map((f) => ({ ...f, qte: b.formules[f.id] })), total = choisies.reduce((t, f) => t + f.prix * f.qte, 0);
  const resto = restaurants.find((r) => r.id === b.restaurant), c = creneaux?.find((x) => x.heure === b.heure), heureOk = c && c.libres >= b.personnes;

  useEffect(() => {
    if (!b.restaurant || !b.date) return; let la = true; setCreneaux(null);
    api(`reservations/creneaux?restaurant=${b.restaurant}&date=${b.date}`).then((r) => la && setCreneaux(r.creneaux)).catch((e) => la && setErr({ heure: e.message }));
    return () => { la = false; };
  }, [b.restaurant, b.date, n]);
  const effacer = (k) => setErr((e) => ({ ...e, [k]: '', tout: '' }));
  const mettre = (id, q) => { const f = { ...b.formules }; if (q < 1) delete f[id]; else f[id] = Math.min(20, q); poser({ formules: f }); effacer('formules'); };

  const envoyer = async (e) => {
    e.preventDefault(); if (barre.occupe) return; const x = {};
    if (!b.restaurant) x.restaurant = 'Choisissez un restaurant.';
    if (!b.date) x.date = 'Choisissez un jour.';
    if (b.restaurant && b.date && !heureOk) x.heure = 'Choisissez une heure libre pour votre table.';
    setErr(x);
    if (Object.keys(x).length) { const f = form.current.querySelector(`[data-champ-form=${Object.keys(x)[0]}]`); f?.scrollIntoView({ block: 'center', behavior: calme() ? 'auto' : 'smooth' }); f?.querySelector('input:not(:disabled)')?.focus({ preventScroll: true }); return; }
    if (!moi) return aller('/compte?suite=reservation', 'var(--rouge)');
    try {
      const r = await barre.lancer(() => api('reservations', { jeton: moi.jeton, cle: cle.current, restaurant: b.restaurant, date: b.date, heure: b.heure, personnes: b.personnes, formules: choisies.map(({ id, qte }) => ({ id, qte })), placement: b.placement, note: b.note }));
      const [h, m] = b.heure.split(':').map(Number);
      tables.poser((t) => [{ token: r.token, debut: Date.parse(`${b.date}T00:00:00Z`) + (h * 60 + m) * 6e4, nom: resto.nom }, ...t].slice(0, 20));
      compterAction('reservation'); brouillon.poser({}); aller(`/table/${r.token}`, 'var(--rouge)');
    } catch (y) { if (y.champ === 'optin') { client.poser(null); return aller('/compte?suite=reservation', 'var(--rouge)'); } setErr({ [y.champ || 'tout']: y.message, tout: y.message }); if (y.champ === 'heure') setN(n + 1); }
  };
  const Creneaux = ({ titre, l }) => l.length > 0 && <><h4>{titre}</h4><div class="heures relais">{l.map((x) => { const non = x.libres < b.personnes; return <label key={x.heure}><input type="radio" name="heure" disabled={non} checked={b.heure === x.heure && !non} onChange={() => { poser({ heure: x.heure }); effacer('heure'); }} /><span>{x.heure}<small>{x.passe ? 'passé' : !x.libres ? 'complet' : non ? `${x.libres} place${x.libres > 1 ? 's' : ''}` : x.libres <= 8 ? `reste ${x.libres}` : 'libre'}</small></span></label>; })}</div></>;

  return (
    <form class="resa" onSubmit={envoyer} ref={form} noValidate>
      <div class="resa-choix">
        <fieldset data-champ-form="restaurant"><legend>Quel restaurant ?</legend>
          <div class="restos">{restos.map((r) => <label key={r.id}><input type="radio" name="restaurant" checked={b.restaurant === r.id} onChange={() => { poser({ restaurant: r.id }); effacer('restaurant'); }} /><span>{r.nom}{ici && <small>à {km(loin(ici, r))} à vol d’oiseau</small>}</span></label>)}</div>
          {err.restaurant && <p class="erreur" role="alert">{err.restaurant}</p>}</fieldset>
        <fieldset data-champ-form="date"><legend>Quel jour ?</legend>
          <div class="jours">{jours.map((t, i) => <label key={t}><input type="radio" name="date" checked={b.date === iso(t)} onChange={() => { poser({ date: iso(t) }); effacer('date'); }} /><span><small>{i === 0 ? 'Auj.' : i === 1 ? 'Demain' : court(t, { weekday: 'short' })}</small><b>{court(t, { day: 'numeric' })}</b><small>{court(t, { month: 'short' })}</small></span></label>)}</div>
          {err.date && <p class="erreur" role="alert">{err.date}</p>}</fieldset>
        <fieldset data-champ-form="heure"><legend>À quelle heure ?</legend>
          {!b.restaurant || !b.date ? <p class="aide">Choisissez d’abord le restaurant et le jour.</p> : err.heure && !creneaux ? <p class="erreur" role="alert">{err.heure} <button type="button" class="lien" onClick={() => { setErr({}); setN(n + 1); }}>Réessayer</button></p> : !creneaux ? <><h4>Midi et après-midi</h4><Squelette n={12} class="heures" /><h4>Soir</h4><Squelette n={9} class="heures" /></>
            : creneaux.every((x) => x.passe) ? <p class="aide">Le service est terminé pour ce jour. Choisissez le suivant.</p>
            : <><Creneaux titre="Midi et après-midi" l={creneaux.filter((x) => x.heure < '17:00' && !x.passe)} /><Creneaux titre="Soir" l={creneaux.filter((x) => x.heure >= '17:00' && !x.passe)} /></>}
          {err.heure && creneaux && <p class="erreur" role="alert">{err.heure}</p>}</fieldset>
        <fieldset><legend>Où s’asseoir ?</legend>
          <div class="places">{PLACEMENTS.map(([id, nom]) => <label key={id}><input type="radio" name="placement" checked={b.placement === id} onChange={() => poser({ placement: id })} /><span>{id === 'indifferent' ? <i aria-hidden="true"><PlanTable n={4} /></i> : <img src={BASE + (id === 'banquette' ? 'photos/epices.webp' : 'photos/grande-table.webp')} alt="" loading="lazy" />}<b>{nom}</b></span></label>)}</div>
          <p class="aide">Selon les places libres à votre arrivée.</p></fieldset>
        <div><label for="mot" class="legende">Un mot pour l’équipe (facultatif)</label><input id="mot" value={b.note} maxLength={200} placeholder="C’est l’anniversaire de Malik" onInput={(e) => poser({ note: e.currentTarget.value })} /></div>
      </div>

      <aside class="resa-recap" aria-label="Votre réservation">
        <h2>Votre table</h2>
        <PlanTable n={b.personnes} />
        <dl><div><dt>Restaurant</dt><dd>{resto?.nom || 'À choisir'}</dd></div><div><dt>Jour</dt><dd>{b.date ? jourLong(Date.parse(b.date)) : 'À choisir'}</dd></div><div><dt>Heure</dt><dd>{heureOk ? b.heure : 'À choisir'}</dd></div></dl>
        <ul class="recap-menus">{choisies.map((f) => <li key={f.id}><div><b>{f.nom}</b><small>{prix(f.prix * f.qte)}{!f.dispo && ' · en rupture'}</small></div><div class="pas"><button type="button" onClick={() => mettre(f.id, f.qte - 1)} aria-label={`Retirer un menu ${f.nom}`}><Icone n="minus" t={16} /></button><output>{f.qte}</output><button type="button" onClick={() => mettre(f.id, f.qte + 1)} aria-label={`Ajouter un menu ${f.nom}`}><Icone n="plus" t={16} /></button></div></li>)}
          {!choisies.length && <li class="aucun">Aucun menu : vous choisirez sur place.</li>}</ul>
        <details class="pli"><summary>Ajouter un menu</summary><div class="ajouts">{formules.filter((f) => !b.formules[f.id]).map((f) => <button type="button" key={f.id} disabled={!f.dispo} onClick={() => mettre(f.id, 1)}><span><b>{f.nom}</b><small>{compoTexte(f.compo)}</small></span><b>{prix(f.prix)}</b></button>)}</div></details>
        {total > 0 && <p class="total"><span>À régler sur place</span><b>{prix(total)}</b></p>}
        {(err.tout || err.formules) && <p class="erreur" role="alert">{err.tout || err.formules}</p>}
        <BoutonBarre etat={barre.etat} fait="Table réservée">{moi ? 'Réserver la table' : 'Créer mon compte et réserver'}</BoutonBarre>
      </aside>
    </form>
  );
}

function Contenu({ formules, restaurants, surPlace, sac, dire }) {
  const brut = brouillon.utiliser(), auj = iso(Date.now()), section = useRef(), max = surPlace.maxPersonnes;
  const b = { restaurant: '', personnes: 2, heure: '', placement: 'indifferent', note: '', ...brut, formules: Object.fromEntries(Object.entries(brut.formules || {}).filter(([id]) => formules.some((f) => f.id === id))), date: brut.date >= auj ? brut.date : '' };
  const poser = (x) => brouillon.poser((o) => ({ ...o, ...x }));
  const nb = (n) => poser({ personnes: Math.max(1, Math.min(max, n)) }), refB = useRef(b); refB.current = b;
  const vers = () => section.current.scrollIntoView({ behavior: calme() ? 'auto' : 'smooth' });
  useEffect(() => {
    
    if (location.hash === '#table') requestAnimationFrame(() => document.querySelector('.resa')?.scrollIntoView({ behavior: 'instant' }));
    const f = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
      const r = section.current.getBoundingClientRect(); if (r.top > innerHeight * 0.55 || r.bottom < innerHeight * 0.3) return;
      if (/^\d$/.test(e.key)) nb(+e.key || 10); else if (e.key === '+' || e.key === 'ArrowRight') nb(refB.current.personnes + 1); else if (e.key === '-' || e.key === 'ArrowLeft') nb(refB.current.personnes - 1);
    };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  }, []);
  const plats = useMemo(() => formules.map((f) => ({ ...f, cat: 'Sur place', choix: [{ id: 'base', nom: f.nom, prix: f.prix }] })), [formules]);
  const prendre = (f, c, q) => {
    const o = refB.current, form = { ...o.formules, [f.id]: Math.min(20, (o.formules[f.id] || 0) + q) };
    const pour = formules.reduce((t, x) => t + (form[x.id] || 0) * x.pour, 0);
    poser({ formules: form, personnes: Math.min(max, Math.max(o.formules && Object.keys(o.formules).length ? o.personnes : 1, pour)) });
  };
  return <>
    <Vitrine plats={plats} depart="duo" titre="Réserver une table au KFC" mot="Choisir" fait="ajouté à votre table" objet="menu" bloque={false} surPanier={vers} surAjout={prendre} cibleVol={sac} />
    <section class="convives" ref={section} id="convives">
      <div><h2>Vous êtes combien ?</h2>
        <div class="convives-pas"><button onClick={() => nb(b.personnes - 1)} disabled={b.personnes < 2} aria-label="Une personne de moins"><Icone n="minus" t={28} /></button><output aria-live="polite">{b.personnes}<span class="cache"> personnes</span></output><button onClick={() => nb(b.personnes + 1)} disabled={b.personnes >= max} aria-label="Une personne de plus"><Icone n="plus" t={28} /></button></div>
        <p class="astuce"><span><kbd>1</kbd> à <kbd>9</kbd> au clavier</span></p>
        <p>Jusqu’à {max} personnes. La table est à vous pendant {surPlace.duree / 60 === 1.5 ? '1 h 30' : `${surPlace.duree} min`}.</p></div>
      <PlanTable n={b.personnes} />
    </section>
    <div id="table"><Formulaire formules={formules} restaurants={restaurants} surPlace={surPlace} b={b} poser={poser} /></div>
    <Pied />
  </>;
}

const Sac = ({ sac }) => {
  const b = brouillon.utiliser(), n = Object.values(b.formules || {}).reduce((t, x) => t + x, 0);
  return <button class="sac" ref={sac} onClick={() => document.querySelector('.convives')?.scrollIntoView({ behavior: calme() ? 'auto' : 'smooth' })} aria-label={`Ma table, ${b.personnes || 2} personnes, ${n} menu${n > 1 ? 's' : ''}`}><Icone n="storefront" /><span>Ma table</span>{n > 0 && <b key={n}>{n}</b>}</button>;
};
export default function Reservation() {
  return <Coque flotte scene="table" sansPanier droite={({ sac }) => <Sac sac={sac} />}>{(x) => <Contenu {...x} />}</Coque>;
}
