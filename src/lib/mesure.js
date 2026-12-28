// Mesure d'audience maison : des compteurs par jour, sans cookie, sans adresse IP, sans identifiant.
// Rien ne part tant que le visiteur n'a pas accepté dans le bandeau.
import { api } from './api.js';
import { consentement } from './panier.js';

const page = (c) => c.replace(/^\/(suivi|table)\/.*/, '/$1');
const envoyer = (nom) => { if (consentement.lire()?.mesure === true) api('mesure', { nom }).catch(() => {}); };
export function compterPage(chemin) {
  envoyer(`page:${page(chemin)}`);
  try { if (consentement.lire()?.mesure === true && !sessionStorage.getItem('kfc.visite')) { sessionStorage.setItem('kfc.visite', '1'); envoyer('visite'); } } catch { /* navigation privée */ }
}
export const compterAction = (nom) => envoyer(`action:${nom}`);
