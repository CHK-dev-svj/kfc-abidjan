// La table vue de dessus : une chaise par convive, elle grandit avec le nombre.
export default function PlanTable({ n, couleurs = {} }) {
  const bouts = n < 3 ? 0 : n % 2 ? 1 : 2, cote = Math.max(1, (n - bouts) / 2), u = Math.min(118, 800 / (cote + 0.6));
  const L = Math.max(170, cote * u + 26), H = 176, c = Math.min(74, u * 0.72), e = 14;
  const places = Array.from({ length: n }, (_, i) => {
    if (n === 1) return [0, H / 2 + e + c / 2, 0];
    if (i < n - bouts) { const col = i >> 1; return [(col - (cote - 1) / 2) * u, (i % 2 ? 1 : -1) * (H / 2 + e + c / 2), i % 2 ? 0 : 180]; }
    return i === n - bouts ? [-(L / 2 + e + 37), 0, 90] : [L / 2 + e + 37, 0, -90];
  });
  return (
    <svg class="plan" viewBox="-530 -205 1060 410" role="img" aria-label={`Table pour ${n} personne${n > 1 ? 's' : ''}`}>
      {places.map(([x, y, r], i) => { const t = Math.abs(r) === 90 ? 74 : c; return <g key={i} class="chaise" style={`transform:translate(${x}px,${y}px) rotate(${r}deg)`}><g class="assise"><rect x={-t / 2} y={-t / 2} width={t} height={t} rx={t * 0.24} fill={i % 3 === 1 ? 'var(--chaise-b, #ff9aa9)' : 'var(--chaise-a, #fff)'} /><rect x={-t / 2 + t * 0.08} y={t * 0.26} width={t * 0.84} height={t * 0.16} rx={t * 0.08} fill="#00000026" /></g></g>; })}
      <rect class="plateau-table" rx="34" style={`x:${-L / 2}px;y:${-H / 2}px;width:${L}px;height:${H}px`} fill={couleurs.table || 'var(--sombre)'} />
      <text key={n} class="plan-nombre" text-anchor="middle" y="46" fill="#fff">{n}</text>
    </svg>
  );
}
