// Les dix transitions : interrupteur écrasé, maintenir pour confirmer, bouton magnétique, onglet glissant,
// chargement qui passe le relais, bouton-barre, menu d'origine, recherche, étiquette inclinée, cœur liquide.
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { calme, prix, sansAccent, aller } from './api.js';
import { favoris } from './panier.js';
import { CATALOGUES } from './catalogues.js';
import { Icone } from './icones.jsx';
import { BASE, lien } from './base.js';

const attendre = (ms) => new Promise((r) => setTimeout(r, ms));

/* 1. Interrupteur écrasé : le dessin est en CSS, il ne joue qu'après un vrai geste (jamais au chargement). */
export const Bascule = ({ actif, surChange, children, class: cl = '', ...p }) => (
  <label class={`bascule ${cl}`}><input type="checkbox" role="switch" checked={actif} onChange={(e) => { e.currentTarget.dataset.geste = ''; surChange(e.currentTarget.checked, e); }} {...p} /><span>{children}</span></label>
);

/* 2. Maintenir pour confirmer : la couleur monte tant qu'on appuie, relâcher annule. */
export function Maintenir({ children, surConfirme, duree = 1100, class: cl = '', question }) {
  const [tient, setTient] = useState(false), t = useRef(0), touche = useRef(false);
  const lacher = () => { clearTimeout(t.current); touche.current = false; setTient(false); };
  const tenir = () => { if (t.current && tient) return; setTient(true); t.current = setTimeout(() => { setTient(false); surConfirme(); }, duree); };
  useEffect(() => () => clearTimeout(t.current), []);
  const mots = (m) => <span class="tenir-mots"><span data-vu={!tient || undefined}>{m}</span><span data-vu={tient || undefined}>Maintenez…</span></span>;
  return (
    <button type="button" class={`tenir ${cl}`} data-tient={tient || undefined} style={`--duree:${duree}ms`} aria-description="Maintenez appuyé pour confirmer"
      onPointerDown={(e) => { if (e.button) return; touche.current = true; e.currentTarget.setPointerCapture(e.pointerId); tenir(); }} onPointerUp={lacher} onPointerCancel={lacher} onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); touche.current = true; if (!e.repeat) tenir(); } }} onKeyUp={lacher} onBlur={lacher}
      onClick={(e) => { /* Lecteur d'écran : un clic sans appui physique passe par une question. */ if (e.detail === 0 && !touche.current && confirm(question || 'Confirmer ?')) surConfirme(); }}>
      {mots(children)}<span class="tenir-copie" aria-hidden="true">{mots(children)}</span>
    </button>
  );
}

/* 3. Bouton magnétique : le bouton vient vers la souris, son texte un peu plus loin. */
export const Bouton = ({ as: T = 'button', class: cl = '', children, ...p }) => <T class={`bouton ${cl}`} {...p}><span class="mot">{children}</span></T>;
export function aimanter() {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches || calme()) return;
  let x = 0, y = 0, raf = 0, liste = [], vu = 0; const pris = new Set();
  const lacher = (b) => { b.style.translate = ''; const m = b.querySelector('.mot'); if (m) m.style.translate = ''; pris.delete(b); };
  const pas = (t) => {
    raf = 0; if (t - vu > 250) { vu = t; liste = [...document.querySelectorAll('.bouton, .barre-envoi, .sac')]; }
    for (const b of liste) {
      const r = b.getBoundingClientRect(); if (!r.width || b.disabled) { if (pris.has(b)) lacher(b); continue; }
      const [tx = 0, ty = 0] = (b.dataset.tir || '0 0').split(' ').map(Number), dx = x - (r.left + r.width / 2 - tx), dy = y - (r.top + r.height / 2 - ty);
      if (Math.abs(dx) < r.width / 2 + 46 && Math.abs(dy) < r.height / 2 + 40) {
        const k = Math.min(1, 150 / r.width), mx = Math.max(-16, Math.min(16, dx * 0.24 * k)), my = Math.max(-12, Math.min(12, dy * 0.3));
        b.dataset.tir = `${mx} ${my}`; b.style.translate = `${mx.toFixed(1)}px ${my.toFixed(1)}px`; pris.add(b);
        const m = b.querySelector('.mot'); if (m) m.style.translate = `${(mx * 0.6).toFixed(1)}px ${(my * 0.6).toFixed(1)}px`;
      } else if (pris.has(b)) { b.dataset.tir = '0 0'; lacher(b); }
    }
  };
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; x = e.clientX; y = e.clientY; raf ||= requestAnimationFrame(pas); }, { passive: true });
  document.addEventListener('pointerleave', () => [...pris].forEach(lacher));
}

