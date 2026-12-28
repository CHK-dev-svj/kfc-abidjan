import { useState } from 'preact/hooks';
import { Bouton } from '../lib/gestes.jsx';

/** Chez le livreur et le gérant : le lien à envoyer aux téléphones qui participent au test. */
export default function Invitation({ chemin }) {
  const [dit, setDit] = useState(''), lien = location.origin + chemin, texte = `Teste le site avec moi : ${lien}`;
  const copier = async () => { try { await navigator.clipboard.writeText(lien); setDit('Lien copié.'); } catch { setDit(lien); } };
  return (
    <section class="invitation" aria-label="Téléphones de test">
      <div><h2>Site en test</h2><p>Les visiteurs regardent, mais ne peuvent pas commander. Envoyez ce lien aux téléphones de test : ils pourront commander et réserver. Si un téléphone ne peut plus commander, renvoyez-lui le lien.</p></div>
      <div class="rang"><Bouton as="a" href={`https://wa.me/?text=${encodeURIComponent(texte)}`} target="_blank" rel="noopener">Envoyer par WhatsApp</Bouton><button class="petit" onClick={copier}>Copier le lien</button></div>
      <p role="status">{dit}</p>
    </section>
  );
}
