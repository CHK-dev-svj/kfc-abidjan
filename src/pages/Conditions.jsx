import { Lien } from '../components/Coque.jsx';
import { Legal, Ou } from './Confidentialite.jsx';
import { EDITEUR } from '../lib/editeur.js';
import { DEMO } from '../lib/base.js';
import { prix } from '../lib/api.js';
// Les chiffres viennent des réglages : la page reste juste quand ils changent.
import { FRAIS, SUR_PLACE } from '../../server/config.mjs';

export default function Conditions() {
  return (
    <Legal titre="Conditions générales">
      {DEMO && <section class="legal-demo"><h2>Sur cette démonstration</h2><p>Aucune commande ni réservation n’est réelle, aucun contrat n’est conclu et rien n’est à payer. KFC, son logo et ses visuels appartiennent à leurs propriétaires. Ce site n’est pas un site officiel.</p><p>La suite présente les règles prévues pour l’application complète.</p></section>}
      <h2>1. Qui vend</h2><p>Les commandes et réservations sont passées auprès de <Ou v={EDITEUR.raison} />, registre du commerce <Ou v={EDITEUR.rccm} />, <Ou v={EDITEUR.adresse} />.</p>
      <h2>2. Commander</h2><p>Vous choisissez vos plats, donnez un numéro joignable et placez votre adresse sur la carte. La commande est enregistrée quand la page de suivi s’affiche. Un plat en rupture ne peut pas être commandé.</p>
      <h2>3. Prix et livraison</h2><p>Les prix sont en francs CFA. Les frais de livraison dépendent de la distance par la route et s’affichent avant la validation :</p>
      <table><thead><tr><th>Distance jusqu’à</th><th>Frais</th></tr></thead><tbody>{FRAIS.map((f) => <tr key={f.km}><td>{f.km} km</td><td>{prix(f.prix)}</td></tr>)}</tbody></table>
      <p>Au-delà de {FRAIS.at(-1).km} km, l’adresse n’est pas desservie. Les durées affichées sont des estimations : la circulation peut les allonger.</p>
      <h2>4. Payer</h2><p>Vous payez à la livraison, en espèces ou par Wave, Orange Money, MTN MoMo ou Moov Money. L’application ne demande jamais de numéro de carte ni de code secret.</p>
      <h2>5. Recevoir la commande</h2><p>Vérifiez vos plats quand le livreur vous les remet. Il confirme alors la livraison dans l’application, ce qui ferme la discussion. Si la livraison est confirmée par erreur, ou en cas de problème, contactez le restaurant.</p>
      <h2>6. Annuler</h2><p>Vous pouvez annuler depuis le suivi tant qu’aucun livreur n’a pris votre commande. Ensuite, écrivez au livreur ou contactez le restaurant.</p>
      <h2>7. Réserver une table</h2><p>La réservation se fait au moins {SUR_PLACE.delai} minutes et au plus {SUR_PLACE.jours} jours à l’avance, pour {SUR_PLACE.maxPersonnes} personnes maximum. La table est gardée {SUR_PLACE.duree / 60 === 1.5 ? '1 h 30' : `${SUR_PLACE.duree} minutes`} à partir de l’heure choisie. Le placement demandé dépend des places libres. Les menus choisis se règlent sur place. Vous pouvez annuler depuis votre billet jusqu’à l’heure prévue.</p>
      <h2>8. Offres</h2><p>Les offres par WhatsApp ou SMS sont facultatives et ne conditionnent pas la commande. Vous pouvez les arrêter à tout moment.</p>
      <h2>9. Allergènes</h2><p>L’application n’affiche pas les allergènes. En cas d’allergie, contactez le restaurant avant de commander.</p>
      <h2>10. Données, droit et litiges</h2><p>Vos données sont traitées selon la <Lien vers="/confidentialite">politique de confidentialité</Lien>. Ces conditions suivent le droit ivoirien. En cas de désaccord, contactez d’abord le restaurant : <Ou v={EDITEUR.contact} />.</p>
    </Legal>
  );
}