/* 4. Onglet glissant : le bord avant part d'abord, l'arrière suit, le texte s'inverse sous la pastille. */
function usePastille(cle) {
  const b = useRef(), avant = useRef(null);
  const mesurer = (fixe) => {
    const e = b.current, a = e?.querySelector(':scope > [data-actif]'); if (!e) return;
    e.dataset.vide = a ? '' : 'oui'; if (!a) return;
    const g = a.offsetLeft, d = e.scrollWidth - g - a.offsetWidth;
    e.dataset.vers = avant.current == null || fixe ? 'fixe' : g > avant.current ? 'd' : 'g';
    if (e.dataset.vers === 'fixe') { /* pose sans glisser */ e.offsetWidth; }
    e.style.setProperty('--g', `${g}px`); e.style.setProperty('--d', `${d}px`); avant.current = g;
  };
  useLayoutEffect(() => mesurer(false), [cle]);
  useEffect(() => { let premier = true; const o = new ResizeObserver(() => { if (premier) { premier = false; return; } mesurer(true); }); o.observe(b.current); document.fonts.ready.then(() => mesurer(true)); return () => o.disconnect(); }, []);
  return b;
}
export function Segments({ nom, legende, options, valeur, surChange }) {
  const b = usePastille(valeur);
  return (
    <fieldset class="glisse segments" ref={b}><legend class="cache">{legende}</legend>
      {options.map(([id, n]) => <label key={id} data-actif={id === valeur || undefined}><input type="radio" name={nom} checked={id === valeur} onChange={() => surChange(id)} /><span>{n}</span></label>)}
      <div class="glisse-copie" aria-hidden="true">{options.map(([id, n]) => <span key={id}>{n}</span>)}</div>
    </fieldset>
  );
}
export function Onglets({ items, actif, libelle, class: cl = '' }) {
  const b = usePastille(actif + items.map((i) => i.nom).join());
  useEffect(() => { const e = b.current, a = e.querySelector('[data-actif]'), p = e.parentElement; if (a && p.scrollWidth > p.clientWidth) p.scrollTo({ left: a.offsetLeft - (p.clientWidth - a.offsetWidth) / 2, behavior: calme() ? 'auto' : 'smooth' }); }, [actif]);
  return (
    <nav class={`onglets ${cl}`} aria-label={libelle}><div class="glisse" ref={b}>
      {items.map((i) => { const p = { key: i.id, 'data-actif': i.id === actif || undefined, 'aria-current': i.id === actif ? 'page' : undefined, onClick: (e) => { if (e.ctrlKey || e.metaKey) return; e.preventDefault(); i.faire(); } }; return i.href ? <a href={lien(i.href)} {...p}>{i.nom}</a> : <button type="button" {...p}>{i.nom}</button>; })}
      <div class="glisse-copie" aria-hidden="true">{items.map((i) => <span key={i.id}>{i.nom}</span>)}</div>
    </div></nav>
  );
}

