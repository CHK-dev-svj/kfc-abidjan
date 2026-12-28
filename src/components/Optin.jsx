import { useState, useRef, useEffect } from 'preact/hooks';
import { lien } from '../lib/base.js';
import { compterAction } from '../lib/mesure.js';
import { lireCarte, Lien } from './Coque.jsx';
import { api, tel as beau } from '../lib/api.js';
import { client } from '../lib/panier.js';
import { Bascule, BoutonBarre, useBarre } from '../lib/gestes.jsx';

// Champ géant : chaque caractère tapé tombe à sa place. Le vrai <input> reste dessous.
export function ChampGeant({ id, label, valeur, surChange, erreur, aide, ...p }) {
  return (
    <div class={`geant ${erreur ? 'faux' : ''}`}>
      <label for={id}>{label}</label>
      <div class="geant-boite" style={`--n:${Math.max(p.taille || 8, valeur.length)}`}>
        <div class="geant-lettres" aria-hidden="true">{[...valeur].map((c, i) => <span key={`${i}${c}`}>{c}</span>)}</div>
        <input id={id} name={id} value={valeur} onInput={(e) => surChange(e.currentTarget)} aria-invalid={!!erreur} aria-describedby={`${id}-aide`} {...p} />
      </div>
      <p id={`${id}-aide`} class={erreur ? 'erreur' : 'aide'} role={erreur ? 'alert' : undefined}>{erreur || aide || '\u00a0'}</p>
    </div>
  );
}

export default function Optin({ prefixe = 'o', bouton, surFini, offresSeules }) {
  const c = client.utiliser();
  const [prenom, setPrenom] = useState(c?.prenom || ''), [num, setNum] = useState(c ? beau(c.tel) : ''), [offres, setOffres] = useState(false);
  const [err, setErr] = useState({}), barre = useBarre(), form = useRef();
  // Anti-robots : un sceau daté par le serveur, et un champ piège que personne ne voit.
  const sceau = useRef(''), piege = useRef(), sceller = () => api('formulaire').then((r) => { sceau.current = r.sceau; }).catch(() => {});
  useEffect(() => { sceller(); }, []);
  const surNum = (i) => {
    const fin = i.selectionStart === i.value.length;
    setNum(fin ? beau(i.value.replace(/^\s*(\+|00)225/, '').replace(/\D/g, '').slice(0, 10)) : i.value); setErr({ ...err, tel: '' });
  };
  const envoyer = async (e) => {
    e.preventDefault(); if (barre.occupe) return;
    const n = {}, d = num.replace(/\D/g, '');
    if (!/^\p{L}[\p{L}'’ -]{1,19}$/u.test(prenom.trim())) n.prenom = prenom.trim() ? 'Un prénom s’écrit avec des lettres, 2 au minimum.' : 'Entrez votre prénom.';
    if (!/^(01|05|07|21|25|27)\d{8}$/.test(d)) n.tel = 'Entrez 10 chiffres, par exemple 07 00 00 00 00.';
    if (offresSeules && !offres) n.offres = 'Activez l’interrupteur pour recevoir les offres.';
    setErr(n);
    if (Object.keys(n).length) { setTimeout(() => form.current.querySelector('[aria-invalid="true"]')?.focus()); return; }
    try { const r = await barre.lancer(() => api('optin', { prenom, tel: num, offres, sceau: sceau.current, site_web: piege.current.value })); compterAction('compte'); client.poser(r); surFini(r); }
    catch (x) { if (x.champ === 'sceau') sceller(); setErr({ [['prenom', 'tel'].includes(x.champ) ? x.champ : 'tout']: x.message }); }
  };
  // Pendant le test, un inconnu ne laisse ni son nom ni son numéro.
  const [ferme, setFerme] = useState(false);
  useEffect(() => { lireCarte(true).then((x) => setFerme(!!x.test && !x.testeur)).catch(() => {}); }, []);
  if (ferme) return <div class="optin optin-ferme"><p><b>Ouverture bientôt.</b> Le site est en test : les commandes, les réservations et les inscriptions ne sont pas encore ouvertes.</p><Lien class="bouton" vers="/catalogues">Regarder les plats</Lien></div>;
  return (
    <form class="optin" ref={form} onSubmit={envoyer} noValidate>
      <ChampGeant id={`${prefixe}-prenom`} label="Votre prénom" valeur={prenom} taille={8} maxLength={20} autocomplete="given-name" autocapitalize="words" enterkeyhint="next" erreur={err.prenom} surChange={(i) => { setPrenom(i.value); setErr({ ...err, prenom: '' }); }} />
      <ChampGeant id={`${prefixe}-tel`} label="Votre numéro" valeur={num} taille={14} type="tel" inputMode="tel" autocomplete="tel-national" enterkeyhint="go" erreur={err.tel} aide={offresSeules ? 'Un numéro ivoirien à 10 chiffres.' : 'Le restaurant s’en sert pour vous joindre. Rien d’autre sans votre accord.'} surChange={surNum} />
      <Bascule actif={offres} aria-invalid={!!err.offres} surChange={(v) => { setOffres(v); setErr({ ...err, offres: '' }); }}>Je veux recevoir les offres KFC Abidjan par WhatsApp ou SMS. {offresSeules ? 'Je peux arrêter quand je veux.' : 'C’est facultatif, et je peux arrêter quand je veux.'}</Bascule>
      <div class="piege" aria-hidden="true"><label>Ne pas remplir<input ref={piege} name="site_web" tabIndex={-1} autocomplete="off" /></label></div>
      {(err.offres || err.tout) && <p class="erreur" role="alert">{err.offres || err.tout}</p>}
      <BoutonBarre etat={barre.etat} fait={offresSeules ? 'C’est noté' : 'Bienvenue'}>{bouton}</BoutonBarre>
      <p class="mentions">En continuant, vous acceptez les <a href={lien('/conditions')} target="_blank">conditions générales</a> et la <a href={lien('/confidentialite')} target="_blank">politique de confidentialité</a>.</p>
    </form>
  );
}
