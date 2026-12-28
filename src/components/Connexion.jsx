import { useState, useEffect } from 'preact/hooks';
import { api, ecouter, jouerRole } from '../lib/api.js';
import { ChampGeant } from './Optin.jsx';
import { Bouton } from '../lib/gestes.jsx';
import { Marque } from './Coque.jsx';
import { DEMO } from '../lib/base.js';

// Session de l'équipe : code à 6 chiffres, puis flux en direct.
export function useEquipe(role) {
  const [etat, setEtat] = useState(undefined), [lien, setLien] = useState(true), [n, setN] = useState(0);
  jouerRole(role);
  useEffect(() => {
    let stop = () => {}, vivant = true;
    api('equipe/etat').then((e) => { if (!vivant) return; if (e.role !== role) return setEtat(null); setEtat(e); stop = ecouter('equipe/flux', setEtat, setLien); }).catch(() => vivant && setEtat(null));
    return () => { vivant = false; stop(); };
  }, [n]);
  return { etat, lien, recharger: () => setN((x) => x + 1), quitter: () => api('equipe/deconnexion', {}).finally(() => { setEtat(null); setN((x) => x + 1); }) };
}
export default function Connexion({ titre, role, ok }) {
  const [code, setCode] = useState(''), [err, setErr] = useState(''), [envoi, setEnvoi] = useState(false);
  const envoyer = async (e) => {
    e?.preventDefault(); if (envoi) return; setEnvoi(true);
    try { const r = await api('equipe/connexion', { code }); if (r.role !== role) setErr(`Ce code ouvre l’espace ${r.role}.`); else ok(); } catch (x) { setErr(x.message); } finally { setEnvoi(false); }
  };
  return (
    <main class="connexion"><Marque />
      <form onSubmit={envoyer} noValidate><h1>{titre}</h1>
        <ChampGeant id="code" label="Votre code" valeur={code} taille={8} maxLength={8} inputMode="numeric" autocomplete="one-time-code" erreur={err} surChange={(i) => { setCode(i.value.replace(/\D/g, '')); setErr(''); }} />
        {DEMO && <p>Démonstration : tapez {role === 'gerant' ? '111111' : '222222'}. Ouvrez le livreur et le suivi du client dans deux onglets du même téléphone.</p>}
        <Bouton disabled={envoi || code.length < 6}>Entrer</Bouton></form>
    </main>
  );
}