/* 5. Chargement qui passe le relais : le reflet du squelette découvre le vrai contenu, à la même place. */
export function Photo({ class: cl = '', ...p }) {
  const [pret, setPret] = useState(false), [vite, setVite] = useState(false), i = useRef();
  useLayoutEffect(() => { if (i.current.complete && i.current.naturalWidth) { setVite(true); setPret(true); } }, []);
  return <span class={`photo ${cl}`} data-pret={pret ? (vite ? 'vite' : 'oui') : undefined}><img ref={i} alt="" {...p} onLoad={() => setPret(true)} onError={() => { setVite(true); setPret(true); }} /></span>;
}
export const Squelette = ({ n, class: cl }) => <div class={cl} role="status" aria-label="Chargement">{Array.from({ length: n }, (_, k) => <span key={k} class="os" style={`--k:${k}`} />)}</div>;

/* 6. Bouton qui devient une barre, puis redevient un bouton vert. */
export function useBarre() {
  const [etat, setEtat] = useState('repos'), vivant = useRef(true);
  useEffect(() => () => { vivant.current = false; }, []);
  const lancer = async (faire) => {
    const doux = calme(), debut = Date.now(); setEtat('barre');
    try {
      const r = await faire(); if (!doux) await attendre(Math.max(0, 620 - (Date.now() - debut)));
      setEtat('plein'); if (!doux) await attendre(210); setEtat('fait'); await attendre(doux ? 250 : 720); return r;
    } catch (e) { if (vivant.current) setEtat('repos'); throw e; }
  };
  return { etat, lancer, occupe: etat !== 'repos', remettre: () => vivant.current && setEtat('repos') };
}
export const BoutonBarre = ({ etat, fait, children, class: cl = '', ...p }) => (
  <button class={`barre-envoi ${cl}`} data-etat={etat} aria-disabled={etat !== 'repos'} {...p}><i class="be-fond" /><i class="be-plein" />
    <span class="mot">{children}</span><span class="be-fait"><Icone n="check" /> {fait}</span><span class="cache" role="status">{etat === 'barre' ? 'Envoi en cours' : etat === 'fait' ? fait : ''}</span></button>
);

/* 7. Menu qui sait d'où il vient : il naît du bouton et y retourne. */
export function Menu({ bouton, libelle, class: cl = '', children }) {
  const [etat, setEtat] = useState('ferme'), b = useRef(), p = useRef();
  const ouvrir = () => {
    setEtat('ouvert'); requestAnimationFrame(() => { const r = b.current?.getBoundingClientRect(), m = p.current; if (!m) return; const q = m.parentElement.getBoundingClientRect(); m.style.transformOrigin = `${r.left + r.width / 2 - (q.right - m.offsetWidth)}px -8px`; });
  };
  const fermer = (rendre) => { setEtat((e) => (e === 'ouvert' ? 'sort' : e)); if (rendre) b.current.focus(); };
  useEffect(() => { if (etat !== 'sort') return; const t = setTimeout(() => setEtat('ferme'), calme() ? 0 : 190); return () => clearTimeout(t); }, [etat]);
  useEffect(() => {
    if (etat !== 'ouvert') return;
    const dehors = (e) => { if (!b.current.parentElement.contains(e.target)) fermer(); };
    const touche = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); return fermer(true); }
      const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation();
      const l = [...p.current.querySelectorAll('a,button')], i = l.indexOf(document.activeElement); l[(i + d + l.length) % l.length].focus();
    };
    addEventListener('pointerdown', dehors); addEventListener('keydown', touche, true); return () => { removeEventListener('pointerdown', dehors); removeEventListener('keydown', touche, true); };
  }, [etat]);
  return (
    <div class={`menu-origine ${cl}`} onFocusOut={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) fermer(); }}>
      <button type="button" ref={b} class="compte" aria-expanded={etat === 'ouvert'} aria-label={libelle} onClick={() => (etat === 'ouvert' ? fermer() : ouvrir())}>{bouton}</button>
      {etat !== 'ferme' && <div class="menu-panneau" data-etat={etat} ref={p} onClick={(e) => { if (e.target.closest('a,button')) fermer(); }}>{children}</div>}
    </div>
  );
}

