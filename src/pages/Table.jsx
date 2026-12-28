import { useEffect, useState } from 'preact/hooks';
import Carte from '../components/Carte.jsx';
import PlanTable from '../components/PlanTable.jsx';
import { Marque, Lien } from '../components/Coque.jsx';
import { api, ecouter, prix, heure, jourLong } from '../lib/api.js';
import { nomPlacement, compoTexte } from '../lib/catalogues.js';
import { tables } from '../lib/panier.js';
import { Icone } from '../lib/icones.jsx';
import { Maintenir, Bouton } from '../lib/gestes.jsx';
import { lien } from '../lib/base.js';

const PHRASES = { confirmee: 'Votre table est réservée.', arrivee: 'Installez-vous, bon appétit.', absente: 'Nous ne vous avons pas vus.', annulee: 'Cette réservation est annulée.' };
function dans(t) {
  const m = Math.round((t - Date.now()) / 6e4), f = new Intl.RelativeTimeFormat('fr', { numeric: 'auto' });
  return m < 0 ? '' : m < 90 ? f.format(m, 'minute') : m < 36 * 60 ? f.format(Math.round(m / 60), 'hour') : f.format(Math.round(m / 1440), 'day');
}
function agenda(r) {
  const d = (t) => new Date(t).toISOString().replace(/[-:]|\.\d{3}/g, ''), e = (s) => s.replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n');
  const t = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//KFC Abidjan//Table//FR', 'BEGIN:VEVENT', `UID:table-${r.id}-${r.cree}@kfc-abidjan`, `DTSTAMP:${d(Date.now())}`, `DTSTART:${d(r.debut)}`, `DTEND:${d(r.debut + r.duree * 6e4)}`, `SUMMARY:${e(`KFC ${r.restaurant.nom}, table pour ${r.personnes}`)}`, `LOCATION:${e(`KFC ${r.restaurant.nom}, Abidjan`)}`, `DESCRIPTION:${e(`Code à donner à l'accueil : ${r.code}`)}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/calendar' })); a.download = 'table-kfc.ics'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export default function Table({ token }) {
  const [r, setR] = useState(null), [err, setErr] = useState(''), [msg, setMsg] = useState(''), [lien, setLien] = useState(true), [, tic] = useState(0);
  useEffect(() => {
    document.title = 'Ma table, KFC Abidjan'; let stop = () => {}, la = true;
    api(`reservations/${token}`).then((x) => { if (!la) return; setR(x); stop = ecouter(`reservations/${token}/flux`, setR, setLien); }).catch((e) => la && setErr(e.message));
    const t = setInterval(() => tic((x) => x + 1), 30000); return () => { la = false; stop(); clearInterval(t); };
  }, [token]);
  useEffect(() => { if (r?.statut === 'annulee') tables.poser((t) => t.filter((x) => x.token !== token)); }, [r?.statut]);
  if (err) return <div class="attente"><p>{err}</p><a class="bouton clair" href={lien('/reservation')}>Réserver une table</a></div>;
  if (!r) return <div class="attente" role="status">Chargement…</div>;
  const ok = r.statut === 'confirmee', x = r.restaurant, plan = `https://www.google.com/maps/search/?api=1&query=${x.lat},${x.lng}`;
  const invite = `On mange au KFC ${x.nom} ${jourLong(r.debut)} à ${heure(r.debut)}. La table est au nom de ${r.prenom}. ${plan}`;
  return (
    <main class="billet-page" data-etat={r.statut}>
      <section class="billet">
        <header><Marque /><Lien class="rond" vers="/catalogues" aria-label="Retour aux catalogues"><Icone n="x" /></Lien></header>
        {!lien && <p class="horsligne" role="status">Connexion perdue. Nouvelle tentative…</p>}
        <div aria-live="polite"><h1>{PHRASES[r.statut]}</h1>{ok && <p class="dans">{dans(r.debut)}</p>}</div>
        <p class="billet-heure">{heure(r.debut)}</p>
        <p class="billet-jour">{jourLong(r.debut)}<br />KFC {x.nom}, au nom de {r.prenom}</p>
        <PlanTable n={r.personnes} />
        {ok && <div class="code"><span>À donner à l’accueil en arrivant</span><b aria-label={[...r.code].join(' ')}>{r.code}</b></div>}
        <div class="billet-menus">{r.formules.length ? <><ul>{r.formules.map((f) => <li key={f.id}><span><b>{f.qte} × {f.nom}</b><small>{compoTexte(f.compo)}</small></span><span>{prix(f.prix * f.qte)}</span></li>)}</ul><p class="total"><span>À régler sur place</span><b>{prix(r.total)}</b></p></> : <p>Pas de menu réservé : vous choisirez sur place.</p>}
          <p>Placement : {nomPlacement(r.placement).toLowerCase()}{r.note && `. Votre mot : ${r.note}`}</p></div>
        {ok ? <div class="billet-actions">
          <Bouton as="a" href={`https://wa.me/?text=${encodeURIComponent(invite)}`} target="_blank" rel="noopener"><Icone n="whatsapp-logo" /> Inviter la bande</Bouton>
          <button class="lien" onClick={() => agenda(r)}>Ajouter à mon agenda</button>
          <Maintenir question="Annuler cette réservation ?" surConfirme={() => api(`reservations/${token}/annuler`, {}).then(setR).catch((e) => setMsg(e.message))}>Annuler ma table</Maintenir>
        </div> : <div class="billet-actions"><Lien class="bouton" vers="/reservation" teinte="var(--sombre)">Réserver une autre table</Lien></div>}
        {msg && <p role="alert">{msg}</p>}
      </section>
      <section class="billet-carte"><Carte points={[{ id: x.id, type: 'resto', lat: x.lat, lng: x.lng, texte: `KFC ${x.nom}` }]} viser={{ lat: x.lat, lng: x.lng, zoom: 16 }} libelle={`KFC ${x.nom} sur la carte`} /><a class="ici" href={`https://www.google.com/maps/dir/?api=1&destination=${x.lat},${x.lng}`} target="_blank" rel="noopener"><Icone n="navigation-arrow" /> Itinéraire</a></section>
    </main>
  );
}
