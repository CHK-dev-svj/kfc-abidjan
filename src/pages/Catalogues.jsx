import { useEffect, useRef, useState } from 'preact/hooks';
import Coque, { Lien } from '../components/Coque.jsx';
import { CATALOGUES } from '../lib/catalogues.js';
import { tables } from '../lib/panier.js';
import { prix, aller, calme, sansAccent, heure, jourLong } from '../lib/api.js';
import { colonneTouche } from '../stage/scene.js';
import { Icone, trace } from '../lib/icones.jsx';
import { Bouton } from '../lib/gestes.jsx';
import { BASE } from '../lib/base.js';

// La bande du livreur : un morceau de carte, son trajet et son scooter.
const Plan = () => (
  <svg class="plan-livreur" viewBox="0 0 300 420" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <g fill="none" stroke="#54202e" stroke-width="7" stroke-linecap="round"><path d="M-20 70 330 130M-20 210 330 190M-20 330 330 372M60-20 40 440M170-20 200 440M270-20 258 440" /><path stroke="#3b1520" stroke-width="4" d="M-20 140 330 160M-20 270 330 282M110-20 118 440M228-20 232 440" /></g>
    <g fill="none" stroke-linecap="round" stroke-linejoin="round"><path stroke="#e4002b" stroke-width="17" d="M52 338 45 208 183 200 176 118 262 122" /><path class="plan-trace" stroke="#fff" stroke-width="7" pathLength="100" d="M52 338 45 208 183 200 176 118 262 122" /></g>
    <circle cx="52" cy="338" r="15" fill="#fff" stroke="#e4002b" stroke-width="6" />
    <g transform="translate(183 200)"><circle r="40" fill="#e4002b" stroke="#fff" stroke-width="5" /><g transform="translate(-25 -25) scale(.195)" fill="#fff" dangerouslySetInnerHTML={{ __html: trace('moped') }} /></g>
  </svg>
);

// Le seau vu en grand : chaque bande est un catalogue, la dernière est la salle.
function Bandes({ plats, formules }) {
  const [la, setLa] = useState(-1), boite = useRef();
  const n = CATALOGUES.length + 2;
  useEffect(() => {
    const f = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA)$/.test(e.target.tagName) || document.querySelector('dialog[open]')) return;
      const l = [...boite.current.children], ici = l.indexOf(document.activeElement), aller2 = (i) => l[(i + n) % n].focus();
      if (e.key === 'ArrowRight') { e.preventDefault(); return aller2(ici + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); return aller2(ici < 0 ? n - 1 : ici - 1); }
      if (+e.key >= 1 && +e.key <= n) aller2(+e.key - 1);
      else if (/^\p{L}$/u.test(e.key)) { const k = [...CATALOGUES.map((c) => c.nom), 'Livreur', 'Reserver'].findIndex((x) => sansAccent(x)[0] === sansAccent(e.key)); if (k >= 0) aller2(k); }
      const c = colonneTouche(e.code); if (c < 0 || calme()) return;
      l[Math.min(n - 1, Math.floor(c / 10 * n))].querySelector('img,svg').animate([{ translate: '0 0' }, { translate: '0 -26px' }, { translate: '0 0' }], { duration: 420, easing: 'cubic-bezier(.3,1.5,.5,1)' });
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
      <Lien class="bande livre" vers="/livreur" teinte="#1c070c" style="--k:5" {...p(5)}><div><b>Livreur</b><span>Vos courses, la carte et les messages</span></div><Plan /></Lien>
      <Lien class="bande salle" data-champ="blanc" vers="/reservation" teinte="var(--sombre)" style="--k:6" {...p(6)}><div><b>Réserver une table</b><span>{formules.length} menus sur place, de 1 à 20 personnes</span></div><img src={BASE + 'photos/epices.webp'} alt="" /></Lien>
    </nav>
  );
}

export default function Catalogues() {
  const tab = tables.utiliser().filter((t) => t.debut > Date.now() - 36e5).sort((a, b) => a.debut - b.debut)[0];
  return (
    <Coque class="catalogues">{({ plats, formules, moi }) => <>
      <header class="catalogues-tete"><h1>{moi ? `${moi.prenom}, livré chez vous ou servi sur place ?` : 'Livré chez vous ou servi sur place ?'}</h1>
        {tab ? <Lien class="rappel" vers={`/table/${tab.token}`}><span>Votre table, {jourLong(tab.debut)} à {heure(tab.debut)}</span><Icone n="arrow-right" /></Lien> : !moi && <Bouton onClick={() => aller('/compte', 'var(--rouge)')}>Créer mon compte</Bouton>}
        <Lien class="je-livre" vers="/livreur" teinte="#1c070c"><Icone n="moped" t={24} />Je suis livreur</Lien></header>
      <Bandes plats={plats} formules={formules} />
    </>}</Coque>
  );
}
