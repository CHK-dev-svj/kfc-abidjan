import { useState, useEffect } from 'preact/hooks';
const lire = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const ecrire = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* navigation privée */ } };

function magasin(cle, initial) {
  let v = lire(cle, initial); const abonnes = new Set();
  const poser = (n) => { v = typeof n === 'function' ? n(v) : n; ecrire(cle, v); abonnes.forEach((f) => f(v)); };
  const utiliser = () => { const [s, set] = useState(v); useEffect(() => { abonnes.add(set); set(v); return () => abonnes.delete(set); }, []); return s; };
  return { lire: () => v, poser, utiliser };
}
export const panier = magasin('kfc.panier', []);
export const client = magasin('kfc.client', null);
export const lieu = magasin('kfc.lieu', null);
export const suivis = magasin('kfc.suivis', []);
export const tables = magasin('kfc.tables', []);
export const consentement = magasin('kfc.consentement', null);
export const favoris = magasin('kfc.favoris', []);
export const brouillon = magasin('kfc.table', {});

export const ajouter = (id, choix, qte = 1) => panier.poser((p) => {
  const i = p.findIndex((l) => l.id === id && l.choix === choix);
  if (i < 0) return [...p, { id, choix, qte: Math.min(20, qte) }];
  return p.map((l, j) => (j === i ? { ...l, qte: Math.min(20, l.qte + qte) } : l));
});
export const changer = (id, choix, qte) => panier.poser((p) => (qte < 1 ? p.filter((l) => l.id !== id || l.choix !== choix) : p.map((l) => (l.id === id && l.choix === choix ? { ...l, qte: Math.min(20, qte) } : l))));

export function detailler(lignes, plats) {
  const l = lignes.map((x) => { const p = plats.find((q) => q.id === x.id), c = p?.choix.find((q) => q.id === x.choix); return c && { ...x, nom: p.nom, choixNom: c.nom, unique: p.choix.length === 1, prix: c.prix, dispo: p.dispo, sansPhoto: p.sansPhoto }; }).filter(Boolean);
  return { lignes: l, nb: l.reduce((t, x) => t + x.qte, 0), total: l.reduce((t, x) => t + x.qte * x.prix, 0) };
}
