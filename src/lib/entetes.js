// Titres et descriptions de chaque page : utilisés par le navigateur et par la construction du site (vite.config.js).
export const ENTETES = {
  '/': ['KFC Abidjan, commande en ligne et réservation', 'Commandez votre poulet croustillant à Abidjan, suivez le livreur en direct sur la carte ou réservez votre table.'],
  '/catalogues': ['Catalogues, KFC Abidjan', 'Seaux, burgers, Twisters, poulet et extras en livraison, ou menus à partager sur place.'],
  '/catalogue/seaux': ['Seaux de poulet, KFC Abidjan', 'Le Géant et le Seau du Boss : poulet croustillant et frites à partager, livrés à Abidjan.'],
  '/catalogue/burgers': ['Burgers, KFC Abidjan', 'Burger BBQ, Tower et Burger Fromage, seuls ou en menu, livrés à Abidjan.'],
  '/catalogue/twisters': ['Twisters et Boxmaster, KFC Abidjan', 'Boxmaster, Twister Duo et Crunch Master : le poulet croustillant dans sa tortilla.'],
  '/catalogue/poulet': ['Tenders, poulet et box, KFC Abidjan', 'Tenders, Poulet Riz, All Star Box et Chicken Lunch Box, livrés à Abidjan.'],
  '/catalogue/extras': ['Frites et desserts, KFC Abidjan', 'Frites épaisses et Krushers glacés pour compléter votre commande.'],
  '/reservation': ['Réserver une table, KFC Abidjan', 'Choisissez un menu, le nombre de personnes, le jour et l’heure : votre table est réservée tout de suite.'],
  '/confidentialite': ['Politique de confidentialité, KFC Abidjan', 'Quelles données l’application utilise, pourquoi, combien de temps, et comment exercer vos droits.'],
  '/conditions': ['Conditions générales, KFC Abidjan', 'Commande, livraison, paiement, annulation et réservation : les règles de l’application.'],
  '/compte': ['Mon compte, KFC Abidjan', 'Créez votre compte et retrouvez vos commandes, vos tables et vos favoris.', true],
  '/cuisine': ['Espace cuisine, KFC Abidjan', 'Accès réservé à l’équipe du restaurant.', true],
  '/livreur': ['Espace livreur, KFC Abidjan', 'Accès réservé aux livreurs.', true],
  '/404': ['Page introuvable, KFC Abidjan', 'Cette page n’existe pas ou plus.', true],
};
const DYNAMIQUES = [[/^\/suivi\/[\w-]+$/, ['Ma commande, KFC Abidjan', 'Suivez votre commande en direct.', true]], [/^\/table\/[\w-]+$/, ['Ma table, KFC Abidjan', 'Votre réservation et son code.', true]]];
export const estConnue = (c) => (c !== '/404' && c in ENTETES) || DYNAMIQUES.some(([r]) => r.test(c));
/** Rend { titre, description, prive } ; prive = à ne pas référencer. */
export function entete(chemin) {
  const [titre, description, prive = false] = ENTETES[chemin] || DYNAMIQUES.find(([r]) => r.test(chemin))?.[1] || ENTETES['/404'];
  return { titre, description, prive };
}
