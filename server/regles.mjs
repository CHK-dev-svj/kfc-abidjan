// Règles communes au serveur et à la version de démonstration : aucun accès au disque ni au réseau ici.
import { PLATS, RESTAURANTS, PREPARATION_MIN, FORMULES, PLACEMENTS, SUR_PLACE } from './config.mjs';
import { reste } from './geo.mjs';
import { ENTETES } from '../src/lib/entetes.js';

export class Refus extends Error { constructor(code, msg, champ) { super(msg); this.code = code; this.champ = champ; } }
export const refuser = (code, msg, champ) => { throw new Refus(code, msg, champ); };
export const resto = (id) => RESTAURANTS.find((r) => r.id === id);

export const texte = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max) : '');
export function position(b) {
  const lat = Number(b.lat), lng = Number(b.lng);
  if (!(lat > 4.9 && lat < 5.8 && lng > -4.6 && lng < -3.4)) refuser(400, 'Placez le repère dans Abidjan.', 'lieu');
  return { lat, lng };
}
export function telephone(v) {
  const n = texte(v, 30).replace(/[^\d]/g, '').replace(/^(00)?225/, '');
  if (!/^(01|05|07|21|25|27)\d{8}$/.test(n)) refuser(400, 'Entrez un numéro ivoirien à 10 chiffres, par exemple 07 00 00 00 00.', 'tel');
  return n;
}