/* 8. Recherche qui s'ouvre : la loupe s'étire en champ. Sur une vitrine, elle pilote la scène. */
export function Recherche({ plats, formules, scene }) {
  const [ouvert, setOuvert] = useState(false), [q, setQ] = useState(''), [la, setLa] = useState(0), r = useRef(), champ = useRef(), aimes = favoris.utiliser();
  const s = sansAccent(q).trim(), tout = [...plats.map((p) => ({ id: p.id, nom: p.nom, prix: p.choix[0].prix, photo: !p.sansPhoto, ou: CATALOGUES.find((c) => c.cats.includes(p.cat)), texte: sansAccent(`${p.nom} ${p.cat} ${p.desc}`) })), ...formules.map((f) => ({ id: f.id, nom: f.nom, prix: f.prix, photo: true, table: true, texte: sansAccent(`${f.nom} ${f.desc} reserver table sur place`) }))];
  const res = (s ? tout.filter((x) => x.texte.includes(s)).sort((a, b) => sansAccent(b.nom).startsWith(s) - sansAccent(a.nom).startsWith(s)) : tout.filter((x) => aimes.includes(x.id))).slice(0, 6);
  const dire = (v) => scene && dispatchEvent(new CustomEvent('kfc:cherche', { detail: v }));
  const ouvrir = () => { const b = r.current.getBoundingClientRect(), h = r.current.closest('header').getBoundingClientRect(), c = getComputedStyle(r.current.closest('header')); r.current.style.setProperty('--dr', `${h.right - parseFloat(c.paddingRight) - b.right}px`); r.current.style.setProperty('--larg', `${h.width - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight)}px`); setOuvert(true); champ.current.focus({ preventScroll: true }); };
  const fermer = (rendre) => { setOuvert(false); setQ(''); setLa(0); dire(null); if (rendre) r.current.querySelector('button').focus(); else champ.current?.blur(); };
  const choisir = (x) => { fermer(); if (x) aller(x.table ? '/reservation' : `/catalogue/${x.ou.id}#plat-${x.id}`, 'var(--rouge)'); };
  useEffect(() => { const f = (e) => { if (e.key === '/' && !/^(INPUT|TEXTAREA)$/.test(e.target.tagName) && !document.querySelector('dialog[open]')) { e.preventDefault(); ouvrir(); } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, []);
  const liste = ouvert && (!scene || (s && !res.some((x) => x.photo && !!x.table === (scene === 'table')))) && (s || res.length > 0);
  return (
    <div class="cherche" ref={r} data-ouvert={ouvert || undefined} onFocusOut={(e) => { if (ouvert && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) fermer(); }}>
      <form class="cherche-boite" role="search" onSubmit={(e) => { e.preventDefault(); scene && !liste ? fermer(true) : choisir(res[la]); }}>
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => (ouvert ? champ.current.focus() : ouvrir())} aria-label="Trouver un plat" aria-expanded={ouvert}><Icone n="magnifying-glass" /></button>
        <input ref={champ} value={q} tabIndex={ouvert ? 0 : -1} placeholder="Rechercher" aria-label="Trouver un plat ou un menu" autocomplete="off" enterkeyhint="search" onInput={(e) => { setQ(e.currentTarget.value); setLa(0); dire(e.currentTarget.value); }}
          onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); fermer(true); } const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d && res.length) { e.preventDefault(); setLa((la + d + res.length) % res.length); } }} />
        <button type="button" class="cherche-x" tabIndex={ouvert ? 0 : -1} onMouseDown={(e) => e.preventDefault()} onClick={() => fermer(true)} aria-label="Fermer la recherche"><Icone n="x" /></button>
      </form>
      {liste && <ul class="cherche-liste">{!s && <li class="aide">Vos favoris</li>}{res.map((x, i) => <li key={x.id} style={`--k:${i}`}><button type="button" data-la={i === la || undefined} onMouseDown={(e) => e.preventDefault()} onPointerEnter={() => setLa(i)} onClick={() => choisir(x)}>{x.photo ? <img src={`${BASE}plats/${x.id}.webp`} alt="" /> : <i aria-hidden="true">{x.nom[0]}</i>}<span><b>{x.nom}</b><small>{x.table ? 'Menu sur place' : x.ou.nom}</small></span><b>{prix(x.prix)}</b></button></li>)}{!res.length && <li class="aide">Rien pour « {q} ». Essayez « poulet » ou « burger ».</li>}</ul>}
    </div>
  );
}

