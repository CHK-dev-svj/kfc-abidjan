import { useEffect, useState } from 'preact/hooks';
import { consentement } from '../lib/panier.js';
import { compterPage } from '../lib/mesure.js';
import { cheminActuel, DEMO } from '../lib/base.js';
import { Lien } from './Coque.jsx';

export const rouvrirCookies = () => dispatchEvent(new Event('kfc:cookies'));
// Refuser est aussi simple qu'accepter, et rien n'est mesuré avant la réponse.
export default function Bandeau() {
  const c = consentement.utiliser(), [force, setForce] = useState(false);
  useEffect(() => { const f = () => setForce(true); addEventListener('kfc:cookies', f); return () => removeEventListener('kfc:cookies', f); }, []);
  if (c && !force) return null;
  const choisir = (mesure) => { consentement.poser({ mesure, le: Date.now() }); setForce(false); if (mesure) compterPage(cheminActuel()); };
  return (
    <aside class="bandeau" aria-label="Cookies et mesure d’audience">
      {DEMO && <p><b>Ceci est une démonstration.</b> Aucune commande ne part vers un restaurant. Votre nom et votre numéro restent sur cet appareil.</p>}
      <p>Le panier et le compte utilisent un stockage nécessaire. Avec votre accord, nous comptons aussi les pages vues, sans vous identifier. <Lien vers="/confidentialite">En savoir plus</Lien></p>
      <div><button onClick={() => choisir(false)}>Refuser</button><button onClick={() => choisir(true)}>Accepter</button></div>
      {force && c && <p class="bandeau-etat">Votre choix actuel : {c.mesure ? 'accepté' : 'refusé'}.</p>}
    </aside>
  );
}
