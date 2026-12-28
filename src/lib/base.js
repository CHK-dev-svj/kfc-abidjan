// L'appli peut vivre à la racine d'un site ou dans un sous-dossier (GitHub Pages).
export const BASE = import.meta.env.BASE_URL;
export const lien = (p) => (p[0] === '/' ? BASE + p.slice(1) : p);
export const cheminActuel = () => ('/' + location.pathname.slice(BASE.length)).replace(/(.)\/$/, '$1').replace(/\.html$/, '').replace(/^\/index$/, '/');
export const DEMO = import.meta.env.VITE_DEMO === '1';
