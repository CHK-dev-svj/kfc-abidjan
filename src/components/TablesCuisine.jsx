import { useState } from 'preact/hooks';
import { api, prix, heure, tel, jourLong } from '../lib/api.js';
import { nomPlacement, compoTexte } from '../lib/catalogues.js';
import { Maintenir } from '../lib/gestes.jsx';

const ETATS = { arrivee: 'Arrivés', absente: 'Absents', annulee: 'Annulée' };
export default function TablesCuisine({ tables, dire }) {
  const [resto, setResto] = useState(''), noms = [...new Map(tables.map((t) => [t.restaurant.id, t.restaurant.nom]))];
  const l = tables.filter((t) => !resto || t.restaurant.id === resto), jours = [...new Set(l.map((t) => jourLong(t.debut)))];
  const pousser = (t, vers) => api(`equipe/reservations/${t.id}/etape`, { vers }).then(() => dire('')).catch((e) => dire(e.message));
  return (
    <section class="salle-liste">
      <header><h2>Réservations</h2>{noms.length > 1 && <label>Restaurant <select value={resto} onChange={(e) => setResto(e.currentTarget.value)}><option value="">Tous</option>{noms.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></label>}</header>
      {!l.length && <p class="rien">Aucune table réservée. Les prochaines s’afficheront ici avec un signal sonore.</p>}
      {jours.map((j) => { const d = l.filter((t) => jourLong(t.debut) === j), v = d.filter((t) => ['confirmee', 'arrivee'].includes(t.statut)); return (
        <section key={j}><h3>{j}<span>{v.length} table{v.length > 1 ? 's' : ''}, {v.reduce((s, t) => s + t.personnes, 0)} couverts</span></h3>
          <ul>{d.map((t) => <li key={t.id} data-etat={t.statut}>
            <b class="h">{heure(t.debut)}</b><b class="n">{t.personnes}<small>pers.</small></b>
            <div><b>{t.prenom}</b> <a href={`tel:+225${t.tel}`}>{tel(t.tel)}</a><small>{t.restaurant.nom}, {nomPlacement(t.placement).toLowerCase()}, code {t.code}</small>{t.note && <p class="note-client">{t.note}</p>}</div>
            <div>{t.formules.length ? t.formules.map((f) => <p key={f.id}><b>{f.qte} × {f.nom}</b><small>{compoTexte(f.compo)}</small></p>) : <small>Commande sur place</small>}{t.total > 0 && <small>{prix(t.total)} à encaisser</small>}</div>
            <div class="rang">{t.statut === 'confirmee' ? <><button class="petit" onClick={() => pousser(t, 'arrivee')}>Arrivés</button><button class="lien" onClick={() => pousser(t, 'absente')}>Absents</button><Maintenir question={`Annuler la table de ${t.prenom} à ${heure(t.debut)} ?`} surConfirme={() => pousser(t, 'annulee')}>Annuler</Maintenir></> : <><span class="etat">{ETATS[t.statut]}</span>{t.statut !== 'annulee' && <button class="lien" onClick={() => pousser(t, 'confirmee')}>Corriger</button>}</>}</div>
          </li>)}</ul></section>); })}
    </section>
  );
}
