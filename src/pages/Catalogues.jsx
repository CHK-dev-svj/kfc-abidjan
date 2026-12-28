import { useEffect, useRef, useState } from 'preact/hooks';
import Coque, { Lien } from '../components/Coque.jsx';
import { CATALOGUES } from '../lib/catalogues.js';
import { tables } from '../lib/panier.js';
import { prix, aller, calme, sansAccent, heure, jourLong } from '../lib/api.js';
import { colonneTouche } from '../stage/scene.js';
import { Icone } from '../lib/icones.jsx';
import { Bouton } from '../lib/gestes.jsx';
import { BASE } from '../lib/base.js';

// Le seau vu en grand : chaque bande est un catalogue, la dernière est la salle.
function Bandes({ plats, formules }) {
  const [la, setLa] = useState(-1), boite = useRef();
  const n = CATALOGUES.length + 1;
  useEffect(() => {
    const f = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA)$/.test(e.target.tagName) || document.querySelector('dialog[open]')) return;
      const l = [...boite.current.children], ici = l.indexOf(document.activeElement), aller2 = (i) => l[(i + n) % n].focus();
      if (e.key === 'ArrowRight') { e.preventDefault(); return aller2(ici + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); return aller2(ici < 0 ? n - 1 : ici - 1); }
      if (+e.key >= 1 && +e.key <= n) aller2(+e.key - 1);
      else if (/^\p{L}$/u.test(e.key)) { const k = [...CATALOGUES.map((c) => c.nom), 'Reserver'].findIndex((x) => sansAccent(x)[0] === sansAccent(e.key)); if (k >= 0) aller2(k); }
      const c = colonneTouche(e.code); if (c < 0 || calme()) return;
      l[Math.min(n - 1, Math.floor(c / 10 * n))].querySelector('img').animate([{ translate: '0 0' }, { translate: '0 -26px' }, { translate: '0 0' }], { duration: 420, easing: 'cubic-bezier(.3,1.5,.5,1)' });
    };
    addEventListener('keydown', f); return () => removeEventListener('keydown', f);
  }, []);
  const p = (i) => ({ onFocus: () => setLa(i), onPointerEnter: (e) => e.pointerType === 'mouse' && setLa(i), 'data-la': la === i ? '' : undefined });
  return (
    <nav class="bandes" ref={boite} aria-label="Catalogues" onPointerLeave={() => setLa(-1)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setLa(-1); }}>
      {CATALOGUES.map((c, i) => {
        const l = plats.filter((x) => c.cats.includes(x.cat));
        return <Lien key={c.id} class="bande" data-champ={c.champ} vers={`/catalogue/${c.id}`} teinte={c.champ === 'blanc' ? '#fff' : `var(--${c.champ})`} style={`--k:${i}`} {...p(i)}><div><b>{c.nom}</b><span>{l.length} plats dès {prix(Math.min(...l.flatMap((x) => x.choix.map((y) => y.prix))))}</span></div><img src={`${BASE}plats/${c.image}.webp`} alt="" /></Lien>;
      })}
      <Lien class="bande salle" data-champ="blanc" vers="/reservation" teinte="var(--sombre)" style="--k:5" {...p(5)}><div><b>Réserver une table</b><span>{formules.length} menus sur place, de 1 à 20 personnes</span></div><img src={BASE + 'photos/epices.webp'} alt="" /></Lien>
    </nav>
  );
}

export default function Catalogues() {
  const tab = tables.utiliser().filter((t) => t.debut > Date.now() - 36e5).sort((a, b) => a.debut - b.debut)[0];
  useEffect(() => { document.title = 'Catalogues, KFC Abidjan'; }, []);
  return (
    <Coque class="catalogues">{({ plats, formules, moi }) => <>
      <header class="catalogues-tete"><h1>{moi ? `${moi.prenom}, livré chez vous ou servi sur place ?` : 'Livré chez vous ou servi sur place ?'}</h1>
        {tab ? <Lien class="rappel" vers={`/table/${tab.token}`}><span>Votre table, {jourLong(tab.debut)} à {heure(tab.debut)}</span><Icone n="arrow-right" /></Lien> : !moi && <Bouton onClick={() => aller('/compte', 'var(--rouge)')}>Créer mon compte</Bouton>}</header>
      <Bandes plats={plats} formules={formules} />
    </>}</Coque>
  );
}
