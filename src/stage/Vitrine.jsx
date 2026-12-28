import { useEffect, useRef, useState, useCallback } from 'preact/hooks';
import { Scene, colonneTouche, colonneLettre } from './scene.js';
import { prix, sansAccent, calme } from '../lib/api.js';
import { ajouter } from '../lib/panier.js';
import { CHAMP } from '../lib/catalogues.js';
import { Segments, Coeur, Bascule, Bouton } from '../lib/gestes.jsx';
import { Icone } from '../lib/icones.jsx';
import { BASE } from '../lib/base.js';

const libre = () => { const a = document.activeElement; return !a || a === document.body || a.tagName === 'MAIN'; };
const saisie = (e) => /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;

export function chercher(plats, q) {
  const s = sansAccent(q).trim(); if (!s) return null;
  const nom = (p) => sansAccent(p.nom);
  return plats.find((p) => nom(p).startsWith(s)) || plats.find((p) => nom(p).split(' ').some((m) => m.startsWith(s))) || (s.length > 2 && plats.find((p) => sansAccent(`${p.nom} ${p.cat} ${p.desc}`).includes(s))) || null;
}

export default function Vitrine({ plats, bloque, surPanier, surListe = () => {}, cibleVol, surAjout = (p, c, q) => ajouter(p.id, c.id, q), depart = 'seau', titre = 'Commandez KFC à Abidjan', mot = 'Ajouter', fait = 'ajouté au panier', objet = 'plat' }) {
  const vedettes = plats.filter((p) => !p.sansPhoto);
  const [i, setI] = useState(() => Math.max(0, vedettes.findIndex((p) => p.id === depart)));
  const [choix, setChoix] = useState({}), [qte, setQte] = useState(1), [annonce, setAnnonce] = useState('');
  const [clavier, setClavier] = useState(() => { try { return localStorage.getItem('kfc.clavier') !== 'non'; } catch { return true; } });
  const [appuye, setAppuye] = useState('');
  const r = { racine: useRef(), titre: useRef(), toile: useRef(), cols: useRef(), plats: useRef(), barres: useRef() };
  const scene = useRef(), tampon = useRef(''), minuteur = useRef();
  const plat = vedettes[i], c = plat.choix.find((x) => x.id === choix[plat.id]) || plat.choix[0];
  const etat = useRef({}); etat.current = { i, plat, c, qte, bloque, clavier, vedettes, plats };

  useEffect(() => {
    const s = scene.current = new Scene({ racine: r.racine.current, titre: r.titre.current, toile: r.toile.current, colonnes: r.cols.current.children, plats: r.plats.current.children, barres: document.querySelectorAll('.marque i') });
    s.cible = i; s.pos.x = i; s.titre.poser(vedettes[i].nom); s.eveiller();
    return () => s.detruire();
  }, []);

  const montrer = useCallback((n, sens = 0, allume = 0) => {
    const { vedettes: v, i: avant } = etat.current, k = (n + v.length) % v.length, s = scene.current;
    if (k !== avant) { s.aller(k, sens); setI(k); setQte(1); r.racine.current.style.setProperty('--dep', sens < 0 ? 9 : 0); r.racine.current.dataset.sens = sens < 0 ? 'g' : 'd'; }
    s.titre.poser(v[k].nom, allume); s.eveiller();
  }, []);

  const mettre = useCallback(() => {
    const { plat: p, c: ch, qte: q } = etat.current; if (!p.dispo) return;
    surAjout(p, ch, q); setQte(1);
    setAnnonce(''); requestAnimationFrame(() => setAnnonce(`${q} × ${p.nom} ${fait}.`));
    const s = scene.current; s.frapper(4, 1.5); s.frapper(5, 0.6);
    const img = r.plats.current.children[etat.current.i], but = cibleVol.current;
    if (img && but && !calme()) {
      const a = img.getBoundingClientRect(), b = but.getBoundingClientRect(), v = img.querySelector('img').cloneNode();
      v.className = 'vol'; v.style.cssText = `left:${a.left}px;top:${a.top}px;width:${a.width}px;height:${a.height}px`; document.body.append(v);
      const dx = b.left + b.width / 2 - a.left - a.width / 2, dy = b.top + b.height / 2 - a.top - a.height / 2;
      v.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx * 0.45}px,${dy * 0.85 - 60}px) scale(.5) rotate(14deg)`, opacity: 1, offset: 0.55 }, { transform: `translate(${dx}px,${dy}px) scale(.05) rotate(30deg)`, opacity: 0.6 }], { duration: 620, easing: 'cubic-bezier(.4,0,.3,1)' }).finished.finally(() => { v.remove(); but.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'ease-out' }); });
    }
  }, []);

  const finir = useCallback(() => { tampon.current = ''; const { plat: p } = etat.current; scene.current.titre.poser(p.nom); scene.current.eveiller(); }, []);
  const taper = useCallback((texte, champ) => {
    clearTimeout(minuteur.current); tampon.current = texte;
    if (!texte.trim()) return finir();
    const { vedettes: v, plats: tous } = etat.current, p = chercher(v, texte), liste = !p && chercher(tous.filter((x) => x.sansPhoto), texte);
    if (p) {
      const s = sansAccent(texte).trim(), ou = sansAccent(p.nom).startsWith(s) ? s.length : 0;
      montrer(v.indexOf(p), 0, ou); minuteur.current = setTimeout(finir, 1500);
    } else if (liste) { finir(); if (!champ) surListe(liste.id); } else {
      scene.current.titre.poser(texte.slice(0, 14)); scene.current.eveiller();
      setAnnonce(`Rien ne correspond à « ${texte} ».`); minuteur.current = setTimeout(finir, 1300);
    }
  }, []);

  useEffect(() => {
    const visible = () => scene.current.visible && r.racine.current.getBoundingClientRect().bottom > innerHeight * 0.45;
    const bas = (e) => {
      const E = etat.current; if (E.bloque || saisie(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Enter' && e.shiftKey) { e.preventDefault(); return surPanier(); }
      if (!visible()) return;
      const nom = { ArrowLeft: 'g', ArrowRight: 'd', Enter: 'e', Escape: 'x' }[e.key] || (/^\d$/.test(e.key) ? 'n' : /^\p{L}$/u.test(e.key) ? 'l' : '');
      if (nom) setAppuye(nom);
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        if (e.target.type === 'radio') return;
        e.preventDefault(); clearTimeout(minuteur.current); tampon.current = '';
        const d = e.key === 'ArrowRight' ? 1 : -1; return montrer(E.i + d, d);
      }
      if (e.key === 'Enter' && !e.repeat && libre()) { e.preventDefault(); clearTimeout(minuteur.current); if (tampon.current) finir(); return mettre(); }
      if (e.key === 'Escape') return finir();
      if (!E.clavier) return;
      const col = colonneTouche(e.code);
      if (col >= 0) { scene.current.enfoncer(col, true); if (!e.repeat) scene.current.frapper(col); }
      if (/^[1-9]$/.test(e.key)) return setQte(+e.key);
      if (e.key === 'Backspace' && tampon.current) return taper(tampon.current.slice(0, -1));
      if (e.key === ' ' && tampon.current) { e.preventDefault(); return taper(tampon.current + ' '); }
      if (/^\p{L}$/u.test(e.key) && !e.repeat) taper((tampon.current + e.key).slice(-14));
    };
    const haut = (e) => { setAppuye(''); const col = colonneTouche(e.code); if (col >= 0) scene.current.enfoncer(col, false); };
    const lacher = () => { setAppuye(''); for (let k = 0; k < 10; k++) scene.current?.enfoncer(k, false); };
    addEventListener('keydown', bas); addEventListener('keyup', haut); addEventListener('blur', lacher);
    return () => { removeEventListener('keydown', bas); removeEventListener('keyup', haut); removeEventListener('blur', lacher); };
  }, []);

  // La loupe du haut de page pilote la scène, lettre par lettre.
  useEffect(() => {
    const f = (e) => { if (e.detail == null) return finir(); if (scrollY > innerHeight * 0.4) scrollTo({ top: 0, behavior: calme() ? 'auto' : 'smooth' }); const l = sansAccent(e.detail).slice(-1); if (l) scene.current.frapper(colonneLettre(l)); taper(e.detail.slice(0, 14), true); };
    addEventListener('kfc:cherche', f); return () => removeEventListener('kfc:cherche', f);
  }, []);

  // Doigt ou souris : la colonne touchée réagit, un glissement change de plat.
  const geste = useRef(null);
  const debut = (e) => {
    if (e.target.closest('button,input,label,a')) return;
    const L = r.racine.current.clientWidth, col = Math.min(9, Math.floor(e.clientX / L * 10));
    geste.current = { x: e.clientX, y: e.clientY, col, t: performance.now() }; scene.current.enfoncer(col, true);
  };
  const milieu = (e) => { const g = geste.current; if (!g) return; const d = e.clientX - g.x; if (Math.abs(d) > 8) { g.glisse = true; scene.current.tire = -d / (r.racine.current.clientWidth * 0.72); scene.current.eveiller(); } };
  const fin = (e) => {
    const g = geste.current; if (!g) return; geste.current = null; const d = e.clientX - g.x, s = scene.current; s.enfoncer(g.col, false); s.tire = 0;
    if (g.glisse && e.type !== 'pointercancel' && Math.abs(d) > 45) montrer(etat.current.i + (d < 0 ? 1 : -1), d < 0 ? 1 : -1); else if (!g.glisse && e.type !== 'pointercancel') s.frapper(g.col); else s.eveiller();
  };
  const basculer = () => { const n = !clavier; setClavier(n); try { localStorage.setItem('kfc.clavier', n ? 'oui' : 'non'); } catch { /* rien */ } };
  const avant = vedettes[(i - 1 + vedettes.length) % vedettes.length], apres = vedettes[(i + 1) % vedettes.length];
  const T = ({ k, children }) => <kbd class={appuye === k ? 'bas' : ''}>{children}</kbd>;

  return (
    <section class="scene" ref={r.racine} data-champ={CHAMP[plat.id] || 'rouge'} data-sens="d" aria-label="La vitrine" onPointerDown={debut} onPointerMove={milieu} onPointerUp={fin} onPointerCancel={fin}>
      <div class="colonnes" ref={r.cols} aria-hidden="true">{Array.from({ length: 10 }, (_, k) => <div key={k} style={`--k:${k}`}><i /></div>)}</div>
      <h1 class="cache">{titre}</h1>
      <div class="titre" ref={r.titre} aria-hidden="true" />
      <div class="plateau" ref={r.plats} aria-hidden="true">
        {vedettes.map((p, k) => <div class={`piece p-${p.id} ${p.pour ? 'p-large' : ''}`} key={p.id}><img src={`${BASE}plats/${p.id}.webp`} alt="" draggable={false} loading={Math.abs(k - i) < 2 ? 'eager' : 'lazy'} /></div>)}
      </div>
      <canvas ref={r.toile} aria-hidden="true" />

      <button class="voisin gauche" onClick={() => montrer(i - 1, -1)} aria-label={`Précédent : ${avant.nom}`}><Icone n="caret-left" /><span>{avant.nom}</span></button>
      <button class="voisin droite" onClick={() => montrer(i + 1, 1)} aria-label={`Suivant : ${apres.nom}`}><span>{apres.nom}</span><Icone n="caret-right" /></button>

      <div class="fiche">
        <div class="propos" key={plat.id}>
          <h2 class="cache">{plat.nom}</h2>
          <p>{plat.desc}</p>
        </div>
        {plat.choix.length > 1 && (
          <Segments key={plat.id} nom="format" legende="Format" options={plat.choix.map((x) => [x.id, x.nom])} valeur={c.id} surChange={(id) => { setChoix({ ...choix, [plat.id]: id }); scene.current.frapper(id === plat.choix[0].id ? 3 : 6, 0.6); }} />)}
      </div>
      <div class="achat">
        <p class="prix" key={c.prix * qte}>{prix(c.prix * qte)}{plat.pour && <small>pour {plat.pour * qte} personne{plat.pour * qte > 1 ? 's' : ''}</small>}</p>
        <div class="rang">
          <Coeur id={plat.id} nom={plat.nom} key={plat.id} />
          <div class="pas"><button onClick={() => setQte(Math.max(1, qte - 1))} aria-label="Un de moins" disabled={qte < 2}><Icone n="minus" /></button><output aria-live="polite" aria-label="Quantité">{qte}</output><button onClick={() => setQte(Math.min(20, qte + 1))} aria-label="Un de plus"><Icone n="plus" /></button></div>
          <Bouton onClick={mettre} disabled={!plat.dispo}>{plat.dispo ? mot : 'En rupture'}</Bouton>
        </div>
      </div>

      <div class="touches">
        <span><T k="l">A</T> à <T k="l">Z</T> trouver un {objet}</span>
        <span><T k="g"><Icone n="caret-left" t={14} /></T><T k="d"><Icone n="caret-right" t={14} /></T> changer</span>
        <span><T k="n">1</T> à <T k="n">9</T> quantité</span>
        <span><T k="e">Entrée</T> {mot.toLowerCase()}</span>
        <Bascule actif={clavier} surChange={basculer}>Clavier {clavier ? 'activé' : 'coupé'}</Bascule>
      </div>

      <p class="cache" role="status">{annonce}</p>
    </section>
  );
}
