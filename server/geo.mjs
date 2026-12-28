import { RESTAURANTS, FRAIS, FACTEUR_TRAFIC } from './config.mjs';

const R = 6371000, rad = Math.PI / 180;
export function metres(a, b) {
  const x = (b.lng - a.lng) * rad * Math.cos(((a.lat + b.lat) / 2) * rad), y = (b.lat - a.lat) * rad;
  return Math.hypot(x, y) * R;
}
const memo = new Map();

// Itinéraire réel via OSRM. Le serveur public sert aux essais : en production, définir OSRM_URL.
const OSRM = globalThis.process?.env?.OSRM_URL || 'https://router.project-osrm.org';
export async function itineraire(a, b) {
  const cle = [a.lng, a.lat, b.lng, b.lat].map((n) => n.toFixed(5)).join(',');
  if (memo.has(cle)) return memo.get(cle);
  let r;
  try {
    const u = `${OSRM}/route/v1/driving/${a.lng.toFixed(5)},${a.lat.toFixed(5)};${b.lng.toFixed(5)},${b.lat.toFixed(5)}?overview=full&geometries=geojson`;
    const j = await (await fetch(u, { signal: AbortSignal.timeout(6000) })).json();
    if (j.code !== 'Ok') throw new Error(j.code);
    const t = j.routes[0];
    r = { points: t.geometry.coordinates, distance: t.distance, duree: t.duration * FACTEUR_TRAFIC, estime: false };
    if (memo.size > 800) memo.delete(memo.keys().next().value);
    memo.set(cle, r);
  } catch {
    const d = metres(a, b) * 1.4;
    r = { points: [[a.lng, a.lat], [b.lng, b.lat]], distance: d, duree: d / 6, estime: true };
  }
  return r;
}

export async function devis(p) {
  const proches = [...RESTAURANTS].sort((a, b) => metres(a, p) - metres(b, p)).slice(0, 2);
  const routes = await Promise.all(proches.map((r) => itineraire(r, p)));
  const i = routes.length > 1 && routes[1].distance < routes[0].distance ? 1 : 0;
  const palier = FRAIS.find((f) => routes[i].distance <= f.km * 1000);
  return { restaurant: proches[i], trajet: routes[i], servi: !!palier, frais: palier?.prix ?? null };
}

// Distance restante : on projette le livreur sur le tracé.
export function reste(points, pos) {
  const p = points.map(([lng, lat]) => ({ lng, lat }));
  let mieux = Infinity, ou = 0;
  p.forEach((q, i) => { const d = metres(q, pos); if (d < mieux) { mieux = d; ou = i; } });
  let d = mieux;
  for (let i = ou; i < p.length - 1; i++) d += metres(p[i], p[i + 1]);
  return d;
}
