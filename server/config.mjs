// Données du restaurant. Les prix et les ruptures se changent aussi depuis /cuisine, onglet Carte.
// lu: true  = prix lu sur les photos du restaurant ; lu: false = prix provisoire, à confirmer.

export const PLATS = [
  { id: 'geant', nom: 'Le Géant', cat: 'Seaux', desc: '10 morceaux de poulet, 2 grandes portions de frites, 1 Coca-Cola 1,5 L.', choix: [{ id: 'base', nom: 'À partager', prix: 15000, lu: true }] },
  { id: 'seau', nom: 'Seau du Boss', cat: 'Seaux', desc: 'Poulet croustillant et frites épaisses, servis dans le seau.', choix: [{ id: 'base', nom: 'Le seau', prix: 2000, lu: true }] },
  { id: 'burger', nom: 'Burger BBQ', cat: 'Burgers', desc: 'Filet croustillant laqué de sauce barbecue, cheddar, salade, pain moelleux.', choix: [{ id: 'menu', nom: 'En menu', prix: 6500, lu: false }, { id: 'seul', nom: 'Seul', prix: 5000, lu: false }] },
  { id: 'boxmaster', nom: 'Boxmaster', cat: 'Twisters', desc: 'Filet croustillant, galette de pomme de terre, cheddar et tomate dans une tortilla.', choix: [{ id: 'menu', nom: 'En menu', prix: 7000, lu: true }, { id: 'seul', nom: 'Seul', prix: 5500, lu: false }] },
  { id: 'twister', nom: 'Twister Duo', cat: 'Twisters', desc: 'Deux Twisters au poulet croustillant et une portion de frites.', choix: [{ id: 'base', nom: 'Le duo', prix: 7000, lu: false }] },
  { id: 'tenders', nom: 'Tenders', cat: 'Poulet', desc: 'Aiguillettes de filet, panées et croustillantes.', choix: [{ id: 'x3', nom: '3 pièces', prix: 2500, lu: false }, { id: 'x6', nom: '6 pièces', prix: 4500, lu: false }] },
  { id: 'riz', nom: 'Poulet Riz', cat: 'Poulet', desc: 'Deux morceaux croustillants et un bol de riz épicé.', choix: [{ id: 'base', nom: 'La portion', prix: 2500, lu: false }] },
  { id: 'frites', nom: 'Frites', cat: 'Extras', desc: 'Frites épaisses et dorées.', choix: [{ id: 'moyenne', nom: 'Moyenne', prix: 1000, lu: false }, { id: 'grande', nom: 'Grande', prix: 1500, lu: false }] },
  { id: 'krushers', nom: 'Krushers', cat: 'Extras', desc: 'Dessert glacé mixé aux biscuits au cacao.', choix: [{ id: 'base', nom: 'Le gobelet', prix: 2000, lu: false }] },
  // Lus sur l'écran du restaurant, sans photo exploitable : vendus en liste.
  { id: 'tower', nom: 'Tower', cat: 'Burgers', sansPhoto: true, desc: 'Burger, frites et boisson.', choix: [{ id: 'menu', nom: 'En menu', prix: 7500, lu: true }] },
  { id: 'fromage', nom: 'Burger Fromage', cat: 'Burgers', sansPhoto: true, desc: 'Burger, frites et boisson.', choix: [{ id: 'menu', nom: 'En menu', prix: 6500, lu: true }] },
  { id: 'crunch', nom: 'Crunch Master', cat: 'Twisters', sansPhoto: true, desc: 'Crunch Master, frites et boisson.', choix: [{ id: 'menu', nom: 'En menu', prix: 6500, lu: true }] },
  { id: 'allstar', nom: 'All Star Box', cat: 'Box Club', sansPhoto: true, desc: 'La box complète avec frites et boisson.', choix: [{ id: 'base', nom: 'La box', prix: 5500, lu: true }] },
  { id: 'lunchbox', nom: 'Chicken Lunch Box', cat: 'Box Club', sansPhoto: true, desc: 'Morceaux de poulet, frites et boisson.', choix: [{ id: 'base', nom: 'La box', prix: 4500, lu: true }] },
];

// Coordonnées © contributeurs OpenStreetMap, noms d'après la presse de 2021 : à confirmer.
export const RESTAURANTS = [
  { id: 'zone4', nom: 'Marcory Zone 4', lat: 5.2940773, lng: -3.9826154 },
  { id: 'plateaux', nom: 'Deux Plateaux Latrille', lat: 5.3783701, lng: -3.9973433 },
  { id: 'angre', nom: 'Angré 8e tranche', lat: 5.3894705, lng: -3.9754673 },
  { id: 'riviera', nom: 'Riviera Mitterrand', lat: 5.3489899, lng: -3.9540466 },
  { id: 'adjame', nom: 'Adjamé Liberté', lat: 5.3541783, lng: -4.0106441 },
  { id: 'yopougon', nom: 'Yopougon Gesco', lat: 5.3679734, lng: -4.1021338 },
];

// Frais de livraison provisoires, par distance réelle sur route.
export const FRAIS = [
  { km: 3, prix: 500 },
  { km: 6, prix: 1000 },
  { km: 10, prix: 1500 },
  { km: 15, prix: 2000 },
];

export const PAIEMENTS = ['especes', 'wave', 'orange', 'mtn', 'moov'];
export const PREPARATION_MIN = 15;
export const FACTEUR_TRAFIC = 1.5; // l'itinéraire brut ignore les bouchons d'Abidjan

export const LIVREURS = [
  { id: 'l1', nom: 'Livreur 1', tel: '' },
  { id: 'l2', nom: 'Livreur 2', tel: '' },
];

// ---------- Sur place ----------
// Le prix d'un menu est la somme des plats qui le composent : il suit la carte, y compris les ruptures.
export const FORMULES = [
  { id: 'duo', nom: 'Table Duo', pour: 2, desc: 'Deux Boxmaster en menu, un Krushers à partager.', compo: [['boxmaster', 'menu', 2], ['krushers', 'base', 1]] },
  { id: 'famille', nom: 'La Famille', pour: 4, desc: 'Le Géant et ses frites au centre de la table, deux Krushers pour finir.', compo: [['geant', 'base', 1], ['krushers', 'base', 2]] },
  { id: 'bande', nom: 'La Bande', pour: 6, desc: 'Le Géant, deux Seaux du Boss, six Tenders et deux grandes frites.', compo: [['geant', 'base', 1], ['seau', 'base', 2], ['tenders', 'x6', 1], ['frites', 'grande', 2]] },
  { id: 'fete', nom: 'Anniversaire', pour: 10, desc: 'Deux Géants, douze Tenders et un Krushers pour chacun.', compo: [['geant', 'base', 2], ['tenders', 'x6', 2], ['krushers', 'base', 10]] },
  { id: 'midi', nom: 'Pause Midi', pour: 1, desc: 'Un Poulet Riz et un Krushers, prêts à votre arrivée.', compo: [['riz', 'base', 1], ['krushers', 'base', 1]] },
];
export const PLACEMENTS = ['indifferent', 'banquette', 'grande-table'];

// Horaires et capacité provisoires, à régler par restaurant.
export const SUR_PLACE = {
  ouverture: '11:00', dernier: '21:00', pas: 30, // créneaux toutes les 30 min
  duree: 90,        // une table est occupée 90 min
  places: 24,       // places réservables en même temps, par restaurant
  maxPersonnes: 20, // par réservation
  jours: 14,        // réservation jusqu'à 14 jours à l'avance
  delai: 45,        // au moins 45 min avant
  parNumero: 3,     // réservations à venir par numéro de téléphone
};