/* 9. Inclinaison selon la vitesse : une étiquette suit la souris en retard et penche avec l'élan. */
export function Suiveur({ mot, surClic, actif = true, class: cl = '', children }) {
  const b = useRef(), e = useRef(), s = useRef({ x: 0, y: 0, vx: 0, vy: 0, r: 0, vr: 0, k: 0, tx: 0, ty: 0, dedans: false, raf: 0, t: 0 });
  useEffect(() => () => cancelAnimationFrame(s.current.raf), []);
  const pas = (t) => {
    const o = s.current; let d = Math.min(0.04, (t - o.t) / 1000 || 0.016); o.t = t;
    for (; d > 0; d -= 1 / 120) { const h = Math.min(d, 1 / 120); o.vx += (190 * (o.tx - o.x) - 21 * o.vx) * h; o.vy += (190 * (o.ty - o.y) - 21 * o.vy) * h; o.x += o.vx * h; o.y += o.vy * h; const v = Math.max(-34, Math.min(34, o.vx * 0.045)); o.vr += (260 * (v - o.r) - 20 * o.vr) * h; o.r += o.vr * h; o.k += ((o.dedans ? 1 : 0) - o.k) * Math.min(1, h * 16); }
    if (e.current) e.current.style.transform = `translate(${o.x.toFixed(1)}px,${o.y.toFixed(1)}px) translate(-50%,-50%) rotate(${o.r.toFixed(2)}deg) scale(${o.k.toFixed(3)})`;
    o.raf = o.dedans || o.k > 0.01 ? requestAnimationFrame(pas) : 0;
  };
  const bouger = (ev) => {
    if (ev.pointerType !== 'mouse' || calme() || !actif) return; const r = b.current.getBoundingClientRect(), o = s.current; o.tx = ev.clientX - r.left; o.ty = ev.clientY - r.top + 34;
    if (!o.dedans) { o.dedans = true; if (o.k < 0.05) { o.x = o.tx; o.y = o.ty; o.vx = o.vy = 0; } } if (!o.raf) { o.t = performance.now(); o.raf = requestAnimationFrame(pas); }
  };
  return <div class={`suiveur ${cl}`} ref={b} onPointerMove={bouger} onPointerLeave={() => { s.current.dedans = false; }} onClick={actif ? surClic : undefined}>{children}<span class="suiveur-mot" ref={e} aria-hidden="true">{mot}</span></div>;
}

/* 10. Cœur liquide : le favori se remplit d'une vague. */
const COEUR = 'M50 91C22 71 5 54 5 32A24 24 0 0 1 50 21A24 24 0 0 1 95 32C95 54 78 71 50 91Z';
const VAGUE = 'M0 12Q25 0 50 12T100 12T150 12T200 12V130H0Z';
export function Coeur({ id, nom }) {
  const l = favoris.utiliser(), oui = l.includes(id), u = useId().replace(/\W/g, '');
  return (
    <button type="button" class="coeur" aria-pressed={oui} aria-label={oui ? `Retirer ${nom} de mes favoris` : `Ajouter ${nom} à mes favoris`} onClick={(e) => { e.currentTarget.dataset.geste = ''; favoris.poser((f) => (f.includes(id) ? f.filter((x) => x !== id) : [id, ...f])); }}>
      <svg viewBox="0 0 100 100" aria-hidden="true"><clipPath id={`c${u}`}><path d={COEUR} /></clipPath><g clip-path={`url(#c${u})`}><g class="liquide arriere"><path d={VAGUE} /></g><g class="liquide"><path d={VAGUE} /></g></g><path class="contour" d={COEUR} /></svg>
    </button>
  );
}
