import { useEffect, useRef, useState } from 'preact/hooks';
import { Boite } from './Panier.jsx';
import { heure } from '../lib/api.js';
import { sonner } from '../lib/son.js';
import { Icone } from '../lib/icones.jsx';

/** Compte les messages de l'autre pas encore vus, sonne à chaque nouveau, et le signale dans le titre de l'onglet. */
export function useNonLus(messages, moi, ouvert, cle) {
  const lire = () => { try { return +sessionStorage.getItem(`kfc.lu.${cle}`) || 0; } catch { return 0; } };
  const [lu, setLu] = useState(lire), dernier = messages.filter((m) => m.de !== moi).at(-1)?.id || 0, avant = useRef(null);
  useEffect(() => { setLu(lire()); avant.current = null; }, [cle]);
  useEffect(() => { if (avant.current != null && dernier > avant.current) sonner(); avant.current = dernier; }, [dernier]);
  useEffect(() => { if (!ouvert || dernier <= lu) return; setLu(dernier); try { sessionStorage.setItem(`kfc.lu.${cle}`, dernier); } catch { /* navigation privée */ } }, [ouvert, dernier]);
  const n = messages.filter((m) => m.de !== moi && m.id > lu).length;
  useEffect(() => { const t = document.title.replace(/^\(\d+\) /, ''); document.title = n ? `(${n}) ${t}` : t; }, [n]);
  return n;
}

export default function Discussion({ ouvert, fermer, messages, moi, nom, envoyer, active, rapides }) {
  const [t, setT] = useState(''), [err, setErr] = useState(''), [envoi, setEnvoi] = useState(false), fil = useRef(), champ = useRef();
  useEffect(() => { if (ouvert) fil.current.scrollTop = fil.current.scrollHeight; }, [ouvert, messages.length]);
  const partir = async (texte) => {
    const v = texte.trim(); if (!v || envoi) return; setEnvoi(true); setErr('');
    try { await envoyer(v); if (texte === t) setT(''); } catch (e) { setErr(e.message); } finally { setEnvoi(false); champ.current?.focus({ preventScroll: true }); }
  };
  return (
    <Boite ouvert={ouvert} fermer={fermer} class="discussion" titre={`Discussion avec ${nom}`}>
      <header><Icone n={moi === 'client' ? 'moped' : 'user'} t={26} /><h2>{nom}</h2><button class="rond" onClick={fermer} aria-label="Fermer la discussion"><Icone n="x" /></button></header>
      <div class="fil-messages" ref={fil} role="log" aria-label="Messages">
        {!messages.length && <p class="fil-vide">{moi === 'client' ? 'Dites-lui où vous trouver, ou posez une question.' : 'Prévenez le client de votre arrivée.'}</p>}
        {messages.map((m) => <p key={m.id} class={m.de === moi ? 'bulle moi' : 'bulle'}><span class="cache">{m.de === moi ? 'Vous : ' : `${nom} : `}</span>{m.texte}<time>{heure(m.le)}</time></p>)}
      </div>
      {active ? <footer>
        <div class="rapides">{rapides.map((r) => <button key={r} type="button" disabled={envoi} onClick={() => partir(r)}>{r}</button>)}</div>
        {err && <p class="erreur" role="alert">{err}</p>}
        <form onSubmit={(e) => { e.preventDefault(); partir(t); }}><label class="cache" for={`msg-${moi}`}>Votre message</label><input id={`msg-${moi}`} ref={champ} value={t} maxLength={300} placeholder="Votre message" autocomplete="off" enterkeyhint="send" onInput={(e) => { setT(e.currentTarget.value); setErr(''); }} /><button aria-label="Envoyer" disabled={!t.trim() || envoi}><Icone n="paper-plane-tilt" t={22} /></button></form>
      </footer> : <footer><p>La livraison est terminée, la discussion est fermée.</p></footer>}
    </Boite>
  );
}
