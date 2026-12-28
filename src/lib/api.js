import { DEMO, lien } from './base.js';

// En démonstration, le serveur est remplacé par un module qui tourne dans le navigateur.
const demo = import.meta.env.VITE_DEMO === '1' ? import('../demo/serveur.js') : null;
let role = '';
export const jouerRole = (r) => { role = r; };
const adresse = (c) => `/api/${c}${role && c.startsWith('equipe/') ? `?r=${role}` : ''}`;

export async function api(chemin, donnees, methode) {
  if (DEMO) return (await demo).appeler(donnees === undefined ? methode || 'GET' : 'POST', chemin, donnees, role);
  let r;
  try {
    r = await fetch(adresse(chemin), donnees === undefined ? { method: methode || 'GET' } : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(donnees) });
  } catch { throw Object.assign(new Error('Pas de connexion. Vérifiez votre réseau et réessayez.'), { reseau: true }); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.erreur || 'Une erreur est survenue. Réessayez.'), { code: r.status, champ: j.champ });
  return j;
}
export function ecouter(chemin, surDonnees, surEtat = () => {}) {
  if (DEMO) { let stop = () => {}, fini = false; demo.then((d) => { if (!fini) stop = d.ecouter(chemin, surDonnees, role); }); return () => { fini = true; stop(); }; }
  const s = new EventSource(adresse(chemin));
  s.onmessage = (e) => { surEtat(true); surDonnees(JSON.parse(e.data)); };
  s.onerror = () => surEtat(false);
  return () => s.close();
}
// Changement de page. Avec une teinte, les dix colonnes du clavier balaient l'écran.
export function aller(chemin, teinte) {
  const y = () => { history.pushState(null, '', lien(chemin)); dispatchEvent(new PopStateEvent('popstate')); };
  if (!teinte || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return y();
  const r = document.createElement('div'); r.className = 'passage'; r.setAttribute('aria-hidden', 'true'); r.style.setProperty('--c', teinte);
  for (let k = 0; k < 10; k++) { const i = document.createElement('i'); i.style.setProperty('--k', k); r.append(i); }
  document.body.append(r);
  setTimeout(() => { y(); r.classList.add('sort'); }, 440); setTimeout(() => r.remove(), 1050);
}
const nf = new Intl.NumberFormat('fr-FR');
export const prix = (n) => `${nf.format(n).replace(/\u202f/g, '\u00a0')}\u00a0F`;
export const km = (m) => (m < 950 ? `${Math.round(m / 50) * 50} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`);
export const heure = (t) => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Abidjan' });
export const jourLong = (t) => new Date(t).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Abidjan' });
export const tel = (n) => n.replace(/(\d\d)(?=\d)/g, '$1 ');
export const sansAccent = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const PAIEMENTS = [
  ['especes', 'Espèces'], ['wave', 'Wave'], ['orange', 'Orange Money'], ['mtn', 'MTN MoMo'], ['moov', 'Moov Money'],
];
export const nomPaiement = (id) => PAIEMENTS.find((p) => p[0] === id)?.[1] ?? id;
export const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
