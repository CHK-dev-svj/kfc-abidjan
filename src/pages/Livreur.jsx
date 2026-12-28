import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import Carte from '../components/Carte.jsx';
import Connexion, { useEquipe } from '../components/Connexion.jsx';
import Discussion, { useNonLus } from '../components/Discussion.jsx';
import Invitation from '../components/Invitation.jsx';
import { api, prix, km, nomPaiement } from '../lib/api.js';
import { sonner } from '../lib/son.js';
import { Icone } from '../lib/icones.jsx';
import { Bascule, Bouton, Maintenir } from '../lib/gestes.jsx';

const RAPIDES = ['Je suis au restaurant', 'Je pars, à tout de suite', 'Je suis arrivé', 'Je ne trouve pas, guidez-moi'];

function Course({ c, agir, demo, simuler, simule, parler, nonLus }) {
  const [code, setCode] = useState(''), [err, setErr] = useState('');
  const route = c.statut === 'route', but = route ? c : c.restaurant;
  const faire = (vers, plus) => agir(c.id, vers, plus).catch((e) => setErr(e.message));
  return (
    <section class="course">
      <header><div><h2>{route ? c.prenom : c.restaurant.nom}</h2><p>{route ? c.repere : `Allez au restaurant et demandez la commande de ${c.prenom}.`}</p></div><p class="eta"><b>{c.minutes}</b> min<span>{km(c.restant)}</span></p></header>
      <div class="course-liens">
        <a href={`https://www.google.com/maps/dir/?api=1&destination=${but.lat},${but.lng}&travelmode=driving`} target="_blank" rel="noopener"><Icone n="navigation-arrow" /> Guidage</a>
        <button onClick={parler}><Icone n="chat-circle-dots" /> Écrire{nonLus > 0 && <b class="pastille" aria-label={`${nonLus} non lu${nonLus > 1 ? 's' : ''}`}>{nonLus}</b>}</button>
        <a href={`tel:+225${c.tel}`}><Icone n="phone" /> Appeler</a>
      </div>
      <p class="encaisse"><b>{prix(c.total)}</b> {nomPaiement(c.paiement)}{c.monnaie ? `, prévoir ${prix(c.monnaie - c.total)} de monnaie` : ''}</p>
      <details class="pli" open={!route}><summary>{route ? 'Dans le sac' : 'À récupérer'} : {c.lignes.reduce((t, l) => t + l.qte, 0)} article{c.lignes.reduce((t, l) => t + l.qte, 0) > 1 ? 's' : ''}</summary><ul>{c.lignes.map((l) => <li key={l.id + l.choix}>{l.qte} × {l.nom}, {l.choixNom.toLowerCase()}</li>)}</ul>{c.note && <p class="note-client">{c.note}</p>}</details>
      {!route && <><Bouton onClick={() => faire('route')}>J’ai la commande</Bouton><Maintenir question="Rendre cette course ?" surConfirme={() => faire('rendre')}>Rendre la course</Maintenir></>}
      {route && <form class="remise" onSubmit={(e) => { e.preventDefault(); faire('livree', { code }); }}><label for="remise">Code du client</label><input id="remise" inputMode="numeric" autocomplete="off" maxLength={4} value={code} onInput={(e) => { setCode(e.currentTarget.value.replace(/\D/g, '')); setErr(''); }} /><Bouton disabled={code.length < 4}>Livrée</Bouton></form>}
      {err && <p class="erreur" role="alert">{err}</p>}
      {demo && <button class="lien" onClick={() => simuler(c)}>{simule ? 'Arrêter la démonstration' : 'Démonstration : rouler tout seul'}</button>}
    </section>
  );
}

