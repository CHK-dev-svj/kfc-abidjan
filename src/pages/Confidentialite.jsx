import Coque, { Lien } from '../components/Coque.jsx';
import Pied from '../components/Pied.jsx';
import { rouvrirCookies } from '../components/Bandeau.jsx';
import { EDITEUR, DEPOT, MAJ } from '../lib/editeur.js';
import { DEMO } from '../lib/base.js';

export const Ou = ({ v }) => v || <mark>à compléter par l’exploitant</mark>;
export const Legal = ({ titre, children }) => <Coque>{() => <><article class="legal"><h1>{titre}</h1><p class="maj">Mise à jour : {MAJ}</p>{children}</article><Pied /></>}</Coque>;

export default function Confidentialite() {
  return (
    <Legal titre="Politique de confidentialité">
      {DEMO && <section class="legal-demo"><h2>Sur cette démonstration</h2><p>Aucun restaurant ne reçoit vos données. Le nom, le numéro, les commandes, les réservations et les compteurs de visites restent dans le stockage de votre navigateur. La carte et le calcul du trajet transmettent l’emplacement choisi à OpenFreeMap et à OSRM, sans votre nom ni votre numéro. Pour tout effacer : « Mon compte », puis « Effacer mes données de cet appareil ». Le site est hébergé par GitHub, qui reçoit comme tout hébergeur votre adresse IP. Contact : <a href={`${DEPOT}/issues`} target="_blank" rel="noopener">page du projet sur GitHub</a>.</p><p>La suite décrit l’application complète, telle qu’elle fonctionnera une fois reliée à un restaurant.</p></section>}
      <h2>Qui est responsable de vos données</h2>
      <p>Exploitant : <Ou v={EDITEUR.raison} />. Adresse : <Ou v={EDITEUR.adresse} />. Contact pour vos données : <Ou v={EDITEUR.contact} />. Déclaration ARTCI : <Ou v={EDITEUR.artci} />.</p>
      <h2>Ce que nous utilisons, et pourquoi</h2>
      <dl>
        <div><dt>Prénom et numéro de téléphone</dt><dd>Préparer, livrer et confirmer votre commande ou votre table. Le livreur ne les voit qu’après avoir accepté la course.</dd></div>
        <div><dt>Position du repère et indications</dt><dd>Calculer les frais, choisir le restaurant et guider le livreur. Votre position GPS n’est lue que si vous touchez « Me localiser ».</dd></div>
        <div><dt>Commandes et réservations</dt><dd>Assurer le service et répondre à vos questions.</dd></div>
        <div><dt>Accord pour les offres</dt><dd>Vous envoyer des promotions par WhatsApp ou SMS, uniquement si vous l’avez activé. Nous gardons la date de votre accord.</dd></div>
        <div><dt>Livreurs</dt><dd>Le client voit le prénom et la position de son livreur, et son numéro une fois le site ouvert au public.</dd></div>
        <div><dt>Position du livreur</dt><dd>Vous montrer où il est, depuis le moment où il prend votre commande jusqu’à la remise.</dd></div>
        <div><dt>Messages avec le livreur</dt><dd>Vous retrouver plus facilement. Seuls vous et votre livreur les lisez dans l’application, et l’échange se ferme à la remise.</dd></div>
        <div><dt>Pages vues</dt><dd>Compter les visites, uniquement avec votre accord. Ce sont des totaux par jour, sans adresse IP ni identifiant.</dd></div>
      </dl>
      <h2>Combien de temps</h2>
      <p>Les commandes et les réservations sont rendues anonymes au bout de 12 mois : prénom, numéro, repère et trajet sont effacés. Un compte sans activité pendant 24 mois est anonymisé. Les messages sont supprimés au bout de 30 jours, les compteurs de visites au bout de 13 mois.</p>
      <h2>Qui d’autre reçoit des informations</h2>
      <ul>
        <li><b>OpenFreeMap</b> fournit les images de la carte et reçoit votre adresse IP.</li>
        <li><b>Le service d’itinéraire OSRM</b> reçoit les points de départ et d’arrivée, sans votre nom ni votre numéro.</li>
        <li><b>Google Maps et WhatsApp</b> ne reçoivent quelque chose que si vous touchez leur bouton.</li>
      </ul>
      <p>Nous ne vendons pas vos données.</p>
      <h2>Stockage sur votre appareil</h2>
      <p>L’application n’utilise pas de cookie publicitaire. Elle garde sur votre appareil votre panier, votre compte, vos favoris et votre choix sur la mesure d’audience. L’équipe du restaurant utilise un cookie de connexion. <button class="lien" onClick={rouvrirCookies}>Changer mon choix</button></p>
      <h2>Vos droits</h2>
      <p>La loi ivoirienne n° 2013-450 du 19 juin 2013 sur la protection des données à caractère personnel vous permet de demander l’accès à vos données, leur correction, leur suppression, ou de vous opposer à leur utilisation. Écrivez au contact ci-dessus. Vous pouvez aussi saisir l’ARTCI, l’autorité de protection.</p>
      <p>Pour arrêter les offres : ouvrez le suivi d’une commande, puis « Ne plus recevoir les offres ». Voir aussi les <Lien vers="/conditions">conditions générales</Lien>.</p>
    </Legal>
  );
}
