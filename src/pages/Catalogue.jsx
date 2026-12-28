import { useEffect, useRef, useState } from 'preact/hooks';
import Coque, { Lien } from '../components/Coque.jsx';
import { LigneListe } from './Accueil.jsx';
import Pied from '../components/Pied.jsx';
import { CATALOGUES, CHAMP } from '../lib/catalogues.js';
import { Titre, colonneTouche } from '../stage/scene.js';
import { prix, aller } from '../lib/api.js';
import { Icone } from '../lib/icones.jsx';
import { Bouton, Coeur, Onglets, Photo, Segments, Suiveur } from '../lib/gestes.jsx';
import { BASE } from '../lib/base.js';

// Titre géant qui répond aux touches, hors de la vitrine.
export function TitreVif({ texte, class: cl = '' }) {
  const b = useRef();
  useEffect(() => {
    const t = new Titre(b.current); let raf = 0, avant = 0, fini = false;
    const tour = (m) => { raf = 0; if (fini) return; let d = Math.min(0.05, (m - avant) / 1000); avant = m; let bouge = false; while (d > 0) { bouge = t.avancer(Math.min(d, 1 / 120)); d -= 1 / 120; } if (bouge) raf = requestAnimationFrame(tour); };
    const reveil = () => { if (!raf) { avant = performance.now(); raf = requestAnimationFrame(tour); } };
    const poser = () => { t.signature = ''; t.poser(texte); reveil(); };
    const o = new ResizeObserver(poser); o.observe(b.current);
    document.fonts.load('900 100px "Anybody Variable"').then(() => { if (!fini) { t.pret = true; poser(); } });
    const f = (e) => { if (e.ctrlKey || e.metaKey || e.repeat || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return; const c = colonneTouche(e.code); if (c >= 0) { t.frapper(c); reveil(); } };
    const g = (e) => { const r = b.current.getBoundingClientRect(); t.frapper(Math.min(9, Math.max(0, Math.floor((e.clientX - r.left) / r.width * 10)))); reveil(); };
    addEventListener('keydown', f); b.current.addEventListener('pointerdown', g);
    return () => { fini = true; o.disconnect(); cancelAnimationFrame(raf); removeEventListener('keydown', f); };
  }, [texte]);
  return <div class={`titre-vif ${cl}`} ref={b} aria-hidden="true" />;
}

function Planche({ p, i, ajout }) {
  const [choix, setChoix] = useState(p.choix[0].id), [qte, setQte] = useState(1), c = p.choix.find((x) => x.id === choix);
  return (
    <article id={`plat-${p.id}`} class={`planche ${i % 2 ? 'inverse' : ''}`} data-champ={CHAMP[p.id]}>
      <Suiveur class="planche-image" actif={p.dispo} mot={`Ajouter, ${prix(c.prix * qte)}`} surClic={(e) => { ajout(p, c, e.currentTarget, qte); setQte(1); }}><Photo src={`${BASE}plats/${p.id}.webp`} loading={i ? 'lazy' : 'eager'} /></Suiveur>
      <div class="planche-texte">
        <h2>{p.nom}</h2><p>{p.desc}</p>
        {p.choix.length > 1 && <Segments nom={`f-${p.id}`} legende="Format" options={p.choix.map((x) => [x.id, x.nom])} valeur={choix} surChange={setChoix} />}
        <p class="prix" key={c.prix * qte}>{prix(c.prix * qte)}</p>
        <div class="rang"><div class="pas"><button onClick={() => setQte(Math.max(1, qte - 1))} disabled={qte < 2} aria-label="Un de moins"><Icone n="minus" /></button><output aria-label="Quantité">{qte}</output><button onClick={() => setQte(Math.min(20, qte + 1))} aria-label="Un de plus"><Icone n="plus" /></button></div>
          <Bouton disabled={!p.dispo} onClick={(e) => { ajout(p, c, e.currentTarget, qte); setQte(1); }}>{p.dispo ? 'Ajouter' : 'En rupture'}</Bouton><Coeur id={p.id} nom={p.nom} /></div>
      </div>
    </article>
  );
}

export default function Catalogue({ token }) {
  const k = CATALOGUES.findIndex((c) => c.id === token), cat = CATALOGUES[k], avant = useRef(k);
  useEffect(() => { avant.current = k; if (!location.hash) return; const t = setTimeout(() => document.querySelector(location.hash)?.scrollIntoView({ block: 'center', behavior: 'instant' }), 60); return () => clearTimeout(t); }, [token]);
  useEffect(() => {
    if (!cat) return aller('/catalogues'); 
    const f = (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d || e.target.type === 'radio' || e.ctrlKey || e.metaKey || e.altKey || /^(TEXTAREA)$/.test(e.target.tagName) || document.querySelector('dialog[open]')) return; const c = CATALOGUES[(k + d + CATALOGUES.length) % CATALOGUES.length]; aller(`/catalogue/${c.id}`); };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  }, [token]);
  if (!cat) return null;
  return (
    <Coque class="catalogue">{({ plats, ajout }) => { const l = plats.filter((p) => cat.cats.includes(p.cat)), sans = l.filter((p) => p.sansPhoto); return <>
      <section class="catalogue-tete" data-champ={cat.champ}>
        <h1 class="cache">{cat.nom}</h1><div class="colonnes" aria-hidden="true" data-sens={k < avant.current ? 'g' : 'd'}>{Array.from({ length: 10 }, (_, j) => <div key={j} style={`--k:${j}`} />)}</div><TitreVif texte={cat.nom} /><p key={token}>{cat.mot}</p>
      </section>
      <Onglets libelle="Catalogues" actif={token} items={[...CATALOGUES.map((c) => ({ id: c.id, nom: c.nom, href: `/catalogue/${c.id}`, faire: () => aller(`/catalogue/${c.id}`) })), { id: 'salle', nom: 'Réserver une table', href: '/reservation', faire: () => aller('/reservation', 'var(--sombre)') }]} />
      {l.filter((p) => !p.sansPhoto).map((p, i) => <Planche key={p.id} p={p} i={i} ajout={ajout} />)}
      {sans.length > 0 && <section class="menu"><h2>Aussi au comptoir</h2><ul class="liste">{sans.map((p) => <LigneListe key={p.id} p={p} ajout={ajout} />)}</ul></section>}
      <Pied />
    </>; }}</Coque>
  );
}