export default function Livreur() {
  const { etat, lien, recharger, quitter } = useEquipe('livreur'), [pos, setPos] = useState(null), [gps, setGps] = useState(''), [simule, setSimule] = useState(false), [msg, setMsg] = useState(''), [parle, setParle] = useState(false);
  const dernier = useRef(0), roule = useRef(null);
  const actif = !!etat?.moi?.actif, mienne = etat?.commandes.filter((c) => c.livreur?.id === etat.moi.id) || [], libres = etat?.commandes.filter((c) => !c.livreur) || [];
  const c = mienne[0], messages = c?.messages || [], nonLus = useNonLus(messages, 'livreur', parle, `l${c?.id || 0}`), vues = useRef(null);
  // Une nouvelle course sonne, seulement si le livreur est libre.
  useEffect(() => { if (!etat) return; const n = libres.map((x) => x.id); if (vues.current && actif && !c && n.some((i) => !vues.current.has(i))) sonner(); vues.current = new Set(n); }, [etat]);
  useEffect(() => { return () => clearInterval(roule.current); }, []);
  useEffect(() => {
    if (!actif || simule) return;
    if (!navigator.geolocation) return setGps('Cet appareil n’a pas de GPS.');
    const id = navigator.geolocation.watchPosition((p) => {
      setGps(''); const q = { lat: p.coords.latitude, lng: p.coords.longitude }; setPos(q);
      if (Date.now() - dernier.current > 3000) { dernier.current = Date.now(); api('livreur/position', q).catch((e) => setGps(e.message)); }
    }, (e) => setGps(e.code === 1 ? 'Autorisez la position pour que le client vous suive.' : 'Signal GPS faible.'), { enableHighAccuracy: true, maximumAge: 2000 });
    return () => navigator.geolocation.clearWatch(id);
  }, [actif, simule]);
  // Garde l'écran allumé pendant une course.
  useEffect(() => { if (!c || !navigator.wakeLock) return; let v; navigator.wakeLock.request('screen').then((x) => { v = x; }).catch(() => {}); return () => v?.release(); }, [c?.id]);
  const agir = async (id, vers, plus) => { setMsg(''); await api(`equipe/commandes/${id}/etape`, { vers, ...plus }); };
  const simuler = (co) => {
    if (roule.current) { clearInterval(roule.current); roule.current = null; return setSimule(false); }
    // Vers le restaurant, il rejoue le trajet à l'envers depuis la moitié du chemin.
    setSimule(true); const t = co.statut === 'route' ? co.trajet : co.trajet.slice(0, Math.max(2, Math.ceil(co.trajet.length / 2))).reverse(), n = 40; let k = 0;
    const cum = [0]; for (let i = 1; i < t.length; i++) cum.push(cum[i - 1] + Math.hypot(t[i][0] - t[i - 1][0], t[i][1] - t[i - 1][1]));
    const pas = () => {
      const d = cum.at(-1) * Math.min(1, k++ / n); let i = cum.findIndex((x) => x >= d); if (i < 1) i = 1; const f = (d - cum[i - 1]) / ((cum[i] - cum[i - 1]) || 1);
      const q = { lng: t[i - 1][0] + (t[i][0] - t[i - 1][0]) * f, lat: t[i - 1][1] + (t[i][1] - t[i - 1][1]) * f }; setPos(q); api('livreur/position', q).catch(() => {});
      if (k > n) { clearInterval(roule.current); roule.current = null; setSimule(false); }
    };
    pas(); roule.current = setInterval(pas, 1000);
  };
  const points = useMemo(() => [
    ...(c ? [{ id: `r${c.id}`, type: 'resto', lat: c.restaurant.lat, lng: c.restaurant.lng, texte: c.restaurant.nom }, { id: `c${c.id}`, type: 'client', lat: c.lat, lng: c.lng, texte: c.prenom }] : libres.map((x) => ({ id: `r${x.restaurant.id}`, type: 'resto', lat: x.restaurant.lat, lng: x.restaurant.lng, texte: x.restaurant.nom })).filter((x, i, a) => a.findIndex((y) => y.id === x.id) === i)),
    ...(pos ? [{ id: 'moi', type: 'livreur', ...pos, texte: 'Moi' }] : []),
  ], [c?.id, libres.length, pos?.lat, pos?.lng]);
  if (etat === undefined) return <div class="attente" role="status">Chargement…</div>;
  if (!etat) return <Connexion titre="Espace livreur" role="livreur" ok={recharger} />;
  return (
    <main class="livreur">
      <Carte palette="jour" points={points} trajet={c?.trajet} decoupe={c?.statut === 'route'} suivre={c?.statut === 'route'} marge={{ top: 90, bottom: 60, left: 50, right: 50 }} libelle="Ma carte" />
      <header class="livreur-haut"><b>{etat.moi.nom}</b>
        <Bascule actif={actif} surChange={(v) => api('livreur/service', { actif: v }).catch((x) => setMsg(x.message))}>{actif ? 'En service' : 'Hors service'}</Bascule>
        <button class="rond" onClick={quitter} aria-label="Se déconnecter"><Icone n="power" /></button></header>
      <div class="livreur-bas">
        {(!lien || (gps && !simule) || msg) && <p class="horsligne" role="status">{!lien ? 'Connexion perdue. Nouvelle tentative…' : msg || gps}</p>}
        {!actif ? <section class="course"><h2>Vous êtes hors service</h2><p>Passez en service pour voir les courses.</p></section>
          : c ? <Course key={c.id} c={c} agir={agir} demo={etat.demo} simuler={simuler} simule={simule} parler={() => setParle(true)} nonLus={nonLus} />
          : !libres.length ? <section class="course"><h2>Aucune course</h2><p>Elle s’affichera ici dès qu’un client commande.</p></section>
          : <section class="course"><h2>{libres.length} course{libres.length > 1 ? 's' : ''} à prendre</h2><ul class="libres">{libres.map((x) => <li key={x.id}><div><b>{x.restaurant.nom}</b><span>{km(x.distance)} à livrer, {x.lignes.reduce((t, l) => t + l.qte, 0)} article{x.lignes.reduce((t, l) => t + l.qte, 0) > 1 ? 's' : ''}</span></div><Bouton onClick={() => agir(x.id, 'prise').catch((e) => setMsg(e.message))}>Prendre</Bouton></li>)}</ul></section>}
        {etat.invitation && !c && <Invitation chemin={etat.invitation} />}
      </div>
      {c && <Discussion key={c.id} ouvert={parle} fermer={() => setParle(false)} messages={messages} moi="livreur" nom={c.prenom} active rapides={RAPIDES} envoyer={(texte) => api(`equipe/commandes/${c.id}/messages`, { texte })} />}
    </main>
  );
}
