import { useEffect, useRef, useState } from 'preact/hooks';
import { lireCarte } from './Coque.jsx';

/** Reste affiché tant que le serveur est en test. Il repousse la page vers le bas au lieu de la couvrir. */
export default function BandeauTest() {
  const [c, setC] = useState(null), b = useRef();
  useEffect(() => { lireCarte().then((x) => x.test && setC(x)).catch(() => {}); }, []);
  useEffect(() => {
    if (!c) return; const h = document.documentElement; h.classList.add('en-test');
    const o = new ResizeObserver(() => h.style.setProperty('--haut', `${b.current.offsetHeight}px`)); o.observe(b.current);
    return () => { o.disconnect(); h.classList.remove('en-test'); };
  }, [c]);
  if (!c) return null;
  return <p class="bandeau-test" ref={b} role="note"><b>Site en test</b> {c.testeur ? 'Ce téléphone peut commander pour essayer.' : 'Aucune commande n’est préparée.'}</p>;
}
