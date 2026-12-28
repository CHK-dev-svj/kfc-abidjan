import { useEffect, useRef, useState } from 'preact/hooks';
import * as ml from 'maplibre-gl';
import urlTravail from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { trace } from '../lib/icones.jsx';
import { calme } from '../lib/api.js';

ml.setWorkerUrl(urlTravail);
export const ABIDJAN = [-4.0, 5.345];

// Deux palettes : la nuit pour le client, le plein jour pour le livreur au soleil.
const PALETTES = {
  nuit: { sol: '#1c070c', eau: '#0d0305', vert: '#230a10', bati: '#32101a', petite: '#3b1520', rue: '#54202e', axe: '#7a3040', texte: '#e9c9cd', halo: '#1c070c', ligne: '#ffffff', passe: '#8a4a56' },
  jour: { sol: '#f3f1f1', eau: '#b9d3e2', vert: '#dfe9da', bati: '#e2dcdc', petite: '#ffffff', rue: '#ffffff', axe: '#ffd9a8', texte: '#2a0a10', halo: '#ffffff', ligne: '#e4002b', passe: '#c9a9ae' },
};
function style(nom) {
  const p = PALETTES[nom], src = { source: 'osm' }, rue = (id, classes, couleur, l, min) => ({
    id, type: 'line', ...src, 'source-layer': 'transportation', minzoom: min, filter: ['match', ['get', 'class'], classes, true, false],
    layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': couleur, 'line-width': ['interpolate', ['exponential', 1.5], ['zoom'], ...l] },
  });
  const nomFr = ['coalesce', ['get', 'name:fr'], ['get', 'name:latin'], ['get', 'name']];
  return {
    version: 8, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: { osm: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
    layers: [
      { id: 'sol', type: 'background', paint: { 'background-color': p.sol } },
      { id: 'vert', type: 'fill', ...src, 'source-layer': 'landcover', filter: ['match', ['get', 'class'], ['wood', 'grass'], true, false], paint: { 'fill-color': p.vert } },
      { id: 'parc', type: 'fill', ...src, 'source-layer': 'park', paint: { 'fill-color': p.vert } },
      { id: 'eau', type: 'fill', ...src, 'source-layer': 'water', paint: { 'fill-color': p.eau } },
      rue('petites', ['minor', 'service', 'track'], p.petite, [12, 0.4, 16, 5, 19, 18], 12.5),
      rue('rues', ['tertiary', 'secondary'], p.rue, [10, 0.5, 14, 2.5, 18, 20], 10),
      rue('axes', ['primary', 'trunk', 'motorway'], p.axe, [8, 0.7, 13, 3, 18, 26], 7),
      { id: 'bati', type: 'fill-extrusion', ...src, 'source-layer': 'building', minzoom: 14.5, paint: { 'fill-extrusion-color': p.bati, 'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 5], 'fill-extrusion-opacity': 0.75 } },
      { id: 'noms-rues', type: 'symbol', ...src, 'source-layer': 'transportation_name', minzoom: 14, layout: { 'symbol-placement': 'line', 'text-field': nomFr, 'text-font': ['Noto Sans Regular'], 'text-size': 12 }, paint: { 'text-color': p.texte, 'text-halo-color': p.halo, 'text-halo-width': 1.4 } },
      { id: 'quartiers', type: 'symbol', ...src, 'source-layer': 'place', filter: ['match', ['get', 'class'], ['suburb', 'quarter', 'neighbourhood', 'town', 'village'], true, false], minzoom: 10.5, layout: { 'text-field': nomFr, 'text-font': ['Noto Sans Regular'], 'text-size': ['interpolate', ['linear'], ['zoom'], 11, 11, 15, 15], 'text-max-width': 7 }, paint: { 'text-color': p.texte, 'text-halo-color': p.halo, 'text-halo-width': 1.6 } },
      { id: 'ville', type: 'symbol', ...src, 'source-layer': 'place', filter: ['==', ['get', 'class'], 'city'], maxzoom: 11, layout: { 'text-field': nomFr, 'text-font': ['Noto Sans Bold'], 'text-size': 17 }, paint: { 'text-color': p.texte, 'text-halo-color': p.halo, 'text-halo-width': 1.6 } },
    ],
  };
}

const pin = (type, texte) => {
  const e = document.createElement('div'); e.className = `pin pin-${type}`;
  const n = { resto: 'storefront', client: 'map-pin', livreur: 'moped' }[type];
  e.innerHTML = `<b><svg width="20" height="20" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">${trace(n)}</svg></b>`;
  if (texte) { const s = document.createElement('span'); s.textContent = texte; e.append(s); }
  e.setAttribute('role', 'img'); e.setAttribute('aria-label', texte || { resto: 'Restaurant', client: 'Adresse de livraison', livreur: 'Livreur' }[type]);
  return e;
};

/**
 * points : [{ id, type, lat, lng, texte }] ; trajet : [[lng, lat]]
 * surDeplace(centre) : active le mode « placer mon repère » (la carte bouge sous un repère fixe)
 */
export default function Carte({ palette = 'nuit', points = [], trajet, surDeplace, viser, marge = 60, suivre, decoupe = true, libelle = 'Carte', class: cl = '' }) {
  const boite = useRef(), carte = useRef(), pins = useRef(new Map()), [pret, setPret] = useState(false), [panne, setPanne] = useState(false);
  const rappel = useRef(surDeplace); rappel.current = surDeplace;
  const manuel = useRef(false), [libreVu, setLibreVu] = useState(false), [tour, setTour] = useState(0), libre = (v) => { manuel.current = v; setLibreVu(v); };
  // Recadre quand l'écran change de format (rotation du téléphone).
  const [large, setLarge] = useState(() => innerWidth > innerHeight);
  useEffect(() => { const f = () => setLarge(innerWidth > innerHeight); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);

  useEffect(() => {
    let m;
    try {
      m = carte.current = new ml.Map({ container: boite.current, style: style(palette), center: viser ? [viser.lng, viser.lat] : ABIDJAN, zoom: viser?.zoom ?? 11, pitch: palette === 'nuit' && !surDeplace ? 38 : 0, attributionControl: { compact: true }, maxBounds: [[-4.6, 4.95], [-3.4, 5.75]], cooperativeGestures: false, locale: { 'AttributionControl.ToggleAttribution': 'Sources de la carte' } });
    } catch { setPanne(true); return; }
    m.on('load', () => {
      const p = PALETTES[palette], vide = { type: 'geojson', data: { type: 'Feature', geometry: { type: 'LineString', coordinates: [] } } };
      m.addSource('trajet', vide); m.addSource('passe', vide);
      const l = { 'line-cap': 'round', 'line-join': 'round' };
      m.addLayer({ id: 'trajet-bord', type: 'line', source: 'trajet', layout: l, paint: { 'line-color': palette === 'nuit' ? '#e4002b' : '#ffffff', 'line-width': 11 } });
      m.addLayer({ id: 'passe', type: 'line', source: 'passe', layout: l, paint: { 'line-color': p.passe, 'line-width': 5 } });
      m.addLayer({ id: 'trajet', type: 'line', source: 'trajet', layout: l, paint: { 'line-color': p.ligne, 'line-width': 5 } });
      boite.current?.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show');
      setPret(true);
    });
    m.on('error', (e) => { if (!m.isStyleLoaded()) console.warn('Carte', e.error?.message); });
    m.on('dragstart', () => libre(true));
    m.on('moveend', (e) => { if (rappel.current && !e.initial) { const c = m.getCenter(); rappel.current({ lat: c.lat, lng: c.lng }, !!e.originalEvent); } });
    return () => { m.remove(); setPret(false); carte.current = null; pins.current.clear(); };
  }, []);

  useEffect(() => { if (viser && carte.current) carte.current[calme() ? 'jumpTo' : 'flyTo']({ center: [viser.lng, viser.lat], zoom: viser.zoom ?? 15.5, speed: 1.6 }); }, [viser?.lat, viser?.lng, viser?.n]);

  // Repères : le livreur glisse d'une position GPS à la suivante.
  useEffect(() => {
    const m = carte.current; if (!m) return; const vus = new Set();
    for (const p of points) {
      if (p.lat == null) continue; vus.add(p.id);
      let r = pins.current.get(p.id);
      if (!r) { r = { m: new ml.Marker({ element: pin(p.type, p.texte), anchor: p.type === 'client' ? 'bottom' : 'center' }).setLngLat([p.lng, p.lat]).addTo(m) }; pins.current.set(p.id, r); continue; }
      const a = r.m.getLngLat(); if (Math.abs(a.lng - p.lng) + Math.abs(a.lat - p.lat) < 1e-7) continue;
      cancelAnimationFrame(r.raf);
      if (p.type !== 'livreur' || calme() || document.hidden) { r.m.setLngLat([p.lng, p.lat]); continue; }
      const t0 = performance.now(), duree = 1100;
      const pas = (t) => { const k = Math.min(1, (t - t0) / duree); r.m.setLngLat([a.lng + (p.lng - a.lng) * k, a.lat + (p.lat - a.lat) * k]); if (k < 1) r.raf = requestAnimationFrame(pas); };
      r.raf = requestAnimationFrame(pas);
    }
    for (const [id, r] of pins.current) if (!vus.has(id)) { cancelAnimationFrame(r.raf); r.m.remove(); pins.current.delete(id); }
  }, [points]);

  const l = points.find((p) => p.type === 'livreur' && p.lat != null);
  useEffect(() => {
    const m = carte.current; if (!m || !pret) return;
    let apres = trajet || [], avant = [];
    if (l && decoupe && trajet?.length > 1) {
      let k = 0, d = Infinity; trajet.forEach((q, j) => { const e = (q[0] - l.lng) ** 2 + (q[1] - l.lat) ** 2; if (e < d) { d = e; k = j; } });
      apres = [[l.lng, l.lat], ...trajet.slice(k + 1)]; avant = [...trajet.slice(0, k + 1), [l.lng, l.lat]];
    }
    const f = (c) => ({ type: 'Feature', geometry: { type: 'LineString', coordinates: c.length > 1 ? c : [] } });
    m.getSource('trajet')?.setData(f(apres)); m.getSource('passe')?.setData(f(avant));
  }, [pret, trajet, decoupe, l?.lat, l?.lng]);

  // Cadrage : tout le trajet, sauf si l'utilisateur a pris la main.
  const cle = trajet?.length ? `${trajet[0]}|${trajet.at(-1)}` : '';
  useEffect(() => {
    const m = carte.current; if (!m || surDeplace) return;
    const pts = trajet?.length ? (l && !decoupe ? [...trajet, [l.lng, l.lat]] : trajet) : points.filter((p) => p.lat != null).map((p) => [p.lng, p.lat]); if (pts.length < 2) return;
    const b = new ml.LngLatBounds(pts[0], pts[0]); pts.forEach((q) => b.extend(q));
    m.fitBounds(b, { padding: marge, maxZoom: 16, duration: pret && !calme() ? 900 : 0 }); libre(false);
  }, [cle, pret, trajet ? 0 : points.length, large, !!l && !decoupe, tour]);
  useEffect(() => { if (suivre && l && pret && !manuel.current) carte.current.easeTo({ center: [l.lng, l.lat], zoom: Math.max(15, carte.current.getZoom()), duration: 1000, padding: marge }); }, [suivre, l?.lat, l?.lng, pret]);

  return (
    <div class={`carte ${cl}`} role="region" aria-label={libelle}>
      <div ref={boite} class="carte-toile" />
      {surDeplace && <div class="viseur" aria-hidden="true"><svg width="44" height="44" viewBox="0 0 256 256" fill="currentColor" dangerouslySetInnerHTML={{ __html: trace('map-pin') }} /><i /></div>}
      {libreVu && l && !surDeplace && <button type="button" class="recentrer" onClick={() => setTour((x) => x + 1)}>Revenir au livreur</button>}
      {panne && <p class="carte-panne">La carte ne peut pas s’afficher sur cet appareil. Choisissez votre quartier et donnez un repère précis.</p>}
    </div>
  );
}
