import { Marque, Lien } from './Coque.jsx';
import { rouvrirCookies } from './Bandeau.jsx';
import { DEMO } from '../lib/base.js';

export default function Pied() {
  return (
    <footer class="pied">
      <Marque />
      <p>{DEMO ? 'Démonstration non officielle, reliée à aucun restaurant.' : 'Vos données servent à livrer votre commande et à garder votre table.'}</p>
      <nav aria-label="Informations légales"><Lien vers="/confidentialite">Confidentialité</Lien><Lien vers="/conditions">Conditions générales</Lien><button onClick={rouvrirCookies}>Gérer les cookies</button></nav>
      <nav aria-label="Équipe"><Lien vers="/livreur">Espace livreur</Lien><Lien vers="/cuisine">Espace cuisine</Lien></nav>
    </footer>
  );
}