// ---------- Anti-spam et mesure ----------
export function prenomValide(v) {
  const p = texte(v, 40);
  if (p.length < 2) refuser(400, 'Entrez votre prénom.', 'prenom');
  if (!/^\p{L}[\p{L}'’ -]{1,39}$/u.test(p)) refuser(400, 'Un prénom s’écrit avec des lettres.', 'prenom');
  return p;
}
export function sansLien(v, max, champ) {
  const t = texte(v, max);
  if (/https?:|www\.|\b[\w-]+\.(com|net|org|ru|info|xyz|top|link)\b/i.test(t)) refuser(400, 'N’écrivez pas de lien dans ce champ.', champ);
  return t;
}
export const mesureValide = (nom) => typeof nom === 'string' && (nom === 'visite' || /^action:(compte|commande|reservation)$/.test(nom) || ['/suivi', '/table', ...Object.keys(ENTETES)].includes(nom.replace(/^page:/, '')) && nom.startsWith('page:'));

// ---------- Carte et menus ----------
export const appliquerCarte = (reglage) => PLATS.map((p) => {
  const m = reglage(p.id), prix = m?.prix || {};
  return { ...p, dispo: m ? m.dispo : true, choix: p.choix.map((c) => (prix[c.id] ? { ...c, prix: prix[c.id], lu: true } : c)) };
});
export const calculerFormules = (plats) => FORMULES.map((f) => {
  const l = f.compo.map(([id, choix, qte]) => { const p = plats.find((x) => x.id === id), c = p.choix.find((x) => x.id === choix); return { nom: p.nom, choixNom: p.choix.length > 1 ? c.nom : '', qte, prix: c.prix, dispo: p.dispo }; });
  return { id: f.id, nom: f.nom, desc: f.desc, pour: f.pour, prix: l.reduce((t, x) => t + x.prix * x.qte, 0), dispo: l.every((x) => x.dispo), compo: l.map(({ nom, choixNom, qte }) => ({ nom, choixNom, qte })) };
});

// ---------- Commandes ----------
export const ETAPES_CUISINE = { nouvelle: ['cuisine', 'annulee'], cuisine: ['prete', 'annulee'], prete: ['annulee'] };
export function verifierLignes(lignes, plats) {
  if (!Array.isArray(lignes) || !lignes.length || lignes.length > 40) refuser(400, 'Votre panier est vide.');
  return lignes.map((l) => {
    const p = plats.find((x) => x.id === l?.id), ch = p?.choix.find((x) => x.id === l.choix), qte = Number(l?.qte);
    if (!ch || !Number.isInteger(qte) || qte < 1 || qte > 20) refuser(400, 'Un article du panier n’existe plus. Retirez-le et réessayez.');
    if (!p.dispo) refuser(409, `${p.nom} est en rupture. Retirez-le pour continuer.`);
    return { id: p.id, nom: p.nom, choix: ch.id, choixNom: ch.nom, prix: ch.prix, qte };
  });
}
export const monnaieValide = (b, total) => { const m = Number(b.monnaie); return b.paiement === 'especes' && Number.isInteger(m) && m >= total && m <= 1e6 ? m : null; };
export function vueCommande(c, l) {
  const enRoute = c.statut === 'route' && l?.lat != null;
  const restant = enRoute ? reste(c.trajet, l) : c.distance;
  let minutes = Math.ceil(restant / (c.distance / c.duree) / 60);
  if (['nouvelle', 'cuisine'].includes(c.statut)) minutes += Math.max(3, Math.ceil(PREPARATION_MIN - (Date.now() - c.cree) / 60000));
  if (c.statut === 'prete') minutes += 3;
  if (['livree', 'annulee'].includes(c.statut)) minutes = 0;
  return {
    id: c.id, statut: c.statut, lignes: c.lignes, sousTotal: c.sous_total, frais: c.frais, total: c.total,
    paiement: c.paiement, monnaie: c.monnaie, lat: c.lat, lng: c.lng, repere: c.repere, note: c.note,
    restaurant: resto(c.restaurant_id), trajet: c.trajet, distance: c.distance, restant, minutes, histo: c.histo, cree: c.cree,
    livreur: l ? { id: l.id, nom: l.nom, tel: l.tel, ...(c.statut === 'route' ? { lat: l.lat, lng: l.lng, vu: l.vu } : {}) } : null,
  };
}

// ---------- Tables ----------
// Abidjan est à l'heure UTC toute l'année : les heures de la salle se calculent directement en UTC.
const MIN = 60000, enMin = (h) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
export const instant = (date, h) => Date.parse(`${date}T00:00:00Z`) + enMin(h) * MIN;
export const ETAPES_TABLE = { confirmee: ['arrivee', 'absente', 'annulee'], arrivee: ['confirmee'], absente: ['confirmee'] };
export function calculerCreneaux(prises, date, t = Date.now()) {
  const jour = Date.parse(`${date}T00:00:00Z`), auj = Math.floor(t / 864e5) * 864e5;
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || !(jour >= auj) || jour > auj + (SUR_PLACE.jours - 1) * 864e5) refuser(400, `Choisissez un jour dans les ${SUR_PLACE.jours} prochains.`, 'date');
  const D = SUR_PLACE.duree * MIN, pas = SUR_PLACE.pas * MIN, l = [];
  for (let m = enMin(SUR_PLACE.ouverture); m <= enMin(SUR_PLACE.dernier); m += SUR_PLACE.pas) {
    const debut = jour + m * MIN; let pic = 0;
    // Le pic d'occupation pendant toute la durée du repas, pas seulement à l'arrivée.
    for (let x = debut; x < debut + D; x += pas) pic = Math.max(pic, prises.reduce((s, p) => s + (p.debut <= x && x < p.debut + D ? p.personnes : 0), 0));
    const passe = debut < t + SUR_PLACE.delai * MIN;
    l.push({ heure: `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`, libres: passe ? 0 : Math.max(0, SUR_PLACE.places - pic), passe });
  }
  return l;
}
export function verifierReservation(b, creneauxDe, formules) {
  const r = resto(b.restaurant) || refuser(400, 'Choisissez un restaurant.', 'restaurant'), n = b.personnes;
  if (!Number.isInteger(n) || n < 1 || n > SUR_PLACE.maxPersonnes) refuser(400, `Une réservation va de 1 à ${SUR_PLACE.maxPersonnes} personnes.`, 'personnes');
  const c = creneauxDe(r.id).find((x) => x.heure === b.heure) || refuser(400, 'Choisissez une heure.', 'heure');
  if (c.passe) refuser(409, 'Ce créneau est trop proche. Choisissez une heure plus tard.', 'heure');
  if (c.libres < n) refuser(409, c.libres ? `Il reste ${c.libres} place${c.libres > 1 ? 's' : ''} à ${b.heure}. Choisissez une autre heure.` : `${b.heure} vient d’être complet. Choisissez une autre heure.`, 'heure');
  if (!PLACEMENTS.includes(b.placement)) refuser(400, 'Choisissez un placement.', 'placement');
  if (!Array.isArray(b.formules) || b.formules.length > FORMULES.length) refuser(400, 'Menus illisibles.', 'formules');
  const choisies = b.formules.map((x) => {
    const m = formules.find((y) => y.id === x?.id);
    if (!m || !Number.isInteger(x.qte) || x.qte < 1 || x.qte > 20) refuser(400, 'Un menu choisi n’existe plus. Retirez-le et réessayez.', 'formules');
    if (!m.dispo) refuser(409, `${m.nom} n’est pas disponible. Retirez ce menu pour continuer.`, 'formules');
    return { id: m.id, nom: m.nom, prix: m.prix, qte: x.qte, compo: m.compo };
  });
  if (new Set(choisies.map((x) => x.id)).size !== choisies.length) refuser(400, 'Menus illisibles.', 'formules');
  return { r, n, choisies };
}
export const vueReservation = (r) => ({ id: r.id, statut: r.statut, debut: r.debut, personnes: r.personnes, formules: r.formules, total: r.total, placement: r.placement, note: r.note, prenom: r.prenom, restaurant: resto(r.restaurant_id), duree: SUR_PLACE.duree, cree: r.cree });
